// 결과 등급, 필수 자료, 평가 영역. 서버의 평가와 화면 표시가 같이 쓴다
export const VERSION = 'v0.2';
export const has = v => v !== null && v !== undefined && v !== '';
export const GRADES = {
  p: { name:'우선 현장확인 후보', short:'우선 현장확인', rule:'반복 사고 또는 서로 다른 영역의 신호 2개 이상', next:'현장조사와 전문가 검토 권고' },
  r: { name:'정밀검토 후보', short:'정밀검토', rule:'신호 1개', next:'추가 데이터 확인과 정밀 분석' },
  d: { name:'자료 보완 필요', short:'자료 보완', rule:'신호 없음, 판단 자료 일부 없음', next:'자료 수집과 정합성 검토 후 재평가' },
  m: { name:'정기 모니터링', short:'정기 모니터링', rule:'신호 없음, 자료 충분', next:'주기적으로 데이터 갱신' } };
export const ORDER = ['p','r','d','m'];
export const NEED = { year:'매설연도', leaks:'사고·누수 이력', pressure:'수압', complaints:'민원', env:'매설환경', repair:'정비 이력' };
export const AREAS = { complaints:'민원', leaks:'사고·누수', repair:'정비 이력', env:'매설환경', supply:'수압·공급' };
