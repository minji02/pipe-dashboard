import { PLAN } from '/shared/plan.js';
import { has } from '/shared/rules.js';
import { $, esc, won } from './util.js';
import { DATA, GEO, ALL, ASSUMED } from './data.js';
import { badge, head, pipeHref } from './parts.js';
import { REAL_UNIT, REAL_RATE } from './jeju.js';
import { makeReport, reportState } from './report.js';

/* ── 정비계획 시뮬레이션 ── */
const PLAN_KEY = 'pipe-plan-v1', { EOK, eok, km } = PLAN;
// 담당자 입력은 이 브라우저에 저장한다. 처음 열면 샘플 자료에 한해 시연용 가정(우선 현장확인 후보 = 가상 정비 필요 확인)을 넣어 둔다
const demoSurvey = grades => Object.fromEntries(ALL.filter(o => grades.includes(o.grade)).map(o => [o.id, 'sim']));
const freshPlan = () => ({ ...PLAN.defaults(), survey: ASSUMED.size ? demoSurvey('p') : {} });
let planIn = (() => { try { const s = localStorage.getItem(PLAN_KEY); return s ? PLAN.clean(JSON.parse(s)) : freshPlan(); } catch { return freshPlan(); } })();
const planUi = { tab: 'in', block: '', open: '' };
const planCalc = () => { const sim = PLAN.simulate(ALL, planIn); return { sim, econ: PLAN.projectEcon(sim, planIn) }; };
const planKey = () => JSON.stringify([DATA.asOf, planIn]);
const planSave = () => { try { localStorage.setItem(PLAN_KEY, JSON.stringify(planIn)); } catch {} };

const pmark = s => `<i class="pm pm-${s}" aria-hidden="true"></i>`, ptag = s => `<span class="nw">${pmark(s)}${PLAN.STATES[s]}</span>`;
const eokIn = v => has(v) ? String(+(v / EOK).toFixed(4)) : '';
const pfield = (k, label, value, unit, extra = '') => `<label class="pf"><span>${label}</span><span class="pin"><input type="number" inputmode="decimal" min="0" step="any" data-pk="${k}" value="${value}" ${extra}><i>${unit}</i></span></label>`;
const pseg = (k, label, value, opts) => `<div class="pf"><span id="s-${k}">${label}</span><div class="seg" role="group" aria-labelledby="s-${k}">${opts.map(([v, t]) => `<button data-pk="${k}" data-pv="${v}" aria-pressed="${value === v}">${t}</button>`).join('')}</div></div>`;
const surveySel = r => `<select class="sel ps" data-pk="survey" data-id="${esc(r.id)}" aria-label="${esc(r.id)} 현장조사 상태">${Object.entries(PLAN.SURVEY).map(([k, t]) => `<option value="${k}"${r.survey === k ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
const costText = r => r.cost === null ? '<b class="red">입력 필요</b>' : `${eok(r.cost)}억`;

function planTop({ sim: { sum: s, rows, stop } }) {
  const w = s.budget ? s.spend / s.budget * 100 : 0, warn = [];
  if (s.mustShort) warn.push(['bad', `필수 관로를 모두 정비하려면 예산이 <b>${eok(s.mustShort)}억 원</b> 더 필요합니다.`]);
  if (s.mustWait.length) warn.push(['bad', `필수로 지정한 ${s.mustWait.map(esc).join(', ')} 관로는 정비 필요가 확인되지 않아 아직 후보가 아닙니다.`]);
  if (stop?.hold === 'budget') warn.push(['', `다음 순위 <b>${esc(stop.id)}</b>를 정비하기에 예산이 <b>${eok(stop.short)}억 원</b> 부족합니다. 아래 순위로 건너뛰지 않고 여기서 멈춥니다.`]);
  if (stop?.hold === 'cost') warn.push(['bad', `<b>${esc(stop.id)}</b>의 연장 정보가 없어 비용을 계산하지 않았습니다. 비용을 입력하면 배분을 이어갑니다. <button class="link small" data-popen="${esc(stop.id)}">비용 입력</button>`]);
  const v = rows.filter(r => r.survey === 'sim').length; if (v) warn.push(['', `후보 ${s.cand}개 중 <b>${v}개</b>는 현장조사 결과가 아니라 정비가 필요하다고 가정한 관로입니다. 목록의 현장조사 상태에서 바꿀 수 있습니다.`]);
  if (!s.cand) warn.push(['', '정비 필요가 확인된 관로가 없습니다. 목록에서 현장조사 상태를 입력하면 후보가 됩니다.']);
  return `<div class="pbar" role="img" aria-label="가용 예산 ${eok(s.budget)}억 원 중 ${eok(s.spend)}억 원 사용"><i style="width:${w}%"></i></div>
    <dl class="pkpi">${[['예상 투입 사업비', eok(s.spend), '억 원', 1], ['잔여 예산', eok(s.left), '억 원', 1], ['정비계획 반영', s.n, `개 / 후보 ${s.cand}개`], ['정비 예정 연장', km(s.m), 'km'], ['우선정비 대상 충족률', s.rate === null ? '-' : s.rate.toFixed(1), s.rate === null ? '' : '%']].map(([t, v, u, big]) => `<div${big ? ' class="big1"' : ''}><dt>${t}</dt><dd>${v}<small>${u}</small></dd></div>`).join('')}</dl>
    ${warn.map(([c, t]) => `<p class="pwarn ${c}">${t}</p>`).join('')}`;
}

const PSPOT = { A: [124, 196], B: [283, 178], C: [441, 92] }, PCOL = 9, PGAP = 14.5; // 블록 안 점 묶음의 왼쪽 위
function planMap({ sim }) {
  const order = Object.keys(PLAN.STATES), n = Object.fromEntries(order.map(k => [k, sim.rows.filter(r => r.state === k).length]));
  const zones = Object.keys(GEO?.blocks || {}).filter(b => PSPOT[b]).map(b => {
    const a = sim.rows.filter(r => r.o.block === b).sort((x, y) => order.indexOf(x.state) - order.indexOf(y.state) || x.base - y.base), [x, y] = PSPOT[b], g = GEO.blocks[b], on = planUi.block === b, inn = a.filter(r => r.planned).length;
    return `<g class="pz${on ? ' on' : planUi.block ? ' off' : ''}" role="button" tabindex="0" data-pzone="${b}" aria-pressed="${on}" aria-label="${b}블록, ${order.map(k => `${PLAN.STATES[k]} ${a.filter(r => r.state === k).length}개`).join(', ')}"><path d="${g.fill}" fill="#DCE9F1" stroke="#DCE9F1" stroke-width=".6"/><path class="edge" d="${g.edge}"/>
      <rect x="${x - 11}" y="${y - 27}" width="${PGAP * PCOL + 12}" height="${32 + Math.ceil(a.length / PCOL) * PGAP}" rx="6" fill="#fff"/><text x="${x - 3}" y="${y - 10}"><tspan class="t1">${b}블록</tspan><tspan dx="6">반영 ${inn}개</tspan></text>
      ${a.map((r, i) => `<circle class="pd pd-${r.state}" cx="${x + 2 + i % PCOL * PGAP}" cy="${y + 4 + Math.floor(i / PCOL) * PGAP}" r="5.3" data-popen="${esc(r.id)}" data-tip="${esc(r.id)}\n${PLAN.STATES[r.state]}${r.cost === null ? '' : `, ${eok(r.cost)}억 원`}"/>`).join('')}</g>`; });
  return `<div class="map"><svg viewBox="96 12 500 440" role="group" aria-label="블록별 정비계획 상태"><path d="${GEO?.land || ''}" fill="#DFE6EA"/>${zones.join('')}</svg></div>
    <div class="legend plg">${order.map(k => `<span>${pmark(k)}${PLAN.STATES[k]} <b>${n[k]}</b></span>`).join('')}</div>
    <p class="note mapnote"><span>점 하나가 관로 하나이며, 블록 안의 실제 위치는 아닙니다.</span>${planUi.block ? '<button class="link small" data-pzone="">전체 블록 보기</button>' : ''}</p>`;
}

// 관로 한 개의 종합 검토. 결과(planResult)와 담당자 입력(planInputs)을 나눠, 시뮬레이션 목록과 관로 상세가 같이 쓴다
function planResult(r, { sim, econ }, rows) { // rows: 앞에 둘 항목. 화면마다 이미 보이는 내용이 달라 골라 넣는다
  const e = PLAN.pipeEcon(r, sim, planIn), guess = e.ok && !has(planIn.pben[r.id]);
  const ec = e.ok ? `B/C ${PLAN.bcText(e)}, NPV ${eok(e.npv)}억 원, 회수기간 ${PLAN.payText(e)}${guess ? `<small>연간 편익을 비용의 ${planIn.econ.rate}%로 가정한 값입니다</small>` : ''}` : r.cost === null ? '비용이 없어 산정 불가' : `편익이 없어 산정 불가<small>B/C 1이 되려면 연 ${eok(e.breakeven)}억 원이 필요합니다</small>`;
  return `<p class="pop">${esc(PLAN.opinion(r, sim, econ))}</p>
    <dl class="pdl">${[...rows, ['예산 반영', `${ptag(r.state)}<small>${esc(PLAN.reason(r, sim))}</small>`], ['경제성', ec], ['후속 업무', esc(PLAN.follow(r))]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}
function planInputs(r) {
  const id = `data-id="${esc(r.id)}"`;
  return `<label class="pf"><span>정비 방법</span><select class="sel" data-pk="work" ${id}${r.confirmed ? '' : ' disabled'}>${r.confirmed ? Object.entries(PLAN.WORK).map(([k, t]) => `<option value="${k}"${r.work === k ? ' selected' : ''}>${t}</option>`).join('') : '<option>정비 필요 확인 후 선택</option>'}</select></label>
    <div>${pfield('cost', `예상 정비 비용(${esc(r.costFrom)})`, eokIn(r.cost), '억 원', id)}${has(planIn.cost[r.id]) ? `<button class="link small" data-preset="${esc(r.id)}">원래 값으로 되돌리기</button>` : ''}</div>
    ${pfield('pben', '연간 편익(가상, 선택)', eokIn(planIn.pben[r.id]), '억 원', `${id} placeholder="미입력"`)}`;
}
function planList(c) {
  const all = c.sim.rows.filter(r => !planUi.block || r.o.block === planUi.block), of = k => all.filter(r => r.state === k), a = of(planUi.tab).sort((x, y) => (x.rank ?? 1e9) - (y.rank ?? 1e9) || x.base - y.base), cand = ['in', 'next'].includes(planUi.tab);
  const bulk = !a.length ? '' : cand ? `<button class="link small" data-pbulk="none">이 ${a.length}개를 미확인으로 되돌리기</button>` : `<button class="link small" data-pbulk="sim">이 ${a.length}개를 가상 정비 필요 확인으로 바꾸기</button>`;
  return `<div class="tabs" role="group" aria-label="정비계획 상태별 보기">${Object.keys(PLAN.STATES).map(k => `<button data-ptab="${k}" aria-pressed="${planUi.tab === k}">${PLAN.STATES[k]}<b>${of(k).length}</b></button>`).join('')}</div>
    <div class="pbulk"><span class="mute small">${planUi.block ? `${planUi.block}블록, ` : ''}${cand ? '후보 순위순' : '기존 우선순위순'}. 관로를 누르면 검토 결과가 열립니다</span>${bulk}</div>
    <div class="scroll pscroll" tabindex="0" aria-label="관로 목록">${a.length ? `<table class="pt"><thead><tr><th class="num rk">순위</th><th>관로</th><th class="act">권장 조치</th><th>현장조사 상태</th><th class="num">예상 비용</th><th>필수</th></tr></thead><tbody>${a.map(r => { const on = planUi.open === r.id;
      return `<tr${on ? ' class="on"' : ''}><td class="num rk">${r.rank ?? r.base}</td><td><button class="pid" data-popen="${esc(r.id)}" aria-expanded="${on}">${esc(r.id)}</button><br>${badge(r.o)}</td><td class="act">${PLAN.ACTIONS[r.o.grade]}</td><td>${surveySel(r)}</td><td class="num nw">${costText(r)}${r.short ? `<small class="red">${eok(r.short)}억 부족</small>` : ''}</td><td><input type="checkbox" data-pk="must" data-id="${esc(r.id)}"${r.must ? ' checked' : ''} aria-label="${esc(r.id)} 필수 관로로 지정"></td></tr>${on ? `<tr class="px"><td colspan="6">${planResult(r, c, [['위치', `${esc(r.o.block)}블록 ${esc(r.o.loc)}`]])}<div class="pgrid">${planInputs(r)}</div><a class="link small" href="${pipeHref(r.o)}">관로 상세 보기</a></td></tr>` : ''}`; }).join('')}</tbody></table>` : '<p class="none">해당하는 관로가 없습니다</p>'}</div>`;
}

const pdl = rows => `<dl class="prow">${rows.map(([t, v, c = '']) => `<div${c ? ` class="${c}"` : ''}><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const planCost = ({ sim: { sum: s } }) => pdl([['가용 예산', `${eok(s.budget)}억 원`], ['예상 투입 사업비', `${eok(s.spend)}억 원`], ['잔여 예산', `${eok(s.left)}억 원`], ['전체 정비 필요 물량', `${eok(s.need)}억 원`, 'sep'], ['추가 필요 예산', `${eok(s.more)}억 원`, s.more ? 'hot' : ''], ['미정비 관로', `${s.unmet}개, ${km(s.unmetM)}km`], ['예산 초과', s.over ? `${eok(s.over)}억 원` : '없음']])
  + (s.needMissing || s.lenMissing ? `<p class="note">${[s.needMissing && `비용이 없는 후보 ${s.needMissing}개는 금액에서 빠져 있습니다`, s.lenMissing && `연장이 없는 후보 ${s.lenMissing}개는 km에서 빠져 있습니다`].filter(Boolean).join('. ')}.</p>` : '') + '<p class="note">설계 내역이 아닌 가상 정비 비용입니다.</p>';
function planEcon({ econ: e }) {
  const m = planIn.econ.mode, src = m === 'rate' ? `${planIn.econ.rate === REAL_RATE ? '제주 사례' : '가상 시나리오'}: 사업비의 연 ${planIn.econ.rate}%` : m === 'pipes' ? '관로별 입력 합산' : '사업 전체 금액 입력';
  return `<div class="pbc">${e.ok ? `<span class="n1">${PLAN.bcText(e)}</span>` : ''}<div><b>B/C</b><span>${PLAN.verdict(e)}</span></div></div>
    ${pdl([['순현재가치(NPV)', e.ok ? `${eok(e.npv)}억 원` : '산정 불가'], ['단순 회수기간', PLAN.payText(e)], ['손익분기 연간 편익', e.breakeven === null ? '-' : `${eok(e.breakeven)}억 원`], ['적용한 연간 편익', has(e.benefit) ? `${eok(e.benefit)}억 원` : '미입력'], ['편익 근거', src]])}
    ${e.lack?.length ? `<p class="note">편익이 없는 관로 ${e.lack.length}개: ${e.lack.slice(0, 5).map(esc).join(', ')}${e.lack.length > 5 ? ' 등' : ''}. 목록에서 관로를 눌러 입력하세요.</p>` : ''}<p class="note">정비 필요성을 대신하지 않는 보조 지표입니다. 경제성이 낮아도 정비 대상에서 빼지 않습니다.</p>`;
}
const planEconField = () => { const e = planIn.econ; return e.mode === 'total' ? pfield('econ.benefit', '연간 예상 편익(가상)', eokIn(e.benefit), '억 원', 'placeholder="미입력"')
  : e.mode === 'rate' ? pseg('econ.rate', '사업비 대비 연간 편익', String(e.rate), [...Object.entries(PLAN.SCENARIOS).map(([k, t]) => [k, `${t} ${k}%`]), ...(REAL_RATE ? [[String(REAL_RATE), `제주 사례 ${REAL_RATE}%`]] : [])]) + (e.rate === REAL_RATE ? '<p class="small mute">동지역(서부) 현대화사업의 발표 편익 비율입니다. 유수율이 44.2%에서 89%로 오른 사업이라 다른 곳에서는 효과가 더 작을 수 있습니다.</p>' : '') : '<div class="pf"><span>관로별 편익</span><span class="mute">목록에서 관로마다 입력한 값을 더합니다</span></div>'; };

function planChecks({ sim }) { // 화면의 숫자를 검산 값과 맞춰 본다. 검증하지 않은 항목은 '미검증'으로 둔다
  const a = PLAN.audit(ALL, planIn), s = sim.sum, e = PLAN.projectEcon(sim, planIn), rep = reportState(planKey()), near = (x, y) => Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(y));
  const want = { p: '현장조사 및 우선 정비 검토', r: '추가 누수탐사 및 정밀조사', d: '결측 자료 확보 후 재평가', m: '정기점검 및 상태 추적' }, hit = sim.rows.filter(r => r.action === want[r.o.grade]).length;
  const over = Math.max(0, a.planned.reduce((t, id) => t + a.cost[id], 0) - planIn.budget), eco = e.ok ? ['bc', 'npv', 'pvb', 'pvc', 'breakeven'].every(k => near(e[k], a[k])) : null;
  const wait = rep.stale ? '조건이 바뀌어 다시 생성 필요' : '보고서 생성 후 확인';
  return [['예산 초과 금액', `${won(over * EOK)}원`, over === 0 && s.spend === a.spend], ['권장 조치 규칙 일치율', `${(hit / sim.rows.length * 100).toFixed(1)}% (${hit}/${sim.rows.length})`, hit === sim.rows.length],
    ['필수 관로 누락', !s.must ? '지정한 관로 없음' : s.mustOut.length ? `${s.mustOut.length}개 누락: ${s.mustOut.map(esc).join(', ')}` : `없음 (${s.must}개 모두 반영)`, s.must ? !s.mustOut.length : undefined], ['경제성 계산 검산', eco === null ? '편익 입력 후 확인' : eco ? '연도별 합산과 일치' : '연도별 합산과 다름', eco],
    ['보고서 수치 일치율', rep.ok ? `${(rep.hit / rep.total * 100).toFixed(1)}% (${rep.hit}/${rep.total})` : wait, rep.ok ? rep.hit === rep.total : null], ['보고서 필수 항목', rep.ok ? `${(rep.sections / rep.need * 100).toFixed(0)}% (${rep.sections}/${rep.need})` : wait, rep.ok ? rep.sections === rep.need : null]];
}
const planKpi = c => `<ul class="pck">${planChecks(c).map(([t, v, ok]) => `<li><div><b>${t}</b><span>${v}</span></div><em class="${ok ? 'yes' : ok === false ? 'no' : ''}">${ok === undefined ? '해당 없음' : ok === null ? '미검증' : ok ? '충족' : '미충족'}</em></li>`).join('')}</ul>`;

const planUnote = () => `<p class="small mute">${planIn.mode === 'data' ? '단가는 예상 공사비가 없는 관로에만 쓰입니다' : '모든 관로를 연장(km) × 단가로 계산합니다'}. 직접 고친 비용이 먼저 적용됩니다.</p>${!REAL_UNIT ? '' : planIn.mode === 'unit' && planIn.unit === REAL_UNIT ? '<p class="small mute">제주 신규 4개 사업의 km당 사업비를 적용했습니다. <button class="link small" data-punit="off">처음 값으로</button></p>' : `<button class="link small" data-punit="on">제주 실제 사업 ${eok(REAL_UNIT)}억 원/km 적용</button>`}`;
const REGION = { 'p-unote': planUnote, 'p-top': planTop, 'p-map': planMap, 'p-list': planList, 'p-cost': planCost, 'p-econ': planEcon, 'p-kpi': planKpi };
function planPage() {
  const c = planCalc(), i = planIn, box = k => `<div id="${k}">${REGION[k](c)}</div>`, all = ALL.reduce((s, o) => s + (o.len || 0), 0);
  return head('정비계획 시뮬레이션', `전체 관로 ${ALL.length}개, ${km(all)}km. 비용과 편익은 가상 조건이며 실제 현장조사와 사업승인을 대신하지 않습니다.`, `<button class="btn" data-preset="*">처음 조건으로</button>`) +
  `<section class="card pset"><div class="pctl"><div class="pbud">${pfield('budget', '가용 예산', eokIn(i.budget), '억 원', 'max="200"')}<div class="psl"><input type="range" min="0" max="200" step="1" data-pk="budget" value="${i.budget / EOK}" aria-label="가용 예산(억 원)"><div><span>0</span><span>50</span><span>100</span><span>150</span><span>200억</span></div></div></div>
      <div class="punit">${pseg('mode', '비용 기준', i.mode, [['data', '기존 예상 공사비'], ['unit', '연장 × 단가']])}${pfield('unit', 'km당 단가(가정)', eokIn(i.unit), '억 원')}${box('p-unote')}</div></div>${box('p-top')}</section>
  <div class="grid ptwo"><section class="card"><header><h2>블록별 정비계획 상태</h2></header>${box('p-map')}</section><section class="card"><header><h2>정비 대상과 권장 조치</h2></header>${box('p-list')}</section></div>
  <div class="grid pthree"><section class="card"><header><h2>사업비</h2></header>${box('p-cost')}</section>
    <section class="card"><header><h2>경제성 분석</h2></header><div class="pecon"><div class="pform">${pseg('econ.mode', '연간 편익 입력 방식', i.econ.mode, [['total', '전체 금액'], ['rate', '시나리오'], ['pipes', '관로별 합산']])}<div id="p-efield">${planEconField()}</div>
      ${pfield('econ.capex', '초기 정비 비용', eokIn(i.econ.capex), '억 원', 'placeholder="예상 투입 사업비 사용"')}${pfield('econ.om', '연간 추가 유지관리비', eokIn(i.econ.om), '억 원')}<div class="p2">${pfield('econ.years', '분석 기간', i.econ.years, '년', 'max="60"')}${pfield('econ.disc', '할인율', i.econ.disc, '%', 'max="30"')}</div></div>${box('p-econ')}</div></section>
    <section class="card"><header><h2>계산 검증</h2></header>${box('p-kpi')}</section></div>
  <section class="card pgo"><div><h2>사업 검토보고서</h2><p class="mute">지금 조건의 계산 결과로 초안을 만듭니다. 미리 보고 인쇄하거나 PDF로 저장할 수 있습니다.</p></div><button class="btn pri" data-preport>사업 검토보고서 생성</button></section>`;
}
function planCardIn(o) { const c = planCalc(), r = c.sim.rows.find(x => x.id === o.id); return `<header><h2>정비계획 검토</h2><a class="link small" href="#/plan">시뮬레이션 보기</a></header><div class="pc1"><div>${planResult(r, c, [['권장 조치', `<b>${PLAN.ACTIONS[o.grade]}</b>`]])}</div><div class="pside"><h3>담당자 입력</h3><label class="pf"><span>현장조사 상태</span>${surveySel(r)}</label>${planInputs(r)}</div></div>`; }
const planCard = o => `<section class="card pcard" id="p-card" data-id="${esc(o.id)}">${planCardIn(o)}</section>`;

function planRefresh() { // 바뀐 결과 칸만 다시 그려 입력 중인 칸의 초점을 지킨다
  const f = document.activeElement, sel = f?.dataset?.pk ? `[data-pk="${f.dataset.pk}"]${f.dataset.id ? `[data-id="${f.dataset.id}"]` : ''}${f.dataset.pv ? `[data-pv="${f.dataset.pv}"]` : ''}${f.type ? `[type="${f.type}"]` : ''}` : f?.dataset?.popen && f.tagName === 'BUTTON' ? `.pid[data-popen="${f.dataset.popen}"]` : f?.dataset?.ptab ? `[data-ptab="${f.dataset.ptab}"]` : f?.dataset?.pzone ? `[data-pzone="${f.dataset.pzone}"]` : '';
  const c = planCalc(), y = $('.pscroll')?.scrollTop ?? 0; for (const [k, draw] of Object.entries(REGION)) { const el = $('#' + k); if (el) el.innerHTML = draw(c); }
  if ($('.pscroll')) $('.pscroll').scrollTop = y;
  const card = $('#p-card'), o = card && ALL.find(x => x.id === card.dataset.id); if (o) card.innerHTML = planCardIn(o);
  if (sel && !f.isConnected) $(sel)?.focus({ preventScroll: true });
}
const planSet = () => { planIn = PLAN.clean(planIn); planSave(); planRefresh(); };
const redraw = () => dispatchEvent(new Event('hashchange')); // 같은 페이지를 처음부터 다시 그린다
function planOpen(id) { const c = planCalc(), r = c.sim.rows.find(x => x.id === id); if (!r) return;
  planUi.open = planUi.open === id && planUi.tab === r.state ? '' : id; planUi.tab = r.state; if (planUi.block && planUi.block !== r.o.block) planUi.block = ''; planRefresh();
  if (planUi.open) { const b = $('.pscroll'), row = $(`.pid[data-popen="${CSS.escape(id)}"]`)?.closest('tr'); if (b && row) b.scrollTop += row.getBoundingClientRect().top - b.getBoundingClientRect().top - 34; } }
const LIVE = ['budget', 'unit', 'econ.capex', 'econ.benefit', 'econ.om', 'econ.years', 'econ.disc'];
function planRead(el) { // 숫자 칸. 빈칸과 잘못된 값은 선택 항목이면 비우고, 필수 항목이면 직전 값을 둔다
  const k = el.dataset.pk, raw = el.value.trim(), v = raw === '' ? null : +raw, ok = v !== null && Number.isFinite(v) && v >= 0, won1 = ok ? Math.round(v * EOK) : null, id = el.dataset.id;
  if (k === 'budget' && ok) { planIn.budget = Math.min(won1, PLAN.LIMIT.budget); for (const x of document.querySelectorAll('[data-pk=budget]')) if (x !== el) x.value = eokIn(planIn.budget); }
  else if (k === 'unit' && ok && won1 > 0) planIn.unit = won1;
  else if (k === 'econ.capex' || k === 'econ.benefit') planIn.econ[k.slice(5)] = k === 'econ.capex' && won1 === 0 ? null : won1;
  else if (k === 'econ.om') planIn.econ.om = won1 ?? 0;
  else if (k === 'econ.years' && ok && v >= 1) planIn.econ.years = Math.min(Math.round(v), PLAN.LIMIT.years);
  else if (k === 'econ.disc' && ok) planIn.econ.disc = Math.min(v, PLAN.LIMIT.disc);
  else if (k === 'cost') { if (won1) planIn.cost[id] = won1; else delete planIn.cost[id]; }
  else if (k === 'pben') { if (ok) planIn.pben[id] = won1; else delete planIn.pben[id]; }
}
document.addEventListener('input', e => { const el = e.target; if (LIVE.includes(el.dataset?.pk)) { planRead(el); planSet(); } });
document.addEventListener('change', e => { const el = e.target, k = el.dataset?.pk, id = el.dataset?.id; if (!k) return;
  if (k === 'survey') { if (el.value === 'none') delete planIn.survey[id]; else planIn.survey[id] = el.value; }
  else if (k === 'must') { if (el.checked) planIn.must[id] = true; else delete planIn.must[id]; }
  else if (k === 'work') planIn.work[id] = el.value;
  else if (['cost', 'pben'].includes(k)) planRead(el);
  else { const v = { budget: eokIn(planIn.budget), unit: eokIn(planIn.unit), 'econ.years': planIn.econ.years, 'econ.disc': planIn.econ.disc, 'econ.om': eokIn(planIn.econ.om), 'econ.capex': eokIn(planIn.econ.capex), 'econ.benefit': eokIn(planIn.econ.benefit) }[k]; if (v !== undefined && el.type === 'number') el.value = v; return; } // 입력을 마치면 실제로 적용된 값을 보여 준다
  planSet(); });
document.addEventListener('keydown', e => { const z = e.target.closest?.('[data-pzone]'); if (z && z.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); planUi.block = planUi.block === z.dataset.pzone ? '' : z.dataset.pzone; planRefresh(); } });
document.addEventListener('click', e => {
  const b = s => e.target.closest?.(s); let x;
  if ((x = b('[data-popen]'))) planOpen(x.dataset.popen);
  else if ((x = b('[data-ptab]'))) { planUi.tab = x.dataset.ptab; planUi.open = ''; planRefresh(); $('.pscroll').scrollTop = 0; }
  else if ((x = b('[data-pzone]'))) { planUi.block = planUi.block === x.dataset.pzone ? '' : x.dataset.pzone; planRefresh(); }
  else if ((x = b('[data-pv]'))) { const k = x.dataset.pk, v = x.dataset.pv; if (k === 'mode') planIn.mode = v; else if (k === 'econ.mode') planIn.econ.mode = v; else planIn.econ.rate = +v;
    planSet(); if (k === 'econ.mode' || k === 'econ.rate') $('#p-efield').innerHTML = planEconField(); for (const y of document.querySelectorAll(`[data-pk="${k}"][data-pv]`)) y.setAttribute('aria-pressed', y.dataset.pv === v); $(`[data-pk="${k}"][data-pv="${v}"]`)?.focus({ preventScroll: true }); }
  else if ((x = b('[data-punit]'))) { const on = x.dataset.punit === 'on'; planIn.unit = on ? REAL_UNIT : PLAN.defaults().unit; planIn.mode = on ? 'unit' : 'data'; planSet(); $('[data-pk=unit]').value = eokIn(planIn.unit); for (const y of document.querySelectorAll('[data-pk=mode]')) y.setAttribute('aria-pressed', y.dataset.pv === planIn.mode); $('[data-punit]')?.focus({ preventScroll: true }); }
  else if ((x = b('[data-pbulk]'))) { const v = x.dataset.pbulk; for (const r of planCalc().sim.rows) if (r.state === planUi.tab && (!planUi.block || r.o.block === planUi.block)) { if (v === 'none') delete planIn.survey[r.id]; else planIn.survey[r.id] = v; } planUi.open = ''; planSet(); }
  else if ((x = b('[data-preset]'))) { if (x.dataset.preset !== '*') { delete planIn.cost[x.dataset.preset]; planSet(); }
    else if (confirm('입력한 예산, 비용, 현장조사 상태를 모두 지우고 처음 조건으로 되돌릴까요?')) { planIn = freshPlan(); planSave(); Object.assign(planUi, { tab: 'in', block: '', open: '' }); redraw(); } }
  else if (b('[data-preport]')) { makeReport(planIn, planKey()); if (location.hash === '#/report') redraw(); else location.hash = '#/report'; }
});

export { planPage, planCard, planKey };
