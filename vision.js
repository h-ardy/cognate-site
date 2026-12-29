// Vision page: pick what goes in and what comes out. Plays through three pairs once, then waits for you.
(() => {
  const box = document.getElementById('vi');
  const set = (side, i) => {
    box.querySelectorAll(`.vi-art[data-side=${side}] svg`).forEach((s, k) => s.classList.toggle('on', k === i));
    box.querySelectorAll(`button[data-side=${side}]`).forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    box.classList.remove('go'); void box.offsetWidth; box.classList.add('go');
  };
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; };
  box.addEventListener('pointerenter', stop);
  box.addEventListener('focusin', stop);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    stop(); set(b.dataset.side, [...b.parentNode.children].indexOf(b));
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const show = [[1, 2], [2, 0], [0, 3]];
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    timer = setInterval(() => { const p = show.shift(); if (!p) return stop(); set('in', p[0]); set('out', p[1]); }, 1500);
  }, { threshold: .4 });
  io.observe(box);
})();
