// Cognate site script. No libraries.

// ---------- header: border once you scroll, and the phone menu
(() => {
  const top = document.querySelector('.top'), btn = document.querySelector('.menu'), nav = document.getElementById('nav');
  const on = () => top.classList.toggle('scrolled', scrollY > 4);
  addEventListener('scroll', on, { passive: true }); on();
  btn.addEventListener('click', () => { const o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', o); });
})();

// ---------- sections fade in once
(() => {
  const els = document.querySelectorAll('.fade');
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.08 });
  els.forEach((el) => io.observe(el));
})();

// ---------- the film: starts on its own, muted and looping, with a pause button. Shows a loader while it buffers.
(() => {
  const v = document.getElementById('filmv'), b = document.getElementById('filmpp');
  if (!v || !b) return;
  const box = v.closest('.film');
  let user = false;
  const wait = (on) => box.classList.toggle('wait', on);
  const sync = () => { const p = v.paused; b.setAttribute('aria-pressed', String(p)); b.setAttribute('aria-label', p ? 'Play the film' : 'Pause the film'); box.classList.toggle('paused', p); };
  const go = () => { const p = v.play(); if (p && p.catch) p.catch(() => sync()); };
  wait(v.readyState < 3);
  ['waiting', 'stalled', 'loadstart'].forEach((e) => v.addEventListener(e, () => wait(true)));
  ['canplay', 'playing'].forEach((e) => v.addEventListener(e, () => wait(false)));
  ['play', 'pause'].forEach((e) => v.addEventListener(e, sync));
  b.addEventListener('click', () => { user = true; if (v.paused) go(); else v.pause(); });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); user = true; }
  else go();
  // pause while scrolled away, resume when back, unless the visitor paused it
  new IntersectionObserver((es) => es.forEach((e) => { if (user) return; if (e.isIntersecting) go(); else v.pause(); }), { threshold: 0 }).observe(box);
  sync();
})();

// ---------- Home: the flow chart. Each step lights what it touches; it walks on its own until you pick one.
(() => {
  const f = document.getElementById('flow'), steps = document.getElementById('steps');
  if (!f || !steps) return;
  let s = 1, t = 0;
  const has = (el, n) => (el.dataset.a || '').split(' ').includes(String(n));
  const set = (n) => {
    s = n;
    f.querySelectorAll('.n').forEach((g) => g.classList.toggle('on', has(g, n)));
    f.querySelectorAll('.ln').forEach((p) => p.classList.toggle('on', has(p, n)));
    steps.querySelectorAll('button').forEach((b) => (b.dataset.s == n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
  };
  steps.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { set(+b.dataset.s); clearInterval(t); } });
  set(1);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) t = setInterval(() => set((s % 5) + 1), 3200);
})();

// ---------- Docs: highlight the section you're reading
(() => {
  const links = [...document.querySelectorAll('.toc a')];
  if (!links.length) return;
  const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { links.forEach((a) => a.classList.remove('on')); const a = map.get(e.target.id); if (a) a.classList.add('on'); }
  }), { rootMargin: '-20% 0px -70% 0px' });
  map.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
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


// ---------- Demo: a drawn bone cross-section. The number is a plain pixel count, nothing else.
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
    ctx.save(); ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.strokeStyle = '#F7F6F2';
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

