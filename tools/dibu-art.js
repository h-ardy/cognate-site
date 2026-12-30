// The one drawing of Dibu. Every Dibu, in the app and on the website, is made from the shapes in this file.
// The shapes are the website's Dibu (the owner's own drawing, from the Nod project), number for number: ears, head,
// eyes, muzzle, nose, mouth and paws. The coat colours are laid inside those shapes.
//   svg({ view, paws, small })   the front-facing drawing as SVG text
//   head(ctx, { look, ears, blink, small })   the same head on a canvas, in the drawing's own 260-wide units
//   paw(ctx, ...)   the same paw on a canvas
(function (root) {
  const COAT = { tan: '#CC8A45', light: '#EDC48C', far: '#A66C38', black: '#211C19', nose: '#0C0B0A', white: '#FFF6E6', eye: '#2B1A10', tongue: '#E57F74', line: '#EDEBE4' };
  const MIRROR = 'M';   // drawn again on the other side of x = 130
  // [name, shape, { fill, line (stroke width), z (how far it moves when he looks aside), side, fine }]
  const EAR = 'M64 112 C56 86 50 52 52 30 C53 19 63 15 71 22 C89 38 104 58 113 80';
  const EAR_IN = 'M72 94 C67 74 64 54 66 40 C78 52 90 66 98 80';
  const HEAD = 'M130 70 C82 70 50 96 46 132 C44 150 48 164 56 176 L49 182 L62 186 L57 194 L72 194 C88 206 110 211 130 211 C150 211 172 206 188 194 L203 194 L198 186 L211 182 L204 176 C212 164 216 150 214 132 C210 96 178 70 130 70Z';
  const MUZZLE = 'M130 146 C152 146 170 155 170 173 C170 191 152 201 130 201 C108 201 90 191 90 173 C90 155 108 146 130 146Z';
  // Coat patches, inside the head only
  const CAP = 'M44 116 C70 56 190 56 216 116 C200 94 164 91 150 103 C143 109 141 116 141 124 C141 134 142 142 146 150 L114 150 C118 142 119 134 119 124 C119 116 117 109 110 103 C96 91 60 94 44 116Z';
  const CHEEK = 'M40 158 C58 158 74 168 84 186 C92 200 108 206 130 206 C152 206 168 200 176 186 C186 168 202 158 220 158 L220 216 L40 216Z';
  const CHEST = 'M44 270 V234 C44 206 64 190 130 190 C196 190 216 206 216 234 V270';
  const BIB = 'M88 270 V236 C90 214 104 200 130 200 C156 200 170 214 172 236 V270Z';
  const PAW = 'M-29 -5 C-29 -18 -17 -24 0 -24 C17 -24 29 -18 29 -5 V10 C29 20 19 24 0 24 C-19 24 -29 20 -29 10Z';
  const TOES = 'M-10 14 V24 M10 14 V24';
  const LINE = 3.6;

  const n = (v) => +v.toFixed(2);
  function svg(o = {}) {
    const C = Object.assign({}, COAT, o.coat), small = o.small, W = LINE * (o.weight || 1), f = W / LINE;
    const id = 'dibu' + (svg.count = (svg.count || 0) + 1);
    const two = (s) => s + `<g transform="translate(260 0) scale(-1 1)">${s}</g>`;
    const ear = `<path d="${EAR}" fill="${C.black}"/><path d="${EAR_IN}" fill="${C.light}" ${small ? 'stroke="none"' : `stroke-width="${n(2.4 * f)}"`}/>`;
    const thin = (w) => `stroke-width="${n(w * f)}"`;
    const face = `<svg viewBox="${o.view || '0 0 260 234'}" aria-hidden="true" focusable="false"${o.cls ? ` class="${o.cls}"` : ''}>`
      + `<clipPath id="${id}"><path d="${HEAD}"/></clipPath>`
      + `<g class="dibu-art" stroke="${C.line}" stroke-width="${n(W)}" stroke-linecap="round" stroke-linejoin="round">`
      + (o.chest === false ? '' : `<path d="${CHEST}" fill="${C.black}" stroke="none"/><path d="${BIB}" fill="${C.light}" stroke="none"/><path d="${CHEST}" fill="none"/>`)
      + `<g class="dibu-head"><g class="ear ear-l">${ear}</g><g class="ear ear-r"><g transform="translate(260 0) scale(-1 1)">${ear}</g></g>`
      + `<path d="${HEAD}" fill="${C.tan}" stroke="none"/><g clip-path="url(#${id})" stroke="none"><path d="${CHEEK}" fill="${C.light}"/><path d="${CAP}" fill="${C.black}"/></g><path d="${HEAD}" fill="none"/>`
      + two(`<ellipse cx="97" cy="104" rx="7.5" ry="5" fill="${C.light}" stroke="none"/>`)
      + `<g class="eyes"><circle cx="97" cy="128" r="14.5" fill="${C.white}" stroke="${C.black}" ${thin(3)}/><circle cx="163" cy="128" r="14.5" fill="${C.white}" stroke="${C.black}" ${thin(3)}/>`
      + `<g class="pupils" stroke="none"><circle cx="97" cy="129" r="9.5" fill="${C.eye}"/><circle cx="163" cy="129" r="9.5" fill="${C.eye}"/>`
      + `<circle cx="100.5" cy="125" r="3.4" fill="${C.white}"/><circle cx="166.5" cy="125" r="3.4" fill="${C.white}"/>${small ? '' : `<circle cx="94" cy="133" r="1.5" fill="${C.white}"/><circle cx="160" cy="133" r="1.5" fill="${C.white}"/>`}</g></g>`
      + `<path d="${MUZZLE}" fill="${C.black}" stroke="none"/>`
      + `<path d="M124 184 C122 198 138 198 136 184Z" fill="${C.tongue}" stroke="none"/>`
      + (small === 2 ? '' : `<path d="M130 169 V176 M130 176 C124 184 113 184 107 178 M130 176 C136 184 147 184 153 178" fill="none" ${thin(3)}/>`)
      + `<path d="M116 155 C116 149 144 149 144 155 C144 163 136 169 130 169 C124 169 116 163 116 155Z" fill="${C.nose}" ${thin(2.6)}/>`
      + `</g></g></svg>`;
    return face;
  }
  function pawsSvg(o = {}) {
    const C = Object.assign({}, COAT, o.coat);
    const paw = (x) => `<g transform="translate(${x} 229)"><path d="${PAW}" fill="${C.tan}"/><path d="${TOES}" stroke-width="2.6"/></g>`;
    return `<svg viewBox="0 196 260 60" aria-hidden="true"><g stroke="${C.line}" stroke-width="${LINE}" stroke-linecap="round" stroke-linejoin="round">${paw(80)}${paw(180)}</g></svg>`;
  }

  // ---------- the same shapes on a canvas
  let P = null;
  const paths = () => P || (P = Object.fromEntries(Object.entries({ EAR, EAR_IN, HEAD, MUZZLE, CAP, CHEEK, PAW, TOES,
    TONGUE: 'M124 184 C122 198 138 198 136 184Z', MOUTH: 'M130 169 V176 M130 176 C124 184 113 184 107 178 M130 176 C136 184 147 184 153 178',
    NOSE: 'M116 155 C116 149 144 149 144 155 C144 163 136 169 130 169 C124 169 116 163 116 155Z' }).map(([k, d]) => [k, new Path2D(d)])));
  // look: -1 to 1, how far he looks to one side; ears: [left, right] turn in radians; w: line width in drawing units
  function head(x, o = {}) {
    const p = paths(), C = Object.assign({}, COAT, o.coat), w = o.w || LINE, look = o.look || 0, ears = o.ears || [0, 0];
    const fill = (d, c) => { x.fillStyle = c; x.fill(d); }, line = (d, k) => { x.strokeStyle = C.line; x.lineWidth = w * (k || 1); x.stroke(d); };
    x.save(); x.lineCap = x.lineJoin = 'round';
    for (const s of [0, 1]) {
      x.save(); if (s) { x.translate(260, 0); x.scale(-1, 1); }
      x.translate(92 , 92); x.rotate(s ? -ears[1] : ears[0]); x.translate(-92 - (s ? -1 : 1) * look * 5, -92);
      fill(p.EAR, C.black); line(p.EAR); fill(p.EAR_IN, C.light); x.restore();
    }
    fill(p.HEAD, C.tan);
    x.save(); x.clip(p.HEAD); x.translate(look * 12, 0); fill(p.CHEEK, C.light); fill(p.CAP, C.black); x.restore();
    line(p.HEAD);
    x.save(); x.translate(look * 11, 0);
    for (const cx of [97, 163]) {
      x.beginPath(); x.ellipse(cx, 104, 7.5, 5, 0, 0, 7); x.fillStyle = C.light; x.fill();
      if (o.blink) { x.beginPath(); x.moveTo(cx - 12, 128); x.quadraticCurveTo(cx, 135, cx + 12, 128); x.strokeStyle = C.black; x.lineWidth = Math.max(w, 5); x.stroke(); continue; }
      x.beginPath(); x.arc(cx, 128, 14.5, 0, 7); x.fillStyle = C.white; x.fill(); x.strokeStyle = C.black; x.lineWidth = 3; x.stroke();
      x.beginPath(); x.arc(cx + look * 4, 129, 9.5, 0, 7); x.fillStyle = C.eye; x.fill();
      x.beginPath(); x.arc(cx + look * 4 + 3.5, 125, 3.4, 0, 7); x.fillStyle = C.white; x.fill();
    }
    x.restore();
    x.save(); x.translate(look * 16, 0);
    fill(p.MUZZLE, C.black); if (o.tongue !== false) fill(p.TONGUE, C.tongue); line(p.MOUTH, .8); fill(p.NOSE, C.nose); line(p.NOSE, .7);
    x.restore(); x.restore();
  }
  function paw(x, far, w) {
    const p = paths(); x.save(); x.lineCap = x.lineJoin = 'round'; x.fillStyle = far ? COAT.far : COAT.tan; x.fill(p.PAW);
    x.strokeStyle = COAT.line; x.lineWidth = w || LINE; x.stroke(p.PAW); x.lineWidth *= .7; x.stroke(p.TOES); x.restore();
  }
  const api = { COAT, svg, pawsSvg, head, paw };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.CognateDibuArt = api;
}(typeof window === 'object' ? window : globalThis));
