// Cognate site demo: the app's three steps (ask, check and approve, results) on a drawn example stack.
// Everything here runs in the browser. The stack is made up, the voxel size is made up, and the numbers are
// plain voxel counts. Requests are read with the same word rules as the app (engine auto.py, simulator shim.js),
// trimmed to the settings this page has. No AI model reads them, in the app or here.
(() => {
  const root = document.getElementById('demo');
  if (!root) return;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => n.toLocaleString('en-US');

  // ---------- the drawn stack
  const W = 320, H = 320, N = 48, VOXEL_UM = 10, CX = W / 2, CY = H / 2;
  const outerR = (z) => 130 - z * 0.45;            // the bone narrows a little along the stack
  let stack = null;                                  // Uint8Array per slice, made on first use
  function makeStack() {
    let sd = 20261212; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
    const G = 32, grid = new Float32Array(G * G * G).map(rnd), sm = (t) => t * t * (3 - 2 * t);
    const g = (i, j, k) => grid[(((k % G) + G) % G) * G * G + (((j % G) + G) % G) * G + (((i % G) + G) % G)];
    const noise = (x, y, z) => {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = sm(x - xi), v = sm(y - yi), w = sm(z - zi);
      const l = (a, b, t) => a + (b - a) * t;
      return l(l(l(g(xi, yi, zi), g(xi + 1, yi, zi), u), l(g(xi, yi + 1, zi), g(xi + 1, yi + 1, zi), u), v),
               l(l(g(xi, yi, zi + 1), g(xi + 1, yi, zi + 1), u), l(g(xi, yi + 1, zi + 1), g(xi + 1, yi + 1, zi + 1), u), v), w);
    };
    const out = [];
    for (let z = 0; z < N; z++) {
      const s = new Uint8Array(W * H), R = outerR(z), cut = 0.8 + z * 0.003;   // fewer struts further along
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const r = Math.hypot(x - CX, (y - CY) * 1.08);
        let v = 22;
        if (r < R) {
          const n = noise(x / 15, y / 15, z / 5) * 0.65 + noise(x / 6 + 40, y / 6 + 9, z / 3 + 5) * 0.35;
          const strut = Math.max(0, (1 - Math.abs(n - 0.5) * 2 - cut) / (1 - cut));
          v = 52 + strut * 150;
          if (r > R - 16) v = Math.max(v, 198 - Math.abs(r - (R - 7)) * 5);
        }
        v += (rnd() - 0.5) * 34;
        s[y * W + x] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
      out.push(s);
    }
    return out;
  }

  // ---------- word rules, copied from the app and trimmed
  const MEDIA = ['air', 'saline', 'pbs', 'ethanol', 'water', 'formalin', 'paraformaldehyde', 'pfa', 'agarose'];
  const NOT_MEASURED = [
    [/\bthick(ness)?\b|\b(tb|ct)\.?\s?th\b/, 'thickness'], [/\btrabecular number\b|\btb\.?\s?n\b/, 'trabecular number'],
    [/\bseparation\b|\bspacing\b|\btb\.?\s?sp\b/, 'trabecular separation'], [/\b(bmd|tmd)\b|\bdensity\b|\bmineral/, 'mineral density'],
    [/\bporosity\b/, 'porosity'], [/\bsmi\b|structure model index/, 'structure model index'], [/\bconnectivity\b|\bconn\.?\s?d/, 'connectivity'],
    [/\banisotropy\b/, 'anisotropy'], [/\bcortical area\b|\bct\.?\s?ar\b|moment of inertia|polar moment/, 'cortical geometry'],
  ];
  const OTHER = [[/histolog|safranin|\bh&e\b|oarsi|mankin|cartilage/, 'histology scoring'], [/\bgels?\b|electrophores|\bbands?\b|ladder/, 'gel bands'],
    [/western|\bblot/, 'western blots'], [/qpcr|\bpcr\b|\bct values?\b/, 'qPCR'], [/elisa/, 'ELISA'], [/render|movie|3d picture|ctvox/, '3D renders']];
  const joinList = (a, w) => (a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' ' + w + ' ' + a[a.length - 1]);
  const joinNames = (a) => joinList(a, 'or'), joinAll = (a) => joinList(a, 'and');
  function readRequest(text) {
    const t = ' ' + (text || '').toLowerCase().replace(/[–—]/g, '-') + ' ';
    const found = {};
    const media = MEDIA.join('|');
    let hit = null;
    for (const re of [new RegExp(String.raw`\bin\s+((?:\d{1,3}\s*%\s*)?(?:${media}))\b`), new RegExp(String.raw`((?:\d{1,3}\s*%\s*)?\b(?:${media}))\b`)]) { hit = re.exec(t); if (hit) break; }
    if (hit) { let w = hit[1].trim().replace(/\s*%\s*/, '% '); w = { pbs: 'PBS', pfa: 'PFA' }[w] || w; found.medium = [w, hit[0].trim()]; }
    const rng = /slices?\s+(\d+)\s*(?:to|-|through|until)\s*(\d+)/.exec(t);
    if (rng) { const [a, b] = [Number(rng[1]), Number(rng[2])].sort((x, y) => x - y); found.range = [[a, b], rng[0].trim()]; }
    else if (/\b(all|every|whole)\s+(the\s+)?(slices|scan|stack)\b/.test(t)) found.range = [[0, N - 1], 'all slices'];
    const thr = /threshold\s*(?:of|at|=|to|is)?\s*(\d+)/.exec(t);
    if (thr) found.threshold = [Number(thr[1]), thr[0].trim()];
    return found;
  }
  function nudge(text) {
    const t = (text || '').toLowerCase();
    if (/(higher|raise|increase|up)\b.*threshold|threshold\b.*(higher|up|raise|increase)|less bone/.test(t)) return 5;
    if (/(lower|reduce|decrease|down)\b.*threshold|threshold\b.*(lower|down|reduce|decrease)|more bone/.test(t)) return -5;
    return 0;
  }
  const wantsTrabecular = (t) => /\btrabecul|\bcancellous|\bspongy|exclud\w*\s+(the\s+)?cort|without\s+(the\s+)?cort|\bno\s+cort|inside the cortex/.test(t);
  const wantsWhole = (t) => /\bwhole bone\b|cortex included|include the cortex|with the cortex/.test(t);

  // ---------- session state
  let S = null;                       // settings + where each came from
  let log = [];
  const stamp = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const note = (kind, text) => log.push([stamp(), kind, text]);

  const regionR = (z) => (S.region === 'whole' ? outerR(z) + 3 : outerR(z) - 15);
  function inRegion(x, y, z) { const R = regionR(z); return Math.hypot(x + 0.5 - CX, (y + 0.5 - CY) * 1.08) <= R; }

  function histogram() {
    const h = new Float64Array(256);
    for (let z = S.range[0]; z <= S.range[1]; z++) {
      const s = stack[z], R = regionR(z);
      for (let y = 0; y < H; y++) { const dy = (y + 0.5 - CY) * 1.08; for (let x = 0; x < W; x++) { const dx = x + 0.5 - CX; if (dx * dx + dy * dy <= R * R) h[s[y * W + x]]++; } }
    }
    return h;
  }
  function otsu(h) {                                   // Otsu 1979: the cut that maximizes between-class variance
    let tot = 0, sum = 0; for (let i = 0; i < 256; i++) { tot += h[i]; sum += i * h[i]; }
    let wB = 0, sB = 0, best = -1, at = 0;
    for (let t = 0; t < 256; t++) {
      wB += h[t]; if (!wB) continue; const wF = tot - wB; if (!wF) break;
      sB += t * h[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
      if (v > best) { best = v; at = t; }
    }
    return at + 1;                                      // first grey level on the bone side
  }
  function count(thr) {
    const h = histogram(); let tv = 0, bv = 0;
    for (let i = 0; i < 256; i++) { tv += h[i]; if (i >= thr) bv += h[i]; }
    return { tv, bv };
  }
  const mm3 = (vox) => vox * Math.pow(VOXEL_UM / 1000, 3);

  function setAuto() {
    S.threshold = otsu(histogram());
    S.from.threshold = ['Automatic', "Otsu's method on the grey levels inside the region"];
  }

  function start(text) {
    stack = stack || makeStack();
    const t = (text || '').toLowerCase();
    log = []; S = { range: [0, N - 1], region: 'whole', threshold: 0, medium: '', from: {} }; const notes = [];
    note('request', `"${text.slice(0, 200)}"`);
    const other = OTHER.filter(([re]) => re.test(t)).map(([, n]) => n);
    const kinds = NOT_MEASURED.filter(([re]) => re.test(t)).map(([, n]) => n);
    if (other.length) notes.push(`${joinNames(other)[0].toUpperCase() + joinNames(other).slice(1)} ${other.length > 1 ? 'are' : 'is'} still in development, so this demo set up micro-CT bone volume instead.`);
    if (kinds.length) notes.push(`Cognate can't measure ${joinNames(kinds)} yet. It set up bone volume and BV/TV only.`);
    const f = readRequest(text);
    if (f.range) {
      const [a, b] = f.range[0];
      if (a >= 0 && b <= N - 1) { S.range = [a, b]; S.from.range = ['From your request', `from "${f.range[1]}"`]; }
      else { S.from.range = ['Default', `the range in your request doesn't fit this stack (slices 0 to ${N - 1}), so every slice`]; }
    } else S.from.range = ['Default', 'no range in the request, so every slice'];
    if (wantsTrabecular(t)) { S.region = 'inner'; S.from.region = ['From your request', 'in the app you draw this outline yourself; here it is a ready-made circle']; }
    else S.from.region = ['Automatic', 'drawn around the outside of the bone on the first, middle and last slice, so the cortex is counted too'];
    if (f.threshold && f.threshold[0] <= 255) { S.threshold = f.threshold[0]; S.from.threshold = ['From your request', `from "${f.threshold[1]}"`]; }
    else setAuto();
    if (f.medium) { S.medium = f.medium[0]; S.from.medium = ['From your request', `from "${f.medium[1]}"`]; }
    note('proposed', `slices ${S.range[0]} to ${S.range[1]}, ${S.region === 'whole' ? 'whole bone' : 'inside the cortex'}, threshold ${S.threshold} to 255${S.medium ? ', ' + S.medium : ''}`);
    S.notes = notes;
    $('reqEcho').textContent = text;
    slice.max = S.range[1]; slice.min = S.range[0]; slice.value = Math.round((S.range[0] + S.range[1]) / 2);
    go(2); renderCheck();
  }

  // ---------- views
  const steps = [...root.querySelectorAll('.d-steps li')];
  function go(n) {
    root.querySelectorAll('[data-step]').forEach((el) => { el.hidden = +el.dataset.step !== n; });
    steps.forEach((li, i) => { li.classList.toggle('done', i + 1 < n); li.toggleAttribute('aria-current', i + 1 === n); });
    if (n > 1) root.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  const cv = $('dSlice'), ctx = cv.getContext('2d'), slice = $('dZ');
  function drawSlice() {
    const z = +slice.value, s = stack[z], img = ctx.createImageData(W, H), d = img.data, R = regionR(z);
    let nb = 0, nr = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, g = s[i], o = i * 4;
      d[o] = d[o + 1] = d[o + 2] = g; d[o + 3] = 255;
      const dx = x + 0.5 - CX, dy = (y + 0.5 - CY) * 1.08;
      if (dx * dx + dy * dy <= R * R) { nr++; if (g >= S.threshold) { nb++; d[o] = 72; d[o + 1] = 190; d[o + 2] = 98; } }
    }
    ctx.putImageData(img, 0, 0);
    ctx.save(); ctx.setLineDash([5, 5]); ctx.lineWidth = 1.6; ctx.strokeStyle = '#F7F6F2';
    ctx.beginPath(); ctx.ellipse(CX, CY, R, R / 1.08, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    $('dZOut').textContent = `Slice ${z} of ${N - 1}`;
    $('dSliceCount').textContent = `This slice: ${fmt(nb)} of ${fmt(nr)} pixels in the region are bone.`;
  }

  function row(label, value, from) {
    const [tag, why] = from || ['Default', ''];
    const cls = tag === 'Automatic' ? 'auto' : tag === 'From your request' ? 'req' : tag === 'Changed by you' ? 'you' : 'def';
    return `<div class="d-row"><div><span class="d-lbl">${label}</span><b>${value}</b><span class="d-tag ${cls}">${tag}</span>${why ? `<small>${why}</small>` : ''}</div><button class="d-chg" type="button" data-open="settings">Change</button></div>`;
  }
  function renderCheck() {
    const need = !S.medium;
    $('dBanner').textContent = need ? 'Cognate needs one more thing: what the sample sat in during the scan. Pick it below.'
      : 'Cognate filled in everything. Look at the region on a few slices, then press Approve and save.';
    $('dBanner').classList.toggle('need', need);
    $('dNotes').innerHTML = (S.notes || []).map((n) => `<p>${n}</p>`).join('');
    $('dRows').innerHTML =
      row('Slice range', `${S.range[0]} to ${S.range[1]} (${S.range[1] - S.range[0] + 1} slices)`, S.from.range) +
      row('Region', S.region === 'whole' ? 'whole bone, cortex included' : 'inside the cortex', S.from.region) +
      row('Threshold', `${S.threshold} to 255`, S.from.threshold) +
      row('Smoothing', 'off', ['Default', 'off unless asked for']) +
      (S.medium ? row('Scanning medium', S.medium, S.from.medium) : '');
    $('dNeed').hidden = !need;
    $('dApprove').disabled = need;
    const { tv, bv } = count(S.threshold);
    $('dTV').textContent = mm3(tv).toFixed(4); $('dBV').textContent = mm3(bv).toFixed(4); $('dBVTV').textContent = tv ? (bv / tv * 100).toFixed(2) : '0.00';
    drawSlice();
  }

  // ---------- check step controls
  slice.addEventListener('input', drawSlice);
  $('dNeed').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-medium]'); if (!b) return;
    S.medium = b.dataset.medium; S.from.medium = ['Changed by you', 'picked on the check screen'];
    note('changed', `scanning medium set to ${S.medium}`); renderCheck();
  });
  $('dChange').addEventListener('submit', (e) => {
    e.preventDefault();
    const box = $('dChangeText'), text = box.value.trim(), t = text.toLowerCase(), out = $('dChangeNote');
    if (!text) return;
    const f = readRequest(text), step = nudge(text), done = [];
    if (f.range) {
      const [a, b] = f.range[0];
      if (a >= 0 && b <= N - 1) { S.range = [a, b]; S.from.range = ['Changed by you', `from "${f.range[1]}"`]; done.push('slice range'); }
      else { out.textContent = `That range doesn't fit this stack. It has slices 0 to ${N - 1}.`; return; }
    }
    if (wantsTrabecular(t) && S.region !== 'inner') { S.region = 'inner'; S.from.region = ['Changed by you', 'in the app you draw this outline yourself; here it is a ready-made circle']; done.push('region'); }
    else if (wantsWhole(t) && S.region !== 'whole') { S.region = 'whole'; S.from.region = ['Changed by you', 'whole bone, cortex included']; done.push('region'); }
    if (f.threshold && f.threshold[0] <= 255) { S.threshold = f.threshold[0]; S.from.threshold = ['Changed by you', `from "${f.threshold[1]}"`]; done.push('threshold'); }
    else if (step) { S.threshold = Math.max(0, Math.min(255, S.threshold + step)); S.from.threshold = ['Changed by you', `moved ${step > 0 ? 'up' : 'down'} by 5 grey levels`]; done.push('threshold'); }
    if (f.medium) { S.medium = f.medium[0]; S.from.medium = ['Changed by you', `from "${f.medium[1]}"`]; done.push('scanning medium'); }
    if (!done.length) { out.textContent = 'Cognate didn\'t find a setting in that. Try "slices 10 to 30", "threshold 120", "threshold a bit higher", "inside the cortex" or "in ethanol", or press All settings.'; return; }
    if ((done.includes('slice range') || done.includes('region')) && S.from.threshold[0] === 'Automatic') setAuto();
    note('changed', `"${text.slice(0, 200)}" changed ${joinAll(done)}`);
    slice.min = S.range[0]; slice.max = S.range[1]; if (+slice.value < S.range[0] || +slice.value > S.range[1]) slice.value = Math.round((S.range[0] + S.range[1]) / 2);
    out.textContent = `Changed: ${joinAll(done)}.`; box.value = ''; renderCheck();
  });

  // ---------- settings pop-up
  const dlg = $('dSettings');
  root.addEventListener('click', (e) => { if (e.target.closest('[data-open="settings"]')) openSettings(); });
  function openSettings() {
    $('sFrom').max = $('sTo').max = N - 1;
    $('sFrom').value = S.range[0]; $('sTo').value = S.range[1];
    $('sThr').value = S.threshold; $('sThrOut').textContent = S.threshold;
    dlg.querySelector(`input[name=sRegion][value=${S.region}]`).checked = true;
    $('sMedium').value = S.medium;
    $('sMsg').textContent = '';
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  $('sThr').addEventListener('input', () => { $('sThrOut').textContent = $('sThr').value; });
  $('sOtsu').addEventListener('click', () => {
    const keep = [S.range, S.region]; S.range = [+$('sFrom').value, +$('sTo').value]; S.region = dlg.querySelector('input[name=sRegion]:checked').value;
    const t = otsu(histogram()); [S.range, S.region] = keep;
    $('sThr').value = t; $('sThrOut').textContent = t; $('sThr').dataset.auto = '1';
  });
  $('sThr').addEventListener('input', () => { delete $('sThr').dataset.auto; });
  dlg.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    let a = Math.round(+$('sFrom').value), b = Math.round(+$('sTo').value);
    if (!(a >= 0 && b <= N - 1 && a <= b)) { $('sMsg').textContent = `Slices must be between 0 and ${N - 1}, with the first one no higher than the last.`; return; }
    const region = dlg.querySelector('input[name=sRegion]:checked').value, thr = +$('sThr').value, medium = $('sMedium').value.trim(), done = [];
    if (a !== S.range[0] || b !== S.range[1]) { S.range = [a, b]; S.from.range = ['Changed by you', 'set in All settings']; done.push('slice range'); }
    if (region !== S.region) { S.region = region; S.from.region = ['Changed by you', region === 'inner' ? 'in the app you draw this outline yourself; here it is a ready-made circle' : 'whole bone, cortex included']; done.push('region'); }
    if (thr !== S.threshold) { S.threshold = thr; S.from.threshold = $('sThr').dataset.auto ? ['Automatic', "Otsu's method on the grey levels inside the region"] : ['Changed by you', 'set in All settings']; done.push('threshold'); }
    if (medium !== S.medium) { S.medium = medium; S.from.medium = ['Changed by you', 'set in All settings']; done.push('scanning medium'); }
    if (done.length) note('changed', `${joinAll(done)} changed in All settings`);
    slice.min = S.range[0]; slice.max = S.range[1]; if (+slice.value < S.range[0] || +slice.value > S.range[1]) slice.value = Math.round((S.range[0] + S.range[1]) / 2);
    $('dChangeNote').textContent = done.length ? `Changed: ${joinAll(done)}.` : '';
    dlg.close ? dlg.close() : dlg.removeAttribute('open'); renderCheck();
  });
  $('sCancel').addEventListener('click', () => { dlg.close ? dlg.close() : dlg.removeAttribute('open'); });

  // ---------- results
  $('dApprove').addEventListener('click', () => {
    if (!S.medium) return;
    const now = new Date(), when = now.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
    const { tv, bv } = count(S.threshold), frac = tv ? bv / tv * 100 : 0, n = S.range[1] - S.range[0] + 1;
    note('approved', `approved by you at ${when}`);
    $('rTV').textContent = mm3(tv).toFixed(4); $('rBV').textContent = mm3(bv).toFixed(4); $('rBVTV').textContent = frac.toFixed(2);
    const swing = [-5, 5].map((d) => { const c = count(S.threshold + d); return `${(c.tv ? c.bv / c.tv * 100 : 0).toFixed(2)} % at ${S.threshold + d}`; });
    $('rSwing').textContent = `If the threshold moved by 5 grey levels, BV/TV would be ${swing[0]} or ${swing[1]}.`;
    $('rApproved').textContent = `Approved by you on ${when}. In the app this is signed into the run log.`;
    $("rLog").textContent = log.map(([t, k, x]) => `${t}  ${k.padEnd(9)} ${x}`).join("\n");
    const outline = S.region === 'whole' ? 'around the outside of the bone, cortex included, on the first, middle and last slice, filled in between, and checked by the operator'
      : 'inside the cortex, so only trabecular bone was included';
    $('rMethods').textContent = `[Drawn example: this paragraph describes a made-up stack and is only for trying Cognate.] Samples were scanned in ${S.medium} at an isotropic voxel size of ${VOXEL_UM} um. ` +
      `A volume of interest of ${n} slices (${(n * VOXEL_UM / 1000).toFixed(3)} mm) was outlined ${outline}. ` +
      `Bone was segmented with a global threshold of ${S.threshold} to 255 (grey levels, 0 to 255). ` +
      `Bone volume (BV), tissue volume (TV) and bone volume fraction (BV/TV) were computed in Cognate using voxel counting.`;
    go(3);
  });
  $('rCopy').addEventListener('click', () => {
    const b = $('rCopy');
    navigator.clipboard && navigator.clipboard.writeText($('rMethods').textContent).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); });
  });
  root.querySelectorAll('[data-restart]').forEach((b) => b.addEventListener('click', () => { $('dAsk').value = ''; $('dChangeNote').textContent = ''; go(1); $('dAsk').focus(); }));

  // ---------- ask step
  $('dAskForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('dAsk').value.trim();
    if (!text) { $('dAskNote').textContent = 'Type what you want to measure, or pick an example.'; return; }
    $('dAskNote').textContent = '';
    const b = $('dGo'); b.disabled = true; b.textContent = 'Reading';
    setTimeout(() => { start(text); b.disabled = false; b.textContent = 'Go'; }, 30);
  });
  root.querySelectorAll('[data-example]').forEach((b) => b.addEventListener('click', () => { $('dAsk').value = b.textContent; $('dAskForm').requestSubmit ? $('dAskForm').requestSubmit() : $('dGo').click(); }));
})();
