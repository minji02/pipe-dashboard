import { PLAN } from '/shared/plan.js';
import { has, NEED, AREAS } from '/shared/rules.js';
import { $, esc, won } from './util.js';
import { DATA, GEO, ALL, ASSUMED } from './data.js';
import { badge, head, pipeHref, reason } from './parts.js';
import { REAL_UNIT } from './jeju.js';
import { budgetDonut, costBars, budgetCases, caseNote, planSvg } from './charts.js';
import { makeReport, reportState } from './report.js';

/* ── 정비계획 시뮬레이션: 예산 설정 → 추천 결과 검토 → 보고서 생성 ── */
const PLAN_KEY = 'pipe-plan-v2', { EOK, eok, km, short } = PLAN;
// 시연은 검토 대상(우선순위 상위 10개)을 정비가 필요한 관망으로 가정하고, 실제 검토는 담당자가 조사 결과를 넣은 관망만 후보로 쓴다
const demoSurvey = () => Object.fromEntries(ALL.slice(0, PLAN.TOP).map(o => [o.id, 'sim']));
const freshPlan = mode => ({ ...PLAN.defaults(), survey: mode === 'demo' ? demoSurvey() : {} });
// 담당자 입력은 이 브라우저에 모드별로 따로 저장한다
const plans = (() => { const d = { mode: ASSUMED.size ? 'demo' : 'real', demo: freshPlan('demo'), real: freshPlan('real') };
  try { const s = JSON.parse(localStorage.getItem(PLAN_KEY)); if (s) return { mode: PLAN.MODES[s.mode] ? s.mode : d.mode, demo: s.demo ? PLAN.clean(s.demo, 'demo') : d.demo, real: PLAN.clean(s.real, 'real') };
    const old = JSON.parse(localStorage.getItem('pipe-plan-v1')); if (old) { const yes = Object.entries(old.survey || {}).filter(([, v]) => v !== 'sim'); // 예전에는 한곳에 섞어 저장했다. 실제 조사 결과만 실제 검토로 옮긴다
      return { ...d, demo: { ...PLAN.clean(old, 'demo') }, real: PLAN.clean({ ...old, survey: Object.fromEntries(yes) }, 'real') }; } } catch {}
  return d; })();
let planIn = plans[plans.mode];
const planUi = { open: '' };
const planCalc = () => PLAN.simulate(ALL, planIn);
const planKey = () => JSON.stringify([DATA.asOf, plans.mode, planIn]);
const planSave = () => { try { localStorage.setItem(PLAN_KEY, JSON.stringify(plans)); } catch {} };

const ptag = s => `<span class="nw"><i class="pm pm-${s}" aria-hidden="true"></i>${PLAN.STATES[s]}</span>`;
const eokIn = v => has(v) ? String(+(v / EOK).toFixed(4)) : '';
const pfield = (k, label, value, unit, extra = '') => `<label class="pf"><span>${label}</span><span class="pin"><input type="number" inputmode="decimal" min="0" step="any" data-pk="${k}" value="${value}" ${extra}><i>${unit}</i></span></label>`;
const pseg = (k, label, value, opts) => `<div class="pf"><span id="s-${k}">${label}</span><div class="seg" role="group" aria-labelledby="s-${k}">${opts.map(([v, t]) => `<button data-pk="${k}" data-pv="${v}" aria-pressed="${value === v}">${t}</button>`).join('')}</div></div>`;
const pdl = rows => `<dl class="prow">${rows.map(([t, v, c = '']) => `<div${c ? ` class="${c}"` : ''}><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const surveySel = r => `<select class="sel" data-pk="survey" data-id="${esc(r.id)}" aria-label="${esc(r.id)} 현장조사 상태">${PLAN.MODES[plans.mode].survey.map(k => `<option value="${k}"${r.survey === k ? ' selected' : ''}>${PLAN.SURVEY[k]}</option>`).join('')}</select>`;
const costText = r => r.cost === null ? '<b class="red">자료 보완 필요</b>' : `${eok(r.cost)}억`;

/* 1단계: 예산과 핵심 결과 */
const planQuick = () => PLAN.BUDGETS.map(b => `<button data-pb="${b}" aria-pressed="${planIn.budget === b * EOK}">${b}억</button>`).join('');
function planTop({ sum: s, stop }) {
  const cell = (t, v, u, sub, c = '') => `<div${c ? ` class="${c}"` : ''}><dt>${t}</dt><dd>${v}<small>${u}</small></dd><dd class="s">${sub}</dd></div>`, warn = [];
  if (s.mustShort) warn.push(`필수 정비 예산이 부족합니다. 필수 후보를 모두 반영하려면 <b>${eok(s.mustShort)}억 원</b>이 더 필요해 일반 후보는 선정하지 않았습니다.`);
  if (s.mustWait.length) warn.push(`필수로 지정한 ${s.mustWait.map(esc).join(', ')} 관망은 정비 필요가 확인되지 않아 아직 후보가 아닙니다.`);
  if (stop?.hold === 'cost') warn.push(`<b>${esc(stop.id)}</b> 관망은 연장과 비용 자료가 없어 자료 보완이 필요합니다. 다음 순위로 건너뛰지 않고 선정을 멈추었습니다. <button class="link small" data-popen="${esc(stop.id)}">비용 입력하기</button>`);
  return `<dl class="pk6">${cell('반영 관망 수', s.n, '개소', `정비 후보 ${s.cand}개소 중`, 'main')}${cell('정비 예정 연장', km(s.m), 'km', s.lenMissing ? `연장 없는 ${s.lenMissing}개소 제외` : '반영 관망 합계')}${cell('예상 투입 사업비', eok(s.spend), '억 원', '설계 전 예상 비용')}${cell('잔여 예산', eok(s.left), '억 원', `가용 예산 ${short(s.budget)}억 원`)}${cell('정비 후보 반영률', s.rate === null ? '-' : s.rate.toFixed(1), s.rate === null ? '' : '%', '이번 검토 후보 기준')}${s.needMissing ? cell('추가 필요 예산', '산정 불가', '', `비용 없는 후보 ${s.needMissing}개소`, 'na') : cell('추가 필요 예산', eok(s.more), '억 원', '검토 후보 전체 반영 시', s.more ? 'hot' : '')}</dl>
    ${warn.map(t => `<p class="pwarn bad">${t}</p>`).join('')}`;
}

/* 2단계: 지도와 추천 목록 */
const planPool = sim => `정비 우선순위 상위 ${PLAN.TOP}개 관망${sim.extra.length ? `, 필수 지정 ${sim.extra.length}개 추가` : ''}`;
const poolWhy = sim => sim.extra.length ? `<p class="pwarn pguide">필수로 지정한 ${sim.extra.map(esc).join(', ')} 관망은 상위 ${PLAN.TOP}개 밖이지만 검토 대상에 더했습니다. 필수 관망에 예산을 먼저 배정합니다.</p>` : '';
const planMap = sim => `<div class="map">${planSvg(sim, planUi.open)}</div>
    <div class="legend plg">${Object.keys(PLAN.STATES).filter(k => k !== 'watch' || sim.rows.some(r => r.state === k)).map(k => `<span>${ptag(k)} <b>${sim.rows.filter(r => r.state === k).length}</b></span>`).join('')}</div>
    <p class="note mapnote">번호는 기존 우선순위입니다. 위치는 블록 단위로 표시합니다.</p>`;
function planDetail(r, sim) { // 목록에서 연 관망. 근거를 먼저, 담당자 입력을 다음에 둔다
  const o = r.o, id = `data-id="${esc(r.id)}"`, no = '<span class="mute">자료 없음</span>', area = k => o.sig[k] ? esc(o.sig[k]) : k !== 'supply' && !has(o[k]) || k === 'supply' && !has(o.pressure) ? no : '<span class="mute">신호 없음</span>';
  return `<div class="pdt"><div><p class="pwhy"><b>${ptag(r.state)}</b>${esc(PLAN.reason(r, sim))}.</p>
      <dl class="pdl">${[['권장 조치', `<b>${r.action}</b>`], ['후속 업무', esc(PLAN.follow(r))], ['관종·관연식', `${esc(o.mat)} ${o.dia}mm, ${o.age === null ? '매설연도 없음' : `${o.age}년`}`], ['연장', o.len > 0 ? `${o.len}m` : no], ['누수 이력', has(o.leaks) ? `최근 5년 ${o.leaks}건` : no], ['노후도', o.sc.ok ? `${['', '상태양호', '노후진행', '노후추정'][o.sc.grade]}<i class="tl tl${o.sc.grade}" aria-hidden="true"></i>${ASSUMED.size ? ' <span class="mute small">가상 점수</span>' : ''}` : '산출 보류'], ...Object.entries(AREAS).filter(([k]) => k !== 'leaks').map(([k, t]) => [t, area(k)])].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl><a class="link small" href="${pipeHref(o)}">관망 상세 보기</a></div>
    <div class="pin2"><h3>담당자 입력</h3><label class="pf"><span>현장조사 상태${plans.mode === 'demo' ? '(시연)' : ''}</span>${surveySel(r)}</label>${planCostIn(r)}${planWorkIn(r)}
      <label class="pchk"><input type="checkbox" data-pk="must" ${id}${r.must ? ' checked' : ''}><span>필수 정비 후보로 지정</span></label>
      <label class="pf"><span>검토 의견</span><textarea data-pk="note" ${id} maxlength="500" rows="2" placeholder="보고서에 함께 실립니다">${esc(planIn.note[r.id] ?? '')}</textarea></label></div></div>`;
}
const planCostIn = r => `<div>${pfield('cost', `예상 정비 비용(${esc(r.costFrom)})`, eokIn(r.cost), '억 원', `data-id="${esc(r.id)}" placeholder="자료 보완 필요"`)}${has(planIn.cost[r.id]) ? `<button class="link small" data-preset="${esc(r.id)}">원래 값으로 되돌리기</button>` : ''}</div>`;
const planWorkIn = r => `<label class="pf"><span>보수·교체 구분</span><select class="sel" data-pk="work" data-id="${esc(r.id)}"${r.confirmed ? '' : ' disabled'}>${r.confirmed ? Object.entries(PLAN.WORK).map(([k, t]) => `<option value="${k}"${r.work === k ? ' selected' : ''}>${t}</option>`).join('') : '<option>정비 필요 확인 후 선택</option>'}</select></label>`;
const planList = sim => `${poolWhy(sim)}${sim.sum.cand ? '' : `<p class="pwarn pguide">정비 필요가 확인된 관망이 아직 없습니다. 관망을 눌러 현장조사 상태를 ‘${PLAN.SURVEY[plans.mode === 'demo' ? 'sim' : 'yes']}’으로 바꾸면 정비계획 후보가 됩니다.</p>`}
    <div class="scroll pscroll" tabindex="0" aria-label="추천 정비계획 목록"><table class="pt"><thead><tr><th class="num rk">우선순위</th><th>관망 ID</th><th class="gr1">평가 결과</th><th class="why1">주요 선정 근거</th><th class="num ln1">연장</th><th class="num">예상 사업비</th><th>계획 반영 여부</th></tr></thead><tbody>${sim.rows.map(r => { const on = planUi.open === r.id;
      return `<tr class="pr${on ? ' on' : ''}" data-popen="${esc(r.id)}"><td class="num rk">${r.base}</td><td><button class="pid" data-popen="${esc(r.id)}" aria-expanded="${on}">${esc(r.id)}</button>${r.must ? '<small class="must">필수</small>' : ''}</td><td class="gr1">${badge(r.o)}</td><td class="why1">${reason(r.o)}</td><td class="num nw ln1">${r.o.len > 0 ? r.o.len + 'm' : '<span class="mute">없음</span>'}</td><td class="num nw">${costText(r)}</td><td>${ptag(r.state)}${r.short ? `<small class="red">${eok(r.short)}억 부족</small>` : ''}</td></tr>${on ? `<tr class="px"><td colspan="7">${planDetail(r, sim)}</td></tr>` : ''}`; }).join('')}</tbody></table></div>`;

/* 예산 활용, 예산별 비교, 종합 의견 */
const planUse = sim => `${budgetDonut(sim)}${sim.sum.cand ? `<p class="pwarn">${esc(PLAN.guide(sim))}</p>` : ''}`;
const planOpinion = sim => { const t = PLAN.summary(sim, plans.mode); return `<dl class="pop3">${[['현재 예산으로 가능한 계획', t.now], ['주요 선정 근거', t.because], ['향후 조치', t.next]].map(([h, v]) => `<div><dt>${h}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`; };
function planCases() {
  const list = budgetCases(planIn), note = caseNote(list);
  return `<div class="scroll"><table class="pcase"><thead><tr><th>가용 예산</th><th>반영 관망 수</th><th class="num">정비 연장</th><th class="num">예상 사업비</th><th class="num">잔여 예산</th><th></th></tr></thead><tbody>${list.map(({ b, now, s }) => `<tr${now ? ' class="now"' : ''}><td class="nw"><b>${short(b * EOK)}억 원</b></td><td><div class="cin"><div><i class="${now ? 'k1' : 'k3'}" style="width:${s.cand ? s.n / s.cand * 100 : 0}%"></i></div><b>${s.n}개소</b></div></td><td class="num nw">${km(s.m)}km</td><td class="num nw">${eok(s.spend)}억</td><td class="num nw">${eok(s.left)}억</td><td class="num">${now ? '<span class="tag tg-now">현재</span>' : `<button class="btn sm" data-pb="${b}">적용</button>`}</td></tr>`).join('')}</tbody></table></div>${note ? `<p class="note">${note}</p>` : ''}`;
}
// 미반영 관망을 사유가 같은 것끼리 묶는다. 화면과 보고서가 같이 쓴다
function outGroups(sim) {
  const g = new Map(); for (const r of sim.rows.filter(x => !x.planned)) { const why = PLAN.reason(r, sim).replace(/^후보 \d+순위(이나|\.)? ?/, ''), k = why + PLAN.follow(r); g.has(k) ? g.get(k).ids.push(r.id) : g.set(k, { ids: [r.id], state: r.state, why, follow: PLAN.follow(r) }); }
  return [...g.values()];
}
const planOut = sim => { const a = outGroups(sim); return a.length ? `<div class="scroll"><table class="pout"><thead><tr><th>관망</th><th>상태</th><th>미반영 사유</th><th>후속 조치</th></tr></thead><tbody>${a.map(x => `<tr><td>${x.ids.map(id => `<button class="pid" data-popen="${esc(id)}">${esc(id)}</button>`).join(' ')}</td><td>${ptag(x.state)}</td><td>${esc(x.why)}</td><td>${esc(x.follow)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="none">검토 대상이 모두 정비계획에 반영되어 미반영 관망이 없습니다</p>'; };
const planUnote = () => `<p class="small mute">${planIn.mode === 'data' ? '단가는 예상 공사비가 없는 관망에만 쓰입니다.' : '모든 관망을 연장(km) × 단가로 계산합니다.'} 관망별로 고친 비용이 먼저 적용됩니다.</p>${!REAL_UNIT ? '' : planIn.mode === 'unit' && planIn.unit === REAL_UNIT ? '<p class="small mute">제주 신규 4개 사업의 km당 사업비를 적용했습니다. <button class="link small" data-punit="off">처음 값으로</button></p>' : `<button class="link small" data-punit="on">제주 실제 사업 ${eok(REAL_UNIT)}억 원/km 적용</button>`}`;

const REGION = { 'p-quick': planQuick, 'p-top': planTop, 'p-map': planMap, 'p-list': planList, 'p-use': planUse, 'p-op': planOpinion, 'p-pool': planPool, 'p-costs': costBars, 'p-cases': planCases, 'p-out': planOut, 'p-unote': planUnote };
function planPage() {
  const sim = planCalc(), i = planIn, demo = plans.mode === 'demo', box = (k, tag = 'div', c = '') => `<${tag} id="${k}"${c ? ` class="${c}"` : ''}>${REGION[k](sim)}</${tag}>`, step = (n, t) => `<h2><i class="step">${n}</i>${t}</h2>`, arrow = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const fold = (t, sum, body) => `<details class="card pfold"><summary><b>${t}</b>${sum}${arrow}</summary><div class="pfb">${body}</div></details>`;
  return head('정비계획 시뮬레이션', '가용 예산을 설정하고 우선 정비계획을 검토하세요.', `<div class="pmode"><span class="small mute">${demo ? '가상 시나리오' : '현장조사로 정비 필요가 확인된 관망만 반영'}</span><div class="seg" role="group" aria-label="검토 방식">${Object.entries(PLAN.MODES).map(([k, m]) => `<button data-pmode="${k}" aria-pressed="${plans.mode === k}">${m.name}</button>`).join('')}</div></div>`) +
  `<div class="plan-sim">
    <section class="card pbudget">${step(1, '가용 예산')}${pfield('budget', '<span class="vh">가용 예산</span>', eokIn(i.budget), '억 원', 'max="200"')}<div class="psl"><input type="range" min="0" max="200" step="1" data-pk="budget" value="${i.budget / EOK}" aria-label="가용 예산(억 원)"><div aria-hidden="true"><span>0</span><span>100</span><span>200억</span></div></div>${box('p-quick', 'div', 'seg')}</section>
    ${box('p-top')}
    <div class="sim-workspace${GEO?.blocks ? '' : ' nomap'}">${GEO?.blocks ? `<section class="card pmapc"><header><h2>정비계획 지도</h2></header>${box('p-map')}</section>` : ''}
      <section class="card sim-list-card"><header>${step(2, '추천 정비계획')}<p class="small ppool">검토 대상: ${box('p-pool', 'b')}</p></header>${box('p-list')}</section></div>
    <div class="sim-two"><section class="card"><header><h2>예산 활용 현황</h2></header>${box('p-use')}</section><section class="card"><header><h2>관망별 예상 사업비</h2></header>${box('p-costs')}</section></div>
    <div class="sim-two"><section class="card"><header><h2>종합 검토 의견</h2></header>${box('p-op')}</section><section class="card"><header><h2>예산별 정비계획 비교</h2></header>${box('p-cases')}</section></div>
    <section class="card"><header><h2>미반영 관망과 후속 조치</h2></header>${box('p-out')}</section>
    <div class="pfolds">${fold('상세 설정', '<span>정비 비용 기준, 처음 조건으로 되돌리기</span>', `<div class="punit">${pseg('mode', '정비 비용 기준', i.mode, [['data', '기존 예상 공사비'], ['unit', '연장 × km당 비용']])}${pfield('unit', 'km당 정비 비용(가상)', eokIn(i.unit), '억 원')}${box('p-unote')}</div><p class="small mute pmore">상위 ${PLAN.TOP}개 밖의 관망은 <a class="link small" href="#/list">후보 목록</a>에서 관로 상세를 열어 필수로 지정하면 검토 대상에 더해집니다.</p><div class="preset"><button class="btn" data-preset="*">처음 조건으로 되돌리기</button><span class="small mute">${PLAN.MODES[plans.mode].name} 모드에서 입력한 내용만 지웁니다</span></div>`)}</div>
    <section class="card pgo">${step(3, '보고서 생성')}<p>지금 결과를 그래프와 표로 정리한 검토보고서를 만듭니다.</p><button class="btn pri" data-preport>사업 검토보고서 생성</button></section></div>`;
}
// 관로 상세 페이지의 정비계획 칸
function planCardIn(o) { const sim = planCalc(), r = sim.rows.find(x => x.id === o.id), must = `<label class="pchk"><input type="checkbox" data-pk="must" data-id="${esc(o.id)}"${planIn.must[o.id] ? ' checked' : ''}><span>필수 정비 후보로 지정</span></label>`;
  if (!r) return `<header><h2>정비계획 검토 <span class="mute small">${PLAN.MODES[plans.mode].name} 모드</span></h2><a class="link small" href="#/plan">시뮬레이션 보기</a></header><p>이번 검토 대상은 정비 우선순위 상위 ${PLAN.TOP}개입니다. 이 관로는 ${ALL.indexOf(o) + 1}순위여서 빠져 있으며, 정비가 필요 없다는 뜻은 아닙니다.</p><p>권장 조치: <b class="ink">${PLAN.ACTIONS[o.grade]}</b></p>${must}`;
  return `<header><h2>정비계획 검토 <span class="mute small">${PLAN.MODES[plans.mode].name} 모드</span></h2><a class="link small" href="#/plan">시뮬레이션 보기</a></header><div class="pc1"><div><p class="pop">${esc(PLAN.opinion(r, sim))}</p>
    <dl class="pdl">${[['권장 조치', `<b>${r.action}</b>`], ['예산 반영', `${ptag(r.state)}<small>${esc(PLAN.reason(r, sim))}</small>`], ['후속 업무', esc(PLAN.follow(r))]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl></div><div class="pside"><h3>담당자 입력</h3><label class="pf"><span>현장조사 상태</span>${surveySel(r)}</label>${planCostIn(r)}${planWorkIn(r)}${must}</div></div>`; }
const planCard = o => `<section class="card pcard" id="p-card" data-id="${esc(o.id)}">${planCardIn(o)}</section>`;

// 계산 검증 결과. 업무 화면에는 두지 않고 보고서 아래에 접어 둔다
function planChecks() {
  const sim = planCalc(), a = PLAN.audit(ALL, planIn), s = sim.sum, rep = reportState(planKey());
  const want = { p: '현장조사 및 우선 정비 검토', r: '추가 누수탐사 및 정밀조사', d: '결측 자료 확보 후 재평가', m: '정기점검 및 상태 추적' }, hit = sim.rows.filter(r => r.action === want[r.o.grade]).length;
  const over = Math.max(0, a.planned.reduce((t, id) => t + a.cost[id], 0) - planIn.budget), top = ALL.slice(0, 10).every(o => sim.rows.some(r => r.id === o.id)) && sim.rows.every(r => r.base <= 10 || r.must);
  const flags = [true, false].map(m => sim.queue.filter(r => r.must === m)), kept = flags.every(q => q.every((r, i) => !i || q[i - 1].base < r.base)) && !sim.queue.some((r, i) => r.planned && sim.queue.slice(0, i).some(x => !x.planned)), wait = rep.stale ? '조건이 바뀌어 다시 생성 필요' : '보고서 생성 후 확인';
  return [['검토 대상', `우선순위 상위 10개${sim.extra.length ? ` + 필수 ${sim.extra.length}개` : ''}`, top], ['예산 초과', `${won(over * EOK)}원`, over === 0 && s.spend === a.spend], ['기존 우선순위 유지', kept ? '순위를 건너뛴 관망 없음' : '순위가 바뀐 관망 있음', kept], ['권장 조치 규칙 일치', `${hit}/${sim.rows.length}`, hit === sim.rows.length],
    ['필수 후보 누락', !s.must ? '지정한 관망 없음' : s.mustOut.length ? `${s.mustOut.length}개소: ${s.mustOut.map(esc).join(', ')}` : `없음 (${s.must}개소 모두 반영)`, s.must ? !s.mustOut.length : undefined],
    ['화면과 보고서 수치', rep.ok ? `${rep.hit}/${rep.total} 일치` : wait, rep.ok ? rep.hit === rep.total : null], ['보고서 필수 항목', rep.ok ? `${rep.sections}/${rep.need} 포함` : wait, rep.ok ? rep.sections === rep.need : null]];
}

function planRefresh() { // 바뀐 결과 칸만 다시 그려 입력 중인 칸의 초점을 지킨다
  const f = document.activeElement, d = f?.dataset ?? {}, sel = d.pk ? `[data-pk="${d.pk}"]${d.id ? `[data-id="${CSS.escape(d.id)}"]` : ''}${d.pv ? `[data-pv="${d.pv}"]` : ''}${f.type ? `[type="${f.type}"]` : ''}` : d.popen && f.tagName === 'BUTTON' ? `.pid[data-popen="${CSS.escape(d.popen)}"]` : ['pb'].filter(k => d[k]).map(k => `#${f.closest('[id]').id} [data-${k}="${d[k]}"]`)[0] || '';
  const sim = planCalc(), y = $('.pscroll')?.scrollTop ?? 0; for (const [k, draw] of Object.entries(REGION)) { const el = $('#' + k); if (el) el.innerHTML = draw(sim); }
  if ($('.pscroll')) $('.pscroll').scrollTop = y;
  const card = $('#p-card'), o = card && ALL.find(x => x.id === card.dataset.id); if (o) card.innerHTML = planCardIn(o);
  if (sel && !f.isConnected) $(sel)?.focus({ preventScroll: true });
}
const planSet = () => { planIn = plans[plans.mode] = PLAN.clean(planIn, plans.mode); planSave();
  planRefresh(); };
const redraw = () => dispatchEvent(new Event('hashchange')); // 같은 페이지를 처음부터 다시 그린다
function planOpen(id) { // 지도와 목록 어느 쪽에서 골라도 같은 관망을 함께 강조한다
  planUi.open = planUi.open === id ? '' : id;
  planRefresh();
  if (planUi.open) { const b = $('.pscroll'), row = $(`.pid[data-popen="${CSS.escape(id)}"]`)?.closest('tr'); if (b && row) { b.scrollTop += row.getBoundingClientRect().top - b.getBoundingClientRect().top - 34; const t = b.getBoundingClientRect(); if (t.top > innerHeight - 160 || t.bottom < 120) b.scrollIntoView({ block: 'start' }); } }
}
const setBudget = v => { planIn.budget = Math.min(Math.round(v * EOK), PLAN.LIMIT.budget); for (const x of document.querySelectorAll('[data-pk=budget]')) x.value = eokIn(planIn.budget); planSet(); };
const LIVE = ['budget', 'unit'];
function planRead(el) { // 숫자 칸. 빈칸과 잘못된 값은 선택 항목이면 비우고, 필수 항목이면 직전 값을 둔다
  const k = el.dataset.pk, raw = el.value.trim(), v = raw === '' ? null : +raw, ok = v !== null && Number.isFinite(v) && v >= 0, won1 = ok ? Math.round(v * EOK) : null, id = el.dataset.id;
  if (k === 'budget' && ok) { planIn.budget = Math.min(won1, PLAN.LIMIT.budget); for (const x of document.querySelectorAll('[data-pk=budget]')) if (x !== el) x.value = eokIn(planIn.budget); }
  else if (k === 'unit' && ok && won1 > 0) planIn.unit = won1;
  else if (k === 'cost') { if (won1) planIn.cost[id] = won1; else delete planIn.cost[id]; }
}
document.addEventListener('input', e => { const el = e.target; if (LIVE.includes(el.dataset?.pk)) { planRead(el); planSet(); } });
document.addEventListener('change', e => { const el = e.target, k = el.dataset?.pk, id = el.dataset?.id; if (!k) return;
  if (k === 'survey') { if (el.value === 'none') delete planIn.survey[id]; else planIn.survey[id] = el.value; }
  else if (k === 'must') { if (el.checked) { planIn.must[id] = true; if (plans.mode === 'demo') planIn.survey[id] ??= 'sim'; } else delete planIn.must[id]; } // 시연에서는 새로 더한 필수 관망도 정비가 필요하다고 가정한다
  else if (k === 'work') planIn.work[id] = el.value;
  else if (k === 'note') { if (el.value.trim()) planIn.note[id] = el.value.trim(); else delete planIn.note[id]; planSave(); return; }
  else if (k === 'cost') planRead(el);
  else { const v = { budget: eokIn(planIn.budget), unit: eokIn(planIn.unit) }[k]; if (v !== undefined && el.type === 'number') el.value = v; return; } // 입력을 마치면 실제로 적용된 값을 보여 준다
  planSet(); });
document.addEventListener('click', e => {
  const b = s => e.target.closest?.(s); let x;
  if ((x = b('[data-popen]'))) { if (!String(getSelection())) planOpen(x.dataset.popen); }
  else if ((x = b('[data-pmode]'))) { plans.mode = x.dataset.pmode; planIn = plans[plans.mode]; planSave(); planUi.open = ''; redraw(); $(`[data-pmode=${plans.mode}]`).focus({ preventScroll: true }); }
  else if ((x = b('[data-pb]'))) setBudget(+x.dataset.pb);
  else if ((x = b('[data-pv]'))) { planIn.mode = x.dataset.pv; planSet(); for (const y of document.querySelectorAll('[data-pk=mode]')) y.setAttribute('aria-pressed', y.dataset.pv === planIn.mode); }
  else if ((x = b('[data-punit]'))) { const on = x.dataset.punit === 'on'; planIn.unit = on ? REAL_UNIT : PLAN.defaults().unit; planIn.mode = on ? 'unit' : 'data'; planSet(); $('[data-pk=unit]').value = eokIn(planIn.unit); for (const y of document.querySelectorAll('[data-pk=mode]')) y.setAttribute('aria-pressed', y.dataset.pv === planIn.mode); $('[data-punit]')?.focus({ preventScroll: true }); }
  else if ((x = b('[data-preset]'))) { if (x.dataset.preset !== '*') { delete planIn.cost[x.dataset.preset]; planSet(); }
    else if (confirm(`${PLAN.MODES[plans.mode].name} 모드에서 입력한 예산, 비용, 현장조사 상태, 검토 의견을 모두 지우고 처음 조건으로 되돌릴까요?`)) { planIn = plans[plans.mode] = freshPlan(plans.mode); planSave(); planUi.open = ''; redraw(); } }
  else if (b('[data-preport]')) { if (reportState(planKey()).edited && !confirm('보고서에서 직접 고친 내용이 지워집니다. 지금 조건으로 다시 만들까요?')) return; makeReport(planIn, planKey(), plans.mode); if (location.hash === '#/report') redraw(); else location.hash = '#/report'; }
});

export { planPage, planCard, planKey, planChecks, outGroups };
