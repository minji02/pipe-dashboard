// 화면 공통 도구
const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const won = n => n.toLocaleString('ko-KR');
const pct = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '0%';

export { $, esc, won, pct };
