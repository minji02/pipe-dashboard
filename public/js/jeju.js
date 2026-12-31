import { esc } from './util.js';
import { DATA } from './data.js';
import { head } from './parts.js';

/* ── 제주 실제 현황: 공개 자료의 합계. 샘플 관로 평가와는 섞지 않는다 ── */
const JEJU = DATA.jeju ?? null;
const jSum = o => Object.values(o).reduce((a, b) => a + b, 0), jKm = m => (m / 1000).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// 시뮬레이션에서 고를 수 있는 실제 사업 값: km당 사업비(만원)와 사업비 대비 연간 편익(%)
const REAL_UNIT = JEJU ? Math.round(JEJU.unitCase.cost / JEJU.unitCase.km * 100) * 100 : null, REAL_RATE = JEJU ? +(JEJU.benefitCase.benefit / JEJU.benefitCase.cost * 100).toFixed(1) : null;
// 이 화면이 다루는 지역의 실제 유수율: [지역, %, 연도]
const regionNow = (g => g ? [g.focus, g.rates.find(x => x[0] === g.focus)?.[1], g.year] : null)(JEJU?.regions);
const realTag = '<span class="tag treal">실제 자료</span>', jSrc = k => `<a class="jsrc" href="${esc(JEJU.sources[k][1])}" target="_blank" rel="noopener noreferrer">${esc(JEJU.sources[k][0])}</a>`;
const jStats = () => [['관로 총연장', jKm(jSum(JEJU.length.jeju)), 'km', `${JEJU.length.year}년`], regionNow ? [`${regionNow[0]} 유수율`, regionNow[1], '%', `${regionNow[2]}년, 제주 ${JEJU.revenue.jeju}%, 전국 ${JEJU.revenue.nation}%`] : ['유수율', JEJU.revenue.jeju, '%', `${JEJU.revenue.year}년, 전국 ${JEJU.revenue.nation}%`], ['배수관 1km당 누수', JEJU.leak.jeju, '건', `${JEJU.leak.year}년, 전국 ${JEJU.leak.nation}건`], ['배수관 교체', jKm(JEJU.renew.length), 'km', `${JEJU.renew.year}년, 전체의 ${JEJU.renew.rate}%`]];
const jejuStats = () => `<dl class="jst">${jStats().map(([t, v, u, s]) => `<div><dt>${t}</dt><dd>${v}<small>${u}</small></dd><dd class="s">${s}</dd></div>`).join('')}</dl>`;
const jejuCard = () => !JEJU ? '' : `<section class="card jcard"><header><h2>제주 실제 현황 ${realTag}</h2><a class="link small" href="#/jeju">자세히 보기</a></header>${jejuStats()}<p class="note">공개된 실제 통계입니다. 관로별 평가는 샘플 자료라 이 수치와 관계없습니다.</p></section>`;

function jejuPage() {
  const h = head('제주 실제 현황', '공개된 통계와 발표 자료입니다. 관로별 자료가 아니라 제주 전체 또는 사업 단위 합계입니다.');
  if (!JEJU) return h + '<div class="card empty"><b>실제 현황 자료가 없습니다</b><p>data/jeju.json 파일을 확인해 주세요.</p></div>';
  const L = JEJU.length, R = JEJU.revenue, B = JEJU.benefitCase, tj = jSum(L.jeju), tn = jSum(L.nation), max = Math.max(...Object.values(L.jeju)), row = (t, v, w, me, s = '') => `<div class="jbar${me ? ' me' : ''}"><span>${t}</span><div class="track"><i style="width:${w}%"></i></div><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const bc = B.benefit * (1 - 1.045 ** -20) / .045 / B.cost; // 20년, 할인율 4.5%
  return h + `<div class="jpage"><section class="card">${jejuStats()}</section>
  <div class="grid two"><section class="card"><header><h2>용도별 관로 연장</h2><span class="mute small">제주 ${jKm(tj)}km</span></header>${Object.entries(L.jeju).map(([k, v]) => row(k, `${jKm(v)}km`, v / max * 100, true, `제주 ${(v / tj * 100).toFixed(1)}%, 전국 ${(L.nation[k] / tn * 100).toFixed(1)}%`)).join('')}<p class="note">${jSrc('pipe')}</p></section>
  <section class="card"><header><h2>유수율과 누수</h2></header><h3 class="jh">유수율(${R.year}년)</h3>${row('제주', R.jeju + '%', R.jeju, true)}${row('전국', R.nation + '%', R.nation)}${row(`제주 목표(${R.goalYear}년)`, R.goal + '%', R.goal)}
    <h3 class="jh">배수관 1km당 누수(${JEJU.leak.year}년)</h3>${row('제주', JEJU.leak.jeju + '건', 100, true)}${row('전국', JEJU.leak.nation + '건', JEJU.leak.nation / JEJU.leak.jeju * 100)}
    <p class="note">제주 누수 건수는 원자료에 정수로만 적혀 있어 소수점 아래는 알 수 없습니다.</p><p class="note">${[R.src, R.nationSrc, JEJU.leak.src].map(jSrc).join(' ')}</p></section></div>
  ${JEJU.regions ? `<section class="card"><header><h2>지역별 유수율(${JEJU.regions.year}년)</h2><span class="mute small">제주 전체 ${R.jeju}%</span></header>${JEJU.regions.rates.map(([t, v]) => row(esc(t), v + '%', v, t === JEJU.regions.focus)).join('')}<p class="note">보도에서 확인한 지역만 적었습니다. 제주시 서부와 동부는 동지역 기준입니다. 읍이나 블록 단위 유수율은 공개 자료에서 찾지 못했습니다.</p>${JEJU.material ? `<p class="note">${esc(JEJU.material.area)} 권역의 관로는 ${esc(JEJU.material.name)}이 ${JEJU.material.rate}%입니다.</p>` : ''}<p class="note">${jSrc('region')}${JEJU.material ? ' ' + jSrc(JEJU.material.src) : ''}</p></section>` : ''}
  <section class="card"><header><h2>정비사업 사례</h2></header><div class="scroll"><table><thead><tr><th>사업</th><th class="hide">기간</th><th class="num">총사업비</th><th class="num">연장</th><th class="num">km당</th></tr></thead><tbody>${JEJU.projects.map(([n, p, c, k]) => `<tr><td>${esc(n)}</td><td class="hide nw">${esc(p)}</td><td class="num nw">${c.toLocaleString('ko-KR')}억 원</td><td class="num nw">${k ? k + 'km' : '<span class="mute">미확인</span>'}</td><td class="num nw">${k ? `<b>${(c / k).toFixed(2)}억 원</b>` : '<span class="mute">-</span>'}</td></tr>`).join('')}</tbody></table></div><p class="note">km당 금액은 총사업비를 연장으로 나눈 값입니다. 누수탐사 같은 다른 비용이 섞였을 수 있어 순수 교체 단가로 보기 어렵습니다. 동지역(서부)은 계획 연장이며 블록 31곳 구축과 누수 복구가 포함된 사업비라 금액이 높습니다.</p><p class="note">${jSrc('fund')} ${jSrc('west')}</p></section>
  <div class="grid two"><section class="card"><header><h2>끝난 사업의 효과</h2></header><p class="jlead">${esc(B.name)} <span class="mute">${esc(B.area)}, ${esc(B.period)}</span></p><dl class="prow"><div><dt>유수율</dt><dd>${B.before}% → ${B.after}%</dd></div><div><dt>총사업비</dt><dd>${B.cost}억 원</dd></div><div><dt>연간 누수 절감 편익(발표)</dt><dd>${B.benefit}억 원</dd></div><div><dt>사업비 대비 연간 편익</dt><dd>${REAL_RATE}%</dd></div><div><dt>B/C(20년, 할인율 4.5%)</dt><dd>${bc.toFixed(2)}</dd></div></dl><p class="note">B/C는 발표 편익으로 이 화면에서 계산한 값이며 유지관리비는 뺐습니다.</p><p class="note">${jSrc('result')}</p></section>
  <section class="card"><header><h2>자료를 볼 때 주의할 점</h2></header><ul class="jul"><li>노후 상수도관은 ${JEJU.old.length.toLocaleString('ko-KR')}km(${JEJU.old.rate}%)로 발표됐습니다. 이때 전체 연장은 ${JEJU.old.total.toLocaleString('ko-KR')}km로, 위의 ${jKm(tj)}km와 기준이 다릅니다.</li><li>GIS에 등록된 관로는 전체의 ${JEJU.gis.rate}%입니다.</li><li>관로별 관종, 매설연도, 누수 이력은 공개 자료에서 찾지 못했습니다. 실제 관로를 평가하려면 내부 관로대장이나 GIS 자료가 필요합니다.</li></ul><p class="note">${jSrc('fund')} ${jSrc('gis')}</p></section></div></div>`;
}

export { JEJU, REAL_UNIT, regionNow, jejuCard, jejuPage };
