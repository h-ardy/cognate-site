// ---------- topographic contours: gradient noise, then marching squares. Used by the page backdrop and the 3D desk.
window.drawContours = function (ctx, w, h, o = {}) {
  const step = o.step || 6, levels = o.levels || 26, sc = o.scale || 1 / 520, seed = o.seed || 7;
  const P = new Uint8Array(512); { const p = [...Array(256).keys()]; let x = seed * 9301 + 49297;
    for (let i = 255; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor((x / 233280) * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + (b - a) * t;
  const grad = (hh, x, y) => { const g = hh & 7, u = g < 4 ? x : y, v = g < 4 ? y : x; return ((g & 1) ? -u : u) + ((g & 2) ? -2 * v : 2 * v); };
  function noise(x, y) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y), a = P[X] + Y, b = P[X + 1] + Y;
    return lerp(lerp(grad(P[a], x, y), grad(P[b], x - 1, y), u), lerp(grad(P[a + 1], x, y - 1), grad(P[b + 1], x - 1, y - 1), u), v) * 0.5;
  }
  const field = (x, y) => { x *= sc; y *= sc; return noise(x, y) + 0.5 * noise(x * 2.1 + 5.2, y * 2.1 + 1.3) + 0.22 * noise(x * 4.3 + 9.7, y * 4.3 + 3.1); };
  const nx = Math.ceil(w / step) + 1, ny = Math.ceil(h / step) + 1, v = new Float32Array(nx * ny);
  let lo = 1e9, hi = -1e9;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const f = field(i * step, j * step); v[j * nx + i] = f; if (f < lo) lo = f; if (f > hi) hi = f; }
  for (let k = 1; k < levels; k++) {
    const L = lo + ((hi - lo) * k) / levels, major = k % 5 === 0;
    ctx.beginPath();
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = v[j * nx + i], b = v[j * nx + i + 1], c = v[(j + 1) * nx + i + 1], d = v[(j + 1) * nx + i];
      const idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      const x = i * step, y = j * step, t = (p, q) => (L - p) / (q - p);
      const T = [x + step * t(a, b), y], R = [x + step, y + step * t(b, c)], B = [x + step * t(d, c), y + step], Lf = [x, y + step * t(a, d)];
      const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
      switch (idx) {
        case 1: case 14: seg(Lf, B); break; case 2: case 13: seg(B, R); break; case 3: case 12: seg(Lf, R); break;
        case 4: case 11: seg(T, R); break; case 6: case 9: seg(T, B); break; case 7: case 8: seg(Lf, T); break;
        case 5: seg(Lf, T); seg(B, R); break; case 10: seg(T, R); seg(Lf, B); break;
      }
    }
    ctx.strokeStyle = major ? (o.major || 'rgba(23,22,15,.10)') : (o.line || 'rgba(23,22,15,.045)');
    ctx.lineWidth = major ? (o.mw || 1.3) : (o.lw || 1);
    ctx.stroke();
  }
};
// the page backdrop: drawn once, then drifts slowly as you scroll
(() => {
  const el = document.getElementById('topo'), c = document.createElement('canvas');
  c.width = 1800; c.height = 1500;
  const x = c.getContext('2d');
  window.drawContours(x, c.width, c.height, { step: 5, levels: 34, scale: 1 / 600, seed: 11 });
  el.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ticking = false;
  const move = () => {
    ticking = false;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    el.style.transform = `translate3d(0,${(-scrollY / max) * 35}vh,0)`;
  };
  if (!reduced) addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(move); } }, { passive: true });
})();


// ---------- forms: send to Formspree with fetch, so people stay on the page and see a real answer (from the Nod site)
(() => {
  const cleanEmail = (v) => v.trim().replace(/^mailto:/i, '').replace(/^<|>$/g, '').trim();
  const hook = (formId, emailId, noteId, sentMsg) => {
    const form = document.getElementById(formId);
    if (!form) return;
    const note = document.getElementById(noteId), btn = form.querySelector('button[type="submit"]'), email = document.getElementById(emailId);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      email.value = cleanEmail(email.value);
      if (!/^\S+@\S+\.\S+$/.test(email.value)) { note.textContent = 'That doesn’t look like an email address.'; email.setAttribute('aria-invalid', 'true'); email.focus(); return; }
      email.removeAttribute('aria-invalid');
      btn.disabled = true; note.textContent = 'Sending…';
      try {
        const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (res.ok) { form.reset(); note.textContent = sentMsg; return; }
        const data = await res.json().catch(() => ({}));
        note.textContent = (data.errors && data.errors.map((x) => x.message).join(' ')) || 'That didn’t go through. Try again in a minute.';
      } catch (err) {
        note.textContent = 'Couldn’t reach the form service. Check your connection and try again.';
      } finally { btn.disabled = false; }
    });
  };
  hook('signup', 'email', 'note', 'Thanks. You’ll hear when there’s news.');
  hook('pilot', 'pemail', 'pnote', 'Got it. I’ll write back.');
})();

// ---------- sections ease in once
(() => {
  const els = document.querySelectorAll('.rise');
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  els.forEach((el) => io.observe(el));
})();

// ---------- C-01 review: a drawn bone cross-section. The number is a plain pixel count, nothing else.
(() => {
  const cv = document.getElementById('slice');
  if (!cv) return;
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, ctx = cv.getContext('2d');
  // seeded value noise, so the picture is the same on every visit
  let sd = 20261211; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
  const G = 64, grid = new Float32Array((G + 1) * (G + 1)).map(rnd);
  const sm = (t) => t * t * (3 - 2 * t);
  const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi), g = (i, j) => grid[((j % G + G) % G) * (G + 1) + ((i % G + G) % G)];
    const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1); return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
  const gray = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - cx, dy = (y - cy) * 1.08, r = Math.hypot(dx, dy);
    let v = 22;                                                        // background
    if (r < 168) {
      const n = vnoise(x / 17, y / 17) * 0.65 + vnoise(x / 7 + 40, y / 7 + 9) * 0.35;
      const ridge = 1 - Math.abs(n - 0.5) * 2;                         // thin bright lines where the noise crosses its middle
      const strut = Math.max(0, (ridge - 0.8) / 0.2);
      v = 52 + strut * 150;                                            // marrow to trabecular bone
      if (r > 146) v = Math.max(v, 196 - Math.abs(r - 157) * 3);       // cortical shell
    }
    v += (rnd() - 0.5) * 34;                                           // scanner grain
    gray[y * W + x] = v;
  }
  const base = ctx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const g = gray[i]; base.data[i * 4] = g; base.data[i * 4 + 1] = g; base.data[i * 4 + 2] = g; base.data[i * 4 + 3] = 255; }
  const thr = document.getElementById('thr'), roi = document.getElementById('roi');
  const $ = (id) => document.getElementById(id), fmt = (n) => n.toLocaleString('en-US');
  const btn = $('approve'), rec = $('rec');
  let last = null;
  const draw = () => {
    const t = +thr.value, R = +roi.value / 2, R2 = R * R, img = new ImageData(new Uint8ClampedArray(base.data), W, H), d = img.data;
    let nb = 0, nr = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy > R2) continue;
      nr++;
      const i = y * W + x;
      if (gray[i] >= t) { nb++; d[i * 4] = 229; d[i * 4 + 1] = 181; d[i * 4 + 2] = 58; }
    }
    ctx.putImageData(img, 0, 0);
    ctx.save(); ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.strokeStyle = '#8FB0E0';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    const f = nr ? (nb / nr) * 100 : 0;
    $('thrOut').textContent = t; $('roiOut').textContent = (R * 2) + ' px';
    $('nBone').textContent = fmt(nb); $('nRoi').textContent = fmt(nr); $('frac').textContent = f.toFixed(1) + '%';
    last = { t, d: R * 2, nb, nr, f };
    if (btn.classList.contains('done')) { btn.classList.remove('done'); btn.textContent = 'Approve these settings'; rec.hidden = true; }
  };
  thr.addEventListener('input', draw); roi.addEventListener('input', draw);
  btn.addEventListener('click', () => {
    const now = new Date(), when = now.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
    const day = now.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
    $('recLog').textContent =
      'pipeline     bone-area (example)\n' +
      'image        drawn slice, ' + W + ' x ' + H + ' px\n' +
      'region       circle, ' + last.d + ' px across\n' +
      'threshold    ' + last.t + ' of 255, global\n' +
      'bone pixels  ' + fmt(last.nb) + ' of ' + fmt(last.nr) + '\n' +
      'result       ' + last.f.toFixed(1) + '% bone area\n' +
      'approved by  you\n' +
      'approved at  ' + when;
    $('recText').textContent = 'Bone area fraction was measured on a single slice in Cognate. A circular region ' + last.d +
      ' pixels across was drawn at the center of the section, and pixels at or above a global gray-value threshold of ' + last.t +
      ' (8-bit scale) were counted as bone. The region and threshold were checked against an overlay on the image and approved on ' + day +
      '. Bone made up ' + last.f.toFixed(1) + '% of the region (' + fmt(last.nb) + ' of ' + fmt(last.nr) + ' pixels).';
    rec.hidden = false; rec.classList.add('in');
    btn.classList.add('done'); btn.textContent = 'Approved. Move a slider to change it';
  });
  draw();
})();

// ---------- C-05 tier tabs (arrow keys move between them)
(() => {
  const tabs = [...document.querySelectorAll('.tiers [role=tab]')];
  const pick = (tab, focus) => {
    tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
    const p = document.getElementById(tab.getAttribute('aria-controls')); p.classList.add('in');
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') pick(tabs[(i + 1) % tabs.length], true);
      if (e.key === 'ArrowLeft') pick(tabs[(i - 1 + tabs.length) % tabs.length], true);
    });
  });
})();

// ---------- Home: the flow chart. Each step lights the parts it touches; it walks on its own until you pick a step.
(() => {
  const sc = document.getElementById('flow'), caps = document.getElementById('flowCaps');
  if (!sc || !caps) return;
  let s = 1, t = 0;
  const set = (n) => {
    s = n;
    sc.querySelectorAll('.n').forEach((g) => { g.style.opacity = g.classList.contains('a' + n) ? 1 : ''; });
    sc.querySelectorAll('.fl').forEach((p) => p.classList.toggle('on', p.classList.contains('f' + n)));
    caps.querySelectorAll('button').forEach((b) => (b.dataset.s == n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
  };
  caps.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { set(+b.dataset.s); clearInterval(t); } });
  set(1);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) t = setInterval(() => set((s % 5) + 1), 3200);
})();
