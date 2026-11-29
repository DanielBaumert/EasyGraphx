/**
 * Minimal, dependency-free PDF writer: one A4 page per diagram, the diagram as a lossless
 * (Flate-compressed RGB) image scaled to fit, with the diagram name as the page title.
 * Falls back to JPEG where the browser has no CompressionStream.
 */

/** `pixelRatio`: canvas pixels per diagram pixel. */
export type PdfPage = { title: string; subtitle?: string; canvas: HTMLCanvasElement; pixelRatio?: number };

const A4 = { w: 595.28, h: 841.89 };
const MARGIN = 36;
const TITLE = 30;

const enc = new TextEncoder();

/** PDF string literal in WinAnsi (Latin-1): ( ) \ escaped, other characters replaced. */
function pdfText(s: string): Uint8Array {
  const bytes: number[] = [0x28];
  for (const ch of s.slice(0, 200)) {
    let c = ch.codePointAt(0)!;
    if (c === 0x2013 || c === 0x2014) c = 0x2d;
    else if (c === 0x201c || c === 0x201d || c === 0x201e) c = 0x22;
    else if (c === 0x2019 || c === 0x2018) c = 0x27;
    else if (c < 0x20 || (c > 0x7e && c < 0xa0) || c > 0xff) c = 0x3f;
    if (c === 0x28 || c === 0x29 || c === 0x5c) bytes.push(0x5c);
    bytes.push(c);
  }
  bytes.push(0x29);
  return new Uint8Array(bytes);
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function imageData(canvas: HTMLCanvasElement): Promise<{ bytes: Uint8Array; filter: string }> {
  if (typeof CompressionStream !== 'undefined') {
    const ctx = canvas.getContext('2d')!;
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const rgb = new Uint8Array(canvas.width * canvas.height * 3);
    for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
      // Composite over white (the export background is opaque anyway).
      const a = data[i + 3] / 255;
      rgb[j] = data[i] * a + 255 * (1 - a);
      rgb[j + 1] = data[i + 1] * a + 255 * (1 - a);
      rgb[j + 2] = data[i + 2] * a + 255 * (1 - a);
    }
    return { bytes: await deflate(rgb), filter: '/FlateDecode' };
  }
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.95));
  if (!blob) throw new Error('Could not encode the diagram image.');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), filter: '/DCTDecode' };
}

export async function buildPdf(pages: PdfPage[], docTitle: string): Promise<Blob> {
  if (!pages.length) throw new Error('Nothing to export: the diagrams are empty.');
  const chunks: Uint8Array[] = [];
  let length = 0;
  const offsets: number[] = [];
  const push = (...parts: (string | Uint8Array)[]) => {
    for (const p of parts) {
      const b = typeof p === 'string' ? enc.encode(p) : p;
      chunks.push(b);
      length += b.length;
    }
  };
  const obj = (n: number, ...parts: (string | Uint8Array)[]) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`, ...parts, '\nendobj\n');
  };

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  // 1 catalog, 2 pages, 3 font, 4 info; then 3 objects per page (page, content, image).
  const pageIds = pages.map((_, i) => 5 + i * 3);
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Title ', pdfText(docTitle), ' /Producer (EasyGraphx) >>');

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const id = pageIds[i];
    const { canvas } = page;
    const landscape = canvas.width > canvas.height;
    const W = landscape ? A4.h : A4.w;
    const H = landscape ? A4.w : A4.h;
    const boxW = W - 2 * MARGIN;
    const boxH = H - 2 * MARGIN - TITLE;
    // Fit the page; small diagrams are not blown up beyond 1 pt per diagram pixel.
    const scale = Math.min(boxW / canvas.width, boxH / canvas.height, 1 / (page.pixelRatio ?? 1));
    const iw = canvas.width * scale;
    const ih = canvas.height * scale;
    const x = MARGIN + (boxW - iw) / 2;
    const y = MARGIN + (boxH - ih);
    const img = await imageData(canvas);
    const sub = page.subtitle ? ['BT /F1 9 Tf 0.45 g ', `${MARGIN} ${(H - MARGIN - 24).toFixed(2)} Td `, pdfText(page.subtitle), ' Tj ET\n'] : [];
    const content = [
      'q 0.15 g BT /F1 14 Tf ', `${MARGIN} ${(H - MARGIN - 10).toFixed(2)} Td `, pdfText(page.title), ' Tj ET Q\n',
      ...sub,
      `q 0.85 G 0.5 w ${MARGIN} ${(H - MARGIN - TITLE + 2).toFixed(2)} m ${(W - MARGIN).toFixed(2)} ${(H - MARGIN - TITLE + 2).toFixed(2)} l S Q\n`,
      `q ${iw.toFixed(2)} 0 0 ${ih.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q\n`,
      'BT /F1 8 Tf 0.55 g ', `${(W - MARGIN - 40).toFixed(2)} ${(MARGIN - 18).toFixed(2)} Td `, pdfText(`${i + 1} / ${pages.length}`), ' Tj ET\n',
    ];
    const contentBytes = content.map(c => (typeof c === 'string' ? enc.encode(c) : c));
    const contentLength = contentBytes.reduce((s, b) => s + b.length, 0);
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] /Resources << /Font << /F1 3 0 R >> /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    obj(id + 1, `<< /Length ${contentLength} >>\nstream\n`, ...contentBytes, '\nendstream');
    obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter ${img.filter} /Length ${img.bytes.length} >>\nstream\n`, img.bytes, '\nendstream');
  }

  const count = 5 + pages.length * 3;
  const xref = length;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) push(`${String(offsets[n] ?? 0).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}
