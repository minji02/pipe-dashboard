/* ── 보고서를 PDF 파일로 만든다. 외부 패키지와 통신 없이 브라우저 안에서 끝낸다
   쪽마다 그림으로 그려 넣고, 그 위에 보이지 않는 글자를 겹쳐 검색과 복사가 되게 한다 ── */
const PDF_W = 794, PDF_H = 1123, PDF_X = 53, PDF_Y = 56, PDF_K = 595.28 / PDF_W; // A4를 96dpi로 본 크기와 여백(px), px → pt
const pdfCss = () => { let css = '', print = ''; for (const s of document.styleSheets) for (const r of s.cssRules) { if (r.media?.mediaText === 'print') print += [...r.cssRules].map(x => x.cssText).join('\n'); else { css += r.cssText + '\n'; if (r.selectorText === 'body') css += r.cssText.replace(/^body/, '.pdfb') + '\n'; } } return css + print; }; // 인쇄용 모양을 그대로 쓴다

function pdfCuts(root, total) { // 표의 행, 그림, 문단이 쪽 사이에서 잘리지 않게 자를 위치를 고른다
  const H = PDF_H - PDF_Y * 2, box = e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }, ATOM = 'tr,figure,li,p,header,h4,.rkpi,.rmap,.legend,.rop,.rtwo,.cheat';
  const atoms = [...root.querySelectorAll(ATOM)].map(box);
  for (const h of root.querySelectorAll('h3,h4,thead')) { const n = h.nextElementSibling; if (!n) continue; const first = n.matches('tbody') ? n.firstElementChild : n.matches('table') ? n.querySelector('tbody tr') : n.matches(ATOM) ? n : n.querySelector(ATOM); atoms.push([box(h)[0], box(first || n)[1]]); } // 제목만 쪽 끝에 남지 않게 한다
  const fit = atoms.filter(([a, b]) => b - a < H), cuts = [0];
  while (total - cuts.at(-1) > H) { const from = cuts.at(-1); let cut = from + H, hit; while ((hit = fit.find(([a, b]) => a < cut - .5 && b > cut + .5 && a > from + 1))) cut = hit[0]; cuts.push(cut); }
  return [...cuts, total];
}
function pdfWords(root) { // 낱말마다 위치를 잰다
  const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), range = root.ownerDocument.createRange();
  while (w.nextNode()) for (const m of w.currentNode.data.matchAll(/\S+/g)) { range.setStart(w.currentNode, m.index); range.setEnd(w.currentNode, m.index + m[0].length); const r = range.getBoundingClientRect(); if (r.width > 0) out.push([m[0], r.left, r.top, r.width, r.height]); }
  return out;
}
function pdfFile(pages, title) { // pages: { jpg, w, h, words }
  const enc = new TextEncoder(), parts = [], at = []; let size = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; }, obj = (n, head, stream) => { at[n] = size; put(`${n} 0 obj\n${head}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
  const hex = s => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join(''), f = v => v.toFixed(2);
  put('%PDF-1.5\n%\u00e2\u00e3\n'); obj(1, '<</Type/Catalog/Pages 2 0 R/Lang(ko-KR)>>');
  // 글자 층: 모양이 없는 글꼴을 파일 안에 넣고 유니코드 표를 붙인다. 읽는 쪽에 한글 글꼴이 없어도 검색된다
  const chars = [...new Set(pages.flatMap(p => p.words.flatMap(w => [...w[0]])))], code = new Map(chars.map((c, i) => [c, i])), sets = Math.ceil(chars.length / 256), base = 5 + sets * 2, h2 = n => n.toString(16).padStart(2, '0');
  obj(3, `<</Title<feff${hex(title)}>>>`); obj(4, '<</Length 9>>', enc.encode('1000 0 d0'));
  for (let k = 0; k < sets; k++) { const part = chars.slice(k * 256, k * 256 + 256), rows = part.map((c, i) => `<${h2(i)}><${hex(c)}>`), blocks = []; for (let i = 0; i < rows.length; i += 100) { const b = rows.slice(i, i + 100); blocks.push(`${b.length} beginbfchar\n${b.join('\n')}\nendbfchar`); }
    const map = enc.encode(`/CIDInit/ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName/U def\n/CMapType 2 def\n1 begincodespacerange\n<00><ff>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nend\nend`);
    obj(5 + k * 2, `<</Type/Font/Subtype/Type3/FontBBox[0 0 1000 1000]/FontMatrix[.001 0 0 .001 0 0]/CharProcs<</g 4 0 R>>/Encoding<</Type/Encoding/Differences[0${'/g'.repeat(part.length)}]>>/FirstChar 0/LastChar ${part.length - 1}/Widths[${part.map(() => 1000).join(' ')}]/Resources<<>>/ToUnicode ${6 + k * 2} 0 R>>`); obj(6 + k * 2, `<</Length ${map.length}>>`, map); }
  obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${base + i * 3} 0 R`).join(' ')}]>>`);
  const fonts = Array.from({ length: sets }, (_, k) => `/F${k} ${5 + k * 2} 0 R`).join('');
  pages.forEach((p, i) => { const n = base + i * 3, text = p.words.map(([t, x, y, w, h]) => { const fs = Math.max(h * PDF_K * .72, 1); const cs = [...t]; return `${f(w * PDF_K / (cs.length * fs) * 100)} Tz 1 0 0 1 ${f(x * PDF_K)} ${f(841.89 - (y + h * .78) * PDF_K)} Tm ${cs.map(c => { const v = code.get(c); return `/F${v >> 8} ${f(fs)} Tf <${h2(v & 255)}> Tj`; }).join(' ')}`; }).join('\n'), body = enc.encode(`q 595.28 0 0 841.89 0 0 cm /I Do Q\nBT 3 Tr\n${text}\nET`);
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${n + 2} 0 R>>/Font<<${fonts}>>>>/Contents ${n + 1} 0 R>>`); obj(n + 1, `<</Length ${body.length}>>`, body);
    obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpg.length}>>`, p.jpg); });
  const start = size, count = base + pages.length * 3; put(`xref\n0 ${count}\n0000000000 65535 f \n${at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${count}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function makePdf(html, title) {
  const frame = document.createElement('iframe'); frame.style.cssText = `position:fixed;left:-9999px;top:0;width:${PDF_W}px;height:600px;border:0;visibility:hidden`; frame.setAttribute('aria-hidden', 'true'); document.body.append(frame); // 창 크기와 상관없이 같은 폭으로 배치한다
  try {
    const doc = frame.contentDocument; doc.open(); doc.write('<!doctype html><html lang="ko"><body>'); doc.close(); // 표준 모드여야 잰 위치와 그린 위치가 같다
    const css = pdfCss() + `\n.pdfb{margin:0;background:#fff;width:${PDF_W}px} .pdfb .rep{padding:0 ${PDF_X}px;margin:0;border-radius:0;max-width:none}`, style = doc.createElement('style'), root = doc.createElement('div'); style.textContent = css; doc.head.append(style); doc.body.style.margin = '0';
    root.className = 'pdfb'; root.innerHTML = `<article class="rep">${html}</article>`; doc.body.append(root); await doc.fonts?.ready;
    const total = Math.ceil(root.getBoundingClientRect().height), cuts = pdfCuts(root, total), words = pdfWords(root), xml = new XMLSerializer().serializeToString(root), cssXml = css.replace(/&/g, '&amp;').replace(/</g, '&lt;'), pages = [], K = 2;
    for (let i = 0; i + 1 < cuts.length; i++) { const [y, end] = [cuts[i], cuts[i + 1]], h = end - y, c = document.createElement('canvas'), g = c.getContext('2d'), img = new Image(); c.width = PDF_W * K; c.height = PDF_H * K; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${PDF_W * K}" height="${Math.ceil(h) * K}" viewBox="0 ${y} ${PDF_W} ${Math.ceil(h)}"><style>${cssXml}</style><foreignObject x="0" y="0" width="${PDF_W}" height="${total}">${xml}</foreignObject></svg>`); await img.decode();
      g.drawImage(img, 0, PDF_Y * K); g.fillRect(0, (PDF_Y + h) * K, c.width, c.height); g.fillStyle = '#55616B'; g.font = `${12 * K}px sans-serif`; g.textAlign = 'center'; g.fillText(`${i + 1} / ${cuts.length - 1}`, c.width / 2, (PDF_H - 26) * K);
      const bin = atob(c.toDataURL('image/jpeg', .92).split(',')[1]), jpg = Uint8Array.from(bin, x => x.charCodeAt(0)); pages.push({ jpg, w: c.width, h: c.height, words: words.filter(w => w[2] >= y - 1 && w[2] < end - 1).map(([t, x, wy, w, wh]) => [t, x, wy - y + PDF_Y, w, wh]) }); }
    return pdfFile(pages, title);
  } finally { frame.remove(); }
}

export { makePdf };
