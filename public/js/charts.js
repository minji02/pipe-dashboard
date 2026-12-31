import { PLAN } from '/shared/plan.js';
import { ORDER, GRADES, has } from '/shared/rules.js';
import { SCORE } from '/shared/score.js';
import { esc } from './util.js';
import { ALL, GEO } from './data.js';
import { blockName } from './parts.js';

/* ── 정비계획 그림: 화면과 보고서가 같은 것을 쓴다. 숫자는 모두 계산 결과(sim)에서 온다 ── */
const cNum = (k, v) => `<span data-num="${esc(k)}">${v}</span>`; // 보고서가 검산할 숫자에 이름을 붙인다
const cKey = list => `<div class="ckey">${list.map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join('')}</div>`;
// 도넛: parts = [이름, 값, 색 클래스, 표시할 값]. 조각 사이는 2px 띄운다
function donut(parts, big, small, label) {
  const sum = parts.reduce((s, p) => s + p[1], 0), R = 58, C = 2 * Math.PI * R, live = parts.filter(p => p[1] > 0), gap = live.length > 1 ? 2 : 0; let at = 0;
  const arcs = sum ? live.map(([, v, c]) => { const w = v / sum * C, s = `<circle class="${c}" cx="80" cy="80" r="${R}" fill="none" stroke-width="24" stroke-dasharray="${Math.max(w - gap, .5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`; at += w; return s; }).join('') : `<circle class="k0" cx="80" cy="80" r="${R}" fill="none" stroke-width="24"/>`;
  return `<div class="cdonut"><svg viewBox="0 0 160 160" role="img" aria-label="${label}"><g transform="rotate(-90 80 80)">${arcs}</g><text class="cb" x="80" y="82" text-anchor="middle">${big}</text><text x="80" y="101" text-anchor="middle">${small}</text></svg>
    <dl>${parts.map(([t, , c, s]) => `<div><dt><i class="${c}"></i>${t}</dt><dd>${s}</dd></div>`).join('')}</dl></div>`;
}
const budgetDonut = ({ sum: s }) => donut([['예상 투입 사업비', s.spend, 'k1', `${cNum('spend', PLAN.eok(s.spend))}억 원`], ['잔여 예산', s.left, 'k0', `${cNum('left', PLAN.eok(s.left))}억 원`]], s.budget ? `${(s.spend / s.budget * 100).toFixed(1)}%` : '-', '예산 활용률', `예산 활용률 ${s.budget ? (s.spend / s.budget * 100).toFixed(1) : 0}%`);
const gradeDonut = () => donut(ORDER.map(g => { const n = ALL.filter(o => o.grade === g).length; return [GRADES[g].short, n, 'kg-' + g, `${cNum('grade:' + g, n)}개소`]; }), String(ALL.length), '전체 관망', '평가 결과별 관망 수');
// 관망별 예상 사업비. 기존 우선순위 순서 그대로 놓는다
function costBars(sim) {
  const max = Math.max(...sim.rows.map(r => r.cost ?? 0), 1), any = sim.rows.some(r => r.planned), rest = sim.rows.some(r => !r.planned);
  return `<div class="cbars" role="list" aria-label="관망별 예상 사업비">${sim.rows.map(r => `<div role="listitem" data-tip="${esc(`${r.id}, ${PLAN.STATES[r.state]}\n예상 사업비 ${r.cost === null ? '자료 보완 필요' : PLAN.eok(r.cost) + '억 원'}`)}"><span><em>${r.base}</em>${esc(r.id)}</span><div><i class="${r.planned ? 'k1' : 'k2'}" style="width:${(r.cost ?? 0) / max * 100}%"></i></div><b>${r.cost === null ? '자료 없음' : cNum('cost:' + r.id, PLAN.eok(r.cost)) + '억'}</b></div>`).join('')}</div>${cKey([...(any ? [['k1', '정비계획 반영']] : []), ...(rest ? [['k2', '미반영']] : [])])}`;
}
// 사업비 누적: 우선순위 순으로 쌓이는 사업비와 가용 예산 기준선
function cumChart(sim) {
  const q = sim.queue.filter(r => r.cost !== null), s = sim.sum; if (!q.length) return '<p class="none">누적할 정비 후보가 없습니다</p>';
  const W = 720, H = 270, L = 46, B = 40, T = 26, raw = Math.max(s.need, s.budget, 1) / PLAN.EOK, step = [1, 2, 5, 10, 20, 50, 100, 200].find(x => raw / x <= 5) ?? 500, top = Math.ceil(raw / step) * step, y = v => T + (H - T - B) * (1 - v / PLAN.EOK / top), cw = (W - L - 8) / q.length, bw = Math.min(cw * .62, 46); let sum = 0;
  const bars = q.map((r, i) => { const from = sum; sum += r.cost; const x = L + cw * i + (cw - bw) / 2, c = r.planned ? 'k1' : 'k2', h = Math.max(y(from) - y(sum), 1);
    return `${from ? `<rect class="kb" x="${x}" y="${y(from)}" width="${bw}" height="${y(0) - y(from)}"/>` : ''}<rect class="${c}" x="${x}" y="${y(sum)}" width="${bw}" height="${h}"/><text class="cv" x="${x + bw / 2}" y="${y(sum) - 6}" text-anchor="middle">${(sum / PLAN.EOK).toFixed(1)}</text><text x="${x + bw / 2}" y="${H - 20}" text-anchor="middle">${esc(q.length > 14 ? r.base : r.id.replace(/^상-/, ''))}</text>`; }).join('');
  const by = y(s.budget), ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  return `<svg class="csvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="우선순위 순 누적 사업비. 후보 전체 ${PLAN.eok(s.need)}억 원, 가용 예산 ${PLAN.eok(s.budget)}억 원">${ticks.map(t => `<line class="cg" x1="${L}" x2="${W}" y1="${y(t * PLAN.EOK)}" y2="${y(t * PLAN.EOK)}"/><text x="${L - 8}" y="${y(t * PLAN.EOK) + 4}" text-anchor="end">${t}</text>`).join('')}${bars}<line class="cline" x1="${L}" x2="${W}" y1="${by}" y2="${by}"/><text class="cb2" x="${L + 6}" y="${by - 7}">가용 예산 ${PLAN.short(s.budget)}억 원</text><text x="${L}" y="${H - 2}">관망 ID(상- 생략), 기존 우선순위 순 · 단위 억 원</text></svg>
    ${cKey([['k1', '반영 관망의 사업비'], ...(q.some(r => !r.planned) ? [['k2', '미반영 관망의 사업비']] : []), ['kb', '앞 순위까지의 누적']])}`;
}
// 예산별 비교: 빠른 선택 예산과 지금 예산
const budgetCases = input => { const now = input.budget / PLAN.EOK; return [...new Set([...PLAN.BUDGETS, now])].sort((a, b) => a - b).map(b => ({ b, now: b === now, s: PLAN.simulate(ALL, { ...input, budget: Math.round(b * PLAN.EOK) }).sum })); };
// 여러 예산의 결과가 같으면 왜 같은지 알려 준다
const caseNote = list => { const s = list[0].s, same = list.filter(c => c.b * PLAN.EOK >= s.need); return s.cand && !s.needMissing && same.length > 1 ? `정비 후보 전체의 예상 사업비가 ${PLAN.eok(s.need)}억 원이므로, 예산이 그 이상이면 반영 결과가 같고 잔여 예산만 늘어납니다.` : ''; };
function caseChart(input) {
  const a = budgetCases(input), W = 720, H = 220, T = 24, y0 = H - 42, max = Math.max(...a.map(c => c.s.cand), 1), cw = W / a.length, bw = 64;
  return `<svg class="csvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="예산별 정비계획 반영 관망 수: ${a.map(c => `${c.b}억 원 ${c.s.n}개소`).join(', ')}"><line class="cg" x1="0" x2="${W}" y1="${y0}" y2="${y0}"/>${a.map((c, i) => { const h = (y0 - T) * c.s.n / max, x = cw * i + (cw - bw) / 2, m = cw * i + cw / 2; return `<rect class="${c.now ? 'k1' : 'k3'}" x="${x}" y="${y0 - h}" width="${bw}" height="${Math.max(h, 1)}"/><text class="cv" x="${m}" y="${y0 - h - 7}" text-anchor="middle">${c.s.n}개소</text><text class="${c.now ? 'cb2' : 'cv'}" x="${m}" y="${H - 22}" text-anchor="middle">${PLAN.short(c.b * PLAN.EOK)}억 원</text><text x="${m}" y="${H - 4}" text-anchor="middle">${PLAN.km(c.s.m)}km</text>`; }).join('')}</svg>${cKey([['k1', '현재 설정한 예산'], ['k3', '비교 예산']])}`;
}
// 노후도 점수(기존 평가 값). 점수를 낼 수 없는 관망은 이유 없이 0으로 그리지 않는다
const WEAR = ['', '상태양호', '노후진행', '노후추정'];
const scoreBars = rows => `<div class="cbars cscore" role="list" aria-label="관망별 노후도 점수">${rows.map(({ o, base }) => `<div role="listitem"><span><em>${base}</em>${esc(o.id)}</span><div>${o.sc.ok ? `<i class="k1" style="width:${Math.min(o.sc.score, 100)}%"></i>` : ''}</div><b>${o.sc.ok ? `${SCORE.text(o.sc)}점 <i class="tl tl${o.sc.grade}" aria-hidden="true"></i><small>${WEAR[o.sc.grade]}</small>` : '<small>산출 보류</small>'}</b></div>`).join('')}</div>`;
// 근거 비교표: 진할수록 그 열에서 정도가 크다. 자료가 없으면 빗금으로 둔다
function heatTable(rows) {
  const cols = [['누수·파손', o => has(o.leaks) ? [o.leaks, `${o.leaks}건`] : null], ['관연식', o => o.age === null ? null : [o.age, `${o.age}년`]], ['노후도', o => o.sc.ok ? [o.sc.grade - 1, WEAR[o.sc.grade]] : null, '산출 보류'], ['민원', o => has(o.complaints) ? [o.complaints, `${o.complaints}건`] : null], ['정비 이력', o => has(o.repair) ? [o.sig.repair ? 1 : 0, o.sig.repair ? o.sig.repair.replace(' 이력', '') : '최근 없음'] : null], ['매설환경', o => has(o.env) ? [o.sig.env ? 1 : 0, o.sig.env || '해당 없음'] : null], ['단수·출수불량', o => has(o.outage) ? [o.outage, `${o.outage}건`] : null], ['공급 가구', o => has(o.homes) ? [o.homes, o.homes.toLocaleString('ko-KR')] : null]];
  const max = cols.map(([, f]) => Math.max(...rows.map(r => f(r.o)?.[0] ?? 0), 1));
  return `<div class="cscroll"><table class="cheat"><thead><tr><th>순위</th><th>관망 ID</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td>${r.base}</td><th>${esc(r.id)}</th>${cols.map(([, f, none], i) => { const v = f(r.o); return v ? `<td class="h${v[0] ? Math.max(1, Math.ceil(v[0] / max[i] * 4)) : 0}">${esc(v[1])}</td>` : `<td class="hx"><span>${none || '자료 없음'}</span></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/* 지도: 블록 안에 검토 대상을 우선순위 번호와 ID로 놓는다. 관로별 좌표가 없어 위치는 블록까지만 나타낸다 */
function planSvg(sim, open = '') {
  const spot = GEO?.dots || {}, cw = 95, rh = 28, zones = Object.keys(GEO?.blocks || {}).filter(b => spot[b]).map(b => { const a = sim.rows.filter(r => r.o.block === b), x = spot[b][0] - (spot[b][0] < 200 ? 44 : 14), y = spot[b][1] - 6, g = GEO.blocks[b], cols = a.length > 1 ? 2 : 1, w = Math.max(cw * cols + 6, 136);
    return [`<path d="${g.fill}" fill="#DCE9F1" stroke="#DCE9F1" stroke-width=".6"/><path class="edge" d="${g.edge}"/>`, `<rect x="${x - 8}" y="${y - 23}" width="${w}" height="${31 + Math.ceil(a.length / cols) * rh}" rx="6" fill="#fff"/><text class="t1" x="${x}" y="${y - 5}">${blockName(b)}</text>${a.length ? '' : `<text x="${x}" y="${y + 14}"> </text>`}
      ${a.map((r, i) => { const cx = x + 10 + i % cols * cw, cy = y + 14 + Math.floor(i / cols) * rh; return `<g class="pd${open === r.id ? ' on' : ''}" data-popen="${esc(r.id)}" data-tip="${esc(`${r.id}, ${PLAN.STATES[r.state]}\n${PLAN.signalText(r.o)}\n예상 사업비 ${r.cost === null ? '자료 보완 필요' : PLAN.eok(r.cost) + '억 원'}\n${r.action}`)}"><rect class="hit" x="${cx - 11}" y="${cy - 12}" width="${cw - 3}" height="24" rx="5"/><circle class="pd-${r.state}" cx="${cx}" cy="${cy}" r="10.5"/><text class="pn" x="${cx}" y="${cy + 5}" text-anchor="middle">${r.base}</text><text class="pi" x="${cx + 14}" y="${cy + 5.5}">${esc(r.id)}</text></g>`; }).join('')}`]; });
  return `<svg viewBox="${GEO?.crop}" role="group" aria-label="검토 대상 관망의 블록별 위치"><path d="${GEO?.land || ''}" fill="#DFE6EA"/>${zones.map(z => z[0]).join('')}${zones.map(z => z[1]).join('')}</svg>`;
}

export { cNum, budgetDonut, gradeDonut, costBars, cumChart, budgetCases, caseNote, caseChart, scoreBars, heatTable, planSvg };
