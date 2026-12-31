import { $ } from './util.js';
import { ALL } from './data.js';
import { st, blank } from './state.js';

/* ── 사용 방법 안내. 원래 화면은 크기도 배치도 그대로 두고, 위에 어두운 막을 깐 뒤 실제 버튼과 표를 하나씩 비춘다
   화면별 설명: [비출 곳, 제목, 설명]. 'h2=제목'은 그 제목의 카드, '||'는 창에 다 안 들어갈 때 대신 비출 더 작은 요소다 ── */
const GUIDE = {
  '': ['현황 요약', [
    ['.gs', '등급별 관로 수를 먼저 보세요', '숫자를 누르면 그 등급의 관로 목록이 열립니다.'],
    ['h2=구좌·성산 블록||.map||.map .lab', '지도에서 블록을 고르세요', '고른 블록의 관로만 옆에 나옵니다. 한 번 더 누르면 풀립니다.'],
    ['h2=먼저 확인할 관로||.top2 .card + .card a[href^="#/pipe"]', '여기 있는 관로부터 확인하세요', '정비 필요성이 큰 순서입니다. 관로를 누르면 이유를 볼 수 있습니다.'],
    ['h2=블록별 등급 분포||.stack', '블록끼리 비교하세요', '빨간 칸이 길수록 우선 현장확인 관로가 많은 블록입니다.']]],
  list: ['후보 목록', [
    ['#fp||#fp .search', '담당 관로를 찾으세요', '관로번호, 블록, 관종, 연식으로 좁히면 아래 목록이 바로 바뀝니다.'],
    ['.tabs', '등급별로 나눠 보세요', '탭마다 관로 수가 표시됩니다.'],
    ['.sorts', '보는 순서를 바꿀 수 있습니다', '처음에는 정비 우선순위 순으로 나옵니다.'],
    ['.all tbody tr', '한 줄을 누르면 자세히 볼 수 있습니다', '등급, 판단 근거, 노후도를 비교하고 확인할 관로를 고르세요.'],
    ['#csv', '엑셀에서 쓸 때 누르세요', '지금 걸러진 관로만 CSV 파일로 저장합니다.']]],
  pipe: ['관로 상세', [
    ['.verdict', '결과와 후속 조치를 확인하세요', '등급이 나온 이유와 다음에 할 일이 적혀 있습니다.'],
    ['h2=판단 근거||.lvs', '왜 이 등급인지 확인하세요', '평가 영역마다 입력된 자료와 신호 강도를 보여 줍니다.'],
    ['h2=노후도 간접평가 점수||.sctop', '노후도 점수의 계산 내역입니다', '항목별 점수를 볼 수 있습니다.'],
    ['#p-card .pside||#p-card', '정비계획에 넣을지 정하세요', '여기서 정한 내용이 정비계획 시뮬레이션에 바로 반영됩니다.']]],
  plan: ['정비계획', [
    ['.pmode', '시연인지 실제 검토인지 고르세요', '시연은 정비가 필요하다고 가정합니다. 실제 검토는 현장조사로 확인한 관망만 반영합니다.'],
    ['.pbudget', '가용 예산을 넣으세요', '막대를 움직이면 지도, 목록, 사업비가 바로 다시 계산됩니다.'],
    ['.sim-list-card||.pt tbody tr', '예산에 들어가는 관망을 확인하세요', '우선순위대로 배정하고 예산이 모자라면 멈춥니다. 관망을 누르면 비용과 근거가 나옵니다.'],
    ['h2=예산별 정비계획 비교||.pcase||.pcase tbody tr', '예산을 바꾸면 어떻게 되는지 비교하세요', '‘적용’을 누르면 그 예산으로 바뀝니다.'],
    ['.pgo', '결과를 검토보고서로 만드세요', '지금 조건의 수치와 그래프가 그대로 들어갑니다.']]],
  report: ['검토보고서', [
    ['.empty', '보고서를 먼저 만드세요', '정비계획 시뮬레이션의 지금 조건으로 초안을 만듭니다.'],
    ['#rep section||.rkpi', '보고서 초안입니다', '요약, 지도, 선정 근거, 사업비, 향후 조치가 들어 있습니다.'],
    ['.rtool', '문장을 고치고 PDF로 저장하세요', '‘내용 수정’을 누르면 문서에서 바로 고칠 수 있습니다.'],
    ['.rcheck', '제출하기 전에 숫자를 확인하세요', '보고서의 숫자가 계산 결과와 맞는지 보여 줍니다.']]],
  quality: ['자료 품질', [
    ['h2=없는 자료 항목||#results tbody tr', '비어 있는 자료를 채우세요', '‘목록 보기’를 누르면 그 자료가 없는 관로만 모아 봅니다.'],
    ['h2=자료 충족도', '자료가 얼마나 채워졌는지 보세요', '판단에 쓰는 항목 10개 가운데 채워진 비율입니다.'],]],
  jeju: ['제주 실제 현황', [
    ['.jpage .card', '공개된 실제 통계입니다', '다른 화면의 관로는 샘플이고, 이 화면의 수치만 실제 자료입니다.'],
    ['.jsrc', '출처를 눌러 원문을 확인하세요', '보고서에 인용하기 전에 원문의 기준 연도를 확인하세요.']]],
  criteria: ['평가 기준', [
    ['h2=결과 등급||#results tbody tr', '등급은 이 규칙으로 정해집니다', '위에서부터 차례로 맞춰 보고, 먼저 맞는 등급이 됩니다.'],
    ['h2=평가 영역||#results .card:nth-of-type(2) tbody tr', '어떤 자료가 신호가 되는지 보세요', '자료가 없을 때 어떻게 처리하는지도 적혀 있습니다.'],
    ['h2=노후도 간접평가 점수||#results .card:nth-of-type(4) header||#results .card h3', '노후도 점수를 매기는 기준입니다', '결과 등급과는 따로 계산합니다.']]],
  block: ['블록 상세', [
    ['h2=운영 지표', '블록의 운영 상태를 비교하세요', '이 수치는 관로 등급에 반영하지 않습니다.'],
    ['h2=어떤 문제가 많았나||.bars a', '이 블록에 많은 문제를 확인하세요', '정비가 필요할 수 있다는 단서가 나온 관로 수입니다.'],
    ['h2=먼저 확인할 관로||.all tbody tr||.list tbody tr', '이 블록에서 먼저 볼 관로입니다', '관로를 누르면 상세 화면이 열립니다.']]],
};
/* 처음 온 사람을 위한 안내: 강조된 버튼을 직접 누르면 다음 화면으로 이어진다
   [화면, 비출 곳, 제목, 설명, 할 일]. 할 일이 click이면 실제 버튼을 누르고, live면 화면을 직접 조작하고, 비어 있으면 읽고 넘긴다 */
const TOP1 = ALL[0], navTo = k => `.nav[href="#/${k}"]`;
const TRIP = !TOP1 ? [] : [
  ['', '.gs', '급한 관로가 몇 개인지 먼저 보세요', '빨간 숫자가 우선 현장확인이 필요한 관로입니다.'],
  ['', `a[href="#/block/${TOP1.block}"]`, `${TOP1.block}블록을 눌러 보세요`, '블록마다 급한 관로가 얼마나 되는지 막대로 비교할 수 있습니다.', 'click'],
  ['block', 'h2=어떤 문제가 많았나||.bars a', '이 블록에 어떤 문제가 많은지 보세요', '누수, 민원처럼 정비가 필요할 수 있다는 단서를 모았습니다.'],
  ['block', '.head .btn.pri', '이 블록의 관로 목록을 여세요', '누르면 이 블록 관로만 걸러진 목록으로 갑니다.', 'click'],
  ['list', '#fp||#fp .search', `${TOP1.block}블록만 걸러졌습니다`, '관로번호나 관종, 연식을 더 넣으면 목록이 바로 줄어듭니다.'],
  ['list', '.all tbody tr', '맨 위 관로를 눌러 보세요', `이 블록에서 우선순위가 가장 높은 ${TOP1.id}입니다.`, 'click'],
  ['pipe', 'h2=판단 근거||.lvs', '왜 급한지 확인하세요', '평가 영역마다 입력된 자료와 신호 강도가 나옵니다.'],
  ['pipe', '#p-card a.link', '‘시뮬레이션 보기’를 누르세요', '이 관로를 예산 안에서 정비할 수 있는지 보러 갑니다.', 'click'],
  ['plan', '.pbudget', '막대를 움직여 예산을 바꿔 보세요', '10억 원쯤으로 줄이면 차이가 잘 보입니다.', 'live'],
  ['plan', '.pk6', '결과가 바로 다시 계산됩니다', '정비할 수 있는 관망 수와 더 필요한 예산을 확인하세요.'],
  ['plan', '.pgo .btn', '이제 보고서를 만들어 보세요', '지금 예산의 결과가 그대로 들어갑니다.', 'click'],
  ['report', '.rkpi', '검토보고서 초안이 나왔습니다', '아래로 내리면 지도, 선정 근거, 사업비, 향후 조치가 이어집니다.'],
  ['report', '.rtool', '고친 뒤 PDF로 저장하면 끝입니다', '‘내용 수정’으로 문장을 고치고 ‘PDF 저장’을 누르세요.'],
  ['report', navTo('quality'), '‘자료 품질’도 열어 보세요', '평가에 쓰는 자료 중 비어 있는 것을 찾는 화면입니다.', 'click'],
  ['quality', 'h2=없는 자료 항목||#results tbody tr', '비어 있는 자료부터 채우세요', '‘목록 보기’를 누르면 그 자료가 없는 관로만 모아 봅니다.'],
  ['quality', navTo('jeju'), '‘제주 실제 현황’을 누르세요', '공개된 실제 통계를 볼 때 씁니다.', 'click'],
  ['jeju', '.jpage .card', '이 화면의 수치는 실제 자료입니다', '다른 화면의 관로는 샘플입니다. 표마다 출처를 눌러 원문을 볼 수 있습니다.'],
  ['jeju', navTo('criteria'), '마지막으로 ‘평가 기준’을 누르세요', '등급이 어떤 규칙으로 정해지는지 나옵니다.', 'click'],
  ['criteria', 'h2=결과 등급||#results tbody tr', '등급은 이 규칙으로 정해집니다', '결과를 설명해야 할 때 이 화면을 보여 주세요.'],
  ['criteria', '.howto', '막히면 이 물음표를 누르세요', '보고 있는 화면의 설명이 나옵니다. 이제 직접 써 보세요.']].map(([p, ...s]) => ({ p, s }));
const PAGES_IN = [...new Set(TRIP.map(x => x.p))];
const TOUR_SEEN = 'pipe-tour-v1', seenTour = { get: () => { try { return localStorage.getItem(TOUR_SEEN); } catch { return null; } }, set: () => { try { localStorage.setItem(TOUR_SEEN, '1'); } catch {} } };
const tourPage = () => { const p = location.hash.split('/')[1] || ''; return GUIDE[p] ? p : ''; };
const tourHash = p => '#/' + (p === 'pipe' ? 'pipe/' + encodeURIComponent(TOP1.id) : p === 'block' ? 'block/' + TOP1.block : p);
const tourFind = sel => sel.includes('||') ? sel.split('||').map(tourFind).find(Boolean) || null : sel.startsWith('h2=') ? [...document.querySelectorAll('#main h2')].find(h => h.textContent.trim().startsWith(sel.slice(3)))?.closest('.card') : $(/^\.(howto|nav)/.test(sel) ? sel : '#main ' + sel) || null;

const tourBox = document.createElement('div'); tourBox.id = 'tour'; tourBox.hidden = true; tourBox.setAttribute('role', 'dialog'); tourBox.setAttribute('aria-labelledby', 't-title'); document.body.append(tourBox);
let tour = null; // { full, steps: [{ p, s }], i, hop }
const tourPick = el => { $('.nav.tpick')?.classList.remove('tpick'); if (el?.matches('.nav')) el.classList.add('tpick'); }; // 메뉴를 누르는 단계는 화면 안 버튼과 다르게 파랗게 채운다
function tourLock(live) { // 안내 중에는 뒤 화면을 멈춘다. live가 있으면 그 요소만 풀어 준다
  document.querySelectorAll('[data-tinert]').forEach(e => { e.inert = false; delete e.dataset.tinert; }); if (live === false) return;
  const stop = e => { if (e !== tourBox && !/SCRIPT|STYLE/.test(e.tagName)) { e.inert = true; e.dataset.tinert = ''; } };
  if (!live) return [...document.body.children].forEach(stop); for (let e = live; e !== document.body; e = e.parentElement) for (const x of e.parentElement.children) if (x !== e) stop(x);
}
function tourShell(html) { tourBox.innerHTML = html; tourBox.hidden = false; document.body.classList.add('touring'); tourLock(); }
function tourOpen(full) {
  seenTour.set(); tour = { full, i: 0, steps: full ? TRIP : GUIDE[tourPage()][1].filter(s => tourFind(s[0])).map(s => ({ p: tourPage(), s })) };
  if (!tour.steps.length) { tour = null; return; } if (full) { st.F = blank(); st.sort = 'pri'; st.pg = 1; }
  tourShell('<div class="thole"></div><button class="tpress" tabindex="-1" aria-hidden="true" data-tact></button><svg class="tarrow" aria-hidden="true"><path class="ln"/><path class="hd"/></svg><div class="ttext"><h2 id="t-title"></h2><p></p></div><div class="tbar"></div><p class="vh" role="status"></p>'); tourStep(0, full);
}
function tourClose(done) {
  const t = tour; tour = null; tourLock(false); tourPick(); tourBox.hidden = true; tourBox.innerHTML = ''; tourBox.className = ''; document.body.classList.remove('touring', 'tnav', 'tfab');
  const last = () => $('.howto')?.focus({ preventScroll: true }); if (t?.full && done) { st.F = blank(); addEventListener('hashchange', last, { once: true }); location.hash = '#/'; } else last(); // 다 보면 안내에서 쓴 검색조건을 비우고 요약으로 간다
}
function tourHello() { // 처음 들어온 사람에게 업무 순서를 보여 준다
  seenTour.set(); tour = null;
  tourShell(`<div class="tdim"></div><div class="thello"><h2 id="t-title">관로 확인부터 검토보고서까지<br>이 순서로 쓰면 됩니다</h2><ol>${['현황 요약|급한 관로가 얼마나 되는지', '후보 목록|담당 관로 찾기', '관로 상세|왜 그 등급인지', '정비계획|예산에 맞춰 고르기', '검토보고서|PDF로 저장'].map((x, i) => { const [a, b] = x.split('|'); return `<li><i>${i + 1}</i><b>${a}</b><span>${b}</span></li>`; }).join('')}</ol><div class="tgo"><button class="tb pri" data-tfull>직접 눌러 보며 익히기</button><button class="tb" data-tclose>바로 사용하기</button></div><p>화면 오른쪽 아래의 물음표를 누르면 다시 볼 수 있습니다.</p></div>`); $('#tour [data-tfull]').focus();
}
const tourMove = go => new Promise(r => { tour.hop = true; const h = location.hash, off = () => { removeEventListener('hashchange', off); if (tour) tour.hop = false; r(); }; addEventListener('hashchange', off); go(); if (location.hash === h) off(); }); // 주소가 바뀌면 화면이 그려진 뒤에, 안 바뀌면 바로 이어 간다
async function tourStep(i, fresh) {
  const mine = tour, d = i < tour.i ? -1 : 1, step = tour.steps[i]; tour.i = i;
  if (fresh || tourPage() !== step.p) { await tourMove(() => { if (location.hash === tourHash(step.p)) dispatchEvent(new Event('hashchange')); else location.hash = tourHash(step.p); }); if (tour !== mine) return; }
  if (step.p === 'report' && tour.full && !$('#rep')) { tour.hop = true; $('.empty [data-preport]')?.click(); await new Promise(r => setTimeout(r)); if (tour !== mine) return; tour.hop = false; } // 보고서가 없을 때만 초안을 만든다
  const el = tourFind(step.s[0]); if (!el) { tour.steps[i + d] ? tourStep(i + d) : tourClose(true); return; }
  const kind = step.s[3] || ''; tourBox.className = kind && 't' + kind; document.body.classList.toggle('tnav', step.s[0].startsWith('.nav')); document.body.classList.toggle('tfab', step.s[0] === '.howto'); tourLock(kind === 'live' ? el : null); tourPick(el);
  tourBar(); tourPlace(); $('#tour .vh').textContent = `${step.s[1]}. ${step.s[2]}`; $('#tour [data-tnext]').focus({ preventScroll: true });
}
function tourBar() {
  const { full, steps, i } = tour, p = steps[i].p, n = PAGES_IN.indexOf(p) + 1, act = steps[i].s[3];
  $('#tour .tbar').innerHTML = `<div class="twhere">${full ? `<b>${GUIDE[p][0]}</b><span>${n}/${PAGES_IN.length} 화면</span>` : `<b>${GUIDE[p][0]}</b><button class="tlink" data-tfull>처음부터 따라 하기</button>`}</div><div class="tmid"><button class="tb" data-tprev${i ? '' : ' disabled'}>이전</button><button class="tb${act ? '' : ' pri'}" data-tnext>${steps[i + 1] ? '다음' : '마치기'}</button></div><button class="tlink tend" data-tclose>안내 끝내기</button><i class="tline" style="width:${(i + 1) / steps.length * 100}%"></i>`;
}
const tourRect = el => { const r = el.getBoundingClientRect(), c = el.closest('.scroll, .pscroll')?.getBoundingClientRect(), left = Math.max(r.left, c?.left ?? r.left), right = Math.min(r.right, c?.right ?? r.right); return { left, right, top: r.top, bottom: r.bottom, width: right - left, height: r.height }; }; // 옆으로 넘기는 표는 보이는 폭까지만
function tourPlace() { // 화면은 스크롤만 하고 크기는 바꾸지 않는다. 상자는 요소의 테두리에 맞춘다
  if (!tour) return; const [sel, title, desc] = tour.steps[tour.i].s, W = document.documentElement.clientWidth, bar = $('#tour .tbar').getBoundingClientRect(), up = bar.top < 1, T = up ? bar.bottom + 10 : 12, B = up ? innerHeight : bar.top - 10, G = 40, M = 16, room = B - T;
  const text = $('#tour .ttext'); text.firstElementChild.textContent = title; text.lastElementChild.textContent = desc; text.style.maxWidth = Math.min(320, W - M * 2) + 'px'; const tw = text.offsetWidth, th = text.offsetHeight, need = th + G;
  let pick; for (const el of sel.split('||').map(tourFind).filter(Boolean)) { if (el.parentElement.closest('details:not([open])')) continue; const cs = getComputedStyle(el), P = /, 0\)$|transparent/.test(cs.backgroundColor) && !el.matches('tr, .nav') ? 6 : 0, q = tourRect(el), h = q.height + P * 2; pick = { el, P, cs, below: h + need <= room, beside: h <= room && (W - q.right - P >= tw + G + M || q.left - P >= tw + G + M) }; if (pick.below || pick.beside) break; }
  const { el, P, cs } = pick; let r = tourRect(el); if (!el.closest('.side, .howto')) { scrollTo({ top: scrollY + r.top - P - T - Math.max(0, ((pick.below ? room - need : room) - r.height - P * 2) / 2), behavior: 'instant' }); r = tourRect(el); }
  const x1 = r.left - P, x2 = r.right + P, y1 = r.top - P, y2 = r.bottom + P, side = W - x2 >= tw + G + M && el.closest('.side') ? 'r' : B - y2 >= need - 2 ? 'b' : y1 - T >= need - 2 ? 't' : W - x2 >= tw + G + M ? 'r' : 'l';
  const box = { left: x1 + 'px', top: y1 + 'px', width: x2 - x1 + 'px', height: y2 - y1 + 'px' }; Object.assign($('#tour .thole').style, box, { borderRadius: Math.max(4, parseFloat(cs.borderRadius) || 0) + 'px' }); Object.assign($('#tour .tpress').style, box);
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)); let tx, ty, a, b, c;
  if (side === 'b' || side === 't') { tx = clamp(cx - tw / 2 + 40, M, W - tw - M); ty = side === 'b' ? y2 + G : y1 - G - th; const small = x2 - x1 < 220, ex = small ? cx : clamp(tx - 6, x1 + 16, x2 - 12), sx = clamp(small ? (cx > tx + tw / 2 ? cx - 44 : cx + 44) : tx + 30, tx + 16, tx + tw - 16); a = [sx, side === 'b' ? ty : ty + th]; b = [Math.abs(sx - ex) < 20 ? clamp(sx + 36, x1 + 12, x2 - 8) : ex, side === 'b' ? y2 + 8 : y1 - 8]; c = [b[0], (a[1] + b[1]) / 2 + (side === 'b' ? 12 : -12)]; }
  else { tx = side === 'r' ? x2 + G : x1 - G - tw; ty = clamp(cy - th / 2 + 30, T, B - th); a = [side === 'r' ? tx : tx + tw, ty + 26]; b = [side === 'r' ? x2 + 8 : x1 - 8, clamp(ty - 10, y1 + Math.min(12, (y2 - y1) / 2), y2 - Math.min(12, (y2 - y1) / 2))]; c = [(a[0] + b[0]) / 2, b[1]]; }
  Object.assign(text.style, { left: tx + 'px', top: ty + 'px' });
  const an = Math.atan2(b[1] - c[1], b[0] - c[0]), wing = d => `${b[0] - 11 * Math.cos(an + d)} ${b[1] - 11 * Math.sin(an + d)}`; $('#tour .ln').setAttribute('d', `M${a}Q${c} ${b}`); $('#tour .hd').setAttribute('d', `M${wing(.55)}L${b}L${wing(-.55)}`);
}
async function tourGo(d) { // 앞으로 갈 때 누를 버튼이 있는 단계면 실제 버튼을 누른다
  if (!tour || tour.hop) return; const mine = tour, n = tour.i + d, [sel, , , kind] = tour.steps[tour.i].s; if (n < 0) return;
  if (tour.full && tour.steps[n]?.p === 'quality') st.F = blank(); // 자료 품질은 전체 관로로 보여 준다
  if (d > 0 && kind === 'click') { const el = tourFind(sel); if (el) await tourMove(() => el.click()); if (tour !== mine) return; }
  tour.steps[n] ? tourStep(n) : tourClose(true);
}

document.addEventListener('click', e => { const b = s => e.target.closest?.(s);
  if (b('.howto') && !tour) tourOpen(false); else if (b('[data-tfull]')) tourOpen(true); else if (b('[data-tclose]')) tourClose(); else if (b('[data-tnext], [data-tact]')) tourGo(1); else if (b('[data-tprev]')) tourGo(-1); else if (tour?.steps[tour.i].s[3] === 'live' && b('[data-pb]')) tourLive(); });
let liveWait; const tourLive = () => { const t = tour, i = t.i; clearTimeout(liveWait); liveWait = setTimeout(() => { if (tour === t && t.i === i) tourGo(1); }, 700); }; // 직접 바꿔 보면 결과를 비추는 다음 단계로 넘어간다
document.addEventListener('change', e => { if (tour?.steps[tour.i].s[3] === 'live' && e.target.closest('.pbudget')) tourLive(); });
document.addEventListener('keydown', e => { if (tourBox.hidden) return; if (e.key === 'Escape') { e.preventDefault(); tourClose(); return; } if (e.target.matches?.('input')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); tourGo(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); tourGo(-1); } else if (['PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp'].includes(e.key) || (e.key === ' ' && !e.target.closest('button'))) e.preventDefault(); });
for (const t of ['wheel', 'touchmove']) addEventListener(t, e => { if (tour && !e.target.matches?.('input')) e.preventDefault(); }, { passive: false });
addEventListener('resize', () => tourPlace());
addEventListener('hashchange', () => { if (!tourBox.hidden && !tour?.hop) tourClose(); }); // 뒤로 가기를 누르면 안내를 닫는다
const tourFirst = () => { if (ALL.length && !('notour' in document.documentElement.dataset) && !seenTour.get()) tourHello(); };

export { tourFirst };
