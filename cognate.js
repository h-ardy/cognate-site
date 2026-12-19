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

// ---------- visit counts (Hack a Track): asks first, loads only after a yes. The answer is kept in localStorage.
(() => {
  const KEY = 'cognate-analytics';
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = (v) => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  const load = () => {
    document.querySelectorAll('script[data-consent="analytics"]').forEach((tag) => {
      const s = document.createElement('script');
      s.defer = true; s.src = tag.dataset.src; s.setAttribute('data-project', tag.dataset.project);
      tag.after(s);
    });
  };
  document.querySelectorAll('[data-analytics-reset]').forEach((b) => b.addEventListener('click', () => {
    try { localStorage.removeItem(KEY); localStorage.removeItem('_av'); } catch (e) {}
    location.reload();
  }));
  const answer = get();
  if (answer === 'yes') { load(); return; }
  if (answer === 'no') return;
  const bar = document.createElement('div');
  bar.className = 'consent';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Visit counts');
  bar.innerHTML = '<p>Can we count your visit? Hack a Track keeps a random ID in your browser so return visits are counted. It never stores your IP address. <a href="privacy.html">Privacy</a></p><div><button class="btn" type="button" data-a="yes">Yes, count it</button><button class="btn ghost" type="button" data-a="no">No thanks</button></div>';
  bar.addEventListener('click', (e) => {
    const a = e.target.closest('button[data-a]'); if (!a) return;
    set(a.dataset.a); bar.remove(); if (a.dataset.a === 'yes') load();
  });
  document.body.append(bar);
})();
