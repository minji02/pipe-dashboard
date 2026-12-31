import { SCORE } from '/shared/score.js';
import { VERSION, has, GRADES, NEED } from '/shared/rules.js';
import { DATA, ASSUMED } from './data.js';
import { st, listed } from './state.js';
import { stName } from './pages.js';

function exportCsv() { // 기존 29열 뒤에 노후도 3열. BOM을 붙여 엑셀에서 한글이 깨지지 않게 한다
  const n = v => has(v) ? v : '자료 없음';
  const C = [['관로번호', o => o.id], ['위치', o => o.loc], ['블록', o => o.block], ['관종', o => o.mat], ['관경(mm)', o => o.dia], ['매설연도', o => n(o.year)], ['연식(년)', o => n(o.age)], ['연장(m)', o => o.len], ['용도', o => o.use],
    ['최근5년누수·파손', o => n(o.leaks)], ['수압', o => n(o.pressure)], ['단수·출수불량', o => o.outage], ['최근1년민원', o => n(o.complaints)], ['매설환경', o => n(o.env)], ['정비이력', o => n(o.repair)], ['급수수용가수', o => o.homes], ['도로등급', o => o.road], ['대체공급경로', o => o.alt], ['예상공사비(가정, 백만원)', o => o.cost],
    ['결과등급', o => GRADES[o.grade].name], ['신호수', o => o.n], ['신호내용', o => Object.values(o.sig).join(' / ') || '신호 없음'], ['자료충족도(%)', o => o.full], ['자료없음항목', o => o.miss.map(k => NEED[k]).join(' / ') || '없음'], ['블록유수율(%, 블록단위)', o => DATA.blocks[o.block]?.rate ?? ''],
    ['사고반복성', o => has(o.leaks) ? `최근 5년 ${o.leaks}건` : '자료 없음'], ['공급영향', o => `${o.dia}mm / 수용가 ${o.homes}`], ['시공·단수영향', o => `${o.road} / 대체경로 ${o.alt}`], ['평가기준버전', () => VERSION],
    [`노후도점수${ASSUMED.size ? '(가상 값 포함)' : ''}`, o => o.sc.ok ? SCORE.text(o.sc) : '산출 보류'], ['노후도등급', o => o.sc.ok ? stName(o.sc.grade) : '산출 보류'], ['노후도보류사유', o => [...o.sc.holds, ...o.sc.missing.map(m => `${m.name}: ${m.why}`)].join(' / ')]];
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const text = '\ufeff' + [C.map(c => q(c[0])), ...listed().map(o => C.map(c => q(c[1](o))))].map(r => r.join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type:'text/csv;charset=utf-8' }));
  a.download = `정비필요성평가_${DATA.asOf}_${st.view.length}건.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export { exportCsv };
