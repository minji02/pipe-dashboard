// 서버에서 평가 결과를 한 번 받아 온다. 받지 못하면 빈 자료로 두고 화면이 안내한다
const DATA = await fetch('/api/dashboard').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { console.error('자료를 불러오지 못했습니다', e); return { blocks: {}, assumed: [], pipes: [], updates: [], map: null }; });
const GEO = DATA.map, ALL = DATA.pipes, ASSUMED = new Set(DATA.assumed);
const UPDATES = DATA.updates.map(u => ({ ...u, now: ALL.find(o => o.id === u.id) }));

export { DATA, GEO, UPDATES, ALL, ASSUMED };
