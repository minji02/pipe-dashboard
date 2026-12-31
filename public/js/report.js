import { PLAN } from '/shared/plan.js';
import { GRADES, ORDER, NEED } from '/shared/rules.js';
import { $, esc } from './util.js';
import { DATA, GEO, ALL, ASSUMED } from './data.js';
import { head } from './parts.js';
import { JEJU, REAL_UNIT, regionNow } from './jeju.js';
import { planKey, planChecks, outGroups } from './plan.js';
import { makePdf } from './pdf.js';
import { cNum, budgetDonut, gradeDonut, costBars, cumChart, budgetCases, caseNote, caseChart, scoreBars, heatTable, planSvg } from './charts.js';

/* ── 사업 검토보고서: 계산 결과로 채우는 서식. 외부 AI나 통신을 쓰지 않는다 ── */
const REPORT_PARTS = ['사업 개요 및 핵심 요약', '관망 평가 현황', '우선 정비계획 반영 대상', '정비 대상 선정 근거', '예상 사업비 및 예산 활용계획', '미반영 관망 및 향후 조치계획', '종합 검토 의견', '가상 데이터 및 분석 조건', '분석 근거 및 데이터 출처'], secNo = i => String(i + 1).padStart(2, '0') + '. ';
// { key, input, html, hit, total, sections, need, edited }. 새로고침해도 고친 내용이 남도록 이 탭에만 저장한다
const REP_KEY = 'pipe-report-v2'; let report = (() => { try { return JSON.parse(sessionStorage.getItem(REP_KEY)); } catch { return null; } })();
const repSave = () => { try { sessionStorage.setItem(REP_KEY, JSON.stringify(report)); } catch {} };
const reportState = key => !report ? { ok: false, stale: false, edited: false } : report.key !== key ? { ok: false, stale: true, edited: report.edited } : { ok: true, ...report };

function reportHtml(input, mode) {
  const { eok, km, short, plain } = PLAN, sim = PLAN.simulate(ALL, input), s = sim.sum, demo = mode === 'demo', op = PLAN.summary(sim, mode), n = cNum, won = (k, v) => `${n(k, eok(v))}억 원`, rows = sim.rows, inn = rows.filter(r => r.planned), cases = budgetCases(input), note = caseNote(cases);
  const cost = r => r.cost === null ? '자료 보완 필요' : n('cost:' + r.id, eok(r.cost)), len = o => o.len > 0 ? o.len.toLocaleString('ko-KR') : '없음';
  const table = (heads, body, none = '') => body.length ? `<table><thead><tr>${heads.map(h => `<th${h.startsWith('#') ? ' class="num"' : ''}>${h.replace('#', '')}</th>`).join('')}</tr></thead><tbody>${body.map(c => `<tr>${c.map((v, i) => `<td${heads[i].startsWith('#') ? ' class="num"' : ''}>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>` : none ? `<p>${none}</p>` : '';
  const kv = list => `<table class="kv"><tbody>${list.map(([t, v]) => `<tr><th>${t}</th><td>${v}</td></tr>`).join('')}</tbody></table>`, names = a => a.map(esc).join(', '), fig = (t, body, sub = '') => `<figure><figcaption>${t}</figcaption>${body}${sub ? `<p class="fsub">${sub}</p>` : ''}</figure>`;
  const card = (t, v, u) => `<div><dt>${t}</dt><dd>${v}<small>${u}</small></dd></div>`, grades = [...new Set(rows.map(r => r.o.grade))], ok = rows.filter(r => r.o.sc.ok), notes = rows.filter(r => input.note[r.id]), edited = rows.filter(r => r.costFrom === '직접 입력'), works = inn.some(r => r.work), why = PLAN.because(rows), sameF = new Set(inn.map(r => r.action)).size === 1 ? inn[0].action : '';
  const pick = r => { const g = Object.values(r.o.sig).map(t => t.replace(/ \((\d{4}년)\)/, '($1)')); return `${g.length ? `${g.join(', ')} 신호가 확인되었다.` : '확인된 신호는 없다.'}${r.must ? ' 담당자가 필수 정비 대상으로 지정하였다.' : ''}${r.o.miss.length ? ` ${r.o.miss.map(k => NEED[k]).join(', ')} 자료는 없다.` : ''}`; };
  const P = JEJU?.projects, M = JEJU?.material, mine = M && (ALL.filter(o => o.mat === M.name).length / ALL.length * 100).toFixed(1), body = [
    `<dl class="rkpi">${card('가용 예산', n('budget', eok(s.budget)), '억 원')}${card('예상 사업비', n('spend', eok(s.spend)), '억 원')}${card('반영 관망 수', n('n', s.n), '개소')}${card('정비 예정 연장', n('km', km(s.m)), 'km')}${card('후보 반영률', s.rate === null ? '-' : n('rate', s.rate.toFixed(1)), s.rate === null ? '' : '%')}${card('잔여 예산', n('left', eok(s.left)), '억 원')}</dl>
     <p class="rlead">${esc(plain(op.now))}</p>
     ${kv([['사업 목적', '정비 필요성이 높은 관망을 비교하고, 한정된 예산에서 우선 정비할 대상과 사업비를 검토한다.'], ['검토 대상', `전체 관망 ${n('total', ALL.length)}개소 가운데 기존 정비 우선순위 상위 ${PLAN.TOP}개소${sim.extra.length ? `와 필수로 지정한 ${sim.extra.length}개소(${names(sim.extra)})` : ''}`], ['정비 후보', `${demo ? '정비가 필요하다고 가정한' : '현장조사로 정비 필요가 확인된'} ${n('cand', s.cand)}개소`], ['주요 조건', `기존 우선순위 순으로 배정, 예산이 부족한 순위에서 중단. ${input.mode === 'data' ? '자료의 예상 공사비 우선 적용' : `연장 × km당 ${eok(input.unit)}억 원 적용`}`], ...(regionNow ? [['지역 현황(실제 통계)', `${regionNow[0]} 유수율 ${regionNow[1]}%, 제주 전체 ${JEJU.revenue.jeju}%, 전국 ${JEJU.revenue.nation}%(${regionNow[2]}년)`]] : [])])}
     <p class="fsub">후보 반영률은 이번 정비 후보 가운데 계획에 반영한 비율이다. 제주 전체의 정비율이나 유수율 개선율이 아니다.</p>`,
    `<div class="rtwo">${fig('전체 관망의 평가 결과', gradeDonut())}${fig('검토 대상의 주요 평가 근거', table(['근거', '#해당 관망(개소)'], why.map(([t, v]) => [t, v]), '확인된 근거가 없다.'), '한 관망에 여러 근거가 있을 수 있다.')}</div>
     <p>검토 대상 ${rows.length}개소는 ${grades.length === 1 ? `모두 ‘${GRADES[grades[0]].name}’이다` : grades.map(g => `‘${GRADES[g].name}’ ${rows.filter(r => r.o.grade === g).length}개소`).join(', ') + '이다'}. 평가 결과는 자료를 이용한 간접평가이며, 실제 정비 필요성이 확정된 것은 아니다.</p>
     ${ok.length ? fig('관망별 노후도 점수', scoreBars(rows), `점수가 낮을수록 노후도가 높다. 관종마다 등급 기준 점수가 다르다.${ok.length < rows.length ? ` 산출 보류 ${rows.length - ok.length}개소는 평가에 필요한 자료가 부족하다.` : ''}${ASSUMED.size ? ' 점수에는 가상 값이 들어 있다.' : ''}`) : ''}
     ${M ? fig(`참고: ${M.area} 권역의 실제 관종 비중`, `<div class="cmat" role="img" aria-label="${M.name} ${M.rate}%"><i class="k1" style="width:${M.rate}%">${M.name} ${M.rate}%</i><i class="k3" style="width:${100 - M.rate}%"></i></div>`, `나머지 ${(100 - M.rate).toFixed(1)}%는 그 밖의 관종이며 세부 비율은 출처에 없다. 출처: ${esc(JEJU.sources[M.src][0])}`) : ''}`,
    `${GEO?.blocks ? `<div class="rmap">${planSvg(sim)}</div><div class="legend plg">${Object.entries(PLAN.STATES).filter(([k]) => k !== 'watch' || rows.some(r => r.state === k)).map(([k, t]) => `<span><i class="pm pm-${k}"></i>${t} ${rows.filter(r => r.state === k).length}개소</span>`).join('')}</div><p class="fsub">번호는 기존 정비 우선순위이다. 위치는 블록 단위로 표시하였다. 지도: 통계청 읍 경계(2018년), 블록 구분은 예시.</p>` : ''}
     ${sameF ? `<p>권장 조치는 반영 대상에 공통으로 ‘${sameF}’이다.</p>` : ''}${table(['#우선순위', '관망 ID', '관종', '#연장(m)', '평가 결과', ...(works ? ['정비 구분'] : []), '#예상 사업비(억 원)', ...(sameF ? [] : ['권장 조치'])], inn.map(r => [r.base + (r.must ? ' (필수)' : ''), esc(r.id), `${esc(r.o.mat)} ${r.o.dia}mm`, len(r.o), GRADES[r.o.grade].short, ...(works ? [PLAN.WORK[r.work]] : []), cost(r), ...(sameF ? [] : [r.action])]), '가용 예산 안에서 반영할 수 있는 관망이 없다.')}`,
    `${fig('관망별 평가 근거 비교', heatTable(rows), '색이 진할수록 같은 항목 안에서 정도가 크다. 빗금은 자료가 없거나 산출할 수 없는 항목이며, 양호하다는 뜻이 아니다.')}
     ${inn.length ? `<h4>반영 관망의 선정 사유</h4>${table(['#우선순위', '관망 ID', '선정 사유'], inn.map(r => [r.base, esc(r.id), esc(pick(r))]))}` : ''}${notes.length ? `<h4>담당자 검토 의견</h4>${table(['관망 ID', '의견'], notes.map(r => [esc(r.id), esc(input.note[r.id])]))}` : ''}`,
    `<div class="rtwo">${fig('예산 활용 현황', budgetDonut(sim))}${fig('관망별 예상 사업비', costBars(sim))}</div>
     ${fig('우선순위 순 누적 사업비와 가용 예산', cumChart(sim))}
     <p>${s.cand ? esc(plain(PLAN.guide(sim))) : '정비 후보가 없어 예산을 배정하지 않았다.'} 검토 후보 전체를 반영하기 위한 추가 필요 예산은 ${s.needMissing ? `비용 자료가 없는 관망 ${s.needMissing}개소가 있어 산정할 수 없다` : `${won('more', s.more)}이다`}.</p>${s.mustShort ? `<p><b>필수 정비 예산 부족:</b> 필수 후보를 모두 반영하려면 ${eok(s.mustShort)}억 원이 더 필요하다.</p>` : ''}
     ${fig('예산별 정비계획 반영 관망 수', caseChart(input))}
     ${table(['가용 예산', '#반영 관망(개소)', '#정비 연장(km)', '#예상 사업비(억 원)', '#잔여 예산(억 원)'], cases.map(({ b, now, s: c }) => [`${short(b * PLAN.EOK)}억 원${now ? ' <b>(현재 설정)</b>' : ''}`, n(`case:${b}:n`, c.n), n(`case:${b}:km`, km(c.m)), n(`case:${b}:spend`, eok(c.spend)), n(`case:${b}:left`, eok(c.left))]))}${note ? `<p>${plain(note)}</p>` : ''}
     ${P ? `<h4>참고: 제주 실제 현대화사업 사업비</h4>${table(['사업', '기간', '#총사업비(억 원)', '#연장(km)', '#km당(억 원)'], P.map(([t, d, c, k]) => [esc(t), esc(d), c.toLocaleString('ko-KR'), k ?? '미확인', k ? (c / k).toFixed(2) : '-']))}<p class="fsub">언론에 보도된 실제 총사업비이다.${JEJU.costNote ? ` ${esc(JEJU.costNote)}` : ''} 누수탐사 등 다른 비용이 섞여 있을 수 있으며, 위 예상 사업비의 계산에는 쓰지 않았다${input.unit === REAL_UNIT ? '. 단, km당 단가는 신규 4개 사업 값을 적용하였다' : ''}.</p>` : ''}`,
    `<p>검토 대상 ${rows.length}개소 가운데 정비계획에 반영하지 못한 관망은 ${rows.length - inn.length}개소이다${s.unmet ? `. 이 중 예산이나 비용 자료가 부족한 정비 후보는 ${n('unmet', s.unmet)}개소, ${n('unmetKm', km(s.unmetM))}km이다` : ''}.</p>${table(['관망 ID', '상태', '미반영 사유', '향후 조치'], outGroups(sim).map(x => [names(x.ids), PLAN.STATES[x.state], esc(x.why), esc(x.follow)]))}
     <p>검토 대상에 들지 않은 ${ALL.length - rows.length}개소는 정비가 필요 없는 것으로 분류한 것이 아니며, 평가 결과에 따라 아래와 같이 관리한다.</p>${table(['평가 결과', '#관망(개소)', '권장 조치'], ORDER.map(g => [g, ALL.filter(o => o.grade === g && !rows.some(r => r.id === o.id)).length]).filter(x => x[1]).map(([g, v]) => [GRADES[g].name, v, PLAN.ACTIONS[g]]))}`,
    `<div class="rop"><p>${esc(plain(op.now))}</p><p>${esc(plain(op.because))}</p><p>${esc(plain(op.next))}</p></div>`,
    `<ul>${ASSUMED.size ? '<li>관망 자료는 시연용 샘플이며, 노후도 점수에는 수질·토양·매설깊이 등 가상 값이 들어 있다.</li>' : ''}${M && ASSUMED.size ? `<li>샘플의 ${M.name} 비중은 ${mine}%로, ${M.area} 권역의 실제 비중 ${M.rate}%와 다르다. 실제 관망을 검토하려면 관로대장 자료로 바꾸어야 한다.</li>` : ''}${demo && s.cand ? `<li>정비 후보 ${s.cand}개소는 정비가 필요하다고 가정한 것이며 실제 현장조사 결과가 아니다.</li>` : ''}<li>정비 비용: ${input.mode === 'data' ? `자료의 예상 공사비를 쓰고, 없으면 연장(km) × ${eok(input.unit)}억 원으로 계산` : `연장(km) × ${eok(input.unit)}억 원으로 계산`}하였다. 설계 내역이나 확정 예산이 아니다.</li>${edited.length ? `<li>비용을 직접 입력한 관망: ${names(edited.map(r => r.id))}</li>` : ''}<li>연장과 비용이 모두 없는 관망은 비용을 만들지 않고 자료 보완 대상으로 표시한다.</li><li>경제적 타당성(편익)은 분석하지 않았다. 예산 활용 결과는 경제성을 뜻하지 않는다.</li><li>이 보고서는 의사결정 지원 자료이며 실제 현장조사, 전문가 검토, 최종 사업승인을 대체하지 않는다.</li></ul>`,
    `<ul><li>관망 제원과 이력: 대시보드 관로 자료(기준일 ${esc(DATA.asOf ?? '-')})</li><li>평가 결과와 우선순위: 대시보드 정비 필요성 평가 규칙(등급, 누수·파손 횟수, 노후도, 관경, 수용가 순)</li><li>노후도: 환경부 「상수관로 정밀조사 매뉴얼」(2020.06) 간접평가</li><li>km당 정비 비용: ${input.unit === REAL_UNIT ? '제주 신규 4개 사업의 총사업비 ÷ 연장' : input.unit === PLAN.defaults().unit ? '시뮬레이션 기본값(가상). 공식 단가가 아님' : '담당자 입력'}</li>${JEJU ? [...new Set([...(regionNow ? [JEJU.regions.src] : []), JEJU.revenue.src, JEJU.revenue.nationSrc, 'fund', ...(M ? [M.src] : [])])].map(k => `<li>${esc(JEJU.sources[k][0])}</li>`).join('') : ''}</ul>`];
  return `<header><p>${demo ? '초안 · 가상 시나리오' : '초안'}</p><h2>제주 노후 상수관망 정비계획 검토보고서</h2><p class="rsub">데이터 기반 우선 정비 대상 및 예산 활용계획</p><p>작성일 ${new Date().toLocaleDateString('ko-KR')}</p></header>${REPORT_PARTS.map((t, i) => `<section data-sec="${i + 1}"><h3>${secNo(i)}${t}</h3>${body[i]}</section>`).join('')}`;
}

// 문서를 다시 읽어 숫자를 검산 값과 하나씩 맞춰 본다. 직접 고친 뒤에도 같은 방식으로 확인한다
function repCheck() {
  const { input } = report, a = PLAN.audit(ALL, input), { eok, km } = PLAN, el = document.createElement('div'); el.innerHTML = report.html;
  const want = { total: ALL.length, totalKm: km(ALL.reduce((t, o) => t + (o.len || 0), 0)), cand: a.cand, budget: eok(input.budget), n: a.planned.length, km: km(a.m), spend: eok(a.spend), left: eok(a.left), need: eok(a.need), more: eok(a.more), unmet: a.unmet, unmetKm: km(a.unmetM), rate: a.rate?.toFixed(1) }, cs = {};
  const ok = s => { const k = s.dataset.num, t = s.textContent.trim(), i = k.indexOf(':'), id = k.slice(i + 1); if (k.startsWith('case')) { const [, b, f] = k.split(':'), c = cs[b] ??= PLAN.audit(ALL, { ...input, budget: Math.round(b * PLAN.EOK) }); return t === { n: String(c.planned.length), km: km(c.m), spend: eok(c.spend), left: eok(c.left) }[f]; }
    return t === String(i < 0 ? want[k] : k.startsWith('cost') ? eok(a.cost[id]) : ALL.filter(o => o.grade === id).length); };
  const nums = [...el.querySelectorAll('[data-num]')], hit = nums.filter(ok).length;
  const sections = REPORT_PARTS.filter((t, i) => { const x = el.querySelector(`[data-sec="${i + 1}"]`); return x?.querySelector('h3')?.textContent.trim() === secNo(i) + t && x.textContent.trim().length > t.length + 15 && !/undefined|NaN|null/.test(x.textContent); }).length;
  Object.assign(report, { hit, total: nums.length, sections, need: REPORT_PARTS.length }); repSave();
}
function makeReport(input, key, mode) { const i = structuredClone(input); repEdit = false; report = { key, input: i, html: reportHtml(i, mode), edited: false }; repCheck(); }

let repEdit = false;
const repNote = () => { const s = reportState(planKey()), r = report, off = r.total - r.hit, miss = r.need - r.sections;
  return s.stale ? '<p class="pwarn bad rnote">보고서를 만든 뒤 조건이 바뀌었습니다. 아래는 이전 조건의 내용입니다. <button class="link small" data-preport>현재 조건으로 다시 생성</button></p>'
    : off || miss ? `<p class="pwarn bad rnote">${[off && `계산 결과와 다른 숫자가 ${off}개 있습니다`, miss && `바뀌거나 빠진 필수 항목이 ${miss}개 있습니다`].filter(Boolean).join('. ')}. 제출하기 전에 확인하세요.</p>` : ''; };
const repTools = () => `<div class="rtool"><button class="btn${repEdit ? ' pri' : ''}" data-redit aria-pressed="${repEdit}">${repEdit ? '수정 마치기' : '내용 수정'}</button><button class="btn" data-rcopy>보고서 복사</button><button class="btn" data-preport>현재 조건으로 다시 생성</button><button class="btn" data-print>인쇄</button><button class="btn${repEdit ? '' : ' pri'}" data-rpdf>PDF 저장</button></div>`;
function reportPage() {
  repEdit = false;
  if (!report) return head('사업 검토보고서', '아직 만든 보고서가 없습니다.') + '<div class="card empty"><b>보고서를 먼저 만들어 주세요</b><p>정비계획 시뮬레이션의 현재 조건으로 초안을 만듭니다.</p><button class="btn pri" data-preport>현재 조건으로 생성</button></div>';
  return head('사업 검토보고서', '<a class="link" href="#/plan">← 정비계획 시뮬레이션</a>', `<div id="r-tool">${repTools()}</div>`) + `<div id="r-note">${repNote()}</div><p class="vh" id="r-say" role="status"></p><article class="rep" id="rep">${report.html}</article>
    <details class="card pfold rcheck"><summary><b>계산 검증 결과</b><span>검토 대상, 예산, 우선순위, 보고서 수치 확인</span></summary><div class="pfb" id="r-check">${repChecks()}</div></details>`;
}
const repChecks = () => `<ul class="pck">${planChecks().map(([t, v, ok]) => `<li><div><b>${t}</b><span>${v}</span></div><em class="${ok ? 'yes' : ok === false ? 'no' : ''}">${ok === undefined ? '해당 없음' : ok === null ? '미검증' : ok ? '충족' : '미충족'}</em></li>`).join('')}</ul>`;
const repDraw = () => { $('#r-tool').innerHTML = repTools(); $('#r-note').innerHTML = repNote(); $('#r-check').innerHTML = repChecks(); };
const REP_TITLE = '제주 노후 상수관망 정비계획 검토보고서';
async function repSavePdf(x) { // 인쇄 창을 거치지 않고 파일로 바로 내려받는다
  if (x.disabled) return; repKeep(); const say = t => { $('#r-say').textContent = t; if (x.isConnected) x.textContent = t; }; x.disabled = true; say('PDF 만드는 중');
  try { const d = new Date(), a = document.createElement('a'); a.href = URL.createObjectURL(await makePdf(report.html, REP_TITLE)); a.download = `${REP_TITLE}_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.pdf`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('PDF를 내려받았습니다'); }
  catch (e) { console.error(e); say('인쇄 창에서 PDF로 저장하세요'); document.title = REP_TITLE; print(); } // 그림으로 바꿀 수 없는 브라우저에서는 인쇄 창으로 대신한다
  x.disabled = false; setTimeout(() => { if (x.isConnected) x.textContent = 'PDF 저장'; }, 3000);
}
const repKeep = () => { const el = $('#rep'); if (!el || !repEdit || el.innerHTML === report.html) return; report.html = el.innerHTML; report.edited = true; repCheck(); };
document.addEventListener('input', e => { if (e.target.closest?.('#rep')) repKeep(); });
document.addEventListener('paste', e => { if (e.target.closest?.('#rep')) { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); } }); // 다른 문서의 서식은 빼고 글자만 붙인다
document.addEventListener('click', e => {
  const b = s => e.target.closest?.(s);
  if (b('[data-print]')) { document.title = REP_TITLE; print(); }
  else if (b('[data-rpdf]')) repSavePdf(b('[data-rpdf]'));
  else if (b('[data-redit]')) { repKeep(); repEdit = !repEdit; const el = $('#rep'); el.contentEditable = repEdit; el.spellcheck = false; repDraw(); repEdit ? el.focus({ preventScroll: true }) : $('[data-redit]').focus({ preventScroll: true }); }
  else if (b('[data-rcopy]')) { const g = getSelection(), a = document.createRange(); a.selectNodeContents($('#rep')); g.removeAllRanges(); g.addRange(a); let ok = false; try { ok = document.execCommand('copy'); } catch {} // 보안 연결이 아닌 사내망에서도 되는 방식
    if (ok) g.removeAllRanges(); const x = $('[data-rcopy]'), t = ok ? '복사했습니다' : '선택했습니다. Ctrl+C를 누르세요'; x.textContent = $('#r-say').textContent = t; setTimeout(() => { if (x.isConnected) x.textContent = '보고서 복사'; }, 2500); }
});

export { makeReport, reportState, reportPage };
