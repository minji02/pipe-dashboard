import { AREAS } from '/shared/rules.js';

/* ── 상태 ── */
const blank = () => ({ q:'', block:'', grade:'', mat:'', dmin:'', dmax:'', amin:'', amax:'', sig:'', miss:'' });
const SORTS = { pri: ['우선순위순', () => 0], id: ['관로번호순', (a, b) => a.id.localeCompare(b.id)], age: ['연식순', (a, b) => (b.age ?? -1) - (a.age ?? -1)],
  // 관종마다 등급 기준 점수가 달라 등급(Ⅲ 먼저)을 앞세우고, 같은 등급은 낮은 점수부터. 산출 보류는 맨 뒤
  sc: ['노후도순', (a, b) => (b.sc.grade ?? 0) - (a.sc.grade ?? 0) || (a.sc.score ?? 0) - (b.sc.score ?? 0)] };
const PER = 20;
const st = { F: blank(), sort: 'pri', pg: 1, view: [], more: false, map: 'rate', updOpen: false, updHidden: false }; // 필터, 정렬, 쪽, 현재 결과, 상세 필터 열림, 지도 보기, 업데이트 알림
const DETAIL = ['sig', 'mat', 'dmin', 'dmax', 'amin', 'amax']; // 상세 필터 안에 접어 두는 조건
// 목록 조건은 새로고침해도 남도록 이 탭에만 저장한다
const KEEP = 'pipe-list-v1', keep = { save: () => { try { sessionStorage.setItem(KEEP, JSON.stringify({ F: st.F, sort: st.sort, pg: st.pg })); } catch {} },
  load: () => { try { const v = JSON.parse(sessionStorage.getItem(KEEP)); if (!v) return; for (const k in st.F) if (typeof v.F?.[k] === 'string') st.F[k] = v.F[k]; if (SORTS[v.sort]) st.sort = v.sort; if (v.pg > 0) st.pg = v.pg; } catch {} } };
const listed = () => [...st.view].sort(SORTS[st.sort][1]); // view는 이미 우선순위순(등급 → cmp)
// 신호 필터. 항목 이름은 표의 신호 태그와 같다
const SIGS = { leaks: ['사고·누수 전체', o => 'leaks' in o.sig], repeat: ['반복 사고', o => o.repeat], single: ['단발 사고', o => o.leaks === 1],
  ...Object.fromEntries(['complaints', 'repair', 'env', 'supply'].map(k => [k, [AREAS[k], o => k in o.sig]])), none: ['신호 없음', o => !o.n] };
keep.load(); if (st.F.sig && !SIGS[st.F.sig]) st.F.sig = '';
const match = (o, skip) => {
  const q = st.F.q.trim().toLowerCase();
  return (!q || (o.id + ' ' + o.loc).toLowerCase().includes(q)) && (skip === 'block' || !st.F.block || o.block === st.F.block) && (skip === 'grade' || !st.F.grade || o.grade === st.F.grade)
    && (!st.F.mat || o.mat === st.F.mat) && (st.F.dmin === '' || o.dia >= +st.F.dmin) && (st.F.dmax === '' || o.dia <= +st.F.dmax)
    && ((st.F.amin === '' && st.F.amax === '') || (o.age !== null && (st.F.amin === '' || o.age >= +st.F.amin) && (st.F.amax === '' || o.age <= +st.F.amax)))
    && (!st.F.sig || SIGS[st.F.sig][1](o)) && (!st.F.miss || o.miss.includes(st.F.miss));
};
const active = () => Object.entries(st.F).filter(([, v]) => v !== '');
const count = (a, g) => a.filter(o => o.grade === g).length;

export { blank, SORTS, PER, st, DETAIL, keep, listed, SIGS, match, active, count };
