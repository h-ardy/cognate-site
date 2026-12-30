// Pricing, sign-in and account. No libraries. Card details are typed on the payment company's page, never here.
(() => {
  const cfg = window.COGNATE_SHOP, plans = window.COGNATE_PLANS;
  const NAMES = { solo: 'Solo', lab: 'Lab' };
  const $ = (id) => document.getElementById(id);
  const money = (c) => '$' + (c / 100).toLocaleString('en-US');
  const base = (p, n) => plans[p].cents + (n - plans[p].seats) * (plans[p].extra_cents || 0);
  const total = (p, n, ai) => base(p, n) + (ai ? n * plans.ai_cents : 0);
  const requests = (p, n) => (n * plans[p].ai_requests).toLocaleString('en-US') + ' requests a month';
  const NO_AI = 'Simple fixed rules read what you type, and you may need to pick settings yourself. No AI chat, extra steps or Assist.';
  const computers = (n) => n + (n === 1 ? ' computer' : ' computers');
  const day = (iso) => new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  const el = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) k in n ? (n[k] = v) : n.setAttribute(k, v);
    n.append(...kids.filter((x) => x != null));
    return n;
  };

  const call = cfg.call || (async (method, path, body) => {
    let r;
    try {
      r = await fetch(cfg.api + path, { method, credentials: 'include', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
    } catch (e) { throw new Error('Couldn’t reach the account server. Check your connection and try again.'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || 'That didn’t work. Try again in a minute.'), { status: r.status });
    return d;
  });

  // a form that shows its own errors and can't be sent twice
  const form = (kids, label, run) => {
    const note = el('p', { className: 'note', role: 'status' }), btn = el('button', { className: 'btn', type: 'submit' }, label);
    const f = el('form', { className: 'sf', noValidate: true }, ...kids, btn, note);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const empty = [...f.querySelectorAll('input[required]')].find((i) => !i.value.trim());
      f.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
      if (empty) { empty.setAttribute('aria-invalid', 'true'); empty.focus(); note.textContent = 'Fill this in first.'; return; }
      btn.disabled = true; note.textContent = '';
      try { await run(note); } catch (err) { note.textContent = err.message; } finally { btn.disabled = false; }
    });
    return f;
  };
  const field = (id, label, props) => {
    const i = el('input', { id, required: true, ...props });
    return [el('label', { htmlFor: id }, label), i];
  };

  // email, then the code from the email. done(email) runs once the server says yes.
  const signIn = (box, done) => {
    const askEmail = (typed) => {
      const [l, i] = field('s-email', 'Work email', { type: 'email', autocomplete: 'email', placeholder: 'you@university.edu', value: typed || '' });
      box.replaceChildren(el('h2', {}, 'Sign in with your email'), el('p', { className: 'muted' }, 'Your plan is tied to this address. We email you a code, so there is no password.'),
        form([l, i], 'Email me a code', async () => { const email = i.value.trim(); askCode(email, (await call('POST', '/v1/auth/code', { email })).flow); }));
      i.focus();
    };
    const askCode = (email, flow) => {
      const [l, i] = field('s-code', '6-digit code', { inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 9 });
      i.classList.add('code');
      const back = el('button', { type: 'button', className: 'link' }, 'Use another email or get a new code');
      back.addEventListener('click', () => askEmail(email));
      box.replaceChildren(el('h2', {}, 'Check your email'), el('p', { className: 'muted' }, 'We sent a code to ', el('b', {}, email), '. It works for 10 minutes.'),
        ...(cfg.codeHint ? [el('p', { className: 'pv' }, cfg.codeHint)] : []),
        form([l, i], 'Sign in', async () => done((await call('POST', '/v1/auth/verify', { flow, code: i.value })).email)), back);
      i.focus();
    };
    askEmail();
  };

  // ---------- Pricing page
  if ($('plans')) {
    const seats = $('seats'), dots = $('dots');
    const n = () => { const v = Math.round(+seats.value); return Math.min(plans.lab.max_seats, Math.max(plans.lab.seats, v || plans.lab.seats)); };
    const wants = (p) => $(p + '-ai').checked;
    // coming back from the payment page keeps the number that was picked
    try { seats.value = sessionStorage.getItem('cognate-seats') || seats.value; for (const p of ['solo', 'lab']) $(p + '-ai').checked = sessionStorage.getItem('cognate-ai-' + p) !== 'no'; } catch (e) { /* storage is off: start from 5 */ }
    const draw = () => {
      const k = n();
      try { sessionStorage.setItem('cognate-seats', k); for (const p of ['solo', 'lab']) sessionStorage.setItem('cognate-ai-' + p, wants(p) ? 'yes' : 'no'); } catch (e) { /* as above */ }
      for (const [p, c] of [['solo', plans.solo.seats], ['lab', k]]) {
        const ai = wants(p);
        $(p + '-total').textContent = money(total(p, c, ai));
        $(p + '-base').textContent = money(base(p, c));
        $(p + '-aicost').textContent = ai ? money(c * plans.ai_cents) : 'Off';
        $(p + '-req').textContent = (c * plans[p].ai_requests).toLocaleString('en-US');
        $(p + '-off').textContent = ai ? '' : 'Without AI: ' + NO_AI;
      }
      $('lab-what').textContent = k === plans.lab.seats ? 'Cognate, ' + computers(k) : `Cognate, ${plans.lab.seats} + ${k - plans.lab.seats} extra computers`;
      $('lab-extra').textContent = money(plans.lab.extra_cents + (wants('lab') ? plans.ai_cents : 0));
      dots.replaceChildren(...Array.from({ length: plans.lab.max_seats }, (_, i) => el('i', { className: i < plans.lab.seats ? 'in' : i < k ? 'ex' : '' })));
      $('less').disabled = k <= plans.lab.seats; $('more').disabled = k >= plans.lab.max_seats;
    };
    $('less').addEventListener('click', () => { seats.value = n() - 1; draw(); });
    $('more').addEventListener('click', () => { seats.value = n() + 1; draw(); });
    for (const p of ['solo', 'lab']) $(p + '-ai').addEventListener('change', draw);
    seats.addEventListener('input', draw);
    seats.addEventListener('change', () => { seats.value = n(); draw(); });
    seats.value = n(); draw();

    if (cfg.open) {
      document.querySelectorAll('[data-shut]').forEach((e) => { e.hidden = true; });
      document.querySelectorAll('[data-open]').forEach((e) => { e.hidden = false; });
      document.querySelectorAll('[data-plan]').forEach((b) => { b.textContent = 'Choose ' + NAMES[b.dataset.plan]; });
    }

    const dlg = $('buy'), box = $('buy-in');
    $('buy-x').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    const line = (p, k, ai) => el('p', { className: 'sumline' }, el('span', {}, `${NAMES[p]}, ${computers(k)}, ${ai ? 'with' : 'without'} AI`), el('b', {}, money(total(p, k, ai)) + ' a year'));

    // the form service passes these on by email. The preview copy puts its own send in place, so nothing leaves it.
    const send = cfg.waitlist || (async (d) => {
      let r;
      try { r = await fetch('https://formspree.io/f/mkjrbyro', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); }
      catch (e) { throw new Error('Couldn’t reach the form service. Check your connection and try again.'); }
      if (r.status === 429) throw new Error('Too many messages are being sent right now. Wait a minute, then send it again. What you typed is still here.');
      if (!r.ok) throw new Error('That didn’t go through. Try again in a minute.');
    });
    const checkEmail = (i) => {
      const email = i.value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) { i.setAttribute('aria-invalid', 'true'); i.focus(); throw new Error('That doesn’t look like an email address.'); }
      return email;
    };

    const waitlist = (p, k, ai) => {
      const [l1, i1] = field('w-email', 'Work email', { type: 'email', autocomplete: 'email', placeholder: 'you@university.edu' });
      const [l2, i2] = field('w-lab', 'Lab or institution', { autocomplete: 'organization' });
      box.replaceChildren(el('h2', {}, 'Join the waitlist'), line(p, k, ai), el('p', { className: 'muted' }, 'Nothing to pay now. We’ll email you when Cognate can be downloaded and plans go on sale.'),
        form([l1, i1, l2, i2], 'Join the waitlist', async () => {
          const email = checkEmail(i1);
          await send({ form: 'Cognate waitlist', _subject: 'Cognate: waitlist, ' + NAMES[p], email, lab: i2.value.trim(), plan: NAMES[p], ai: ai ? 'yes' : 'no', computers: k });
          box.replaceChildren(el('h2', {}, 'You’re on the list.'), el('p', { className: 'muted' }, 'Nothing was charged. We’ll write to ', el('b', {}, email), ' when plans go on sale.'));
        }));
      i1.focus();
    };

    // Founding lab partners pay half for Cognate on the Lab plan, for life; AI stays at full price (Hardy, 27 Dec 2026).
    // A request only: the checkout has no half price.
    const full = base('lab', plans.lab.seats), ai5 = plans.lab.seats * plans.ai_cents;
    for (const [id, c] of [['p-full', full], ['p-half', full / 2], ['p-ai', ai5], ['p-fullai', full + ai5], ['p-halfai', full / 2 + ai5]]) $(id).textContent = money(c);
    $('p-ask').addEventListener('click', () => {
      const [l1, i1] = field('f-name', 'Your name', { autocomplete: 'name', maxLength: 120 });
      const [l2, i2] = field('f-email', 'Work email', { type: 'email', autocomplete: 'email', placeholder: 'you@university.edu' });
      const [l3, i3] = field('f-lab', 'Lab and institution', { autocomplete: 'organization', maxLength: 200 });
      const [l4, i4] = field('f-what', 'What does your lab measure? (optional)', { required: false, maxLength: 500 });
      box.replaceChildren(el('h2', {}, 'Become a founding lab partner'), el('p', { className: 'muted' }, 'Nothing to pay now, and asking doesn’t commit your lab to anything. We’ll write back by email.'),
        form([l1, i1, l2, i2, l3, i3, l4, i4], 'Send request', async () => {
          const email = checkEmail(i2);
          await send({ form: 'Cognate founding lab partner', _subject: 'Cognate: founding lab partner request', name: i1.value.trim(), email, lab: i3.value.trim(), measures: i4.value.trim() });
          box.replaceChildren(el('h2', {}, 'Request sent.'), el('p', { className: 'muted' }, 'Nothing was charged. We’ll write to ', el('b', {}, email), '.'));
        }));
      dlg.showModal(); i1.focus();
    });

    const review = (p, k, ai, email) => {
      const [l, i] = field('b-holder', 'Name on the licence', { placeholder: 'Your lab, or you', maxLength: 120, autocomplete: 'organization' });
      const next = new Date(); next.setFullYear(next.getFullYear() + 1);
      const row = (a, b) => el('div', {}, el('dt', {}, a), el('dd', {}, b));
      const other = el('button', { type: 'button', className: 'link' }, 'Sign out and use another email');
      other.addEventListener('click', async () => { try { await call('POST', '/v1/auth/signout', {}); } catch (e) { /* the sign-in form follows either way */ } signIn(box, (m) => review(p, k, ai, m)); });
      box.replaceChildren(el('h2', {}, 'Check your order'), el('dl', { className: 'order' },
        row('Email', email), row('Cognate', `${NAMES[p]}, ${computers(k)}: ${money(base(p, k))}`),
        row('AI', ai ? `${requests(p, k)}: ${money(k * plans.ai_cents)}` : `Not included. ${NO_AI}`),
        row('Total today', money(total(p, k, ai)) + ' plus any tax'),
        row('Renews', `${day(next)} at ${money(total(p, k, ai))} plus any tax, then every year until you cancel`)),
        el('p', { className: 'muted' }, 'Cancel any time from your account. You keep the year you paid for. Close this window to change your choices. Full refund if you ask within 14 days (proposed). ', el('a', { href: 'refunds.html', className: 'tlink' }, 'Refunds')),
        form([l, i], 'Go to payment', async () => { location.href = (await call('POST', '/v1/checkout', { plan: p, seats: k, ai, holder: i.value })).url; }),
        el('p', { className: 'muted small' }, 'You pay on Paddle’s page. We never see your card.'), other);
      i.focus();
    };

    document.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', async () => {
      const p = b.dataset.plan, k = p === 'lab' ? n() : plans[p].seats, ai = wants(p);
      if (!cfg.open) { dlg.showModal(); waitlist(p, k, ai); return; }
      box.replaceChildren(el('p', { className: 'muted' }, 'One moment…'));
      dlg.showModal();
      try { review(p, k, ai, (await call('GET', '/v1/me')).email); }
      catch (e) {
        if (e.status === 401) signIn(box, (m) => review(p, k, ai, m));
        else box.replaceChildren(el('h2', {}, 'Something went wrong'), el('p', { className: 'muted' }, e.message));
      }
    }));
    if (cfg.open && location.hash === '#declined') { $('flash').hidden = false; $('flash').textContent = 'The payment didn’t go through and nothing was charged. You can try again.'; }
  }

  // ---------- Account page
  if ($('account')) {
    const box = $('account');
    const STATUS = { active: ['On', 'Renews'], past_due: ['Payment failed', 'Renewal was due'], ending: ['Won’t renew', 'Works until'], ended: ['Ended', 'Ended'], refunded: ['Refunded', 'Paid until'] };
    const planCard = (p) => {
      const [label, when] = STATUS[p.status], out = el('p', { className: 'note', role: 'status' }), acts = el('div', { className: 'acts' });
      const live = !['ended', 'refunded'].includes(p.status);
      const go = (text, cls, run) => {
        const b = el('button', { type: 'button', className: 'btn ' + cls }, text);
        b.addEventListener('click', async () => { b.disabled = true; try { await run(); } catch (e) { out.textContent = e.message; } finally { b.disabled = false; } });
        return b;
      };
      if (live) acts.append(go('Get a licence key', '', async () => {
        const { key } = await call('POST', '/v1/licence/key', { licence_id: p.licence_id });
        const copy = el('button', { type: 'button', className: 'btn ghost' }, 'Copy');
        copy.addEventListener('click', () => navigator.clipboard.writeText(key).then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = 'Select it and copy'; }));
        out.replaceChildren(el('span', { className: 'key' }, el('code', {}, key), copy), 'Shown once. Enter it in Cognate under About, Licence. Making another one replaces this one; computers already set up keep working.');
      }));
      if (['active', 'past_due'].includes(p.status)) {
        const start = go('Cancel renewal', 'ghost', async () => {
          const yes = go('Yes, cancel renewal', '', async () => { await call('POST', '/v1/subscription/cancel', { licence_id: p.licence_id }); await load(); });
          const no = go('Keep my plan', 'ghost', async () => { out.replaceChildren(); start.hidden = false; });
          start.hidden = true;
          out.replaceChildren(`Your plan keeps working until ${day(p.date)}, and you won’t be charged again.`, el('span', { className: 'acts' }, yes, no));
        });
        acts.append(start);
      }
      const row = (a, b) => el('div', {}, el('dt', {}, a), el('dd', {}, b));
      return el('div', { className: 'card' }, el('h2', {}, `${p.name} plan `, el('span', { className: 'status' + (live ? ' live' : '') }, label)),
        el('dl', { className: 'order' }, row('Licence for', p.holder), row('Computers', `${p.in_use} of ${p.seats} in use`),
          ...(!p.has_ai ? [row('AI', 'Not included')] : p.ai ? [row('AI requests', `${p.ai.ai_requests.used.toLocaleString('en-US')} of ${p.ai.ai_requests.limit.toLocaleString('en-US')} used, starts again ${day(p.ai.resets)}`)] : []),
          row(when, day(p.date) + (p.status === 'active' ? ` for ${money(p.renewal_cents)} plus any tax` : ''))),
        live && !p.in_use ? el('p', { className: 'muted' }, 'Next: get your licence key, then enter it in Cognate under About, Licence.') : null, acts, out);
    };
    const fresh = () => { const c = el('div', { className: 'card' }); box.replaceChildren(c); return c; };
    const load = async (waiting) => {
      let me;
      try { me = await call('GET', '/v1/me'); }
      catch (e) {
        if (e.status === 401) signIn(fresh(), () => load());
        else box.replaceChildren(el('div', { className: 'card' }, el('p', {}, e.message)));
        return;
      }
      const out = el('button', { type: 'button', className: 'link' }, 'Sign out');
      out.addEventListener('click', async () => { try { await call('POST', '/v1/auth/signout', {}); load(); } catch (e) { out.textContent = e.message; } });
      const none = waiting ? 'Waiting for the payment company to confirm. This page updates by itself.' : 'No plan on this email yet.';
      box.replaceChildren(el('p', { className: 'who' }, el('span', {}, 'Signed in as ', el('b', {}, me.email)), out),
        ...(me.plans.length ? me.plans.map(planCard) : [el('div', { className: 'card' }, el('p', { role: 'status' }, none), waiting ? null : el('p', {}, el('a', { className: 'tlink', href: 'pricing.html' }, 'See the plans')))]));
      return me.plans.length;
    };
    if (!cfg.open) box.replaceChildren(el('div', { className: 'card' }, el('p', {}, 'Accounts open when plans go on sale. '), el('p', {}, el('a', { className: 'tlink', href: 'pricing.html' }, 'See the plans and join the waitlist'))));
    else if (location.hash === '#paid') {
      // the browser coming back proves nothing: ask the server until the signed confirmation has arrived
      (async () => {
        for (let i = 0; i < 20; i++) { const r = await load(true); if (r === undefined || r) return; await new Promise((s) => setTimeout(s, 3000)); }
        box.append(el('p', { className: 'note', role: 'status' }, 'Still waiting. You can close this page. We’ll email you when it’s confirmed.'));
      })();
    } else load();
  }

  // ---------- Pay page: opens Paddle's checkout for the order in the address
  if ($('pay')) {
    (async () => {
      const say = (t) => { $('pay').textContent = t; };
      try {
        if (!cfg.open) throw new Error('Plans aren’t on sale yet.');
        const s = await call('GET', '/v1/shop');
        if (!s.client_token) throw new Error('Payment isn’t set up.');
        await new Promise((ok, no) => document.head.append(el('script', { src: 'https://cdn.paddle.com/paddle/v2/paddle.js', onload: ok, onerror: () => no(new Error('Couldn’t load the payment page. Check your connection or ad blocker.')) })));
        if (s.mode !== 'paddle-live') window.Paddle.Environment.set('sandbox');
        window.Paddle.Initialize({ token: s.client_token, checkout: { settings: { successUrl: new URL('account.html#paid', location.href).href } } });
        say('The payment window opens on top of this page.');
      } catch (e) { say(e.message); }
    })();
  }
})();
