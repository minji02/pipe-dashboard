import { PLAN } from '/shared/plan.js';
import { GRADES, ORDER, has } from '/shared/rules.js';
import { $, esc } from './util.js';
import { DATA, ALL, ASSUMED } from './data.js';
import { head } from './parts.js';
import { JEJU, REAL_UNIT, regionNow } from './jeju.js';
import { planKey, planChecks } from './plan.js';

/* ── 사업 검토보고서: 계산 결과로 채우는 서식. 외부 AI나 통신을 쓰지 않는다 ── */
const REPORT_PARTS = ['사업 개요', '관망 평가 현황', '우선 정비계획 반영 대상', '정비 대상별 선정 근거', '예상 사업비 및 예산 활용계획', '경제성 분석 결과', '미반영 관망 및 향후 조치계획', '종합 검토 의견', '가상 데이터 및 분석 조건', '분석 근거 및 데이터 출처'];
// { key, input, html, hit, total, sections, need, edited }. 새로고침해도 고친 내용이 남도록 이 탭에만 저장한다
const REP_KEY = 'pipe-report-v1'; let report = (() => { try { return JSON.parse(sessionStorage.getItem(REP_KEY)); } catch { return null; } })();
const repSave = () => { try { sessionStorage.setItem(REP_KEY, JSON.stringify(report)); } catch {} };
const reportState = key => !report ? { ok: false, stale: false, edited: false } : report.key !== key ? { ok: false, stale: true, edited: report.edited } : { ok: true, ...report };

function reportHtml(input, mode) {
  const { eok, km, short, plain } = PLAN, sim = PLAN.simulate(ALL, input), e = PLAN.projectEcon(sim, input), s = sim.sum, demo = mode === 'demo', op = PLAN.summary(sim, mode), n = (k, v) => `<span data-num="${esc(k)}">${v}</span>`, won = (k, v) => `${n(k, eok(v))}억 원`;
  const inn = sim.rows.filter(r => r.planned), out = sim.queue.filter(r => !r.planned), by = k => sim.rows.filter(r => r.state === k), cnt = g => ALL.filter(o => o.grade === g).length;
  const cost = r => r.cost === null ? '입력 필요' : n('cost:' + r.id, eok(r.cost)), table = (heads, rows, none = '') => rows.length ? `<table><thead><tr>${heads.map(h => `<th${h.startsWith('#') ? ' class="num"' : ''}>${h.replace('#', '')}</th>`).join('')}</tr></thead><tbody>${rows.map(c => `<tr>${c.map((v, i) => `<td${heads[i].startsWith('#') ? ' class="num"' : ''}>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>` : none ? `<p>${none}</p>` : '';
  const kv = rows => `<table class="kv"><tbody>${rows.map(([t, v]) => `<tr><th>${t}</th><td>${v}</td></tr>`).join('')}</tbody></table>`, names = a => a.map(r => esc(r.id)).join(', '), ids = o => esc(Object.values(o.sig).join(', ')) || '확인된 신호 없음';
  const wear = o => o.sc.ok ? ['', '상태양호', '노후진행', '노후추정'][o.sc.grade] : '산출 보류', edited = sim.queue.filter(r => r.costFrom === '직접 입력'), notes = sim.rows.filter(r => input.note[r.id]), works = inn.some(r => r.work), one = (a, f) => new Set(a.map(f)).size === 1 ? f(a[0]) : '', sameF = one(inn, PLAN.follow), sameS = one(inn, r => PLAN.SURVEY[r.survey]), sameG = one(inn, r => GRADES[r.o.grade].name);
  const body = [
    `<p>제주 구좌·성산 지역의 노후 상수관로를 대상으로 정비 필요성 평가 결과와 가용 예산을 검토하여, 우선 정비할 관로와 예상 사업비를 정리하였다.${demo ? ' 관로 자료와 정비 필요 여부는 시연을 위한 가상 자료이다.' : ''}</p>
     ${kv([['검토 대상', `전체 관로 ${n('total', ALL.length)}개소, ${n('totalKm', km(ALL.reduce((t, o) => t + (o.len || 0), 0)))}km`], ['정비계획 후보', `${demo ? '정비가 필요하다고 가정한' : '현장조사로 정비 필요가 확인된'} 관로 ${n('cand', s.cand)}개소`], ['가용 예산', won('budget', s.budget)], ['정비계획 반영', `${n('n', s.n)}개소, ${n('km', km(s.m))}km, 예상 사업비 ${won('spend', s.spend)}`], ['자료 기준일', esc(DATA.asOf ?? '-')], ...(regionNow ? [['지역 현황(실제 통계)', `${regionNow[0]} 유수율 ${regionNow[1]}%, 제주 전체 ${JEJU.revenue.jeju}%, 전국 ${JEJU.revenue.nation}%(${regionNow[2]}년)`]] : [])])}`,
    `<p>자료를 이용한 간접평가 결과이며, 실제 결함이나 교체 필요성이 확정된 것은 아니다.</p>${table(['평가 결과', '#관로(개소)', '평가 조건', '권장 조치'], ORDER.map(g => [GRADES[g].name, n('grade:' + g, cnt(g)), GRADES[g].rule, PLAN.ACTIONS[g]]))}`,
    (sameG || sameS ? `<p>${[sameG && `평가 결과는 모두 ‘${sameG}’`, sameS && `조사 상태는 모두 ‘${sameS}’`].filter(Boolean).join('이며, ')}이다.</p>` : '') + table(['#우선순위', '관로', '위치', ...(sameG ? [] : ['평가 결과']), ...(sameS ? [] : ['조사 상태']), ...(works ? ['정비 구분'] : []), '#연장(m)', '#비용(억 원)'], inn.map(r => [r.base + (r.must ? ' (필수)' : ''), esc(r.id), `${esc(r.o.block)}블록 ${esc(r.o.loc)}`, ...(sameG ? [] : [GRADES[r.o.grade].short]), ...(sameS ? [] : [PLAN.SURVEY[r.survey]]), ...(works ? [PLAN.WORK[r.work]] : []), r.o.len || '없음', cost(r)]), '가용 예산 안에서 반영할 수 있는 관로가 없다.'),
    `<p>기존 정비 우선순위(평가 등급, 누수·파손 횟수, 노후도, 관경, 수용가 순)에 따라 예산을 배정하였다. ${s.must ? '필수로 지정한 관로를 먼저 배정하였으며, ' : ''}예산이 부족한 순위에서 선정을 멈추고 낮은 순위로 건너뛰지 않았다.${sameF ? ` 후속 조치는 모든 대상에 공통으로 ‘${esc(sameF)}’이다.` : ''}</p>${table(['관로', '확인된 신호', '노후도', '관경·수용가', ...(sameF ? [] : ['후속 조치'])], inn.map(r => [esc(r.id), ids(r.o), wear(r.o), `${r.o.dia}mm, ${r.o.homes?.toLocaleString('ko-KR') ?? '-'}가구`, ...(sameF ? [] : [esc(PLAN.follow(r))])]), '정비계획에 반영된 관로가 없어 선정 근거를 제시하지 않는다.')}${notes.length ? `<h4>담당자 검토 의견</h4>${table(['관로', '의견'], notes.map(r => [esc(r.id), esc(input.note[r.id])]))}` : ''}`,
    `${kv([['가용 예산', won('budget', s.budget)], ['예상 투입 사업비', won('spend', s.spend)], ['잔여 예산', won('left', s.left)], ['우선정비 후보 반영률', s.rate === null ? '후보 없음' : `${n('rate', s.rate.toFixed(1))}%(후보 ${n('cand', s.cand)}개소 중 ${n('n', s.n)}개소). 유수율 개선율이나 누수 감소율이 아님`], ['후보 전체 예상 사업비', won('need', s.need) + (s.needMissing ? `(비용이 없는 ${s.needMissing}개소 제외)` : '')], ['추가 필요 예산', s.needMissing ? `산정 불가(비용이 없는 후보 ${s.needMissing}개소)` : won('more', s.more)]])}
     ${s.cand ? `<p>${esc(plain(PLAN.guide(sim)))}</p>` : ''}${s.mustShort ? `<p><b>필수 정비 예산 부족:</b> 필수 후보를 모두 반영하려면 ${eok(s.mustShort)}억 원이 더 필요하다.</p>` : ''}`,
    e.ok ? `${kv([['초기 예상 정비 비용', won('capex', e.capex) + (has(input.econ.capex) ? '(직접 입력)' : '')], ['연간 예상 경제적 편익', `${eok(e.benefit)}억 원(${input.econ.mode === 'rate' ? `초기 비용의 ${input.econ.rate}%로 가정, 제주 동지역(서부) 사업의 발표 비율` : '담당자 입력'})`], ['연간 추가 유지관리비', `${eok(input.econ.om)}억 원`], ['분석 기간, 할인율', `${input.econ.years}년, ${input.econ.disc}%`], ['총편익 현재가치', won('pvb', e.pvb)], ['총비용 현재가치', won('pvc', e.pvc)], ['비용편익비(B/C)', n('bc', PLAN.bcText(e))], ['순현재가치(NPV)', won('npv', e.npv)], ['단순 사업비 회수기간', PLAN.payText(e)], ['손익분기 연간 필요 편익', won('breakeven', e.breakeven)]])}<p>검토 결과: ${PLAN.verdict(e)}. 경제성은 정비 필요성과 별개의 지표이며, 이를 이유로 정비 후보를 제외하지 않았다.</p>`
      : e.why === 'empty' ? '<p>경제성 분석: 미실시. 정비계획에 반영된 관로가 없어 분석할 사업비가 없다.</p>' : `<p>경제성 분석: 미실시. 연간 편익 자료가 없어 비용편익비, 순현재가치, 회수기간은 산정하지 않았으며 자료 보완이 필요하다.</p>${kv([['초기 예상 정비 비용', won('capex', e.capex)], ['분석 기간, 할인율', `${input.econ.years}년, ${input.econ.disc}%`], ['손익분기 연간 필요 편익', `${won('breakeven', e.breakeven)}. B/C가 1이 되는 연간 편익`]])}`,
    `<p>정비계획 후보 가운데 이번 예산에 반영하지 못한 관로는 ${n('unmet', s.unmet)}개소, ${n('unmetKm', km(s.unmetM))}km이다.</p>${table(['#우선순위', '관로', '#비용(억 원)', '미반영 사유', '향후 조치'], out.map(r => [r.base, esc(r.id), cost(r), esc(PLAN.reason(r, sim)), esc(PLAN.follow(r))]))}
     ${table(['구분', '#관로(개소)', '향후 조치', '대상'], [['추가 현장조사', by('survey').length, '현장조사 또는 누수탐사 후 반영 여부 검토', by('survey')], ['자료 보완', by('data').length, '결측 자료 확보 후 재평가', by('data')], ['정기점검', by('watch').length, '정기점검 및 상태 추적', by('watch')]].map(([a, b, c, d]) => [a, b, c, `${names(d.slice(0, 5))}${d.length > 5 ? ` 외 ${d.length - 5}개소` : ''}` || '-']))}`,
    `<p>${esc(plain(op.now))}</p><p>${esc(plain(op.because))}</p><p>${esc(plain(op.next))}</p>${e.ok ? `<p>경제성은 B/C ${PLAN.bcText(e)}로, ${PLAN.verdict(e)}로 검토되었다.</p>` : ''}`,
    `<ul>${ASSUMED.size ? '<li>관로 자료는 시연용 샘플이며, 노후도 점수에는 수질·토양·매설깊이 등 가상 값이 들어 있다.</li>' : ''}${demo && s.cand ? `<li>정비계획 후보 ${s.cand}개소는 정비가 필요하다고 가정한 것이며 실제 현장조사 결과가 아니다.</li>` : ''}<li>정비 비용: ${input.mode === 'data' ? `자료의 예상 공사비를 쓰고, 없으면 연장(km) × ${eok(input.unit)}억 원으로 계산` : `연장(km) × ${eok(input.unit)}억 원으로 계산`}. 설계 내역이나 확정 예산이 아니다.</li>${edited.length ? `<li>비용을 직접 입력한 후보 ${edited.length}개소: ${names(edited)}</li>` : ''}<li>연장과 비용이 모두 없는 관로는 비용을 만들지 않고 입력이 필요한 것으로 표시한다.</li>${e.ok ? '<li>초기 비용은 분석 시작 시점에, 편익과 유지관리비는 매년 말에 발생하는 것으로 가정하였다.</li>' : ''}<li>이 보고서는 의사결정 지원 자료이며 실제 현장조사, 전문가 검토, 최종 사업승인을 대체하지 않는다.</li></ul>`,
    `<ul><li>관로 제원과 이력: 대시보드 관로 자료(기준일 ${esc(DATA.asOf ?? '-')})</li><li>평가 등급과 우선순위: 대시보드 정비 필요성 평가 규칙</li><li>노후도: 환경부 「상수관로 정밀조사 매뉴얼」(2020.06) 간접평가</li><li>km당 정비 비용: ${input.unit === REAL_UNIT ? '제주 신규 4개 사업의 총사업비 ÷ 연장' : input.unit === PLAN.defaults().unit ? '시뮬레이션 기본값(가상). 공식 단가가 아님' : '담당자 입력'}</li>${e.ok ? '<li>경제성: B/C = 총편익 현재가치 ÷ 총비용 현재가치, NPV = 총편익 현재가치 - 총비용 현재가치, 회수기간 = 초기 비용 ÷ 연간 순편익</li>' : ''}${JEJU ? `<li>지역 현황: ${[...new Set([...(regionNow ? [JEJU.regions.src] : []), JEJU.revenue.src, JEJU.revenue.nationSrc, ...(input.unit === REAL_UNIT ? [JEJU.unitCase.src] : []), ...(e.ok && input.econ.mode === 'rate' ? [JEJU.benefitCase.src] : [])])].map(k => esc(JEJU.sources[k][0])).join('; ')}</li>` : ''}</ul>`];
  return `<header><p>${demo ? '초안 · 가상 시나리오' : '초안'}</p><h2>제주 노후 상수관망 정비계획 검토보고서</h2><p>작성일 ${new Date().toLocaleDateString('ko-KR')} · 가용 예산 ${short(s.budget)}억 원 기준</p></header>${REPORT_PARTS.map((t, i) => `<section data-sec="${i + 1}"><h3>${i + 1}. ${t}</h3>${body[i]}</section>`).join('')}`;
}

// 문서를 다시 읽어 숫자를 검산 값과 하나씩 맞춰 본다. 직접 고친 뒤에도 같은 방식으로 확인한다
function repCheck() {
  const { input } = report, a = PLAN.audit(ALL, input), { eok, km } = PLAN, el = document.createElement('div'), z = v => v === null ? null : eok(v); el.innerHTML = report.html;
  const want = { total: ALL.length, totalKm: km(ALL.reduce((t, o) => t + (o.len || 0), 0)), cand: a.cand, budget: eok(input.budget), n: a.planned.length, km: km(a.m), spend: eok(a.spend), left: eok(a.left), need: eok(a.need), more: eok(a.more), unmet: a.unmet, unmetKm: km(a.unmetM), rate: a.rate?.toFixed(1), capex: eok(a.capex), pvc: z(a.pvc), pvb: z(a.pvb), npv: z(a.npv), breakeven: z(a.breakeven) };
  const ok = s => { const k = s.dataset.num, t = s.textContent.trim(), i = k.indexOf(':'), id = k.slice(i + 1); if (k === 'bc') return a.bc !== null && Math.abs(+t - a.bc) <= .00501;
    return t === String(i < 0 ? want[k] : k.startsWith('cost') ? eok(a.cost[id]) : ALL.filter(o => o.grade === id).length); };
  const nums = [...el.querySelectorAll('[data-num]')], hit = nums.filter(ok).length;
  const sections = REPORT_PARTS.filter((t, i) => { const x = el.querySelector(`[data-sec="${i + 1}"]`); return x?.querySelector('h3')?.textContent.trim() === `${i + 1}. ${t}` && x.textContent.trim().length > t.length + 15 && !/undefined|NaN|null/.test(x.textContent); }).length;
  Object.assign(report, { hit, total: nums.length, sections, need: REPORT_PARTS.length }); repSave();
}
function makeReport(input, key, mode) { const i = structuredClone(input); repEdit = false; report = { key, input: i, html: reportHtml(i, mode), edited: false }; repCheck(); }

let repEdit = false;
const repNote = () => { const s = reportState(planKey()), r = report, off = r.total - r.hit, miss = r.need - r.sections;
  return s.stale ? '<p class="pwarn bad rnote">보고서를 만든 뒤 조건이 바뀌었습니다. 아래는 이전 조건의 내용입니다. <button class="link small" data-preport>현재 조건으로 다시 생성</button></p>'
    : off || miss ? `<p class="pwarn bad rnote">${[off && `계산 결과와 다른 숫자가 ${off}개 있습니다`, miss && `바뀌거나 빠진 필수 항목이 ${miss}개 있습니다`].filter(Boolean).join('. ')}. 제출하기 전에 확인하세요.</p>` : ''; };
const repTools = () => `<div class="rtool"><button class="btn${repEdit ? ' pri' : ''}" data-redit aria-pressed="${repEdit}">${repEdit ? '수정 마치기' : '내용 수정'}</button><button class="btn" data-rcopy>보고서 복사</button><button class="btn" data-preport>현재 조건으로 다시 생성</button><button class="btn${repEdit ? '' : ' pri'}" data-print>인쇄·PDF 저장</button></div>`;
function reportPage() {
  repEdit = false;
  if (!report) return head('사업 검토보고서', '아직 만든 보고서가 없습니다.') + '<div class="card empty"><b>보고서를 먼저 만들어 주세요</b><p>정비계획 시뮬레이션의 현재 조건으로 초안을 만듭니다.</p><button class="btn pri" data-preport>현재 조건으로 생성</button></div>';
  return head('사업 검토보고서', '<a class="link" href="#/plan">← 정비계획 시뮬레이션</a>', `<div id="r-tool">${repTools()}</div>`) + `<div id="r-note">${repNote()}</div><p class="vh" id="r-say" role="status"></p><article class="rep" id="rep">${report.html}</article>
    <details class="card pfold rcheck"><summary><b>계산 검증 결과</b><span>예산, 우선순위, 경제성, 보고서 수치 확인</span></summary><div class="pfb" id="r-check">${repChecks()}</div></details>`;
}
const repChecks = () => `<ul class="pck">${planChecks().map(([t, v, ok]) => `<li><div><b>${t}</b><span>${v}</span></div><em class="${ok ? 'yes' : ok === false ? 'no' : ''}">${ok === undefined ? '해당 없음' : ok === null ? '미검증' : ok ? '충족' : '미충족'}</em></li>`).join('')}</ul>`;
const repDraw = () => { $('#r-tool').innerHTML = repTools(); $('#r-note').innerHTML = repNote(); $('#r-check').innerHTML = repChecks(); };
const repKeep = () => { const el = $('#rep'); if (!el || !repEdit || el.innerHTML === report.html) return; report.html = el.innerHTML; report.edited = true; repCheck(); };
document.addEventListener('input', e => { if (e.target.closest?.('#rep')) repKeep(); });
document.addEventListener('paste', e => { if (e.target.closest?.('#rep')) { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); } }); // 다른 문서의 서식은 빼고 글자만 붙인다
document.addEventListener('click', e => {
  const b = s => e.target.closest?.(s);
  if (b('[data-print]')) { document.title = '제주 노후 상수관망 정비계획 검토보고서'; print(); }
  else if (b('[data-redit]')) { repKeep(); repEdit = !repEdit; const el = $('#rep'); el.contentEditable = repEdit; el.spellcheck = false; repDraw(); repEdit ? el.focus({ preventScroll: true }) : $('[data-redit]').focus({ preventScroll: true }); }
  else if (b('[data-rcopy]')) { const g = getSelection(), a = document.createRange(); a.selectNodeContents($('#rep')); g.removeAllRanges(); g.addRange(a); let ok = false; try { ok = document.execCommand('copy'); } catch {} // 보안 연결이 아닌 사내망에서도 되는 방식
    if (ok) g.removeAllRanges(); const x = $('[data-rcopy]'), t = ok ? '복사했습니다' : '선택했습니다. Ctrl+C를 누르세요'; x.textContent = $('#r-say').textContent = t; setTimeout(() => { if (x.isConnected) x.textContent = '보고서 복사'; }, 2500); }
});

export { makeReport, reportState, reportPage };
