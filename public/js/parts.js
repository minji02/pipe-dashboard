import { has, GRADES, ORDER, NEED, AREAS } from '/shared/rules.js';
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
const pipeHref = o => '#/pipe/' + encodeURIComponent(o.id);
const stack = a => `<div class="stack" role="img" aria-label="${ORDER.map(g => GRADES[g].short + ' ' + count(a, g) + '건').join(', ')}">${ORDER.map(g => { const n = count(a, g);
  return n ? `<i class="f-${g}" style="flex:${n}" data-tip="${GRADES[g].short}\n${n}건, ${pct(n, a.length)}">${n / a.length >= .055 ? `<span>${n}</span>` : ''}</i>` : ''; }).join('')}</div>`;
const NODATA = '<p class="none">표시할 자료가 없습니다</p>';
const empty = `<div class="card empty"><b>조건에 맞는 관로가 없습니다</b><p>필터를 줄이거나 초기화해 보세요.</p><button class="btn" data-act="reset">필터 초기화</button></div>`;
const head = (t, sub, extra = '') => `<div class="head"><div><h1 id="title">${t}</h1><p>${sub}</p></div>${extra}</div><!--slot-->`;
const bar = (label, v, max, text, cls = '', tip = '') => `<div class="row"${tip ? ` data-tip="${tip}"` : ''}><span>${label}</span><div class="track"><i class="${cls}" style="width:${v / max * 100}%"></i></div><b class="num">${text}</b></div>`;

const RAMP = [[220, 233, 241], [47, 120, 171]]; // 농도 양 끝색
// 지도에서 바꿔 볼 수 있는 값. of: 블록 b의 관로 x로 값(%)을 구한다. lo~hi가 농도의 양 끝이다
const VIEWS = {
  rate: { name: '유수율', what: '블록 유수율', lo: 25, hi: 45, ends: ['25% 이하', '45% 이상'], of: (x, b) => DATA.blocks[b].rate },
  need: { name: '정비 필요성', what: '우선 현장확인 비율', lo: 0, hi: 40, ends: ['0%', '40% 이상'], of: x => x.length ? count(x, 'p') / x.length * 100 : null },
  data: { name: '자료 품질', what: '빈 자료가 있는 관로 비율', lo: 0, hi: 60, ends: ['0%', '60% 이상'], of: x => x.length ? x.filter(o => o.miss.length).length / x.length * 100 : null } };
const mapKey = () => { const v = VIEWS[st.map]; return `<div class="legend"><span>${v.what}</span><span>${v.ends[0]} <i class="ramp"></i> ${v.ends[1]}</span></div>`; };
const mapTabs = () => `<div class="mtabs" role="group" aria-label="지도에 표시할 값">${Object.entries(VIEWS).map(([k, v]) => `<button data-map="${k}" aria-pressed="${st.map === k}">${v.name}</button>`).join('')}</div>`;
function blockMap(a) { // a: 블록 조건만 뺀 현재 필터 결과
  const V = VIEWS[st.map];
  const zones = Object.keys(GEO.blocks).filter(b => DATA.blocks[b]).map(b => {
    const x = a.filter(o => o.block === b), n = count(x, 'p'), v = V.of(x, b), t = Math.max(0, Math.min((v - V.lo) / (V.hi - V.lo), 1)), [px, py] = GEO.label[b], g = GEO.blocks[b], on = st.F.block === b, txt = v === null ? '-' : v.toFixed(1) + '%';
    const c = v === null ? '#DDE3E7' : `rgb(${RAMP[0].map((s, i) => Math.round(s + (RAMP[1][i] - s) * t))})`, at = `style="transform-origin:${px + 37}px ${py + 11}px"`;
    return { on, html: `<g class="zone${on ? ' hot' : st.F.block ? ' off' : ''}" ${at} role="button" tabindex="0" data-zone="${b}" aria-pressed="${on}" aria-label="${b}블록, 관로 ${x.length}개, 우선 현장확인 ${n}건, ${V.what} ${txt}">
      <path d="${g.fill}" fill="${c}" stroke="${c}" stroke-width=".6"/><path class="inner" d="${g.inner}"/><path class="edge" d="${g.edge}"/></g>`,
      label: `<g class="lab${on ? ' hot' : ''}" ${at} data-zone="${b}" data-tip="${b}블록 관로 ${x.length}개\n우선 현장확인 ${n}건\n유수율 ${DATA.blocks[b].rate}%\n빈 자료가 있는 관로 ${x.filter(o => o.miss.length).length}개" aria-hidden="true"><rect x="${px - 12}" y="${py - 20}" width="98" height="52" rx="6"/><text class="t1" x="${px + 37}" y="${py}">${b} ${esc(DATA.blocks[b].area || '블록')}</text><text class="t2" x="${px + 37}" y="${py + 20}">${txt}</text></g>` }; });
  return `<div class="map"><svg viewBox="0 0 ${GEO.w} ${GEO.h}" role="group" aria-label="블록 지도, ${V.what}"><path d="${GEO.land}" fill="#DFE6EA"/><g class="town" fill="#7A868E" font-size="12">${(GEO.towns || []).map(([t, x, y]) => `<text x="${x}" y="${y}">${esc(t)}</text>`).join('')}</g>${zones.sort((p, q) => p.on - q.on).map(z => z.html).join('')}${zones.map(z => z.label).join('')}</svg></div>`;
}
const blockName = b => `${b}블록${DATA.blocks[b]?.area ? ` ${esc(DATA.blocks[b].area)}` : ''}`;
const blockFacts = b => { const d = DATA.blocks[b]; return `<div class="bf"><b class="bt">${blockName(b)}${d.assumed ? ' <span class="mute small">가상 수치</span>' : ''}</b><dl>${[['유수율', d.rate + '%'], ['야간최소유량', d.night + '㎥/h'], ['추정누수량', won(d.leak) + '㎥/일']].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl><a class="link small" href="#/block/${b}">${b}블록 자세히 보기</a></div>`; };
const blockStacks = a => `<div class="cmp">${Object.keys(DATA.blocks).map(k => { const y = a.filter(o => o.block === k);
  return `<a href="#/block/${k}"${st.F.block === k ? ' class="on"' : ''} aria-label="${k}블록 자세히 보기"><span class="h"><b>${blockName(k)}</b><span class="small mute">관로 ${y.length}개</span></span>${y.length ? stack(y) : ''}</a>`; }).join('')}</div>${legend()}`;
// 등급별 관로 수. 누르면 그 등급의 목록으로 간다
const gradeStrip = a => `<section class="card gs" aria-label="등급별 관로 수"><a href="#/list" data-set="grade:"><span>전체 관로</span><b>${a.length}<small>개</small></b></a>${ORDER.map(g => `<a href="#/list" data-set="grade:${g}"${g === 'p' && count(a, g) ? ' class="p"' : ''}><span>${dot(g)}${GRADES[g].short}</span><b>${count(a, g)}<small>개</small></b><em>${pct(count(a, g), a.length)}</em></a>`).join('')}</section>`;
// 판단 근거: 확인된 신호를 건수와 함께, 신호가 없으면 왜 그 등급인지 적는다
const reason = o => o.n ? `<span class="sgs">${Object.values(o.sig).map(t => `<span class="sg">${esc(t.replace(/[()]/g, ''))}</span>`).join('')}${o.miss.length ? `<span class="mute small lk2">빈 자료 ${o.miss.length}개</span>` : ''}</span>`
  : o.miss.length ? `<span class="rs">신호 없음, <b>${o.miss.map(k => NEED[k]).join(', ')}</b> 자료 없음</span>` : '<span class="mute">신호 없음, 자료 충분</span>';
const rankOf = o => ALL.indexOf(o) + 1; // 서버가 우선순위순으로 보낸다

const CLUE = { complaints: '민원이 있었음', leaks: '누수·파손이 있었음', repair: '최근 보수·갱생함', env: '매설환경이 취약함', supply: '단수·출수불량이 있었음' };
function clueBars(a, pre = '') { // 신호(정비가 필요할 수 있다는 단서) 종류별 관로 수
  const d = Object.keys(CLUE).map(k => [k, a.filter(o => k in o.sig).length]).sort((x, y) => y[1] - x[1]), max = Math.max(1, d[0][1]);
  return `<p class="sub">정비가 필요할 수 있다는 단서가 나온 관로 수</p><div class="bars">${d.map(([k, n]) => `<a href="#/list" data-set="${pre}sig:${k}"${n && n === d[0][1] ? ' class="max"' : ''}><span>${CLUE[k]}<b>${n}</b></span><div class="track"><i style="width:${n / max * 100}%"></i></div></a>`).join('')}</div>`;
}
function missBars(a) { // 비어 있는 자료 항목별 관로 수
  const d = Object.keys(NEED).map(k => [k, a.filter(o => o.miss.includes(k)).length]).sort((x, y) => y[1] - x[1]), max = Math.max(1, d[0][1]);
  return `<p class="sub">관로 ${a.length}개 중 ${a.filter(o => o.miss.length).length}개에 빈 자료가 있음</p><div class="bars">${d.map(([k, n]) => `<a href="#/list" data-set="miss:${k}"><span>${NEED[k]}<b>${n}</b></span><div class="track"><i style="width:${n / max * 100}%"></i></div></a>`).join('')}</div>`;
}

export { dot, badge, LEVELS, level, lv, signals, leaks, pipeHref, stack, NODATA, empty, head, bar, blockMap, mapKey, mapTabs, blockName, blockFacts, blockStacks, gradeStrip, reason, rankOf, clueBars, missBars };
