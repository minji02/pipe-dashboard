// 대시보드 서버. 외부 패키지 없이 Node.js 기본 기능만 쓴다. 실행: npm start
import http from 'node:http';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDashboard } from './src/evaluate.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-cache',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'" };

export function createServer({ dataFile = path.join(ROOT, 'data/pipes.json'), mapFile = path.join(ROOT, 'data/map.json'), jejuFile = path.join(ROOT, 'data/jeju.json') } = {}) {
  let cache = { key: '', body: '' };
  // 자료 파일이 바뀌었을 때만 다시 읽고 평가한다. 서버를 다시 켜지 않아도 새 자료가 반영된다
  async function dashboard() {
    const gone = e => { if (e.code === 'ENOENT') return null; throw e; }; // 제주 실제 현황은 없어도 되는 자료다
    const key = (await Promise.all([stat(dataFile), stat(mapFile), stat(jejuFile).catch(gone)])).map(s => s && `${s.mtimeMs}:${s.size}`).join('|');
    if (key !== cache.key) {
      const [data, map, jeju] = (await Promise.all([readFile(dataFile, 'utf8'), readFile(mapFile, 'utf8'), readFile(jejuFile, 'utf8').catch(gone)])).map(t => t && JSON.parse(t));
      cache = { key, body: JSON.stringify({ ...buildDashboard(data), map, jeju }) };
    }
    return cache.body;
  }
  // public과 shared 안의 파일만 내보낸다. data와 src는 밖에서 읽을 수 없다
  async function file(url) {
    const rel = url === '/' ? '/index.html' : url, base = path.join(ROOT, rel.startsWith('/shared/') ? '' : 'public'), full = path.join(base, rel), type = TYPES[path.extname(full)];
    const allowed = [path.join(ROOT, 'public'), path.join(ROOT, 'shared')].some(d => full.startsWith(d + path.sep));
    if (!allowed || !type) return null;
    try { return { type, body: await readFile(full) }; } catch (e) { if (['ENOENT', 'EISDIR', 'ENOTDIR'].includes(e.code)) return null; throw e; }
  }
  return http.createServer(async (req, res) => {
    const send = (code, type, body, extra) => { res.writeHead(code, { ...HEADERS, 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), ...extra }); res.end(req.method === 'HEAD' ? undefined : body); };
    const fail = (code, error, extra) => send(code, 'application/json; charset=utf-8', JSON.stringify({ error }), extra);
    if (!['GET', 'HEAD'].includes(req.method)) return fail(405, '조회만 할 수 있습니다', { Allow: 'GET, HEAD' });
    let url; try { url = decodeURIComponent(req.url.split('?')[0]); } catch { return fail(400, '잘못된 주소입니다'); }
    if (url.includes('\0')) return fail(400, '잘못된 주소입니다');
    try {
      if (url === '/api/dashboard') return send(200, 'application/json; charset=utf-8', await dashboard());
      const f = await file(url);
      return f ? send(200, f.type, f.body) : fail(404, '찾을 수 없습니다');
    } catch (e) { console.error(`[${new Date().toISOString()}] ${url}`, e); return fail(500, '자료를 처리하지 못했습니다'); }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3000), host = process.env.HOST || '127.0.0.1'; // 기본은 이 컴퓨터에서만 열린다
  const server = createServer({ dataFile: process.env.DATA_FILE ? path.resolve(process.env.DATA_FILE) : undefined });
  server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `${port}번 포트를 이미 쓰고 있습니다. PORT를 바꿔 실행하세요.` : e.message); process.exit(1); });
  server.listen(port, host, () => console.log(`대시보드: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`));
}
