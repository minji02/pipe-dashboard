import { SCORE } from '/shared/score.js';
import { VERSION, has, GRADES, ORDER, NEED, AREAS } from '/shared/rules.js';
import { esc, won, pct } from './util.js';
import { DATA, UPDATES, ALL, ASSUMED } from './data.js';
import { SORTS, PER, st, listed, match, active, count } from './state.js';
import { jejuCard, regionNow, jejuPage } from './jeju.js';
import { planPage, planCard } from './plan.js';
import { reportPage } from './report.js';
import { dot, badge, LEVELS, level, lv, signals, leaks, pipeHref, stack, NODATA, empty, head, bar, blockMap, mapKey, mapTabs, blockName, blockFacts, blockStacks, gradeStrip, reason, rankOf, clueBars, missBars } from './parts.js';

const why = o => o.repeat ? '반복 사고가 확인되어 강한 신호로 봅니다.' + (o.n > 1 ? ` 다른 영역의 신호도 ${o.n - 1}개 있습니다.` : '')
  : o.n >= 2 ? `서로 다른 평가 영역에서 신호 ${o.n}개가 겹쳤습니다.` : o.n === 1 ? '평가 영역 한 곳에서 신호가 확인됐습니다.'
  : o.miss.length ? '확인된 신호는 없지만, 없는 자료가 있어 양호하다고 볼 수 없습니다.' : '확보된 자료에서 신호가 확인되지 않았습니다.';

/* ── 페이지 ── */
const PAGES = {
  '': { name:'요약', icon:'<rect x="3" y="3" width="7" height="8" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="15" width="7" height="6" rx="1"/>', draw: home },
  list: { name:'후보 목록', icon:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', draw: list },
  plan: { name:'정비계획 시뮬레이션', icon:'<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', draw: planPage },
  report: { name:'사업 검토보고서', icon:'', draw: reportPage },
  quality: { name:'자료 품질', icon:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.700 3.600 3 8 3s8-1.300 8-3V5M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3"/>', draw: quality },
  jeju: { name:'제주 실제 현황', icon:'<path d="M3 21h18M5 21V10l7-6 7 6v11M10 21v-6h4v6"/>', draw: jejuPage },
  criteria: { name:'평가 기준', icon:'<path d="M5 3h11l3 3v15H5zM9 9h6M9 13h6M9 17h4"/>', draw: criteria } };

const SEEN = 'pipe-update-seen', store = { get: () => { try { return localStorage.getItem(SEEN); } catch { return null; } }, set: v => { try { localStorage.setItem(SEEN, v); } catch {} } };
st.updHidden = store.get() === DATA.asOf; // 닫은 알림은 다음 자료가 들어올 때까지 다시 띄우지 않는다
function updateAlert() { // 새 자료로 등급이 바뀐 관로가 있을 때만 나온다
  if (!UPDATES.length || st.updHidden) return '';
  const up = UPDATES.filter(u => u.now.grade === 'p').length, [, mm, dd] = DATA.since.split('-'), val = (o, k) => has(o[k]) ? (typeof o[k] === 'number' ? o[k] + '건' : o[k]) : '자료 없음';
  return `<section class="alert${up ? '' : ' calm'}" aria-label="업데이트"><div class="barw"><button class="bar1" data-act="upd" aria-expanded="${st.updOpen}" aria-controls="upd-more"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.500v.01"/></svg><span class="msg"><span>${up ? `우선 현장확인으로 바뀐 관로 <b>${up}건</b>` : `등급이 바뀐 관로 <b>${UPDATES.length}건</b>`}</span><span>${+mm}월 ${+dd}일 이후 업데이트</span></span><span class="to"><span class="tt">${st.updOpen ? '접기' : '상세 정보'}</span></span></button>
    <button class="x" data-act="upd-close" aria-label="업데이트 알림 삭제" title="알림 삭제"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
    <ul class="more" id="upd-more"${st.updOpen ? '' : ' hidden'}>${UPDATES.map(({ now, was, keys }) => `<li><a href="${pipeHref(now)}">${esc(now.id)}</a><span class="nw">${now.block}블록</span><span class="ch">${badge(was)}<i aria-label="에서">→</i>${badge(now)}</span><span>${keys.map(k => `${AREAS[k] || k} ${esc(val(was, k))} → ${esc(val(now, k))}`).join(', ')}</span></li>`).join('')}</ul></section>`;
}
function home() {
  const a = st.view, free = ALL.filter(o => match(o, 'block')), P = count(a, 'p'), top = a.filter(o => o.grade === 'p').slice(0, 5), b = st.F.block;
  return head('정비 필요성 요약', `${esc(DATA.asOf)} 기준${b ? `, ${blockName(b)}만 보는 중 <button class="link small again2" data-zone="">전체 블록 보기</button>` : ''}${UPDATES.length && st.updHidden ? ` <button class="link small again2" data-act="upd-show">업데이트 ${UPDATES.length}건 다시 보기</button>` : ''}`) +
  updateAlert() + gradeStrip(a) + `<div class="grid top2">
    <section class="card"><header><h2>구좌·성산 블록</h2>${mapTabs()}</header>${blockMap(free)}<div class="mapnote">${mapKey()}</div><p class="note mapn">${st.map === 'rate' && regionNow ? `구좌·성산 전체 <b>${regionNow[1]}%</b>는 ${regionNow[2]}년 실제 유수율이고, 블록별 수치는 가상입니다. ` : '관로 자료는 샘플입니다. '}블록 경계는 예시이며 실제 급수 구역이 아닙니다.</p>${b ? blockFacts(b) : ''}</section>
    <section class="card first" aria-live="polite"><header><h2>먼저 확인할 관로</h2>${b ? `<button class="chip bc" data-zone="" aria-label="${blockName(b)} 선택 해제"><span>${blockName(b)}</span><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="#CBD3D9"/><path d="m5.5 5.5 5 5m0-5-5 5" stroke="#262B2F" stroke-width="1.3" stroke-linecap="round"/></svg></button>` : '<span class="mute small">전체 블록</span>'}</header>${scoreLegend()}${top.length ? `<ol>${top.map(o => `<li${risk(o)}><a href="${pipeHref(o)}"><b class="rk">${rankOf(o)}</b><span class="who"><span><b class="id">${esc(o.id)}</b> <span class="mute small">${o.block}블록 ${esc(o.loc)}</span></span>${reason(o)}</span><span class="sco nw">${scoreCell(o)}</span><span class="go" aria-hidden="true">›</span></a></li>`).join('')}</ol><a class="btn pri" href="#/list" data-set="grade:p">${b ? b + '블록 ' : ''}우선 현장확인 ${P}건 모두 보기</a>` : `<p class="none">${a.length ? '우선 현장확인 후보가 없습니다' : '표시할 자료가 없습니다'}</p>`}</section>
  </div>
  <div class="grid three">
    <section class="card col"><header><h2>블록별 등급 분포</h2></header>${blockStacks(free)}</section>
    <section class="card col"><header><h2>어떤 문제가 많았나</h2></header>${a.length ? clueBars(a) : NODATA}</section>
    <section class="card col"><header><h2>어떤 자료가 비었나</h2><a class="link small" href="#/quality"${b ? ` data-set="block:${b}"` : ''}>자료 품질 보기</a></header>${a.length ? missBars(a) : NODATA}</section>
  </div>${jejuCard()}`;
}
const table = (rows, blk = true) => `<div class="subrow"><p class="sub">관로를 누르면 상세 페이지로 이동합니다</p>${scoreLegend()}</div><div class="scroll"><table class="list"><thead><tr><th>관로번호</th>${scoreTh()}<th class="mat">관종, 관경</th><th>신호</th><th class="num lk">누수·파손</th>${blk ? '<th class="hide">블록</th>' : ''}<th class="go"></th></tr></thead><tbody>${rows.map(o =>
  `<tr${risk(o)} data-go="${pipeHref(o)}"><td><a class="id" href="${pipeHref(o)}">${esc(o.id)}</a><small class="loc2">${esc(o.loc)}</small></td><td class="num nw">${scoreCell(o)}</td><td class="mat">${esc(o.mat)} <span class="nw">${o.dia}mm</span></td><td>${signals(o)}</td><td class="num nw lk">${leaks(o)}</td>${blk ? `<td class="hide nw">${o.block}블록</td>` : ''}<td class="go" aria-hidden="true">›</td></tr>`).join('')}</tbody></table></div>`;

function list() {
  const pool = ALL.filter(o => match(o, 'grade')), a = listed(), last = Math.max(1, Math.ceil(a.length / PER)); st.pg = Math.min(st.pg, last);
  const h = head('정비 필요성 검토 후보 목록', '관로를 누르면 판단 근거와 없는 자료를 볼 수 있습니다.', `<button class="btn" id="csv"${st.view.length ? ` title="현재 결과 ${st.view.length}건을 저장합니다"` : ' disabled title="내보낼 결과가 없습니다"'}>CSV 내보내기${st.view.length ? ` <span class="cnt">${st.view.length}건</span>` : ''}</button>`);
  const tabs = `<div class="tabs" role="group" aria-label="등급별 보기"><button data-grade="" aria-pressed="${!st.F.grade}">전체<b>${pool.length}</b></button>${ORDER.map(g => `<button data-grade="${g}" aria-pressed="${st.F.grade === g}">${GRADES[g].short}<b>${count(pool, g)}</b></button>`).join('')}</div>`;
  const top = `<div class="sortbar"><span class="total" role="status"><b>총 관로 <i>${a.length}</i>건</b></span>
    <div class="sorts" role="group" aria-label="정렬 기준"><b>정렬 기준</b>${Object.keys(SORTS).map(k => `<button data-sort="${k}" aria-pressed="${st.sort === k}">${SORTS[k][0]}</button>`).join('')}</div></div>`;
  if (!a.length) return h + (pool.length ? tabs : '') + top + empty;
  const nav = last > 1 ? `<nav class="pages" aria-label="쪽 이동"><button data-page="${st.pg - 1}"${st.pg === 1 ? ' disabled' : ''}>이전</button>${Array.from({ length: last }, (_, i) => `<button data-page="${i + 1}"${st.pg === i + 1 ? ' aria-current="page"' : ''} aria-label="${i + 1}쪽">${i + 1}</button>`).join('')}<button data-page="${st.pg + 1}"${st.pg === last ? ' disabled' : ''}>다음</button></nav>` : '';
  const pri = st.sort === 'pri';
  return h + tabs + top + `<section class="card"><div class="subrow"><p class="sub">${pri ? '등급, 누수·파손 횟수, 노후도, 관경, 수용가 순으로 매긴 순위입니다' : '관로를 누르면 상세 페이지로 이동합니다'}</p>${scoreLegend()}</div><div class="scroll"><table class="all"><thead><tr>${pri ? '<th class="num rk">순위</th>' : ''}<th>관로번호</th><th>결과 등급</th><th>판단 근거</th>${scoreTh()}<th class="c-loc">위치</th><th class="c-mat">관종, 관경</th><th class="num c-age">연식</th><th class="num c-home">수용가</th><th class="go"></th></tr></thead><tbody>${a.slice((st.pg - 1) * PER, st.pg * PER).map(o =>
    `<tr${risk(o)} data-go="${pipeHref(o)}">${pri ? `<td class="num rk">${rankOf(o)}</td>` : ''}<td><a class="id" href="${pipeHref(o)}">${esc(o.id)}</a><small class="loc2">${o.block}블록 ${esc(o.loc)}</small></td><td>${badge(o)}</td><td class="c-why">${reason(o)}</td><td class="num nw">${scoreCell(o)}</td><td class="c-loc nw">${o.block}블록 ${esc(o.loc)}</td><td class="c-mat nw">${esc(o.mat)} ${o.dia}mm</td><td class="num c-age nw">${o.age === null ? '<span class="mute">없음</span>' : o.age + '년'}</td><td class="num c-home">${won(o.homes)}</td><td class="go" aria-hidden="true">›</td></tr>`).join('')}</tbody></table></div>${nav}</section>`;
}
// 간접평가 점수 계산 내역. 관로 상세와 평가 기준의 원문 예시가 같이 쓴다
const stName = g => `${SCORE.STATES[g][0]}등급 ${SCORE.STATES[g][1]}`; // 원문 표기. CSV에 쓴다
// 화면에서는 신호등 색으로 보인다: 1 상태양호 초록, 2 노후진행 노랑, 3 노후추정 빨강
const light = g => `<i class="tl tl${g}" role="img" aria-label="${SCORE.STATES[g][1]}" title="${SCORE.STATES[g][1]}"></i>`;
const lightName = g => `<span class="nw"><i class="tl tl${g}" aria-hidden="true"></i>${SCORE.STATES[g][1]}</span>`;
// 후보 목록과 요약·블록 표가 같이 쓰는 노후도 열
const scoreTh = () => `<th class="num">노후도${ASSUMED.size ? '(가상)' : ''}</th>`;
const scoreCell = o => o.sc.ok ? `${SCORE.text(o.sc)}<i class="u">점</i>${light(o.sc.grade)}` : '<span class="mute">산출 보류</span>';
const risk = o => o.sc.grade === 3 ? ' class="risk"' : '';
const scoreLegend = () => `<div class="legend tlg"><b>노후도</b>${[3, 2, 1].map(lightName).join('')}</div>`;
function scoreTable(r) {
  const na = '<span class="mute">평가 불가</span>', num = (v, d) => v === null ? '<span class="mute">-</span>' : v.toFixed(d);
  return `<div class="scroll"><table class="sct"><thead><tr><th>평가 항목</th><th>입력값</th><th class="num">조건값</th><th class="num">가중치</th><th class="num">가중 점수</th></tr></thead><tbody>${r.rows.map(x => `<tr${x.f === null ? ' class="quiet"' : ''}><td class="nw"><b>${x.name}</b></td>
    <td>${x.shown === null ? '<span class="mute">자료 없음</span>' : esc(x.shown)}${x.f === null ? `<small>${esc(x.why)}</small>` : x.src ? `<small>출처: ${esc(x.src)}</small>` : ''}</td><td class="num nw">${x.f === null ? na : x.f.toFixed(2)}</td><td class="num">${num(x.w, 3)}</td><td class="num">${num(x.fw, 4)}</td></tr>`).join('')}</tbody>
    ${r.ok ? `<tfoot><tr><td colspan="3"><b>합계</b></td><td class="num"><b>${r.sumW.toFixed(3)}</b></td><td class="num"><b>${r.sumFW.toFixed(4)}</b></td></tr></tfoot>` : ''}</table></div>`;
}
function scoreSteps(r) {
  if (r.ok) return `<p class="calc"><span>가중 점수 합 ${r.sumFW.toFixed(4)}</span> ÷ <span>가중치 합 ${r.sumW.toFixed(3)}</span> × <span>매설연수 보정계수 ${r.cor}</span> = <b>${SCORE.text(r)}점</b></p>`;
  const why = [...r.holds, ...(r.missing.length ? [`평가 항목 ${r.rows.length}개 중 ${r.missing.length}개 평가 불가: ${r.missing.map(x => x.name).join(', ')}`] : []), ...(r.cor === null ? ['매설연도가 없어 보정계수를 정할 수 없음'] : [])];
  return `<div class="hold"><b>점수를 내지 않은 이유</b><ul>${why.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>`;
}
const cutText = (t, line) => { const g = SCORE.TYPES[t][line]; return g ? [`${g[0]}점 이상`, `${g[1]}~${g[0]}점`, `${g[1]}점 미만`].map((t, i) => `<span class="cut">${light(i + 1)}${t}</span>`).join('') : '등급 기준 없음'; };
const MANUAL = '환경부 「상수관로 정밀조사 매뉴얼」(2020.06)';
function scoreCard(o) {
  const r = o.sc, m = [['적용 관종', esc(r.typeName ?? '판별 불가')], ['매설연수 보정계수', r.cor === null ? '정할 수 없음' : `${r.cor} (${o.age}년)`], ['등급 기준', r.type ? cutText(r.type, r.line) : '관종 판별 후 적용']];
  return `<section class="card" id="score" tabindex="-1" style="margin-bottom:14px"><header><h2>노후도 간접평가 점수${ASSUMED.size ? '<span class="tag t-d" style="margin-left:8px">가상 값 포함</span>' : ''}</h2><span class="mute small">점수가 높을수록 양호</span></header>
    <div class="sctop"><div>${r.ok ? `<span class="n1">${SCORE.text(r)}<small>점</small></span><b>${lightName(r.grade)}</b>` : `<b class="wait">산출 보류</b><span class="mute">평가 가능 ${r.rows.length - r.missing.length} / ${r.rows.length || '-'}개 항목</span>`}</div>
    <dl>${m.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl></div>
    ${scoreSteps(r)}${r.rows.length ? scoreTable(r) : ''}<p class="note">기준: ${MANUAL} 표 2-2~2-5. 위의 결과 등급과는 별개인 예측값입니다. 매뉴얼은 여러 관로를 묶은 조사구간 단위로 등급을 확정하고 직접평가로 확인합니다.</p></section>`;
}
// 원문 부록 D의 관로 201334(구간 G6). 엔진이 원문과 같은 점수를 내는지 화면에서도 확인한다. 수압은 부록에 45로 적혀 있고 조건값 0.70에 맞춰 4.5로 읽었다
const SAMPLE = () => SCORE.calc({ type: 'CML', items: { dia: { v: 250, shown: '250mm' }, age: { v: 18, shown: '18년' }, li: { v: -1.93, shown: '-1.93' }, soil: { v: 12246, shown: '12,246Ω·cm' }, depth: { v: 2, shown: '2.0m' },
  road: { v: '이면도로(보도)', shown: '이면도로(보도)' }, pmax: { v: 4.5, shown: '4.5kgf/㎠' }, breaks: { v: 0, shown: '0건/km·년' }, valves: { v: 3.75, shown: '3.75개/100m' } } });
function scoreRules() {
  const T = Object.entries(SCORE.TYPES), r = SAMPLE(), cor = [['0~10년', 10], ['10년 초과~20년', 20], ['20년 초과~30년', 30], ['30년 초과', 31]];
  return `<section class="card" style="margin-bottom:14px"><header><h2>노후도 간접평가 점수</h2><span class="mute small">${MANUAL}</span></header>
    <p class="sub" style="font-size:14px">점수 = (조건값 × 가중치의 합 ÷ 가중치의 합) × 매설연수 보정계수. 항목이 하나라도 비면 점수를 내지 않습니다. 결과 등급은 바꾸지 않고, 같은 등급 안의 우선순위에만 씁니다.</p>
    <div class="scroll"><table><thead><tr><th>항목별 가중치</th>${T.map(([, t]) => `<th class="num">${t.name}</th>`).join('')}</tr></thead><tbody>${Object.entries(SCORE.TABLE).map(([k, t]) => `<tr><td class="nw"><b>${t.name}</b></td>${T.map(([, y]) => `<td class="num">${y.w[k]?.toFixed(3) ?? '<span class="mute">-</span>'}</td>`).join('')}</tr>`).join('')}
      <tr><td class="nw"><b>배수관 등급</b></td>${T.map(([, y]) => `<td class="num small">${y.dist[0]} 이상${light(1)}<br>${y.dist[1]}~${y.dist[0]}${light(2)}<br>${y.dist[1]} 미만${light(3)}</td>`).join('')}</tr>
      <tr><td class="nw"><b>송수관 등급</b></td>${T.map(([, y]) => `<td class="num small">${y.main ? `${y.main[0]} 이상${light(1)}<br>${y.main[1]}~${y.main[0]}${light(2)}<br>${y.main[1]} 미만${light(3)}` : '기준 없음'}</td>`).join('')}</tr></tbody></table></div>
    <p class="note">${[1, 2, 3].map(g => `${lightName(g)}(원문 ${SCORE.STATES[g][0]}등급)`).join(', ')}</p><p class="note">매설연수 보정계수: ${cor.map(([t, a]) => `${t} ${SCORE.COR(a)}`).join(', ')}</p>
    <details class="ex"><summary>원문 계산 사례로 확인하기</summary><p class="sub">부록 D의 CML-DCIP 배수본관(관로 201334). 원문 점수 64.46점, 상태양호</p>${scoreTable(r)}${scoreSteps(r)}</details></section>`;
}

function pipe(id) {
  const o = ALL.find(x => x.id === id);
  if (!o) return `<div class="card empty"><b>관로를 찾을 수 없습니다</b><p>${esc(id)}</p><a class="btn" href="#/list">후보 목록으로</a></div>`;
  const seq = st.view.includes(o) ? listed() : ALL, i = seq.indexOf(o), b = DATA.blocks[o.block], na = '<span class="na"><span>자료 없음</span></span>';
  const val = (v, u = '') => has(v) ? esc(v) + u : na;
  const ev = (k, input) => `<tr${o.sig[k] ? '' : ' class="quiet"'}><td><b>${AREAS[k]}</b></td><td>${input}</td><td>${o.sig[k] ? lv(level(o, k)) : (k === 'supply' ? false : !has(o[k])) ? '평가 불가' : '<span class="mute nw">신호 없음</span>'}</td></tr>`;
  return `<a class="back" href="#/list">← 후보 목록${active().length ? ` <span class="small">(검색조건 ${active().length}개 유지)</span>` : ''}</a>` + head(esc(o.id), `${esc(o.loc)}, ${o.block}블록`,
    `<div style="display:flex;gap:8px;align-items:center"><span class="mute small" style="margin-right:4px">${seq.length}건 중 ${i + 1}번째</span>${i > 0 ? `<a class="btn" href="${pipeHref(seq[i - 1])}">이전 관로</a>` : ''}${i < seq.length - 1 ? `<a class="btn" href="${pipeHref(seq[i + 1])}">다음 관로</a>` : ''}</div>`) +
  `<div class="verdict"><div><span class="grade">${dot(o.grade)}${GRADES[o.grade].name}</span><p>${why(o)}</p><p class="mute">후속 조치: ${GRADES[o.grade].next}</p></div>
    <div class="fill"><span class="mute small">자료 충족도</span><br><b>${o.full}%</b>${o.miss.length ? `<br><span class="small">없는 자료: ${o.miss.map(k => NEED[k]).join(', ')}</span>` : ''}</div>${(r => `<button class="fill sc" data-act="score"><span class="mute small">노후도 점수${ASSUMED.size ? '(가상)' : ''}</span><br><b>${r.ok ? SCORE.text(r) + '점' : '산출 보류'}</b><br><span class="small">${r.ok ? lightName(r.grade) : '사유 보기'}</span></button>`)(o.sc)}</div>
  <div class="grid g2"><div class="stack2">
    <section class="card"><header><h2>판단 근거</h2><div class="lvs" aria-label="신호 강도">${[3, 2, 1].map(n => `<span>${lv(n)}${LEVELS[n][1]}</span>`).join('')}</div></header><div class="scroll"><table><thead><tr><th>평가 영역</th><th>입력 자료</th><th>신호 강도</th></tr></thead><tbody>
      ${ev('leaks', has(o.leaks) ? `최근 5년 누수·파손 ${o.leaks}건` : na)}${ev('supply', `단수·출수불량 ${o.outage}건, 수압 ${has(o.pressure) ? o.pressure.toFixed(1) + ' kgf/㎠' : na}`)}
      ${ev('complaints', has(o.complaints) ? `최근 1년 민원 ${o.complaints}건` : na)}${ev('env', val(o.env))}${ev('repair', val(o.repair))}</tbody></table></div></section>
    <section class="card"><header><h2>관로 제원</h2></header><dl class="spec">
      ${[['관종', esc(o.mat)], ['관경', o.dia + 'mm'], ['매설연도', has(o.year) ? `${o.year}년 (${o.age}년)` : na], ['연장', o.len + 'm'], ['용도', esc(o.use)], ['급수 수용가', won(o.homes) + '가구']].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl><p class="note">연식과 관종은 참고 정보이며 신호로 세지 않습니다.</p></section></div>
  <div class="stack2"><section class="card"><header><h2>우선순위 검토 사실</h2></header><dl class="facts">
      <div><dt>사고 반복성</dt><dd>${has(o.leaks) ? `최근 5년 ${o.leaks}건${o.repeat ? ', 반복' : ''}` : na}</dd></div>
      <div><dt>노후도</dt><dd>${o.sc.ok ? `${lightName(o.sc.grade)} ${SCORE.text(o.sc)}점${ASSUMED.size ? '(가상)' : ''}` : '산출 보류'}</dd></div>
      <div><dt>공급 영향</dt><dd>${o.dia}mm ${esc(o.use)}, 수용가 ${won(o.homes)}가구</dd></div>
      <div><dt>시공·단수 영향</dt><dd>${esc(o.road)}, 대체 공급경로 ${esc(o.alt)}, 예상 공사비 ${won(o.cost)}백만 원(가정)</dd></div></dl></section>
    ${b ? `<section class="card"><header><h2>${o.block}블록 유수율${b.assumed ? '(가상)' : ''}</h2><a class="link small" href="#/block/${o.block}">자세히 보기</a></header><span class="big">${b.rate}%</span><p class="note" style="margin-top:4px">블록 전체 수치로, 이 관로의 등급에는 반영하지 않았습니다.</p></section>` : ''}</div></div>${planCard(o)}${scoreCard(o)}`;
}
function blockPage(b) {
  const d = DATA.blocks[b], keys = Object.keys(DATA.blocks);
  if (!d) return `<div class="card empty"><b>블록을 찾을 수 없습니다</b><p>${esc(b)}</p><a class="btn" href="#/">요약으로</a></div>`;
  const a = ALL.filter(o => o.block === b), P = count(a, 'p'), top = a.filter(o => o.grade === 'p').slice(0, 8), lackN = a.filter(o => o.miss.length).length;
  const miss = Object.keys(NEED).map(k => [NEED[k], a.filter(o => o.miss.includes(k)).length, k]).sort((x, y) => y[1] - x[1]), max = Math.max(1, ...miss.map(m => m[1]));
  return `<a class="back" href="#/">← 요약</a>` + head(blockName(b), `관로 ${a.length}개 중 우선 현장확인 후보 ${P}건, 반복 사고 ${a.filter(o => o.repeat).length}건이 있습니다.`,
    `<div style="display:flex;gap:8px">${keys.filter(k => k !== b).map(k => `<a class="btn" href="#/block/${k}">${k}블록</a>`).join('')}<a class="btn pri" href="#/list" data-set="*,block:${b}">관로 ${a.length}개 목록</a></div>`) +
  `<div class="grid two">
    <section class="card"><header><h2>운영 지표</h2><span class="mute small">${d.assumed ? '가상 수치, ' : ''}등급에는 반영하지 않음</span></header><div class="scroll"><table><thead><tr><th>블록</th><th style="width:42%">유수율</th><th class="num">야간최소유량</th><th class="num">추정누수량</th></tr></thead><tbody>${keys.map(k => { const x = DATA.blocks[k];
      return `<tr class="${k === b ? 'now' : 'quiet'}"><td class="nw">${blockName(k)}</td><td><div class="row" style="grid-template-columns:1fr 50px"><div class="track"><i${k === b ? '' : ' class="f-m"'} style="width:${x.rate}%"></i></div><span class="num">${x.rate}%</span></div></td><td class="num nw">${x.night}㎥/h</td><td class="num nw">${won(x.leak)}㎥/일</td></tr>`; }).join('')}</tbody></table></div></section>
    <section class="card"><header><h2>관로 등급</h2></header>${a.length ? stack(a) : NODATA}<dl class="gr">${ORDER.map(g => `<div><dt>${dot(g)}${GRADES[g].short}</dt><dd>${count(a, g)}건 <span class="mute small">${pct(count(a, g), a.length)}</span></dd></div>`).join('')}</dl></section>
    <section class="card" style="display:flex;flex-direction:column"><header><h2>어떤 문제가 많았나</h2></header>${clueBars(a, `*,block:${b},`)}</section>
    <section class="card"><header><h2>없는 자료</h2><span class="mute small">관로 ${lackN}개</span></header><div class="rows">${miss.map(([t, n]) => bar(t, n, max, n + '건', 'f-d').replace('class="row"', 'class="row" style="grid-template-columns:96px 1fr 40px"')).join('')}</div></section>
  </div>
  <section class="card"><header><h2>먼저 확인할 관로</h2>${P > top.length ? `<a class="link small" href="#/list" data-set="*,block:${b},grade:p">${P}건 모두 보기</a>` : ''}</header>${top.length ? table(top, false) : '<p class="none">우선 현장확인 후보가 없습니다</p>'}</section>`;
}
function quality() {
  const a = st.view; if (!a.length) return head('자료 품질', '조건에 맞는 관로의 자료 상태를 보여 줍니다.') + empty;
  const lackN = a.filter(o => o.miss.length).length;
  const items = Object.keys(NEED).map(k => ({ k, n: a.filter(o => o.miss.includes(k)).length, d: a.filter(o => o.grade === 'd' && o.miss.includes(k)).length, one: a.filter(o => o.grade === 'd' && o.miss.length === 1 && o.miss[0] === k).length })).sort((x, y) => y.n - x.n);
  const max = Math.max(1, ...items.map(x => x.n));
  const lv = [100, 90, 80, 70].map(v => [v, a.filter(o => v === 70 ? o.full <= 70 : o.full === v).length]);
  return head('자료 품질', `${a.length}개 관로 중 ${lackN}개에 없는 자료가 있습니다. 빈칸은 양호나 0건으로 보지 않습니다.`) +
  `<div class="grid g2"><section class="card"><header><h2>없는 자료 항목</h2></header><div class="scroll"><table><thead><tr><th>항목</th><th style="width:34%">자료 없는 관로</th><th class="num">자료 보완 등급</th><th class="num">이 항목만 없음</th><th></th></tr></thead><tbody>
  ${items.map(x => `<tr><td class="nw"><b>${NEED[x.k]}</b></td><td><div class="row" style="grid-template-columns:1fr 88px" data-tip="${NEED[x.k]}\n자료 없음 ${x.n}건, 결측률 ${pct(x.n, a.length)}"><div class="track"><i class="f-d" style="width:${x.n / max * 100}%"></i></div><span class="nw"><b>${x.n}</b> <span class="mute small">${pct(x.n, a.length)}</span></span></div></td><td class="num">${x.d}건</td><td class="num">${x.one}건</td><td class="num nw">${x.n ? `<a class="link" href="#/list" data-set="miss:${x.k}">목록 보기</a>` : ''}</td></tr>`).join('')}</tbody></table></div>
  <p class="note">‘이 항목만 없음’은 자료 보완 등급 중 그 항목 하나만 채우면 바로 다시 평가할 수 있는 관로입니다.</p></section>
  <section class="card"><header><h2>자료 충족도</h2></header><div class="rows">${lv.map(([v, n]) => bar(v === 70 ? '70% 이하' : v + '%', n, a.length, n + '건').replace('class="row"', 'class="row" style="grid-template-columns:66px 1fr 48px"')).join('')}</div><p class="note">판단에 쓰는 입력 항목 10개 가운데 채워진 비율입니다.</p></section></div>`;
}
function criteria() {
  const A = [['관로 기본 제원', '참고', '연식과 관종은 표시만 합니다.', '매설연도 없음'], ['사고·누수 이력', '신호', '최근 5년 2건 이상은 반복 사고(강한 신호), 1건은 신호 1개', '0건으로 보지 않음'],
    ['블록 운영 상태', '맥락', '블록 단위 정보로만 표시합니다.', '표시 생략'], ['수압·공급 상태', '신호', '단수·출수불량 이력이 있으면 신호. 수압은 값만 표시합니다.', '수압 없음'],
    ['민원', '신호', '최근 1년 1건 이상이면 신호, 2건 이상은 민원 반복으로 표시', '민원 자료 없음'], ['매설환경', '신호', '지하수위 높음, 대형차 하중, 굴착 취약 지반', '‘해당 없음’과 구분'],
    ['정비 이력', '신호', '최근 5년 보수·갱생은 신호. 교체는 정비 완료로 보고 제외', '이력 자료 없음'], ['경제성·시공성', '우선순위', '등급에 쓰지 않고 항목별 사실만 표시합니다.', '표시 생략']];
  return head('평가 기준', `${VERSION} 규칙 기반 제안이며 전문가 검증 전입니다. 결과 등급은 점수 없이 규칙으로 정하고, 노후도 점수는 환경부 매뉴얼로 따로 계산합니다.`) +
  `<section class="card" style="margin-bottom:14px"><header><h2>결과 등급</h2><span class="mute small">위에서부터 먼저 적용</span></header><div class="scroll"><table><thead><tr><th>등급</th><th>조건</th><th>후속 조치</th></tr></thead><tbody>${ORDER.map(g => `<tr><td><span class="grade">${dot(g)}${GRADES[g].name}</span></td><td>${GRADES[g].rule}</td><td>${GRADES[g].next}</td></tr>`).join('')}</tbody></table></div></section>
  <section class="card" style="margin-bottom:14px"><header><h2>평가 영역 8개</h2></header><p class="sub" style="font-size:14px">신호는 정비가 필요할 수 있다는 단서입니다. 민원이나 누수처럼 실제로 있었던 일을 근거로 하며, 신호 개수에 따라 등급이 정해집니다.</p><div class="scroll"><table><thead><tr><th>영역</th><th>쓰임</th><th>규칙</th><th>자료가 없을 때</th></tr></thead><tbody>${A.map(r => `<tr><td class="nw"><b>${r[0]}</b></td><td class="nw ${r[1] === '신호' ? '' : 'mute'}">${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div></section>
  <section class="card" style="margin-bottom:14px"><header><h2>신호 강도</h2><span class="mute small">중·약 구분은 제안이며 등급을 바꾸지 않음</span></header><div class="scroll"><table><thead><tr><th>강도</th><th>기준</th><th>해당 신호</th></tr></thead><tbody>${[3, 2, 1].map(n => `<tr><td>${lv(n)}</td><td>${LEVELS[n][1]}</td><td>${LEVELS[n][2]}</td></tr>`).join('')}</tbody></table></div></section>
  ${scoreRules()}
  <div class="grid g3" style="align-items:start"><section class="card"><header><h2>우선순위순 정렬 방식</h2></header><ol class="facts"><li><b>1. 사고 반복성</b><br>최근 5년 누수·파손 건수</li><li><b>2. 노후도</b><br>노후추정, 노후진행, 산출 보류, 상태양호 순</li><li><b>3. 공급 영향</b><br>관경, 급수 수용가 수</li><li><b>4. 연식</b><br>같으면 관로번호 순</li></ol></section>
  <section class="card"><header><h2>사실, 추론, 제안의 구분</h2></header><dl class="facts"><div><dt>사실</dt><dd>자료에 적힌 건수와 제원</dd></div><div><dt>추론</dt><dd>오래된 관일수록 노후 가능성이 높다는 전제. 등급에는 쓰지 않습니다.</dd></div><div><dt>제안</dt><dd>등급 규칙, 신호 강도, 정렬 순서. 현업 확인이 필요합니다.</dd></div></dl></section>
  <section class="card"><header><h2>자료 기준</h2></header><dl class="facts"><div><dt>기준일</dt><dd>${esc(DATA.asOf)}</dd></div><div><dt>대상</dt><dd>데모용 샘플 ${ALL.length}개 관로. 실제 공사 자료가 아닙니다.${ASSUMED.size ? ' 노후도 점수에 쓰는 수질·토양·매설깊이·최대수압 등은 화면 확인용 가상 값입니다.' : ''}</dd></div><div><dt>자료 충족도</dt><dd>(입력 항목 10개 − 없는 항목 수) ÷ 10</dd></div></dl></section></div>`;
}

export { PAGES, stName, pipe, blockPage, store };
