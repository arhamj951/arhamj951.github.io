/* The 3D stack and its game, the measured results, the project tabs, and the "Ask about my work" chat (talks to a Cloudflare Worker; no keys here). */
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const byId = (id) => document.getElementById(id);

  // Light and dark. The choice is remembered on this device.
  const root = document.documentElement, themeButton = byId('theme');
  const label = () => themeButton.setAttribute('aria-label', `Switch to ${root.dataset.theme === 'light' ? 'dark' : 'light'} theme`);
  label();
  themeButton.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    const apply = () => {
      root.dataset.theme = next;
      document.querySelector('meta[name="theme-color"]').content = next === 'light' ? '#E6ECF4' : '#11161D';
      label();
    };
    if (document.startViewTransition && !calm) document.startViewTransition(apply); else apply();
    try { localStorage.setItem('theme', next); } catch { /* private window: the choice lasts until the page closes */ }
  });

  // Things only move while they are on screen
  const watch = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle('in-view', e.isIntersecting)));
  ['scene', 'flow'].forEach((id) => watch.observe(byId(id)));

  // Choosing a role lights its layers and lists matching work
  const MATCHES = {
    full: [['#deltalabs', 'Quizzes, end to end from PostgreSQL to React'], ['#feather-ops', 'Feather Ops, a real-time operations platform']],
    front: [['#deltalabs', 'React and React Native in production'], ['#malik', 'A Next.js site that updates itself']],
    back: [['#feather-ops', 'Real-time API integrations in Node.js'], ['#deltalabs', 'Rails, GraphQL and PostgreSQL in production']],
    ai: [['#deltalabs', 'AI features in production, and a RAG assistant'], ['#demos', 'AI apps you can try right now']],
  };
  const scene = byId('scene'), roles = byId('roles'), matches = byId('matches');
  const setRole = (role) => {
    scene.dataset.role = role;
    roles.querySelector(`[value="${role}"]`).checked = true;
    matches.replaceChildren(...MATCHES[role].map(([href, text]) => {
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = href; a.textContent = text; li.append(a);
      return li;
    }));
  };
  roles.addEventListener('change', (e) => setRole(e.target.value));
  setRole(roles.querySelector('input:checked').value);

  // The stack leans towards the pointer, turns when dragged, and each layer can be picked
  const stack = byId('stack3d');
  let turn = 0, grab = null;
  const lean = (x, y) => { stack.style.setProperty('--tx', `${x}deg`); stack.style.setProperty('--tz', `${y}deg`); };
  scene.addEventListener('pointermove', (e) => {
    if (grab) { turn = Math.max(-60, Math.min(60, grab.turn + (e.clientX - grab.x) / 3)); if (Math.abs(e.clientX - grab.x) > 5) grab.moved = true; lean(0, turn); return; }
    if (calm || e.pointerType === 'touch') return;
    const r = scene.getBoundingClientRect();
    lean(((r.top + r.height / 2 - e.clientY) / r.height) * 12, turn + ((e.clientX - r.left) / r.width - 0.5) * 16);
  });
  scene.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, turn, moved: false, pick: e.target.closest('[data-pick]')?.dataset.pick }; });
  window.addEventListener('pointerup', () => {
    if (grab && !grab.moved && grab.pick && !stage.classList.contains('playing')) setRole(scene.dataset.role === grab.pick ? 'full' : grab.pick);
    grab = null;
  });
  window.addEventListener('pointercancel', () => { grab = null; });
  scene.addEventListener('pointerleave', () => { if (!grab) lean(0, turn); });

  // The city around the stack: low towers in front, tall ones behind
  const TOWERS = [[-62, -58, 34, 96, 'api'], [-10, -70, 28, 128, 'screen'], [52, -64, 34, 84, 'data'], [118, -72, 26, 150, 'ai'], [176, -60, 36, 112, 'api'],
    [232, -30, 30, 134, 'screen'], [238, 34, 34, 78, 'data'], [234, 104, 26, 104, 'api'], [240, 166, 32, 56, 'ai'],
    [-66, 10, 28, 58, 'data'], [-60, 78, 32, 38, 'screen'], [-64, 150, 28, 46, 'api'], [-52, 226, 30, 26, 'ai'], [34, 238, 32, 30, 'data'], [112, 242, 28, 40, 'screen'], [196, 236, 32, 34, 'api']];
  stack.append(...TOWERS.map(([x, y, w, h, colour]) => {
    const t = document.createElement('div');
    t.className = `tower ${colour}`;
    t.style.cssText = `left:${x}px;top:${y}px;--w:${w}px;--h:${h}px`;
    t.append(...Array.from({ length: 5 }, () => document.createElement('i')));
    return t;
  }));

  // The game: find a code in the grid. The first pick is from the top row, the next from that column, then that row, and so on.
  const SIZE = 5;
  const CODES = ['{}', '=>', '&&', '[]', '++', '</>'];
  const LAYERS = [
    { id: 'data', name: 'Database', goal: 2, picks: 4, win: 'Database layer open. I designed the PostgreSQL data model behind a full quizzes product.' },
    { id: 'api', name: 'Backend', goal: 3, picks: 5, win: 'Backend layer open. Rails and GraphQL APIs in production, plus real-time integrations in Node.js.' },
    { id: 'screen', name: 'Frontend', goal: 3, picks: 5, win: 'Frontend layer open. React and React Native, on a platform with more than one million patients.' },
  ];
  const stage = byId('stage'), idle = byId('hudIdle'), play = byId('hudPlay'), matrix = byId('matrix');
  const title = byId('hackTitle'), saidBox = byId('hackSaid'), nextBox = byId('hackNext'), hint = byId('hackHint');
  let level = 0, grid = [], goal = [], picks = [], began = 0;

  const any = (n) => Math.floor(Math.random() * n);
  // Which cells can be picked next
  const openCells = (path) => {
    const last = path[path.length - 1];
    const line = Array.from({ length: SIZE }, (_, i) => (last === undefined ? i : path.length % 2 ? i * SIZE + (last % SIZE) : Math.floor(last / SIZE) * SIZE + i));
    return line.filter((c) => !path.includes(c));
  };
  // How much of the code the latest picks spell out
  const matched = (path) => {
    for (let n = Math.min(goal.length, path.length); n > 0; n--) if (goal.slice(0, n).every((g, i) => grid[path[path.length - n + i]] === g)) return n;
    return 0;
  };
  const solve = (path, max) => {
    if (matched(path) === goal.length) return path;
    if (path.length === max) return null;
    // Cells that continue the code come first, which keeps hints short
    const cells = openCells(path).map((c) => [c, matched([...path, c])]).sort((a, b) => b[1] - a[1]);
    for (const [c] of cells) { const found = solve([...path, c], max); if (found) return found; }
    return null;
  };
  const deal = () => {
    const { goal: length, picks: max } = LAYERS[level];
    do {
      grid = Array.from({ length: SIZE * SIZE }, () => CODES[any(CODES.length)]);
      goal = Array.from({ length }, () => CODES[any(CODES.length)]);
    } while (!solve([], max));
    picks = [];
  };
  const drawChips = (box, list, size, hits) => box.replaceChildren(...Array.from({ length: size }, (_, i) => {
    const s = document.createElement('span');
    s.textContent = list[i] ?? '';
    s.className = hits(i) ? 'hit' : '';
    return s;
  }));
  const draw = () => {
    const { picks: max } = LAYERS[level];
    const open = openCells(picks), done = matched(picks), full = picks.length === max;
    [...matrix.children].forEach((b, i) => {
      const can = open.includes(i) && !full && done < goal.length;
      b.textContent = grid[i];
      b.className = picks.includes(i) ? 'used' : can ? 'open' : '';
      b.disabled = !can;
      b.setAttribute('aria-label', `${grid[i]}, row ${Math.floor(i / SIZE) + 1}, column ${(i % SIZE) + 1}`);
    });
    drawChips(byId('hackGoal'), goal, goal.length, (i) => i < done);
    drawChips(byId('hackPicks'), picks.map((c) => grid[c]), max, (i) => i < picks.length && i >= picks.length - done);
    hint.disabled = full || done === goal.length;
  };
  const slab = (id) => scene.querySelector(`[data-layer="${id}"]`);
  const button = (text, act, cls = 'btn') => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.addEventListener('click', act); return b; };
  const setNext = (...items) => { nextBox.replaceChildren(...items); nextBox.hidden = !items.length; };
  const layer = (n) => {
    level = n;
    deal();
    LAYERS.forEach(({ id }, i) => { slab(id).classList.toggle('target', i === n); slab(id).classList.toggle('owned', i < n); });
    play.classList.remove('open-layer');
    title.textContent = `Layer ${n + 1} of ${LAYERS.length}: ${LAYERS[n].name}`;
    saidBox.textContent = 'Pick from the bright cells. The first pick is from the top row, the next from that column, then across again.';
    setNext();
    draw();
    title.focus({ preventScroll: true });
  };
  const broken = () => {
    const { id, win } = LAYERS[level];
    slab(id).classList.replace('target', 'owned');
    play.classList.add('open-layer');
    hint.disabled = true;
    if (level < LAYERS.length - 1) {
      title.textContent = 'Access granted';
      saidBox.textContent = win;
      setNext(button(`Break into the ${LAYERS[level + 1].name === 'API' ? 'API' : 'screen'} layer`, () => layer(level + 1), 'btn btn-main'));
    } else {
      stage.classList.add('won');
      title.textContent = 'You own the whole stack';
      saidBox.textContent = `${win} That took you ${Math.round((performance.now() - began) / 1000)} seconds. Hiring me takes one email.`;
      const mail = document.createElement('a');
      mail.className = 'btn btn-main'; mail.href = 'mailto:arhamj951@gmail.com'; mail.textContent = 'Email me';
      setNext(mail, button('Play again', begin));
    }
    title.focus({ preventScroll: true });
  };
  const begin = () => {
    idle.hidden = true; play.hidden = false;
    stage.classList.add('playing'); stage.classList.remove('won');
    setRole('full');
    began = performance.now();
    layer(0);
  };
  const quit = () => {
    play.hidden = true; idle.hidden = false;
    stage.classList.remove('playing', 'won');
    scene.querySelectorAll('.slab').forEach((s) => s.classList.remove('target', 'owned'));
    byId('hackGo').focus({ preventScroll: true });
  };
  matrix.append(...Array.from({ length: SIZE * SIZE }, (_, i) => button('', (e) => {
    picks.push(i);
    draw();
    if (matched(picks) === goal.length) { broken(); return; }
    if (picks.length === LAYERS[level].picks) {
      saidBox.textContent = 'Locked out. You ran out of picks, but the same grid is still beatable.';
      const retry = button('Try again', () => { picks = []; setNext(); saidBox.textContent = 'Start from the top row again.'; draw(); matrix.querySelector('.open').focus(); }, 'btn btn-main');
      setNext(retry);
      retry.focus();
      return;
    }
    const n = matched(picks);
    saidBox.textContent = `${n ? `${n} of ${goal.length} in place.` : 'Not part of the code yet.'} Now pick from the bright ${picks.length % 2 ? 'column' : 'row'}.`;
    if (e.detail === 0) matrix.querySelector('.open')?.focus(); // keyboard players keep their place
  }, '')));
  hint.addEventListener('click', () => {
    const way = solve(picks, LAYERS[level].picks);
    if (!way) { saidBox.textContent = "There's no way through from here. Use up your picks and try again."; return; }
    const cell = matrix.children[way[picks.length]];
    cell.classList.add('tip');
    saidBox.textContent = `Try ${grid[way[picks.length]]} in row ${Math.floor(way[picks.length] / SIZE) + 1}, column ${(way[picks.length] % SIZE) + 1}.`;
  });
  byId('hackGo').addEventListener('click', begin);
  byId('hackQuit').addEventListener('click', quit);

  // The old page load, replayed at its real speed
  const OLD = 29121, NEW = 31;
  const clock = byId('clockOld');
  const lanes = [[byId('laneOld'), OLD], [byId('laneNew'), NEW]];
  let frame = 0;
  const showLoad = (ms) => {
    lanes.forEach(([lane, full]) => { lane.style.transform = `scaleX(${Math.min(1, ms / full)})`; });
    clock.textContent = `${(Math.min(ms, OLD) / 1000).toFixed(1)} s`;
  };
  const replay = () => {
    cancelAnimationFrame(frame);
    const began = performance.now();
    const tick = (now) => {
      const ms = Math.max(0, now - began);
      showLoad(ms);
      if (ms < OLD) frame = requestAnimationFrame(tick);
    };
    showLoad(0);
    frame = requestAnimationFrame(tick);
  };
  byId('replay').addEventListener('click', replay);
  if (!calm) {
    showLoad(0);
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); if (!frame) replay(); } }, { threshold: 0.8 });
    seen.observe(byId('wait'));
  }

  // Live tests: real engines from the open-source apps, run off the main thread
  const num = (n) => n.toLocaleString('en');
  const el = (tag, text, ...kids) => { const n = document.createElement(tag); if (text) n.textContent = text; n.append(...kids); return n; };
  const runs = byId('runs'), out = byId('out');
  const SAID = {
    rows: (r) => `${num(r.fixes)} fixes in ${num(10000)} rows.`,
    search: (r) => (r.right ? `Ranked ${num(r.matched)} passages, right one first.` : `Ranked ${num(r.matched)} passages.`),
    flows: (r) => `Found ${num(r.found)} of ${num(r.planted)} hidden changes.`,
  };
  const SHOW = {
    rows(r) {
      const row = ({ line, cells }) => el('tr', '', el('td', num(line)), ...cells.map(({ from, to }) => (from === undefined ? el('td', to) : el('td', '', el('del', from), el('ins', to)))));
      const table = el('table', '', el('thead', '', el('tr', '', ...['Row', ...r.columns].map((c) => { const th = el('th', c); th.scope = 'col'; return th; }))), el('tbody', '', ...r.rows.map(row)));
      const sheet = el('div', '', table);
      sheet.className = 'sheet'; sheet.tabIndex = 0; sheet.setAttribute('role', 'region'); sheet.setAttribute('aria-label', 'Rows before and after cleaning');
      const dupes = el('p', '', el('b', `${num(r.duplicates)} duplicates removed. `), `Row ${num(r.copy.line)} was a copy of row ${num(r.copy.of)}.`);
      const left = el('p', '', el('b', `${num(r.left)} rows left for a person, because guessing would be wrong. `), r.reasons.map((x) => `Row ${num(x.line)} has “${x.value}” (${x.why}).`).join(' '));
      const save = el('button', `Download the ${num(r.ready)} clean rows`);
      save.type = 'button'; save.className = 'btn';
      save.addEventListener('click', () => worker.postMessage({ name: 'rows', file: true }));
      return [el('h4', 'Five of the cleaned rows, old value above new'), sheet, dupes, left, save];
    },
    search(r) {
      const asked = new Set(r.question.toLowerCase().match(/[a-z]{4,}|\d+/g));
      const marked = (text) => text.split(/(\W+)/).map((w) => (asked.has(w.toLowerCase()) ? el('mark', w) : w));
      const list = el('ul', '', ...r.top.map((h) => el('li', '', el('b', h.title[0].toUpperCase() + h.title.slice(1)), ...marked(h.text))));
      list.className = 'found';
      return [el('h4', `“${r.question}”`), list, el('p', 'These are the top three of 5,000 made-up passages. Words from the question are highlighted.')];
    },
    flows(r) {
      const list = el('ul', '', ...r.kinds.map((k) => el('li', '', el('b', `${k.count} ${k.kind.toLowerCase()}`), ...k.examples.map((x) => el('span', x)))));
      list.className = 'kinds';
      return [el('h4', 'What changed between the two versions'), list, el('p', 'I hid 300 changes in a 5,000-step flowchart. These are the first three of each kind it found.')];
    },
  };
  let worker = null;
  const slot = (name) => runs.querySelector(`[data-test="${name}"]`);
  const save = (text) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = 'clean-customers.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const startWorker = () => {
    worker = new Worker('engines-worker.js', { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.file) { save(data.file); return; }
      const { ms, name } = data;
      const button = slot(name);
      button.nextElementSibling.replaceChildren(el('strong', ms < 1000 ? `${num(Math.max(1, Math.round(ms)))} milliseconds` : `${(ms / 1000).toFixed(1)} seconds`), SAID[name](data));
      button.disabled = false;
      runs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      out.replaceChildren(...SHOW[name](data));
      out.hidden = false;
    };
    worker.onerror = () => {
      worker = null;
      runs.querySelectorAll('button:disabled').forEach((b) => { b.disabled = false; b.nextElementSibling.textContent = "This test couldn't load here. Try the app in the demos below."; });
    };
  };
  const runTest = (name) => {
    if (!worker) startWorker();
    slot(name).disabled = true;
    worker.postMessage({ name });
  };
  runs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) runTest(b.dataset.test); });
  // Run the first one when it comes into view, so there is a real result to look at
  const arrive = new IntersectionObserver(([e]) => { if (e.isIntersecting) { arrive.disconnect(); if (!worker) runTest('rows'); } }, { threshold: 0.3 });
  arrive.observe(runs);

  // Project tabs
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const show = (id, focus) => {
    tabs.forEach((t) => {
      const on = t.getAttribute('aria-controls') === id, panel = byId(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panel.hidden = !on;
      panel.classList.toggle('enter', on);
      if (on && focus) t.focus();
      if (on) t.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    });
  };
  const ids = tabs.map((t) => t.getAttribute('aria-controls'));
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(ids[i]));
    t.addEventListener('keydown', (e) => {
      const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      show(ids[(to + ids.length) % ids.length], true);
    });
  });
  // A link to a project opens its tab and brings the whole panel into view
  const jump = (id) => { if (!ids.includes(id)) return false; show(id); byId('work').scrollIntoView(); return true; };
  document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a && jump(a.hash.slice(1))) e.preventDefault(); });
  ids.forEach((id, i) => { byId(id).hidden = i > 0; });
  jump(location.hash.slice(1));

  // Assistant
  const WORKER_URL = 'https://arham-contract-board.arhamj951.workers.dev';
  const launch = document.getElementById('askLaunch');
  const panel = document.getElementById('ask');
  const closeBtn = document.getElementById('askClose');
  const log = document.getElementById('askLog');
  const chips = document.getElementById('askChips');
  const form = document.getElementById('askForm');
  const input = document.getElementById('askInput');
  if (!launch || !panel) return;

  // On small screens the button would cover the pathway, so it waits until the hero has scrolled away
  const hero = document.querySelector('.hero');
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => launch.classList.toggle('over-hero', e.isIntersecting)).observe(hero);
  }

  const history = [];
  let busy = false, started = false, offline = false;
  const STARTERS = ['What has he built with AI?', 'What is his backend experience?', 'Tell me about Feather Ops', 'How do I contact him?'];

  const bubble = (cls, text) => {
    const el = document.createElement('div');
    el.className = `msg ${cls}`;
    el.textContent = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  };
  const showChips = (list) => {
    chips.replaceChildren();
    list.forEach((label) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label;
      b.addEventListener('click', () => send(label));
      chips.appendChild(b);
    });
  };

  // Short scripted answers when the AI is unavailable
  const scripted = (q) => {
    const t = q.toLowerCase();
    if (/(salary|rate|pay|cost|price|remote|onsite|hybrid|relocat|hours|notice)/.test(t))
      return 'Arham discusses terms directly. Email him at arhamj951@gmail.com.';
    if (/\bai\b|rag|claude|llm|openai/.test(t))
      return 'At DeltaLabs he built and shipped a RAG question-answering feature on Claude, plus quiz generation, AI release notes, AI email summaries and an AI spreadsheet import with a review step.';
    if (/backend|rails|node|api|database|postgres|graphql/.test(t))
      return 'Backend: Ruby on Rails and GraphQL at DeltaLabs, Node.js with Hono and SQLite on Feather Ops, Node and Express with MongoDB on earlier apps. He wrote the PostgreSQL schema for a quizzes module by hand.';
    if (/feather|shopify|ops|inventory/.test(t))
      return 'Feather Ops is an inventory and operations system for Feather Footwear. He worked out the solutions and built them side by side with another developer. It uses TypeScript, Node.js, Hono and SQLite, and syncs with Shopify and the PostEx courier API.';
    if (/contact|email|reach|hire/.test(t))
      return 'Email arhamj951@gmail.com. LinkedIn and GitHub links are at the bottom of the page.';
    return 'Arham is a full-stack developer with 4+ years of experience: React, TypeScript, Ruby on Rails, GraphQL and Node.js, with AI features in production. The page above has the details, or email arhamj951@gmail.com.';
  };

  const ask = async () => {
    if (offline) throw new Error('offline');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(WORKER_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }), signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (!data.reply) throw new Error('empty');
      return data.reply.replace(/\[\[CONTRACT\|[^\]]*\]\]/g, '').trim();
    } finally { clearTimeout(timer); }
  };

  async function send(text) {
    text = text.trim().slice(0, 600);
    if (!text || busy) return;
    busy = true;
    chips.replaceChildren();
    bubble('user', text);
    history.push({ role: 'user', content: text });
    input.value = '';
    const typing = bubble('bot', '…');
    let reply;
    try { reply = await ask(); }
    catch {
      if (!offline) { offline = true; typing.before(bubble('info', 'The AI is unavailable right now. These are short prepared answers.')); }
      reply = scripted(text);
    }
    typing.remove();
    bubble('bot', reply);
    history.push({ role: 'assistant', content: reply });
    busy = false;
    input.focus();
  }

  const open = () => {
    panel.hidden = false;
    launch.setAttribute('aria-expanded', 'true');
    if (!started) {
      started = true;
      bubble('bot', "Ask what Arham has built, which tools he uses, or how to reach him.");
      showChips(STARTERS);
    }
    input.focus();
  };
  const close = () => { panel.hidden = true; launch.setAttribute('aria-expanded', 'false'); launch.focus(); };
  launch.addEventListener('click', () => (panel.hidden ? open() : close()));
  closeBtn.addEventListener('click', close);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
})();
