import { VERSION, GRADES, ORDER, NEED } from '/shared/rules.js';
import { $, esc } from './util.js';
import { DATA, ALL } from './data.js';
import { blank, st, DETAIL, keep, SIGS, match, active } from './state.js';
import { blockName } from './parts.js';
import { PAGES, pipe, blockPage, store } from './pages.js';
import { exportCsv } from './csv.js';

/* ── 그리기 ── */
const route = () => { const [, p = '', id] = location.hash.split('/'); let d = ''; try { d = decodeURIComponent(id || ''); } catch { d = id; } return { p, id: d }; };
const LABEL = { q: v => `검색: ${v}`, block: v => v + '블록', grade: v => GRADES[v].short, mat: v => v, dmin: v => `관경 ${v}mm 이상`, dmax: v => `관경 ${v}mm 이하`, amin: v => `연식 ${v}년 이상`, amax: v => `연식 ${v}년 이하`, sig: v => v === 'none' ? '신호 없음' : '신호: ' + SIGS[v][0], miss: v => NEED[v] + ' 없음' };
function render() {
  if (!ALL.length) { $('#main').innerHTML = '<div class="card empty"><b>표시할 자료가 없습니다</b><p>데이터를 불러오지 못했습니다. 잠시 후 다시 열어 주세요.</p></div>'; return; }
  const r = route(); if (!['list', 'pipe'].includes(r.p)) st.F.q = ''; // 검색은 목록에서만 쓴다
  if (!PAGES[r.p] && !['pipe', 'block'].includes(r.p) || r.p === '') st.F = { ...blank(), block: st.F.block }; // 요약은 지도에서 고른 블록만 반영한다
  st.view = ALL.filter(o => match(o));
  const page = r.p === 'pipe' || r.p === 'block' ? null : PAGES[r.p] || PAGES[''];
  const html = page ? page.draw() : r.p === 'block' ? blockPage(r.id) : pipe(r.id);
  const [headHtml, body] = html.split('<!--slot-->'), filt = page === PAGES.list || page === PAGES.quality, key = filt ? page.name : '';
  if (filt && MAIN.dataset.view === key) { $('#ph').innerHTML = headHtml; $('#results').innerHTML = body; } // 필터 패널은 그대로 두어 입력 중 초점을 지킨다
  else {
    $('.shell').after(FP); FP.hidden = !filt; MAIN.dataset.view = key;
    MAIN.innerHTML = `<div id="ph">${headHtml}</div><div id="results">${body ?? ''}</div><p class="foot">${page === PAGES.jeju ? '이 페이지는 공개된 실제 자료이고, 다른 페이지의 관로는 데모용 샘플입니다.' : '관로 자료는 데모용 샘플입니다.'} 간접평가 참고 도구로, 실제 결함 확정이나 법정 기술진단, 최종 정비 결정을 대신하지 않습니다.</p>`;
    if (filt) $('#results').before(FP);
  }
  $('#gradew').hidden = r.p === 'list'; $('#findw').hidden = $('#sigw').hidden = r.p !== 'list'; FP.classList.toggle('ls', r.p === 'list'); // 목록은 등급 탭이 그 역할을 한다
  document.title = (page ? page.name : r.p === 'block' ? r.id + '블록' : r.id) + ' | 정비 필요성 평가';
  $('#nav').innerHTML = [['업무', ['', 'list', 'plan', 'quality']], ['참고', ['jeju', 'criteria']]].map(([h, ks]) => `<h2>${h}</h2><ul>${ks.map(k => `<li><a class="nav" href="#/${k}" title="${PAGES[k].name}" aria-label="${PAGES[k].name}"${page === PAGES[k] || (page === PAGES.report && k === 'plan') || (!page && k === (r.p === 'block' ? '' : 'list')) ? ' aria-current="page"' : ''}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PAGES[k].icon}</svg><span>${PAGES[k].name.replace(' 시뮬레이션', '<i class="nl"> 시뮬레이션</i>')}</span></a></li>`).join('')}</ul>`).join('');
  for (const [k, el] of Object.entries(INPUT)) if (el.value !== st.F[k]) el.value = st.F[k];
  for (const k of ['grade', 'block', 'mat', 'sig', 'dmin', 'dmax', 'amin', 'amax']) INPUT[k].classList.toggle('on', st.F[k] !== '');
  keep.save(); const inner = DETAIL.filter(k => st.F[k] !== '' && !(k === 'sig' && r.p !== 'list')).length; $('#fmore').hidden = !st.more; $('#more').setAttribute('aria-expanded', st.more); $('#more').firstElementChild.textContent = st.more ? '상세 필터 닫기' : '상세 필터'; $('#more i').textContent = inner || ''; $('#more').classList.toggle('on', inner > 0);
  const on = active(); $('#applied').hidden = !on.length;
  $('#applied').innerHTML = `<b>적용된 검색조건<i>${on.length}</i></b><button class="again" data-act="reset" aria-label="검색조건 초기화" title="초기화"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.500-5.800M20 3v5h-5"/></svg></button>` +
    on.map(([k, v]) => `<button class="chip" data-clear="${k}" aria-label="${esc(LABEL[k](v))} 조건 해제"><span>${esc(LABEL[k](v))}</span><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="#CBD3D9"/><path d="m5.500 5.500 5 5m0-5-5 5" stroke="#262B2F" stroke-width="1.300" stroke-linecap="round"/></svg></button>`).join('') + (st.F.amin !== '' || st.F.amax !== '' ? '<small>매설연도가 없는 관로는 제외됩니다</small>' : '');
}
const FP = $('#fp'), MAIN = $('#main');
const INPUT = { q: $('#q'), grade: $('#f-grade'), block: $('#f-block'), mat: $('#f-mat'), sig: $('#f-sig'), dmin: $('#f-dmin'), dmax: $('#f-dmax'), amin: $('#f-amin'), amax: $('#f-amax') };
const set = (k, v) => { st.F[k] = v; st.pg = 1; render(); };

/* ── 조작 ── */
const narrow = matchMedia('(max-width:1080px)'); // 좁은 창에서는 접힌 채로 시작한다. 펼치면 본문이 옆으로 밀린다
const fold = m => { document.body.classList.toggle('folded', m); const t = m ? '메뉴 펼치기' : '메뉴 접기', el = $('#fold'); el.setAttribute('aria-expanded', !m); el.setAttribute('aria-label', t); el.title = t; el.lastElementChild.textContent = t; };
let chosen = false; // 사용자가 직접 접거나 펼치면 창 크기가 바뀌어도 그대로 둔다
fold(narrow.matches); narrow.addEventListener('change', () => { if (!chosen) fold(narrow.matches); });
$('#fold').addEventListener('click', () => { chosen = true; document.body.classList.add('anim'); fold(!document.body.classList.contains('folded')); setTimeout(() => document.body.classList.remove('anim'), 250); });

$('#f-block').innerHTML = '<option value="">전체</option>' + Object.keys(DATA.blocks || {}).map(b => `<option value="${b}">${blockName(b)}</option>`).join('');
$('#f-sig').innerHTML = '<option value="">전체</option>' + Object.entries(SIGS).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('');
$('#f-grade').innerHTML = '<option value="">전체</option>' + ORDER.map(g => `<option value="${g}">${GRADES[g].name}</option>`).join('');
$('#f-mat').innerHTML = '<option value="">전체</option>' + [...new Set(ALL.map(o => o.mat))].sort().map(m => `<option>${esc(m)}</option>`).join('');
$('#foot').innerHTML = `샘플 데이터 ${ALL.length}개 관로<br>기준일 ${esc(DATA.asOf || '-')}<br>평가기준 ${VERSION} 제안`;
INPUT.q.addEventListener('input', () => set('q', INPUT.q.value));
for (const k of ['grade', 'block', 'mat', 'sig']) INPUT[k].addEventListener('change', () => set(k, INPUT[k].value));
// 관경·연식 입력칸: 적다가 잠깐 멈추거나 입력을 마치면 네 칸을 한꺼번에 읽어 반영한다
const RANGE = ['dmin', 'dmax', 'amin', 'amax']; let typing;
const readRange = done => { const next = Object.fromEntries(RANGE.map(k => [k, INPUT[k].value === '' ? '' : String(Math.max(0, +INPUT[k].value))]));
  if (done) { const o = done[0] + (done.endsWith('min') ? 'max' : 'min'), [lo, hi] = [next[done[0] + 'min'], next[done[0] + 'max']]; if (lo !== '' && hi !== '' && +lo > +hi) next[o] = next[done]; } // 뒤집힌 값은 방금 바꾼 쪽에 맞춘다
  if (RANGE.some(k => next[k] !== st.F[k] || next[k] !== INPUT[k].value)) { Object.assign(st.F, next); st.pg = 1; render(); } };
for (const k of RANGE) {
  INPUT[k].addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(readRange, 450); });
  INPUT[k].addEventListener('change', () => { clearTimeout(typing); typing = setTimeout(readRange, 200, k); }); // 곧바로 누른 버튼의 클릭이 먼저 처리되도록 잠깐 미룬다
}
document.addEventListener('click', e => {
  const t = e.target, b = s => t.closest(s); let x;
  if (b('#skip')) { e.preventDefault(); $('#main').focus(); }
  else if (b('#csv')) exportCsv();
  else if (b('[data-act=score]')) { const c = $('#score'); c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); c.focus({ preventScroll: true }); }
  else if (b('#more')) { st.more = !st.more; render(); }
  else if ((x = b('[data-map]'))) { st.map = x.dataset.map; render(); $(`[data-map=${st.map}]`).focus({ preventScroll: true }); }
  else if (b('[data-act=upd]')) { st.updOpen = !st.updOpen; render(); $('.bar1').focus({ preventScroll: true }); }
  else if (b('[data-act=upd-close]')) { st.updHidden = true; st.updOpen = false; store.set(DATA.asOf); render(); $('[data-act=upd-show]').focus({ preventScroll: true }); }
  else if (b('[data-act=upd-show]')) { st.updHidden = false; store.set(''); render(); $('.bar1').focus({ preventScroll: true }); }
  else if (b('[data-act=reset]')) { st.F = blank(); st.pg = 1; render(); }
  else if ((x = b('[data-clear]'))) { set(x.dataset.clear, ''); ($('.chip') || INPUT.block).focus(); }
  else if ((x = b('[data-grade]'))) { set('grade', st.F.grade === x.dataset.grade ? '' : x.dataset.grade); $('.tabs [aria-pressed=true]')?.focus(); }
  else if ((x = b('[data-zone]'))) pickZone(x.dataset.zone);
  else if ((x = b('[data-sort]'))) { st.sort = x.dataset.sort; st.pg = 1; render(); $(`[data-sort=${st.sort}]`).focus(); }
  else if ((x = b('[data-page]'))) { st.pg = +x.dataset.page; render(); $('.pages [aria-current]')?.focus({ preventScroll: true }); $('#results').scrollIntoView(); }
  else if ((x = b('[data-set]'))) { st.pg = 1; for (const p of x.dataset.set.split(',')) { // '*'는 기존 조건을 비우고 시작
    if (p === '*') { st.F = blank(); continue; } const [k, v] = p.split(':'); st.F[k] = v; if (k === 'grade' && v) st.sort = 'pri'; } } // 요약의 등급에서 넘어오면 요약과 같은 순서   // 이후 링크 이동으로 다시 그린다
  else if (!b('a') && (x = b('[data-go]')) && !String(getSelection())) location.hash = x.dataset.go;
});
// 가리킨 블록을 맨 위로 올려 살짝 키운다. 선택한 블록은 계속 커져 있다
const liftZone = z => { for (const el of document.querySelectorAll('.zone, .lab')) el.classList.toggle('hot', el.dataset.zone === z || el.dataset.zone === st.F.block);
  const g = z && $(`.zone[data-zone="${z}"]`); if (g) document.querySelectorAll('.zone').forEach(o => { if (o !== g && g.compareDocumentPosition(o) & 4) g.before(o); }); };
let hotZone = '';
addEventListener('keydown', () => document.body.classList.add('kb'), true); addEventListener('pointerdown', () => document.body.classList.remove('kb'), true); // 초점 테두리는 키보드로 쓸 때만
const pickZone = z => { const y = $('.map').getBoundingClientRect().top; set('block', st.F.block === z ? '' : z);
  scrollBy(0, $('.map').getBoundingClientRect().top - y); // 조건 줄이 생겨도 지도가 제자리에 있게
  $(`.zone[data-zone="${st.F.block || z || 'A'}"]`)?.focus({ preventScroll: true }); tip.hidden = true; hotZone = ''; };
document.addEventListener('keydown', e => { const z = e.target.closest?.('.zone'); if (z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickZone(z.dataset.zone); return; } });
const tip = $('#tip');
const showTip = (el, x, y) => { tip.textContent = el.dataset.tip; tip.hidden = false; tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(8, y - tip.offsetHeight - 10) + 'px'; };
document.addEventListener('pointermove', e => { const hz = e.target.closest?.('.zone, .lab')?.dataset.zone || ''; if (hz !== hotZone) liftZone(hotZone = hz); const el = e.target.closest?.('[data-tip]'); el ? showTip(el, e.clientX, e.clientY) : tip.hidden = true; });
document.addEventListener('focusout', e => { if (e.target.closest?.('.zone') && !hotZone) liftZone(''); });
document.addEventListener('focusin', e => { const fz = e.target.closest?.('.zone'); if (fz?.matches(':focus-visible')) liftZone(fz.dataset.zone); const el = e.target.closest?.('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); showTip(el, r.left, r.top); } else tip.hidden = true; });
let listY = 0, was = '';
addEventListener('scroll', () => { if (was === 'list') listY = scrollY; }, { passive: true });
addEventListener('hashchange', () => { const from = was, p = route().p; was = ''; tip.hidden = true; render(); $('#main').focus({ preventScroll: true });
  scrollTo(0, from === 'pipe' && p === 'list' ? listY : 0); was = p; });
render(); was = route().p;
