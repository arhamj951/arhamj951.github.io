/* The contract board: a chat that helps visitors work out what Arham could do for them.
   Talks to a Cloudflare Worker (no keys in this file). Falls back to scripted answers. */
(() => {
  const WORKER_URL = 'https://arham-contract-board.arhamj951.workers.dev';
  const EMAIL = 'arhamj951@gmail.com';

  const launch = document.getElementById('keeperLaunch');
  const panel = document.getElementById('keeper');
  const closeBtn = document.getElementById('keeperClose');
  const log = document.getElementById('keeperLog');
  const chips = document.getElementById('keeperChips');
  const form = document.getElementById('keeperForm');
  const input = document.getElementById('keeperInput');
  if (!launch || !panel) return;

  const history = [];
  let busy = false;
  let started = false;
  let offline = false;

  const STARTERS = [
    'I need something built',
    'Our operations are a mess',
    'I need more customers',
    'Who is Arham, anyway?',
  ];

  const scroll = () => { log.scrollTop = log.scrollHeight; };

  const bubble = (role, text) => {
    const el = document.createElement('div');
    el.className = `keeper-msg ${role}`;
    el.textContent = text;
    log.appendChild(el);
    scroll();
    return el;
  };

  const contractCard = (title, summary) => {
    const card = document.createElement('div');
    card.className = 'keeper-contract';
    const label = document.createElement('p');
    label.className = 'keeper-contract-label';
    label.textContent = 'Contract drafted';
    const h = document.createElement('p');
    h.className = 'keeper-contract-title';
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = summary;
    const a = document.createElement('a');
    a.className = 'btn btn-primary';
    const body = `${summary}\n\n(Drafted with the contract board on your site.)`;
    a.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Contract: ${title}`)}&body=${encodeURIComponent(body)}`;
    a.textContent = 'Send it to Arham';
    card.append(label, h, p, a);
    log.appendChild(card);
    scroll();
  };

  const showChips = (list) => {
    chips.replaceChildren();
    list.forEach((label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => send(label));
      chips.appendChild(b);
    });
  };

  // Scripted fallback when the AI is unavailable.
  const scripted = (text) => {
    const t = text.toLowerCase();
    if (/(price|rate|cost|budget|salary|pay|charge|hourly)/.test(t))
      return 'Coin talk happens with Arham, after a first conversation about the job. He works out terms around what you actually need, not off a rate card.';
    if (/(who|arham|about|background)/.test(t))
      return 'Software developer and technical generalist out of Lahore, open to work with teams anywhere. Full-stack engineer at DeltaLabs by day, and he takes contracts himself: building software, fixing operations, growing sales. You deal with him directly.';
    if (/(build|built|app|software|platform|website|site|product|mvp|code|\bai\b)/.test(t))
      return 'A building job, then. He took a US event promoter with no engineers to a live ticketing platform in six months, four apps on one backend, zero downtime since. Tell him what you need built and why.';
    if (/(ops|operation|process|mess|it |it\b|system|support|workflow|admin)/.test(t))
      return 'An operations beast. He built an IT function from nothing for a Houston group: staff, portals, 22 laptops, a US-hours help desk, the SOP. He watches how people work before changing anything.';
    if (/(customer|growth|marketing|sales|ads|leads|traffic|revenue)/.test(t))
      return 'Growth, then. He co-founded a shoe brand that was profitable in four months at 8.7x return on Meta ads, and runs growth for a Houston landscaping company. Post the contract and he will look at yours.';
    return 'Short answers from me today. Best thing you can do is put the job in writing and send it to Arham directly.';
  };

  const parseContract = (reply) => {
    const m = reply.match(/\[\[CONTRACT\|([^|\]]+)\|([^\]]+)\]\]/);
    if (!m) return { text: reply, contract: null };
    return { text: reply.replace(m[0], '').trim(), contract: { title: m[1].trim(), summary: m[2].trim() } };
  };

  const ask = async () => {
    if (offline || WORKER_URL.includes('PLACEHOLDER')) throw new Error('offline');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (!data.reply) throw new Error('empty');
      return data.reply;
    } finally {
      clearTimeout(timer);
    }
  };

  async function send(text) {
    text = text.trim().slice(0, 600);
    if (!text || busy) return;
    busy = true;
    chips.replaceChildren();
    bubble('user', text);
    history.push({ role: 'user', content: text });
    input.value = '';
    const typing = bubble('bot typing', '…');

    let reply;
    try {
      reply = await ask();
    } catch (e) {
      if (!offline) {
        offline = true;
        typing.remove();
        bubble('bot aside', '(The Keeper is resting. Short answers for now.)');
        log.appendChild(typing);
      }
      reply = scripted(text);
      if (history.filter((m) => m.role === 'user').length >= 2) {
        reply += `\n\n[[CONTRACT|A job for Arham|${history.filter((m) => m.role === 'user').map((m) => m.content.replace(/[.!?]*$/, '.')).join(' ')}]]`;
      }
    }
    typing.remove();
    const { text: clean, contract } = parseContract(reply);
    if (clean) bubble('bot', clean);
    history.push({ role: 'assistant', content: reply });
    if (contract) contractCard(contract.title, contract.summary);
    busy = false;
    if (desktop() || document.activeElement === input) input.focus();
  }

  const desktop = () => matchMedia('(min-width: 641px)').matches;

  // On phones the chat is a full-screen sheet. Keep it sized to the visible area so the
  // on-screen keyboard never covers the input.
  const vv = window.visualViewport;
  const fit = () => {
    if (panel.hidden || desktop() || !vv) { panel.style.removeProperty('--vvh'); panel.style.removeProperty('--vvt'); return; }
    panel.style.setProperty('--vvh', `${vv.height}px`);
    panel.style.setProperty('--vvt', `${vv.offsetTop}px`);
    log.scrollTop = log.scrollHeight;
  };
  vv?.addEventListener('resize', fit);
  vv?.addEventListener('scroll', fit);

  // On phones, tuck the launcher away while it would cover the hero buttons or the contact section.
  const covered = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? covered.add(e.target) : covered.delete(e.target)));
    launch.classList.toggle('tucked', !desktop() && covered.size > 0);
  });
  document.querySelectorAll('.hero-ctas, #contact .btn').forEach((el) => io.observe(el));

  const open = () => {
    panel.hidden = false;
    document.documentElement.classList.add('keeper-open');
    fit();
    launch.setAttribute('aria-expanded', 'true');
    launch.classList.add('hidden');
    if (!started) {
      started = true;
      bubble('bot', "Hm. Another one with a problem. Good, that's the only kind I see. What's hunting your business?");
      showChips(STARTERS);
    }
    if (desktop()) input.focus();
  };
  const close = () => {
    panel.hidden = true;
    document.documentElement.classList.remove('keeper-open');
    fit();
    launch.setAttribute('aria-expanded', 'false');
    launch.classList.remove('hidden');
    launch.focus();
  };

  launch.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
})();
