/* 노후도 간접평가 점수 엔진. 화면과 무관한 순수 계산이며 기존 결과 등급(v0.2)에는 관여하지 않는다.
   근거: 환경부 「상수관로 정밀조사 매뉴얼」(2020.06 개정판) 2.6 간접평가, 표 2-2~2-5
   검증: npm test */
export const SCORE = (() => {
  const has = v => v !== null && v !== undefined && v !== '';
  // 구간표: [상한, 조건값]. 원문의 '초과/이하' 표기에 따라 상한을 포함한다
  const upTo = rows => v => rows.find(([max]) => v <= max)[1];
  // 구간표: [하한, 조건값]. 관경은 원문이 '미만/이상'이라 하한을 포함한다
  const from = rows => v => { const r = rows.find(([min]) => v >= min); return r[1]; };
  const oneOf = map => v => Object.hasOwn(map, v) ? map[v] : null;
  const INF = Infinity;
  const AGE = upTo([[10, 1], [20, .7], [30, .35], [INF, 0]]);
  // 표 2-2. ci 주철관종, sp 강관, pl 플라스틱관
  const TABLE = {
    dia: { name: '관경', unit: 'mm', ci: from([[800, 1], [500, .7], [300, .35], [0, 0]]),
      sp: v => v > 700 && v < 800 ? null : from([[1200, 1], [800, .7], [500, .35], [0, 0]])(v) }, // 700~800mm 구간은 원문 표에 없다
    age: { name: '매설년수', unit: '년', ci: AGE, sp: AGE, pl: AGE },
    li: { name: '수질부식성(LI)', unit: '', ci: v => v >= 0 ? 1 : v >= -1 ? .7 : v >= -2 ? .35 : 0 },
    soil: { name: '토양부식성', unit: 'Ω·cm', ci: upTo([[700, 0], [1000, .2], [1200, .5], [1500, .8], [2000, .9], [INF, 1]]),
      sp: upTo([[1000, 0], [2000, .2], [5000, .5], [10000, .8], [INF, 1]]) },
    cp: { name: '전기방식', unit: '', sp: oneOf({ '무': 0, '유': 1 }) },
    depth: { name: '매설깊이', unit: 'm', ci: upTo([[1, .1], [2, 1], [3, .75], [INF, 0]]) },
    road: { name: '도로 형태', unit: '', ci: oneOf({ '고속·산업도로': 0, '편도2차선이상': .5, '편도1차선': .7, '이면도로(보도)': 1 }) },
    pmax: { name: '최대수압', unit: 'kgf/㎠', ci: upTo([[3, 1], [5, .7], [7, .35], [INF, 0]]) },
    breaks: { name: '파손건수', unit: '건/km·년', ci: upTo([[.25, 1], [.5, .75], [.75, .5], [1, .25], [INF, 0]]),
      main: upTo([[.025, 1], [.05, .75], [.075, .5], [.1, .25], [INF, 0]]) }, // 표 2-2 주1) 송수관로
    valves: { name: '밸브·급수전 밀도', unit: '개/100m', ci: upTo([[1, 1], [3, .7], [5, .35], [INF, 0]]) }, // 송수관로는 개/1km로 환산해 넣는다
    fill: { name: '토양종류', unit: '', pl: oneOf({ '자갈': 0, '자갈섞인 흙': .35, '일반토사': .7, '모래': 1 }) } };
  TABLE.li.sp = TABLE.li.ci;
  for (const k of ['depth', 'road', 'pmax', 'breaks', 'valves']) TABLE[k].sp = TABLE[k].pl = TABLE[k].ci; // 세 관종의 조건이 같다
  // 표 2-3 가중치, 표 2-5 등급 하한 [Ⅰ, Ⅱ]. main은 괄호 안의 송수관 기준
  const TYPES = {
    CIP: { name: 'CIP/D(C)IP', group: 'ci', dist: [65, 55], main: [75, 65], w: { dia: .065, age: .234, li: .085, soil: .098, depth: .032, road: .039, pmax: .103, breaks: .227, valves: .117 } },
    CML: { name: 'CML-DCIP', group: 'ci', dist: [45, 35], main: [55, 40], w: { dia: .052, age: .236, li: .034, soil: .071, depth: .038, road: .040, pmax: .125, breaks: .248, valves: .156 } },
    SP: { name: 'SP', group: 'sp', dist: [45, 35], main: [60, 40], w: { dia: .098, age: .255, li: .041, soil: .059, cp: .118, depth: .028, road: .037, pmax: .083, breaks: .194, valves: .087 } },
    PL: { name: 'PE/PVC', group: 'pl', dist: [45, 35], main: null, w: { age: .05, depth: .047, road: .055, pmax: .187, breaks: .323, valves: .178, fill: .16 } } };
  const STATES = { 1: ['Ⅰ', '상태양호'], 2: ['Ⅱ', '노후진행'], 3: ['Ⅲ', '노후추정'] };
  const COR = upTo([[10, 100], [20, 90], [30, 80], [INF, 75]]); // 표 2-4
  const clean = n => +n.toFixed(9); // 0.1+0.2 같은 부동소수 오차가 경계 판정을 바꾸지 않게 한다

  const gradeOf = (type, line, score) => { const g = TYPES[type]?.[line]; return !g ? null : score >= g[0] ? 1 : score >= g[1] ? 2 : 3; };

  /* 입력: { type, line: 'dist'|'main', items: { 항목: { v, shown, src, why } }, block: [보류 사유] }
     v가 없으면 그 항목은 평가 불가이고, 하나라도 평가 불가이면 최종 점수를 내지 않는다.
     매뉴얼은 결측 항목을 추가조사로 채우게 하며(2.6.2) 빼거나 임의 값을 넣는 방법은 두지 않는다. */
  function calc({ type, group, line = 'dist', items, block = [] }) {
    const T = TYPES[type], g = T?.group ?? group, keys = Object.keys(T?.w ?? TYPES[g === 'ci' ? 'CML' : g]?.w ?? {});
    const rows = keys.map(k => {
      const it = items[k] ?? {}, t = TABLE[k], w = T ? T.w[k] : null; let f = null, why = it.why ?? '';
      if (has(it.v)) {
        const bad = typeof it.v === 'number' && (!Number.isFinite(it.v) || (it.v < 0 && k !== 'li'));
        f = bad ? null : (line === 'main' && t.main ? t.main : t[g])(it.v);
        if (f === null) why = bad ? '값이 올바르지 않음' : '원문 표에 없는 조건이라 판정 불가';
      } else why ||= '자료 없음';
      return { k, name: t.name, unit: t.unit, v: it.v ?? null, shown: it.shown ?? null, src: it.src ?? '', f, w, fw: f === null || w === null ? null : clean(f * w), why: f === null ? why : '' };
    });
    const missing = rows.filter(r => r.f === null), age = items.age?.v, cor = has(age) && age >= 0 ? COR(age) : null;
    const holds = [...block, ...(!T && !block.length ? ['관종을 판별할 수 없음'] : [])];
    const base = { type: T ? type : null, typeName: T?.name ?? null, line, rows, missing, cor, holds };
    if (!T || missing.length || holds.length || cor === null) return { ...base, ok: false, sumFW: null, sumW: null, score: null, grade: null };
    const sumFW = clean(rows.reduce((s, r) => s + r.fw, 0)), sumW = clean(rows.reduce((s, r) => s + r.w, 0)), score = clean(sumFW / sumW * cor), grade = gradeOf(type, line, score);
    return { ...base, ok: true, sumFW, sumW, score, grade };
  }
  // 조사구간 점수: 관로연장 가중평균(2.6.5)
  const average = list => clean(list.reduce((s, x) => s + x.score * x.len, 0) / list.reduce((s, x) => s + x.len, 0));
  // 반올림한 표시가 등급 경계를 넘어 보이면 자릿수를 늘린다
  const text = (r) => { let d = 2; while (d < 6 && gradeOf(r.type, r.line, +r.score.toFixed(d)) !== r.grade) d++; return r.score.toFixed(d); };
  return { TABLE, TYPES, STATES, COR, calc, gradeOf, average, text };
})();
