import { GRADES, NEED, has } from './rules.js';

/* 정비계획 엔진: 권장 조치 → 후보 선정 → 예산 배분 → 경제성 → 종합 의견. 화면과 무관한 순수 계산이다.
   기존 결과 등급과 우선순위는 읽기만 하고 바꾸지 않는다. 금액은 모두 만원 단위 정수로 다룬다(1억 원 = 10,000).
   검증: npm test */
export const PLAN = (() => {
  const EOK = 10000;
  const ACTIONS = { p: '현장조사 및 우선 정비 검토', r: '추가 누수탐사 및 정밀조사', d: '결측 자료 확보 후 재평가', m: '정기점검 및 상태 추적' };
  const SURVEY = { none: '미확인', need: '현장조사 필요', yes: '정비 필요 확인', no: '정비 불필요', sim: '가상 정비 필요 확인' };
  const WORK = { '': '미정', fix: '보수', swap: '교체' };
  // 시연과 실제 검토는 입력을 따로 둔다. 시연에는 실제 조사 결과를, 실제 검토에는 가상 확인을 넣을 수 없다
  const MODES = { demo: { name: '시연', survey: ['none', 'need', 'no', 'sim'] }, real: { name: '실제 검토', survey: ['none', 'need', 'yes', 'no'] } };
  const STATES = { in: '정비계획 반영', next: '차후 검토', survey: '추가 현장조사', data: '자료 보완', watch: '정기점검' };
  const BUDGETS = [50, 100, 150, 200]; // 빠른 선택과 시나리오 비교에 쓰는 예산(억 원)
  const LIMIT = { budget: 200 * EOK, unit: 1000 * EOK, cost: 1000 * EOK, years: 60, disc: 30 };
  const defaults = () => ({ budget: 100 * EOK, mode: 'data', unit: 66800, survey: {}, must: {}, work: {}, cost: {}, note: {},
    econ: { capex: null, mode: 'total', benefit: null, rate: 8, om: 0, years: 20, disc: 4.5 } });

  const num = (v, min, max, or) => typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.min(v, max) : or;
  const pickMap = (m, ok) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).filter(([, v]) => ok(v)));
  // 저장해 둔 입력이 깨졌거나 범위를 벗어나면 그 값만 기본값으로 되돌린다
  function clean(x, mode) {
    const d = defaults(), i = x && typeof x === 'object' ? x : {}, e = i.econ && typeof i.econ === 'object' ? i.econ : {};
    const opt = v => v === null || v === undefined ? null : num(v, 0, 1e9, null), cost = v => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= LIMIT.cost;
    return { budget: Math.round(num(i.budget, 0, LIMIT.budget, d.budget)), mode: i.mode === 'unit' ? 'unit' : 'data', unit: Math.round(num(i.unit, 1, LIMIT.unit, d.unit)),
      survey: pickMap(i.survey, v => mode ? MODES[mode].survey.includes(v) : Object.hasOwn(SURVEY, v)), must: pickMap(i.must, v => v === true), work: pickMap(i.work, v => Object.hasOwn(WORK, v)), cost: pickMap(i.cost, cost), note: pickMap(i.note, v => typeof v === 'string' && v.trim() !== '' && v.length <= 500),
      econ: { capex: opt(e.capex), mode: e.mode === 'rate' ? 'rate' : 'total', benefit: opt(e.benefit), rate: num(e.rate, 0, 100, d.econ.rate), om: num(e.om, 0, 1e9, 0), years: Math.round(num(e.years, 1, LIMIT.years, d.econ.years)), disc: num(e.disc, 0, LIMIT.disc, d.econ.disc) } };
  }

  // 예상 정비 비용. 직접 입력 → 자료의 예상 공사비(백만원) → 연장(m→km) × 단가. 연장이 없으면 만들지 않고 비워 둔다
  function costOf(o, input) {
    if (has(input.cost[o.id])) return { v: input.cost[o.id], from: '직접 입력' };
    if (input.mode === 'data' && o.cost > 0) return { v: Math.round(o.cost * 100), from: '기존 예상 공사비' };
    if (o.len > 0) return { v: Math.round(o.len / 1000 * input.unit), from: '연장 × km당 단가' };
    return { v: null, from: '비용 입력 필요' };
  }
  const isConfirmed = s => s === 'yes' || s === 'sim';

  // pipes는 기존 우선순위 순서 그대로 받는다
  function simulate(pipes, input) {
    const rows = pipes.map((o, i) => { const survey = input.survey[o.id] ?? 'none', c = costOf(o, input);
      return { id: o.id, o, base: i + 1, survey, confirmed: isConfirmed(survey), must: !!input.must[o.id], work: isConfirmed(survey) ? input.work[o.id] ?? '' : '', action: ACTIONS[o.grade], cost: c.v, costFrom: c.from, rank: null, cum: null, planned: false, short: null, hold: null }; });
    // 필수로 지정한 관로를 먼저 두고, 각 묶음 안에서는 기존 우선순위를 지킨다. 막히면 멈추고 아래 순위로 건너뛰지 않는다
    const cand = rows.filter(r => r.confirmed), queue = [...cand.filter(r => r.must), ...cand.filter(r => !r.must)];
    let spend = 0, stop = null;
    queue.forEach((r, i) => { r.rank = i + 1;
      if (stop) r.hold = 'after';
      else if (r.cost === null) { r.hold = 'cost'; stop = r; }
      else if (spend + r.cost > input.budget) { r.hold = 'budget'; r.short = spend + r.cost - input.budget; stop = r; }
      else { spend += r.cost; r.planned = true; r.cum = spend; } });
    for (const r of rows) r.state = r.planned ? 'in' : r.confirmed ? 'next' : r.survey === 'no' ? 'watch' : r.survey === 'need' || r.o.grade === 'p' || r.o.grade === 'r' ? 'survey' : r.o.grade === 'd' ? 'data' : 'watch';
    const sum = (a, f) => a.reduce((s, r) => s + (f(r) ?? 0), 0), inn = queue.filter(r => r.planned), out = queue.filter(r => !r.planned), must = rows.filter(r => r.must), mustCand = must.filter(r => r.confirmed);
    const need = sum(queue, r => r.cost), mustCost = sum(mustCand, r => r.cost);
    return { rows, queue, stop, sum: { budget: input.budget, spend, left: input.budget - spend, n: inn.length, m: sum(inn, r => r.o.len), cand: queue.length, candM: sum(queue, r => r.o.len), rate: queue.length ? inn.length / queue.length * 100 : null,
      unmet: out.length, unmetM: sum(out, r => r.o.len), need, needMissing: queue.filter(r => r.cost === null).length, lenMissing: queue.filter(r => !(r.o.len > 0)).length, more: Math.max(0, need - input.budget), over: Math.max(0, spend - input.budget),
      must: must.length, mustCost, mustShort: Math.max(0, mustCost - input.budget), mustOut: must.filter(r => !r.planned).map(r => r.id), mustWait: must.filter(r => !r.confirmed).map(r => r.id) } };
  }

  // 초기 사업비는 시작 시점, 편익과 유지관리비는 매년 말에 생긴다고 본다
  function economics({ capex, benefit, om = 0, years, disc }) {
    if (!(capex > 0)) return { ok: false, why: 'empty', breakeven: null };
    const r = disc / 100, factor = r === 0 ? years : (1 - (1 + r) ** -years) / r, pvc = capex + om * factor, breakeven = capex / factor + om, base = { capex, benefit, om, years, disc, factor, pvc, breakeven };
    if (!has(benefit)) return { ...base, ok: false, why: 'benefit' };
    const pvb = benefit * factor, bc = pvb / pvc, net = benefit - om;
    return { ...base, ok: true, pvb, bc, npv: pvb - pvc, net, payback: net > 0 ? capex / net : null, pass: +bc.toFixed(12) >= 1 };
  }
  function projectEcon(sim, input) {
    const e = input.econ, capex = e.capex ?? sim.sum.spend;
    return economics({ capex, benefit: e.mode === 'rate' ? capex * e.rate / 100 : e.benefit, om: e.om, years: e.years, disc: e.disc });
  }

  const eok = v => (v / EOK).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const km = m => (m / 1000).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const bcText = e => { let d = 2; while (d < 8 && (+e.bc.toFixed(d) >= 1) !== e.pass) d++; return e.bc.toFixed(d); }; // 반올림이 1을 넘어 보이지 않게 한다
  const verdict = e => e.ok ? e.pass ? '해당 가정에서 경제적 타당성 확보 가능' : '경제적 타당성 추가 검토 필요' : e.why === 'empty' ? '정비계획에 반영된 관로가 없어 분석할 수 없음' : '경제성 검토 자료 보완 필요';
  const payText = e => !e.ok ? '산정 불가' : e.payback === null ? '회수 불가' : `${e.payback.toFixed(1)}년`;

  const signalText = o => Object.values(o.sig).join(', ') || '확인된 신호 없음';
  function reason(r, sim) { // 선정 또는 미선정 근거
    const s = sim.stop;
    if (r.planned) return `${r.must ? '필수 지정, ' : ''}후보 ${r.rank}순위. 누적 ${eok(r.cum)}억 원으로 가용 예산 ${eok(sim.sum.budget)}억 원 이내`;
    if (r.hold === 'budget') return `후보 ${r.rank}순위이나 예산이 ${eok(r.short)}억 원 부족`;
    if (r.hold === 'cost') return `후보 ${r.rank}순위이나 예상 정비 비용이 없어 예산을 배분할 수 없음`;
    if (r.hold === 'after') return `후보 ${r.rank}순위. 앞 순위 ${s.id}에서 ${s.hold === 'cost' ? '비용이 정해지지 않아' : '예산이 부족해'} 배분을 멈춤`;
    if (r.survey === 'no') return '현장조사 결과 정비 불필요로 입력됨';
    return r.state === 'survey' ? '정비 필요성이 현장조사로 확인되지 않음' : r.state === 'data' ? `${r.o.miss.map(k => NEED[k]).join(', ')} 자료가 없어 판단할 수 없음` : '확인된 이상 신호가 없음';
  }
  function follow(r) { // 후속 업무
    if (r.planned) return r.survey === 'sim' ? '실제 현장조사로 정비 필요성 확인 후 정비 방법 결정과 설계 검토' : r.work ? `${WORK[r.work]} 설계 검토와 사업 승인 절차 진행` : '정비 방법(보수·교체) 결정과 설계 검토';
    if (r.hold === 'cost') return '예상 정비 비용 입력 후 다시 검토';
    if (r.confirmed) return '추가 예산 확보 또는 다음 연도 계획에서 재검토';
    if (r.survey === 'no') return '정기점검을 이어가고 새 신호가 생기면 재평가';
    if (r.state === 'survey') return r.o.grade === 'r' ? '누수탐사와 정밀조사 후 결과 입력' : '현장조사 일정 수립 후 결과 입력';
    return r.state === 'data' ? `${r.o.miss.map(k => NEED[k]).join(', ')} 자료 확보 후 재평가` : '주기적으로 점검하고 자료 갱신 시 재평가';
  }
  function opinion(r, sim) { // 종합 검토 문장. 값은 모두 계산 결과에서 가져온다
    const o = r.o, sigs = Object.values(o.sig), name = GRADES[o.grade].name, wearName = o.sc?.ok ? ['', '상태양호', '노후진행', '노후추정'][o.sc.grade] : '';
    const a = `${r.id} 관로는 ${sigs.length ? `${sigs.join(', ')} 신호로` : o.miss.length ? `확인된 신호는 없으나 ${o.miss.map(k => NEED[k]).join(', ')} 자료가 없어` : '확인된 이상 신호가 없어'} '${name}'${name.endsWith('링') ? '으로' : '로'} 평가되었다.`;
    const b = has(o.dia) && has(o.homes) ? ` 관경 ${o.dia}mm로 수용가 ${o.homes.toLocaleString('ko-KR')}가구에 물을 공급하는 관로${wearName ? `이며, 노후도는 '${wearName}'이다` : '이다'}.` : wearName ? ` 노후도는 '${wearName}'이다.` : '';
    const seen = r.survey === 'sim' ? '가상 현장조사에서 정비가 필요한 것으로 가정했으며(실제 조사 결과 아님)' : '현장조사에서 정비 필요성이 확인되었으며';
    if (r.planned) return `${a}${b} ${seen}, ${r.must ? '필수 관로로 지정된 ' : ''}후보 ${r.rank}순위로 가용 예산 ${eok(sim.sum.budget)}억 원 안에 들어(누적 ${eok(r.cum)}억 원) 우선 정비계획 반영을 검토할 것을 권고한다.`;
    if (r.confirmed) return `${a}${b} ${seen}, ${r.hold === 'budget' ? `후보 ${r.rank}순위에서 예산이 ${eok(r.short)}억 원 부족해` : r.hold === 'cost' ? '예상 정비 비용이 정해지지 않아' : `앞 순위 ${sim.stop.id}에서 예산 배분이 멈춰`} 이번 계획에 반영하지 못했다. ${r.hold === 'cost' ? '예상 정비 비용을 입력한 뒤 다시 검토' : '추가 예산을 확보하거나 다음 연도 계획에서 재검토'}할 것을 권고한다.`;
    if (r.survey === 'no') return `${a}${b} 현장조사 결과 정비가 필요하지 않은 것으로 입력되어 정기점검을 이어갈 것을 권고한다.`;
    if (r.state === 'survey') return `${a}${b} 정비 필요성이 아직 현장에서 확인되지 않았으므로 ${o.grade === 'r' ? '누수탐사와 정밀조사' : '현장조사'} 이후 정비계획 반영 여부를 검토할 것을 권고한다.`;
    return r.state === 'data' ? `${a}${b} 자료를 확보한 뒤 다시 평가할 것을 권고한다.` : `${a}${b} 정기점검과 상태 추적을 이어갈 것을 권고한다.`;
  }

  // 예산이 어디까지 쓰였고 다음 후보에 얼마가 더 필요한지
  const short = v => (v / EOK).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  function guide(sim) {
    const s = sim.sum, x = sim.stop;
    if (!s.cand) return '';
    if (!x) return `후보 ${s.cand}개소를 모두 반영하고 ${eok(s.left)}억 원이 남습니다.`;
    return x.hold === 'cost' ? `다음 우선순위 ${x.id} 관로의 예상 비용이 없어 선정을 멈추었습니다. 비용을 입력하면 이어서 선정합니다.` : `현재 잔여 예산은 ${eok(s.left)}억 원입니다. 다음 우선순위 ${x.id} 관로를 정비계획에 반영하려면 ${eok(x.short)}억 원의 추가 예산이 필요합니다.`;
  }
  // 종합 검토 의견 세 문단. 개소 수, 금액, 근거를 모두 계산 결과에서 가져온다
  function summary(sim, mode) {
    const s = sim.sum, x = sim.stop, inn = sim.rows.filter(r => r.planned), cnt = k => sim.rows.filter(r => r.state === k).length, must = inn.filter(r => r.must).length;
    const now = inn.length ? `가용 예산 ${short(s.budget)}억 원을 기준으로 기존 정비 우선순위가 높은 관로 ${s.n}개소(${km(s.m)}km)를 ${mode === 'demo' ? '가상 ' : ''}정비계획에 반영하였습니다. 예상 사업비는 ${eok(s.spend)}억 원이고 잔여 예산은 ${eok(s.left)}억 원입니다.`
      : s.cand ? `가용 예산 ${short(s.budget)}억 원으로는 정비계획에 반영할 수 있는 관로가 없습니다.` : '정비 필요가 확인된 관로가 없어 정비계획을 구성하지 않았습니다.';
    const n = f => inn.filter(f).length, why = [['반복 사고', n(r => r.o.repeat)], ['단발 사고', n(r => r.o.sig.leaks && !r.o.repeat)], ['민원', n(r => r.o.sig.complaints)], ['정비 이력', n(r => r.o.sig.repair)], ['매설환경', n(r => r.o.sig.env)], ['수압·공급', n(r => r.o.sig.supply)], ['노후도(노후추정)', n(r => r.o.sc?.ok && r.o.sc.grade === 3)]].filter(v => v[1]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const top = inn[0], sigs = top && Object.values(top.o.sig);
    const because = !inn.length ? '반영된 관로가 없어 선정 근거를 제시하지 않았습니다.' : `${must ? `필수로 지정한 ${must}개소를 먼저 반영하였습니다. ` : ''}${why.length ? `주요 근거는 ${why.map(([t, v]) => `${t} ${v}개소`).join(', ')}입니다(중복 포함). ` : ''}우선순위가 가장 높은 ${top.id} 관로에서는 ${sigs.length ? `${sigs.join(', ')} 신호를 확인하였습니다.` : '이상 신호를 확인하지 못하였습니다.'}`;
    const next = [];
    if (s.mustShort) next.push(`필수 정비 후보를 모두 반영하려면 ${eok(s.mustShort)}억 원이 더 필요합니다.`);
    if (x?.hold === 'budget') next.push(`미반영 후보 ${s.unmet}개소는 추가 예산을 확보하거나 다음 연도 계획에서 재검토가 필요합니다.`);
    if (x?.hold === 'cost') next.push(`${x.id} 관로의 예상 비용을 정한 뒤 미반영 후보 ${s.unmet}개소의 재검토가 필요합니다.`);
    if (cnt('survey')) next.push(`추가 현장조사 대상 ${cnt('survey')}개소는 조사 결과에 따라 후속 검토가 필요합니다.`);
    if (cnt('data')) next.push(`자료 보완 대상 ${cnt('data')}개소는 결측 자료를 확보한 뒤 재평가가 필요합니다.`);
    if (mode === 'demo' && s.cand) next.push('정비가 필요하다고 가정한 관로는 실제 현장조사로 확인이 필요합니다.');
    return { now, because, next: next.join(' ') || '정기점검을 이어가고 자료가 갱신되면 재평가가 필요합니다.' };
  }
  const plain = t => t.replace(/남습니다/g, '남는다').replace(/필요합니다/g, '필요하다').replace(/입니다/g, '이다').replace(/합니다/g, '한다').replace(/습니다/g, '다'); // 화면 문장을 보고서 문체로 바꾼다

  // 검산: 위 계산을 쓰지 않고 처음부터 다른 방식으로 다시 센다. 화면과 보고서의 숫자를 이 값과 맞춰 본다
  function audit(pipes, input) {
    const cost = {}, cum = {}, planned = []; let spend = 0, need = 0, m = 0, candM = 0, cand = 0, open = true;
    for (const must of [true, false]) for (const o of pipes) {
      const s = input.survey[o.id]; if (s !== 'yes' && s !== 'sim' || !!input.must[o.id] !== must) continue;
      cand++; candM += o.len || 0;
      const v = input.cost[o.id] ?? (input.mode === 'data' && o.cost > 0 ? Math.round(o.cost * 100) : o.len > 0 ? Math.round(o.len * input.unit / 1000) : null);
      cost[o.id] = v; if (v !== null) need += v;
      if (open && v !== null && spend + v <= input.budget) { spend += v; m += o.len || 0; cum[o.id] = spend; planned.push(o.id); } else open = false;
    }
    const e = input.econ, capex = e.capex ?? spend, benefit = e.mode === 'rate' ? capex * e.rate / 100 : e.benefit;
    let pvb = 0, pvc = capex, f = 0; for (let y = 1; y <= e.years; y++) { const d = 1 / (1 + e.disc / 100) ** y; pvb += (benefit ?? 0) * d; pvc += e.om * d; f += d; } // 해마다 더한다
    const has1 = capex > 0, has2 = has1 && benefit !== null;
    return { cost, cum, planned, spend, need, m, cand, unmet: cand - planned.length, unmetM: candM - m, left: input.budget - spend, more: Math.max(0, need - input.budget), rate: cand ? planned.length / cand * 100 : null, capex,
      pvb: has2 ? pvb : null, pvc: has1 ? pvc : null, bc: has2 ? pvb / pvc : null, npv: has2 ? pvb - pvc : null, breakeven: has1 ? capex / f + e.om : null };
  }
  return { EOK, ACTIONS, SURVEY, WORK, MODES, STATES, BUDGETS, LIMIT, defaults, clean, costOf, simulate, economics, projectEcon, eok, short, km, bcText, verdict, payText, signalText, reason, follow, opinion, guide, summary, plain, audit };
})();
