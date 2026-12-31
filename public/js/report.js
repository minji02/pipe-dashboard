import { PLAN } from '/shared/plan.js';
import { GRADES, ORDER, has } from '/shared/rules.js';
import { esc } from './util.js';
import { DATA, ALL, ASSUMED } from './data.js';
import { head } from './parts.js';
import { JEJU, REAL_UNIT, REAL_RATE } from './jeju.js';
import { planKey } from './plan.js';

/* ── 사업 검토보고서: 계산 결과로 채우는 서식. 외부 AI나 통신을 쓰지 않는다 ── */
const REPORT_PARTS = ['사업 개요', '관망 평가 현황', '우선 정비계획 반영 대상 목록', '정비 대상 선정 근거', '예상 사업비 및 예산 활용계획', '경제성 분석 결과', '미정비 관망 및 향후 조치계획', '종합 검토 의견', '가상 데이터 및 분석 조건', '분석 근거와 데이터 출처'];
let report = null; // { key, html, hit, total, sections, misses }
const reportState = key => !report ? { ok: false, stale: false } : report.key !== key ? { ok: false, stale: true } : { ok: true, ...report };

function reportHtml(input) {
  const { eok, km } = PLAN, sim = PLAN.simulate(ALL, input), e = PLAN.projectEcon(sim, input), s = sim.sum, n = (k, v) => `<span data-num="${esc(k)}">${v}</span>`, won = (k, v) => `${n(k, eok(v))}억 원`;
  const inn = sim.queue.filter(r => r.planned), out = sim.queue.filter(r => !r.planned), by = k => sim.rows.filter(r => r.state === k), cnt = g => ALL.filter(o => o.grade === g).length, virt = sim.queue.filter(r => r.survey === 'sim').length;
  const cost = r => r.cost === null ? '입력 필요' : n('cost:' + r.id, eok(r.cost)), table = (heads, rows, none) => rows.length ? `<table><thead><tr>${heads.map(h => `<th${h.startsWith('#') ? ' class="num"' : ''}>${h.replace('#', '')}</th>`).join('')}</tr></thead><tbody>${rows.map(c => `<tr>${c.map((v, i) => `<td${heads[i].startsWith('#') ? ' class="num"' : ''}>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>` : none ? `<p>${none}</p>` : '';
  const kv = rows => `<table class="kv"><tbody>${rows.map(([t, v]) => `<tr><th>${t}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
  const survey = by('survey'), first = survey.filter(r => r.o.grade === 'p'), stop = sim.stop, m = input.econ.mode, names = a => a.map(r => esc(r.id)).join(', ');
  const src = m === 'rate' ? `${input.econ.rate === REAL_RATE ? '제주 동지역(서부) 사업의 발표 편익 비율' : '가상 시나리오'}(초기 비용의 연 ${input.econ.rate}%)` : m === 'pipes' ? '관로별로 입력한 가상 편익의 합' : '담당자가 입력한 사업 전체 가상 편익';
  const edited = sim.queue.filter(r => r.costFrom === '직접 입력');
  const body = [
    `<p>제주시 모의 지방상수도 현대화사업의 노후 상수관로를 대상으로, 정비 필요성 평가 결과와 가용 예산을 견주어 먼저 정비를 검토할 관로와 예상 비용을 정리한 초안이다.</p>
     ${kv([['검토 대상', `전체 관로 ${n('total', ALL.length)}개, ${n('totalKm', km(ALL.reduce((t, o) => t + (o.len || 0), 0)))}km`], ['정비 후보', `정비 필요가 확인된 관로 ${n('cand', s.cand)}개${virt ? ` (이 가운데 ${virt}개는 가상 확인)` : ''}`], ['가용 예산', won('budget', s.budget)], ['검토 결과', `${n('n', s.n)}개, ${n('km', km(s.m))}km를 정비계획 반영 대상으로 검토. 예상 투입 사업비 ${won('spend', s.spend)}`], ['자료 기준일', esc(DATA.asOf ?? '-')], ...(JEJU ? [['제주 실제 현황(참고)', `유수율 ${JEJU.revenue.jeju}%(${JEJU.revenue.year}년, 전국 ${JEJU.revenue.nation}%), 노후관 ${JEJU.old.length.toLocaleString('ko-KR')}km(${JEJU.old.rate}%). 샘플 관로와는 별개인 제주 전체 공개 수치`]] : [])])}`,
    `<p>간접평가 결과이며 실제 결함이나 교체 필요성이 확정된 것은 아니다.</p>${table(['평가 결과', '#관로 수', '평가 조건', '권장 조치'], ORDER.map(g => [GRADES[g].name, n('grade:' + g, cnt(g)), GRADES[g].rule, PLAN.ACTIONS[g]]), '')}`,
    table(['#순위', '관로', '위치', '평가 결과', '조사 상태', '정비 방법', '#연장(m)', '#비용(억 원)', '#누적(억 원)'], inn.map(r => [r.rank + (r.must ? ' (필수)' : ''), esc(r.id), `${esc(r.o.block)}블록 ${esc(r.o.loc)}`, GRADES[r.o.grade].short, PLAN.SURVEY[r.survey], PLAN.WORK[r.work], r.o.len || '없음', cost(r), n('cum:' + r.id, eok(r.cum))]), '가용 예산 안에서 반영할 수 있는 관로가 없다.'),
    `<p>기존 정비 우선순위(평가 결과, 사고 건수, 노후도, 공급 영향, 연식 순)를 그대로 따랐다. 필수로 지정한 관로가 있으면 먼저 배정하고, 예산이 모자라는 순위에서 멈추며 아래 순위로 건너뛰지 않았다.</p>${inn.length ? `<ol class="why">${inn.map(r => `<li>${esc(PLAN.opinion(r, sim, null).replace(' 편익 자료가 없어 경제성은 산정하지 못했다.', ''))} <b>후속 업무:</b> ${esc(PLAN.follow(r))}.</li>`).join('')}</ol>` : '<p>정비계획에 반영된 관로가 없어 선정 근거가 없다.</p>'}`,
    `${kv([['가용 예산', won('budget', s.budget)], ['예상 투입 사업비', won('spend', s.spend)], ['잔여 예산', won('left', s.left)], ['우선정비 대상 충족률', s.rate === null ? '후보 없음' : `${n('rate', s.rate.toFixed(1))}% (후보 ${n('cand', s.cand)}개 중 ${n('n', s.n)}개)`], ['전체 정비 필요 물량의 예상 사업비', won('need', s.need) + (s.needMissing ? ` (비용이 없는 ${s.needMissing}개 제외)` : '')], ['추가 필요 예산', won('more', s.more)], ['예산 초과', s.over ? `${eok(s.over)}억 원 초과` : '없음']])}
     ${stop ? `<p>${stop.hold === 'cost' ? `다음 순위 ${esc(stop.id)}는 예상 정비 비용이 없어 배분을 멈추었다. 비용을 정한 뒤 다시 검토해야 한다.` : `다음 순위 ${esc(stop.id)}를 정비하려면 ${eok(stop.short)}억 원이 더 필요하다.`}</p>` : ''}${s.mustShort ? `<p><b>경고:</b> 필수로 지정한 관로를 모두 정비하려면 예산이 ${eok(s.mustShort)}억 원 부족하다.</p>` : ''}`,
    `${kv([['초기 정비 비용', has(e.capex) && e.capex > 0 ? won('capex', e.capex) + (has(input.econ.capex) ? ' (직접 입력)' : '') : '없음'], ['연간 예상 편익', has(e.benefit) ? `${eok(e.benefit)}억 원, ${src}` : '미입력'], ['연간 추가 유지관리비', `${eok(input.econ.om)}억 원`], ['분석 기간과 할인율', `${input.econ.years}년, ${input.econ.disc}%`], ['총비용 현재가치', has(e.pvc) ? won('pvc', e.pvc) : '산정 불가'], ['총편익 현재가치', e.ok ? won('pvb', e.pvb) : '산정 불가'], ['비용편익비(B/C)', e.ok ? n('bc', PLAN.bcText(e)) : '산정 불가'], ['순현재가치(NPV)', e.ok ? won('npv', e.npv) : '산정 불가'], ['단순 사업비 회수기간', PLAN.payText(e)], ['손익분기 연간 필요 편익', e.breakeven === null ? '산정 불가' : won('breakeven', e.breakeven)]])}
     ${table(['관로', '#비용(억 원)', '#연간 편익(억 원)', '#B/C', '#NPV(억 원)', '회수기간'], inn.filter(r => has(input.pben[r.id])).map(r => { const x = PLAN.pipeEcon(r, sim, input); return [esc(r.id), cost(r), eok(x.benefit), PLAN.bcText(x), eok(x.npv), PLAN.payText(x)]; }), '')}
     <p>판정: ${PLAN.verdict(e)}. 경제성은 정비 필요성 판단을 대신하지 않는 보조 지표이며, 이를 이유로 정비 후보를 제외하지 않았다.</p>`,
    `<p>정비 필요가 확인되었으나 이번 예산에 반영하지 못한 관로는 ${n('unmet', s.unmet)}개, ${n('unmetKm', km(s.unmetM))}km이다.</p>${out.length ? table(['#순위', '관로', '평가 결과', '#비용(억 원)', '미선정 근거', '향후 조치'], out.map(r => [r.rank, esc(r.id), GRADES[r.o.grade].short, cost(r), esc(PLAN.reason(r, sim)), esc(PLAN.follow(r))]), '') : ''}
     ${table(['조치 구분', '#관로 수', '향후 조치'], [['추가조사', survey.length, `현장조사 또는 누수탐사 후 반영 여부 검토${first.length ? `. 우선 현장확인 후보 ${first.length}개를 먼저 조사: ${names(first)}` : ''}`], ['자료 보완', by('data').length, '결측 자료 확보 후 재평가'], ['정기점검', by('watch').length, '정기점검 및 상태 추적']], '')}`,
    `<p>${inn.length ? `정비 필요가 확인된 후보 ${s.cand}개 가운데 우선순위가 높은 ${s.n}개(${names(inn.slice(0, 5))}${inn.length > 5 ? ' 등' : ''})를 예상 사업비 ${eok(s.spend)}억 원으로 정비계획에 우선 반영하는 방안을 검토할 것을 권고한다.` : `현재 조건에서는 정비계획에 반영할 관로가 없다. ${s.cand ? '예산 또는 비용 조건을 다시 검토해야 한다.' : '현장조사로 정비 필요 여부를 먼저 확인해야 한다.'}`}</p>
     ${s.more ? `<p>후보 전체를 정비하려면 ${eok(s.more)}억 원이 추가로 필요하므로, 남은 ${s.unmet}개는 추가 예산 확보 또는 다음 연도 계획에서 재검토한다.</p>` : ''}${survey.length ? `<p>추가조사가 필요한 ${survey.length}개는 조사 결과에 따라 후보에 더해질 수 있어, 사업 물량과 비용이 늘어날 수 있다.</p>` : ''}
     <p>${e.ok ? `경제성은 B/C ${PLAN.bcText(e)}로 ${e.pass ? '해당 가정에서 경제적 타당성을 확보할 수 있다' : '해당 가정에서 추가 검토가 필요하다'}. 편익이 가상 값이므로 실제 편익 자료로 다시 분석해야 한다.` : e.why === 'empty' ? '반영 대상이 없어 경제성은 분석하지 않았다.' : `편익 자료가 없어 경제성은 판단하지 않았다. B/C가 1이 되려면 연간 ${eok(e.breakeven)}억 원 이상의 편익이 필요하다.`}</p>${virt ? `<p>후보 ${virt}개는 현장조사 결과가 아니라 가상으로 정비 필요를 가정한 것이다. 사업을 확정하기 전에 실제 현장조사로 확인해야 한다.</p>` : ''}`,
    `<ul><li>가용 예산, 관로별 정비 비용, 편익은 모두 시뮬레이션용 가정이며 실제 설계 내역이나 확정 예산이 아니다.</li><li>비용 기준: ${input.mode === 'data' ? '샘플 자료의 예상 공사비(가정). 값이 없는 관로만 연장 × 단가로 계산' : '관로 연장(km) × km당 단가'}. km당 단가 ${eok(input.unit)}억 원(${input.unit === REAL_UNIT ? '제주 신규 4개 사업의 총사업비 ÷ 연장. 누수탐사 등이 포함됐을 수 있음' : '가정'})</li>${edited.length ? `<li>비용을 직접 고친 후보 ${edited.length}개: ${names(edited)}</li>` : ''}<li>연장이 없는 관로는 비용을 만들지 않고 입력을 요청한다.</li><li>초기 비용은 분석 시작 시점, 편익과 유지관리비는 매년 말에 발생하는 것으로 단순화했다.</li><li>금액은 억 원 단위로 반올림해 표시했으므로 합계와 조금 다를 수 있다.</li>${ASSUMED.size ? '<li>관로 자료는 데모용 샘플이며, 노후도 점수에는 수질·토양·매설깊이 등 가상 값이 들어 있다.</li>' : ''}<li>이 보고서는 의사결정을 돕는 초안이며 실제 현장조사, 전문가 검토, 최종 사업승인을 대신하지 않는다.</li></ul>`,
    `<ul><li>관로 제원과 이력: 대시보드 관로 자료(기준일 ${esc(DATA.asOf ?? '-')})</li><li>정비 필요성 평가와 우선순위: 대시보드 평가 규칙. 반복 사고 또는 서로 다른 영역의 신호 2개 이상이면 우선 현장확인 후보</li><li>노후도: 환경부 「상수관로 정밀조사 매뉴얼」(2020.06) 간접평가</li><li>km당 단가 초기값 6.68억 원, 할인율 4.5%, 분석 기간 20년: 개발 요청서에서 정한 시뮬레이션 기본값. 공식 단가가 아님</li><li>경제성 산식: B/C = 총편익 현재가치 ÷ 총비용 현재가치, NPV = 총편익 현재가치 - 총비용 현재가치, 회수기간 = 초기 비용 ÷ 연간 순편익</li>${JEJU ? `<li>제주 실제 현황: ${[...new Set([JEJU.revenue.src, JEJU.revenue.nationSrc, JEJU.old.src, ...(m === 'rate' && input.econ.rate === REAL_RATE ? [JEJU.benefitCase.src] : [])])].map(k => esc(JEJU.sources[k][0])).join('; ')}</li>` : ''}</ul>`];
  return `<article class="rep"><header><p>초안</p><h2>노후 상수관로 정비 사업 검토보고서</h2><p>작성일 ${new Date().toLocaleDateString('ko-KR')} · 자료 기준일 ${esc(DATA.asOf ?? '-')} · 가상 조건에 따른 시뮬레이션 결과</p></header>${REPORT_PARTS.map((t, i) => `<section data-sec="${i + 1}"><h3>${i + 1}. ${t}</h3>${body[i]}</section>`).join('')}</article>`;
}

function makeReport(input, key) { // 만든 문서를 다시 읽어 숫자를 검산 값과 하나씩 맞춰 본다
  const html = reportHtml(input), a = PLAN.audit(ALL, input), { eok, km } = PLAN, el = document.createElement('div'); el.innerHTML = html;
  const want = { total: ALL.length, totalKm: km(ALL.reduce((t, o) => t + (o.len || 0), 0)), cand: a.cand, budget: eok(input.budget), n: a.planned.length, km: km(a.m), spend: eok(a.spend), left: eok(a.left), need: eok(a.need), more: eok(a.more), unmet: a.unmet, unmetKm: km(a.unmetM), rate: a.rate?.toFixed(1), capex: eok(a.capex),
    pvc: a.pvc === null ? null : eok(a.pvc), pvb: a.pvb === null ? null : eok(a.pvb), npv: a.npv === null ? null : eok(a.npv), breakeven: a.breakeven === null ? null : eok(a.breakeven) };
  const ok = s => { const k = s.dataset.num, t = s.textContent; if (k === 'bc') return a.bc !== null && Math.abs(+t - a.bc) <= .00501; const [kind, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
    return t === String(kind === 'cost' ? eok(a.cost[id]) : kind === 'cum' ? eok(a.cum[id]) : kind === 'grade' ? ALL.filter(o => o.grade === id).length : want[k]); };
  const nums = [...el.querySelectorAll('[data-num]')], bad = nums.filter(s => !ok(s));
  const sections = REPORT_PARTS.filter((t, i) => { const x = el.querySelector(`[data-sec="${i + 1}"]`); return x?.querySelector('h3').textContent === `${i + 1}. ${t}` && x.textContent.length > t.length + 15 && !/undefined|NaN|null/.test(x.textContent); }).length;
  report = { key, html, hit: nums.length - bad.length, total: nums.length, sections, need: REPORT_PARTS.length, misses: bad.map(s => s.dataset.num) };
}
function reportPage() {
  if (!report) return head('사업 검토보고서', '아직 만든 보고서가 없습니다.') + '<div class="card empty"><b>보고서를 먼저 만들어 주세요</b><p>정비계획 시뮬레이션에서 정한 조건으로 초안을 만듭니다.</p><button class="btn pri" data-preport>지금 조건으로 만들기</button></div>';
  const s = reportState(planKey()), r = report, good = r.hit === r.total && r.sections === r.need;
  return head('사업 검토보고서', `<a class="link" href="#/plan">← 시뮬레이션으로 돌아가기</a>`, `<button class="btn pri" data-print>인쇄·PDF 저장</button>`) +
    (s.stale ? '<p class="pwarn bad rnote">보고서를 만든 뒤 조건이 바뀌었습니다. 아래 내용은 이전 조건의 결과입니다. <button class="link small" data-preport>지금 조건으로 다시 만들기</button></p>'
      : `<p class="pwarn rnote${good ? '' : ' bad'}">${good ? `보고서 숫자 ${r.total}개가 검산 값과 모두 같고, 필수 항목 ${r.need}개가 모두 들어 있습니다.` : `검산과 다른 숫자 ${r.total - r.hit}개, 빠진 항목 ${r.need - r.sections}개가 있습니다. 제출하기 전에 확인하세요.`}</p>`) + r.html;
}
document.addEventListener('click', e => { if (e.target.closest?.('[data-print]')) print(); });

export { makeReport, reportState, reportPage };
