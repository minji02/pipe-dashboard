import { has, GRADES, ORDER, AREAS } from '/shared/rules.js';
import { esc, won, pct } from './util.js';
import { DATA, GEO, ALL } from './data.js';
import { st, count } from './state.js';

/* ── 공통 조각 ── */
const dot = g => `<i class="dot f-${g}" aria-hidden="true"></i>`;
const badge = o => `<span class="tag t-${o.grade}">${GRADES[o.grade].short}</span>`;
const legend = () => `<div class="legend">${ORDER.map(g => `<span>${dot(g)}${GRADES[g].short}</span>`).join('')}</div>`;
// 신호 강도: 강은 반복 사고 규칙과 같고, 중·약 구분은 제안이라 등급 판정에 쓰지 않는다
const LEVELS = { 3: ['강', '문제가 반복됨', '반복 사고(2건 이상)'], 2: ['중', '문제가 실제로 있었음', '단발 사고, 민원, 단수·출수불량'], 1: ['약', '문제가 생길 수 있는 조건', '매설환경, 정비 이력'] };
const level = (o, k) => k === 'leaks' && o.repeat ? 3 : ['leaks', 'complaints', 'supply'].includes(k) ? 2 : 1;
const lv = n => `<span class="lv lv${n}">${LEVELS[n][0]}</span>`;
const signals = o => !o.n ? '<span class="mute">신호 없음</span>' : `<span class="sgs">${Object.keys(o.sig).map(k =>
  `<span class="sg">${k !== 'leaks' ? AREAS[k] : o.repeat ? '반복 사고' : '단발 사고'}</span>`).join(' ')}</span>`;
const leaks = o => has(o.leaks) ? o.leaks + '건' : '<span class="na"><span>자료 없음</span></span>';
const lack = o => o.miss.length ? `없음 ${o.miss.length}` : '<span class="mute">충분</span>';
const pipeHref = o => '#/pipe/' + encodeURIComponent(o.id);
const stack = a => `<div class="stack" role="img" aria-label="${ORDER.map(g => GRADES[g].short + ' ' + count(a, g) + '건').join(', ')}">${ORDER.map(g => { const n = count(a, g);
  return n ? `<i class="f-${g}" style="flex:${n}" data-tip="${GRADES[g].short}\n${n}건, ${pct(n, a.length)}">${n / a.length >= .055 ? `<span>${n}</span>` : ''}</i>` : ''; }).join('')}</div>`;
const NODATA = '<p class="none">표시할 자료가 없습니다</p>';
const empty = `<div class="card empty"><b>조건에 맞는 관로가 없습니다</b><p>필터를 줄이거나 초기화해 보세요.</p><button class="btn" data-act="reset">필터 초기화</button></div>`;
const head = (t, sub, extra = '') => `<div class="head"><div><h1 id="title">${t}</h1><p>${sub}</p></div>${extra}</div><!--slot-->`;
const bar = (label, v, max, text, cls = '', tip = '') => `<div class="row"${tip ? ` data-tip="${tip}"` : ''}><span>${label}</span><div class="track"><i class="${cls}" style="width:${v / max * 100}%"></i></div><b class="num">${text}</b></div>`;

const rate = (b, label) => `<div class="rate"><span>${label}</span><b>${DATA.blocks[b].rate}%</b><div class="track"><i style="width:${DATA.blocks[b].rate}%"></i></div></div>`;

const SPOT = { A: [160, 196], B: [318, 196], C: [466, 100] }, RAMP = [[220, 233, 241], [47, 120, 171]], CAP = 40; // 이름표 위치, 농도 양 끝색, 농도 상한(%)
function blockMap(a) { // a: 블록 조건만 뺀 현재 필터 결과. 농도 = 블록 안 우선 현장확인 비율
  const zones = Object.keys(GEO.blocks).filter(b => DATA.blocks[b]).map(b => {
    const x = a.filter(o => o.block === b), n = count(x, 'p'), v = x.length ? n / x.length * 100 : 0, t = Math.min(v / CAP, 1), [px, py] = SPOT[b], g = GEO.blocks[b], on = st.F.block === b;
    const c = x.length ? `rgb(${RAMP[0].map((s, i) => Math.round(s + (RAMP[1][i] - s) * t))})` : '#DDE3E7';
    return { on, html: `<g class="zone${on ? ' hot' : st.F.block ? ' off' : ''}" style="transform-origin:${px + 47}px ${py + 11}px" role="button" tabindex="0" data-zone="${b}" aria-pressed="${on}" aria-label="${b}블록, 관로 ${x.length}개, 우선 현장확인 ${n}건, 유수율 ${DATA.blocks[b].rate}%">
      <path d="${g.fill}" fill="${c}" stroke="${c}" stroke-width=".6"/><path class="inner" d="${g.inner}"/><path class="edge" d="${g.edge}"/></g>`,
      label: `<g class="lab${on ? ' hot' : ''}" style="transform-origin:${px + 47}px ${py + 11}px" data-zone="${b}" aria-hidden="true"><g class="nm"><rect x="${px - 12}" y="${py - 20}" width="68" height="30" rx="5"/><text class="t1" x="${px}" y="${py}">${b}블록</text></g><g class="pk"><rect x="${px - 12}" y="${py - 20}" width="124" height="64" rx="5"/><text class="t1" x="${px}" y="${py}">${b}블록</text><text class="t2" x="${px}" y="${py + 18}">우선 확인 ${n}건</text><text x="${px}" y="${py + 34}">유수율 ${DATA.blocks[b].rate}%</text></g></g>` }; });
  return `<div class="map"><svg viewBox="0 0 ${GEO.w} ${GEO.h}" role="group" aria-label="블록 지도"><path d="${GEO.land}" fill="#DFE6EA"/><g fill="#7A868E" font-size="12"><text x="14" y="318">애월읍</text><text x="590" y="78">조천읍</text></g>${zones.sort((p, q) => p.on - q.on).map(z => z.html).join('')}${zones.map(z => z.label).join('')}</svg></div>`;
}
function blockPanel(a) { // 지도에서 고른 범위(전체 또는 한 블록)의 요약 카드
  const b = st.F.block, x = b ? a.filter(o => o.block === b) : a, P = count(x, 'p'), R = x.filter(o => o.repeat).length, first = x.find(o => o.grade === 'p'), d = DATA.blocks[b];
  const top = `<div class="sum1"><span class="n1${P ? '' : ' zero'}">${P}<small>건</small></span><div><b>우선 현장확인 필요</b><span class="mute">관로 ${x.length}개 중 ${pct(P, x.length)}</span></div></div>
    <dl class="sum2"><div><dt>누수·파손 반복</dt><dd>${R}건</dd></div><div><dt>1순위 관로</dt><dd>${first ? `<a href="${pipeHref(first)}">${esc(first.id)}</a>` : '없음'}</dd></div>`;
  if (!b) return `<header><h2>전체 블록 요약</h2><a class="link small" href="#/list" data-set="grade:p">목록 보기</a></header>${top}</dl><div class="cmp">${Object.keys(DATA.blocks).map(k => { const y = a.filter(o => o.block === k);
    return `<button data-zone="${k}" aria-label="${k}블록 요약 보기"><span class="h"><b>${k}블록</b><span class="small"><span class="mute">유수율</span> <b>${DATA.blocks[k].rate}%</b></span></span>${y.length ? stack(y) : ''}</button>`; }).join('')}</div>${legend()}`;
  return `<header><h2>${b}블록 요약</h2><a class="link small" href="#/block/${b}">자세히 보기</a></header>${top}<div><dt>야간최소유량</dt><dd>${d.night}㎥/h</dd></div><div><dt>추정누수량</dt><dd>${won(d.leak)}㎥/일</dd></div></dl>
    <div class="info">${rate(b, '유수율')}<a class="link" href="#/list">${b}블록 관로 목록 보기</a></div>`;
}

const CLUE = { complaints: '민원이 있었음', leaks: '누수·파손이 있었음', repair: '최근 보수·갱생함', env: '매설환경이 취약함', supply: '단수·출수불량이 있었음' };
function clueBars(a, pre = '') { // 신호(정비가 필요할 수 있다는 단서) 종류별 관로 수
  const d = Object.keys(CLUE).map(k => [k, a.filter(o => k in o.sig).length]).sort((x, y) => y[1] - x[1]), max = Math.max(1, d[0][1]);
  return `<p class="sub">정비가 필요할 수 있다는 단서가 나온 관로 수</p><div class="bars">${d.map(([k, n]) => `<a href="#/list" data-set="${pre}sig:${k}"${n && n === d[0][1] ? ' class="max"' : ''}><span>${CLUE[k]}<b>${n}</b></span><div class="track"><i style="width:${n / max * 100}%"></i></div></a>`).join('')}</div>`;
}
function donut(a) {
  const R = 54, C = 2 * Math.PI * R; let at = 0;
  const arcs = a.length ? ORDER.map(g => { const n = count(a, g), l = n / a.length * C, gap = n && n < a.length ? 2.5 : 0, h = n ? `<circle r="${R}" cx="72" cy="72" fill="none" stroke="${{ p: 'var(--g1)', r: 'var(--g2)', d: 'var(--g4)', m: 'var(--g3)' }[g]}" stroke-width="15" stroke-dasharray="${Math.max(l - gap, .8)} ${C}" stroke-dashoffset="${-at}" transform="rotate(-90 72 72)" data-tip="${GRADES[g].short}\n${n}건, ${pct(n, a.length)}"/>` : ''; at += l; return h; }).join('')
    : `<circle r="${R}" cx="72" cy="72" fill="none" stroke="#E1E6EA" stroke-width="15"/>`;
  return `<svg width="150" height="150" viewBox="0 0 144 144" role="img" aria-label="결과 등급 비율">${arcs}<text x="72" y="70" text-anchor="middle" font-size="26" font-weight="800" fill="#262B2F">${a.length}</text><text x="72" y="87" text-anchor="middle" font-size="11.5" fill="#66717A">${a.length < ALL.length ? '/ ' + ALL.length + ' ' : '전체 '}관로</text></svg>`;
}

export { dot, badge, LEVELS, level, lv, signals, leaks, lack, pipeHref, stack, NODATA, empty, head, bar, blockMap, blockPanel, clueBars, donut, CAP };
