// Cognate site script. No libraries.

// ---------- header: border once you scroll, and the phone menu
(() => {
  const top = document.querySelector('.top'), btn = document.querySelector('.menu'), nav = document.getElementById('nav');
  const on = () => top.classList.toggle('scrolled', scrollY > 4);
  addEventListener('scroll', on, { passive: true }); on();
  const show = (o) => { nav.classList.toggle('open', o); btn.setAttribute('aria-expanded', o); };
  btn.addEventListener('click', () => show(!nav.classList.contains('open')));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { show(false); btn.focus(); } });
  document.addEventListener('click', (e) => { if (!nav.contains(e.target) && !btn.contains(e.target)) show(false); });
})();

// ---------- the logo spins top down three times when you point at it, and always finishes
(() => {
  const link = document.querySelector('.brand'), mark = link && link.querySelector('.mark');
  if (!mark) return;
  // The C and its stub as short rods, in the header svg's units. The top tips toward you and goes down, three times round.
  // Rods keep their thickness from every side, so the mark never vanishes edge on.
  const pts = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const rods = [pts(48, (k) => { const a = (48 + 264 * k) * Math.PI / 180; return [.85 + 3.7 * Math.cos(a), 3.7 * Math.sin(a)]; }), pts(6, (k) => [-2.85 - 1.7 * k, 0])]
    .flatMap((p) => p.slice(1).map((b, i) => [p[i], b]));
  const turns = 3, ms = 2400, ease = (t) => t < .18 ? t * t / .18 : 1 - (1 - t) * (1 - t) / .82;
  let g = null;
  const turn = () => {
    if (g || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ns = 'http://www.w3.org/2000/svg', t0 = performance.now();
    g = document.createElementNS(ns, 'g'); g.setAttribute('stroke', mark.getAttribute('stroke')); g.setAttribute('stroke-linecap', 'round');
    const lines = rods.map(() => g.appendChild(document.createElementNS(ns, 'line')));
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms));
      if (t === 1) { g.remove(); g = null; mark.style.display = ''; return; }
      const a = ease(t) * turns * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
      rods.forEach(([p, q], i) => {
        const kp = 30 / (30 + p[1] * s), kq = 30 / (30 + q[1] * s), l = lines[i];
        l.setAttribute('x1', p[0] * kp); l.setAttribute('y1', p[1] * c * kp); l.setAttribute('x2', q[0] * kq); l.setAttribute('y2', q[1] * c * kq);
        l.setAttribute('stroke-width', 2.8 * (kp + kq) / 2);
      });
      if (!g.parentNode) { mark.after(g); mark.style.display = 'none'; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  link.addEventListener('pointerenter', turn);
  link.addEventListener('focus', turn);
})();

// ---------- sections fade in once
(() => {
  const els = document.querySelectorAll('.fade');
  document.documentElement.classList.add('js'); // turns off the fallback in site.css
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
      const what = form.querySelector('[name="measures"]');
      if (what && !what.value.trim()) { note.textContent = 'Add what your lab measures.'; what.setAttribute('aria-invalid', 'true'); what.focus(); return; }
      if (what) what.removeAttribute('aria-invalid');
      btn.disabled = true; note.textContent = 'Sending…';
      try {
        const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (res.ok) { form.reset(); note.textContent = sentMsg; return; }
        if (res.status === 429) { note.textContent = 'Too many messages are being sent right now. Wait a minute, then send it again. What you typed is still here.'; return; }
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




// ---------- Dibu: pops up when his spot scrolls into view, and his eyes follow the pointer smoothly
(() => {
  const spots = document.querySelectorAll('.fred-ledge');
  if (spots.length) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('up'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    spots.forEach((s) => io.observe(s));
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dogs = [...document.querySelectorAll('.fred-svg')].map((el) => ({ el, p: el.querySelector('.pupils'), x: 0, y: 0, tx: 0, ty: 0 }));
  if (!dogs.length) return;
  let px = -1, py = -1, raf = 0;
  const tick = () => {
    raf = 0;
    let moving = false;
    for (const d of dogs) {
      const r = d.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || r.width === 0) continue;
      if (px >= 0) {
        const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height * 0.5);
        const dist = Math.hypot(dx, dy) || 1, m = Math.min(1, dist / 380) * 3.4;
        d.tx = (dx / dist) * m; d.ty = (dy / dist) * m;
      }
      d.x += (d.tx - d.x) * 0.14; d.y += (d.ty - d.y) * 0.14;
      if (Math.abs(d.tx - d.x) > 0.02 || Math.abs(d.ty - d.y) > 0.02) moving = true;
      d.p.setAttribute('transform', `translate(${d.x.toFixed(2)} ${d.y.toFixed(2)})`);
    }
    if (moving) raf = requestAnimationFrame(tick);
  };
  addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  addEventListener('scroll', () => { if (!raf && px >= 0) raf = requestAnimationFrame(tick); }, { passive: true });
})();

