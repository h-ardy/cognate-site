// Writes .xlsx and .zip files in the browser, with no library.
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; }), utf = s => new TextEncoder().encode(s);
const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export const MOST = 4e9;                           // a plain zip stops at 4 GB
export class Zip {
  parts = []; list = []; at = 0; names = new Set();
  constructor(when = new Date()) { this.time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1; this.day = when.getFullYear() - 1980 << 9 | when.getMonth() + 1 << 5 | when.getDate(); }
  free(name) { const [, a, b] = name.match(/^(.*?)(\.[^./]*)?$/s); let n = name; for (let k = 2; this.names.has(n.toLowerCase()); k++) n = `${a} (${k})${b || ''}`; return n; }
  async add(name, data) {                          // stored as it is: pictures are already small, and tables are short
    const b = typeof data === 'string' ? utf(data) : data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data; name = this.free(name); this.names.add(name.toLowerCase());
    if (this.at + b.length > MOST || this.list.length > 65000) throw Error('big'); const n = utf(name), h = new DataView(new ArrayBuffer(30)); let i = 0;
    for (const [v, s] of [[0x04034b50, 4], [20, 2], [0x800, 2], [0, 2], [this.time, 2], [this.day, 2], [crc(b), 4], [b.length, 4], [b.length, 4], [n.length, 2], [0, 2]]) { s === 4 ? h.setUint32(i, v, true) : h.setUint16(i, v, true); i += s; }
    this.list.push({ h, n, at: this.at }); this.parts.push(h.buffer, n, data instanceof Blob ? data : b); this.at += 30 + n.length + b.length;
  }
  done(type = 'application/zip') {
    const out = [...this.parts]; let size = 0;
    for (const { h, n, at } of this.list) { const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); new Uint8Array(c.buffer).set(new Uint8Array(h.buffer, 4, 26), 6); c.setUint32(42, at, true); out.push(c.buffer, n); size += 46 + n.length; }
    const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, this.list.length, true); e.setUint16(10, this.list.length, true); e.setUint32(12, size, true); e.setUint32(16, this.at, true); out.push(e.buffer);
    return new Blob(out, { type });
  }
}
const safe = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const col = n => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
const sheet = (rows, wide) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${rows[0].map((_, c) => `<col min="${c + 1}" max="${c + 1}" width="${wide ? wide[c] : Math.min(40, Math.max(8, ...rows.slice(0, 300).map(r => String(r[c] ?? '').length + 2)))}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => v === '' || v == null ? '' : typeof v === 'number' ? `<c r="${col(x)}${y + 1}"><v>${v}</v></c>` : `<c r="${col(x)}${y + 1}" t="inlineStr"${y ? '' : ' s="1"'}><is><t xml:space="preserve">${safe(v).slice(0, 32000)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
export async function xlsx(sheets) {               // [{ name, rows, wide }], numbers stay numbers and text is never read as a formula
  const z = new Zip(), P = 'http://schemas.openxmlformats.org/', head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  await z.add('[Content_Types].xml', `${head}<Types xmlns="${P}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  await z.add('_rels/.rels', `${head}<Relationships xmlns="${P}package/2006/relationships"><Relationship Id="rId1" Type="${P}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  await z.add('xl/workbook.xml', `${head}<workbook xmlns="${P}spreadsheetml/2006/main" xmlns:r="${P}officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${safe(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  await z.add('xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="${P}package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${P}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${P}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  await z.add('xl/styles.xml', `${head}<styleSheet xmlns="${P}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`);
  for (const [i, s] of sheets.entries()) await z.add(`xl/worksheets/sheet${i + 1}.xml`, sheet(s.rows, s.wide));
  return z.done('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
