// 원자료(data/pipes.json) → 화면에 보낼 평가 결과. 결과 등급(v0.2)과 노후도 점수를 여기서 한 번만 계산한다
import { SCORE } from '../shared/score.js';
import { ORDER, NEED, has } from '../shared/rules.js';

// 실제 자료의 열 이름이 다르면 COL과 SCOL만 바꾼다
const COL = { id:'id', loc:'loc', block:'block', mat:'mat', dia:'dia', year:'year', len:'len', use:'use', leaks:'leaks', pressure:'pressure',
  outage:'outage', complaints:'complaints', env:'env', repair:'repair', homes:'homes', road:'road', alt:'alt', cost:'cost' };
/* 노후도 간접평가: 기존 관로 자료 → 점수 엔진 입력
   아래 열이 자료에 생기면 자동으로 계산에 쓰인다. 지금 자료에 없는 열은 평가 불가로 표시한다. */
const SCOL = { lining:'lining', li:'li', soil:'soil', cp:'cp', depth:'depth', roadType:'roadType', pmax:'pmax', breaks:'breaks3', breakYears:'breakYears', section:'section', valves:'valves', fill:'fillSoil' };
const NONE = '해당 없음';
const repairYear = v => { const m = /\((\d{4})\)/.exec(v || ''); return m ? +m[1] : null; };

export function buildDashboard(DATA) {
  if (!Array.isArray(DATA?.pipes)) throw Error('자료에 pipes 목록이 없습니다');
  const NOW = +(DATA.asOf || '2026').slice(0, 4);

  function evaluate(raw) {
    const o = {}; for (const k in COL) o[k] = raw[COL[k]] ?? null;
    const s = {};
    if (o.leaks >= 2) s.leaks = `반복 사고 ${o.leaks}건`; else if (o.leaks === 1) s.leaks = '단발 사고 1건';
    if (o.outage >= 1) s.supply = `단수·출수불량 ${o.outage}건`;
    if (o.complaints >= 1) s.complaints = o.complaints >= 2 ? `민원 반복 ${o.complaints}건` : '민원 1건';
    if (has(o.env) && o.env !== NONE) s.env = o.env;
    const ry = repairYear(o.repair);
    if (/^(보수|갱생)/.test(o.repair || '') && (ry === null || NOW - ry < 5)) s.repair = `${o.repair.slice(0, 2)} 이력${ry ? ` (${ry}년)` : ''}`;
    o.sig = s; o.n = Object.keys(s).length; o.repeat = o.leaks >= 2;
    o.miss = Object.keys(NEED).filter(k => !has(o[k])); o.full = (10 - o.miss.length) * 10;
    o.age = has(o.year) ? NOW - o.year : null;
    o.grade = o.repeat || o.n >= 2 ? 'p' : o.n === 1 ? 'r' : o.miss.length ? 'd' : 'm';
    return o;
  }
  const RAW = new Map(DATA.pipes.map(x => [x[COL.id], x]));
  const sect = {}; for (const x of RAW.values()) { const k = x[SCOL.section]; if (has(k)) (sect[k] ??= []).push(x); }
  // 샘플에 넣은 가상 값은 출처에 밝힌다. 실제 자료에서 assumed를 빼면 표시도 사라진다
  const ASSUMED = new Set(DATA.assumed || []), srcOf = k => ASSUMED.has(SCOL[k]) ? '가상 값' : `자료 열 ${SCOL[k]}`;
  function pipeType(o, raw) { // 관종 판별
    const line = raw[SCOL.lining];
    if (o.mat === '강관') return { type: 'SP' };
    if (o.mat === 'PE관' || o.mat === 'PVC관') return { type: 'PL' };
    if (o.mat === '주철관') return { type: 'CIP' };
    if (o.mat === '덕타일주철관') return line === '시멘트모르터' ? { type: 'CML' } : line === '무라이닝' ? { type: 'CIP' }
      : { group: 'ci', block: ['덕타일주철관의 시멘트모르터 라이닝 여부가 없어 가중치(CIP/D(C)IP 또는 CML-DCIP)를 정할 수 없음'] };
    return { block: [`'${o.mat}'은 매뉴얼의 간접평가 대상 관종이 아님`] };
  }
  function scoreOf(o) {
    const raw = RAW.get(o.id), t = pipeType(o, raw), main = /송수/.test(o.use || ''), n = k => { const v = raw[SCOL[k]]; return has(v) ? v : null; };
    const reg = '관로대장', num = (k, u, why) => { const v = n(k); return { v, shown: v === null ? null : v + u, src: v === null ? '' : srcOf(k), why }; };
    const block = [...(t.block || []), ...(/급수관/.test(o.use || '') ? ['급수관은 매뉴얼의 조사 대상(송수·배수관로)이 아니며 등급 기준도 없음'] : []), ...(main && t.type === 'PL' ? ['PE/PVC 송수관은 원문에 등급 기준이 없음'] : [])];
    // 파손건수: 최근 3년(최소 1년) 자연 파손을 조사구간 전체 연장으로 환산(2.6.2~2.6.3)
    const S = has(n('section')) ? sect[n('section')] : null, full = S && S.every(x => has(x[SCOL.breaks]) && x[COL.len] > 0), yrs = n('breakYears'), yOk = yrs >= 1 && yrs <= 3 && S?.every(x => x[SCOL.breakYears] === yrs);
    const km = full ? S.reduce((s, x) => s + x[COL.len], 0) / 1000 : 0, sum = full ? S.reduce((s, x) => s + x[SCOL.breaks], 0) : 0, br = full && yOk ? +(sum / km / yrs).toFixed(9) : null;
    const vd = has(n('valves')) && o.len > 0 ? +(n('valves') / o.len * (main ? 1000 : 100)).toFixed(9) : null;
    const road = n('roadType') ?? (o.road === '이면도로' ? '이면도로(보도)' : null);
    return SCORE.calc({ ...t, line: main ? 'main' : 'dist', block, items: {
      dia: { v: o.dia, shown: has(o.dia) ? o.dia + 'mm' : null, src: `${reg} 관경` },
      age: { v: o.age, shown: has(o.age) ? `${o.age}년 (${o.year}년 매설)` : null, src: `${reg} 매설연도`, why: '매설연도 없음' },
      li: num('li', '', '배수지·정수장의 LI 측정값 없음'),
      soil: num('soil', 'Ω·cm', '토양비저항 측정값 없음'),
      cp: num('cp', '', '전기방식 유무 없음'),
      depth: num('depth', 'm', '매설깊이 없음'),
      road: { v: road, shown: n('roadType') ?? o.road, src: n('roadType') !== null ? srcOf('roadType') : `${reg} 도로 구분`, why: has(o.road) ? '차선 수를 알 수 없어 매뉴얼의 도로 구분으로 바꿀 수 없음' : '도로 형태 없음' },
      pmax: n('pmax') !== null ? num('pmax', 'kgf/㎠') : { v: null, shown: has(o.pressure) ? `수압 ${o.pressure.toFixed(1)}kgf/㎠` : null, src: '운영 자료 수압', why: has(o.pressure) ? '기존 수압이 최대수압인지 확인되지 않음' : '최대수압 없음' },
      breaks: br !== null ? { v: br, shown: `${+br.toFixed(3)}건/km·년`, src: `${ASSUMED.has(SCOL.breaks) ? '가상 값, ' : ''}조사구간 ${n('section')}: ${yrs}년 ${sum}건, ${+km.toFixed(3)}km` }
        : { v: null, shown: has(o.leaks) ? `최근 5년 ${o.leaks}건` : null, src: '누수·파손 이력', why: has(o.leaks) ? full && yOk ? '' : '최근 3년 자연 파손 건수와 조사구간 구분이 필요함' : '파손 이력 없음' },
      valves: { v: vd, shown: vd === null ? null : `${+vd.toFixed(2)}개/${main ? '1km' : '100m'}`, src: vd === null ? '' : srcOf('valves'), why: '밸브·분기점 수 없음' },
      fill: num('fill', '', '되메움 토양종류 없음') } });
  }


  const scored = DATA.pipes.map(evaluate); scored.forEach(o => { o.sc = scoreOf(o); });
  // 같은 결과 등급 안의 순서: 사고 반복성 → 노후도 → 공급 영향(관경, 수용가) → 연식 → 관로번호
  // 노후도는 점수가 아니라 등급으로 견준다(관종마다 기준 점수가 다르다). 산출 보류는 양호로 볼 수 없어 상태양호보다 앞에 둔다
  const wear = o => o.sc.grade === 3 ? 3 : o.sc.grade === 2 ? 2 : o.sc.ok ? 0 : 1;
  const cmp = (a, b) => (b.leaks ?? -1) - (a.leaks ?? -1) || wear(b) - wear(a) || b.dia - a.dia || b.homes - a.homes || (b.age ?? -1) - (a.age ?? -1) || a.id.localeCompare(b.id);
  const ALL = scored.sort((a, b) => ORDER.indexOf(a.grade) - ORDER.indexOf(b.grade) || cmp(a, b));
  // 직전 자료로 평가한 등급과 지금 등급이 다른 관로만 업데이트로 본다
  const UPDATES = (DATA.updates?.before || []).map(({ id, ...old }) => { const raw = DATA.pipes.find(x => x[COL.id] === id), now = ALL.find(o => o.id === id); if (!now) return null;
    const was = evaluate({ ...raw, ...Object.fromEntries(Object.entries(old).map(([k, v]) => [COL[k], v])) });
    return was.grade === now.grade ? null : { now, was, keys: Object.keys(old) }; }).filter(Boolean).sort((a, b) => ALL.indexOf(a.now) - ALL.indexOf(b.now));
  return { asOf: DATA.asOf ?? null, since: DATA.updates?.since ?? null, blocks: DATA.blocks || {}, assumed: DATA.assumed || [], pipes: ALL,
    updates: UPDATES.map(({ now, was, keys }) => ({ id: now.id, was, keys })) };
}
