document.getElementById('year').textContent = new Date().getFullYear();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Mobile menu ---------- */
const menuToggle = document.getElementById('menuToggle');
const mobilePanel = document.getElementById('mobilePanel');
if (menuToggle && mobilePanel) {
  const setOpen = (open) => {
    mobilePanel.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  };
  menuToggle.addEventListener('click', () => setOpen(!mobilePanel.classList.contains('open')));
  mobilePanel.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
}

/* ---------- Hero: light that follows the cursor ---------- */
const hero = document.getElementById('hero');
if (hero && !reduceMotion) {
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--mx', `${e.clientX - r.left}px`);
    hero.style.setProperty('--my', `${e.clientY - r.top}px`);
    hero.classList.add('lit');
  });
  hero.addEventListener('pointerleave', () => hero.classList.remove('lit'));
}

/* ---------- Hero: cut the headline yourself ---------- */
const cut = document.querySelector('.cut');
if (hero && cut) {
  const partA = cut.querySelector('.cut-a');
  const partB = cut.querySelector('.cut-b');
  const lineSvg = cut.querySelector('.cut-line');
  const line = lineSvg.querySelector('line');
  const trail = cut.querySelector('.cut-trail');
  const trailLine = trail.querySelector('line');
  const hint = document.querySelector('.cut-hint');
  let start = null;
  let slideTimer = null;

  const local = (e) => {
    const r = cut.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };

  // Keep the part of a polygon on one side of the line (Sutherland–Hodgman, one edge).
  const clipHalf = (poly, p, d, sign) => {
    const side = (pt) => sign * (d.x * (pt.y - p.y) - d.y * (pt.x - p.x));
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const cur = poly[i];
      const nxt = poly[(i + 1) % poly.length];
      const sc = side(cur);
      const sn = side(nxt);
      if (sc >= 0) out.push(cur);
      if ((sc >= 0) !== (sn >= 0)) {
        const t = sc / (sc - sn);
        out.push({ x: cur.x + (nxt.x - cur.x) * t, y: cur.y + (nxt.y - cur.y) * t });
      }
    }
    return out;
  };
  const toClip = (poly) => `polygon(${poly.map((pt) => `${pt.x.toFixed(1)}px ${pt.y.toFixed(1)}px`).join(', ')})`;

  const doCut = (p, q, w, h) => {
    const d = { x: q.x - p.x, y: q.y - p.y };
    const len = Math.hypot(d.x, d.y);
    if (len < 60) return;
    const m = 60;
    const rect = [{ x: -m, y: -m }, { x: w + m, y: -m }, { x: w + m, y: h + m }, { x: -m, y: h + m }];
    const polyA = clipHalf(rect, p, d, -1);
    const polyB = clipHalf(rect, p, d, 1);
    if (polyA.length < 3 || polyB.length < 3) return;

    const u = { x: d.x / len, y: d.y / len };
    const k = (w + h) * 2;
    line.setAttribute('x1', (((p.x - u.x * k) / w) * 100).toFixed(2));
    line.setAttribute('y1', (((p.y - u.y * k) / h) * 100).toFixed(2));
    line.setAttribute('x2', (((p.x + u.x * k) / w) * 100).toFixed(2));
    line.setAttribute('y2', (((p.y + u.y * k) / h) * 100).toFixed(2));

    clearTimeout(slideTimer);
    partB.style.animation = 'none';
    partB.style.transition = 'none';
    partB.style.transform = 'translate(0, 0)';
    partA.style.clipPath = toClip(polyA);
    partB.style.clipPath = toClip(polyB);

    lineSvg.style.animation = 'none';
    line.style.animation = 'none';
    void lineSvg.getBoundingClientRect();
    const wipe = d.x >= 0 ? 'draw' : 'draw-rev';
    lineSvg.style.animation = reduceMotion ? 'none' : `${wipe} 0.3s cubic-bezier(.6,0,.2,1) both`;
    line.style.animation = reduceMotion ? 'none' : 'cool 1.4s ease 0.45s both';

    const shift = w < 500 ? 12 : 20;
    slideTimer = setTimeout(() => {
      partB.style.transition = reduceMotion ? 'none' : 'transform 0.45s cubic-bezier(.2,.7,.2,1)';
      partB.style.transform = `translate(${(u.x * shift).toFixed(1)}px, ${(u.y * shift).toFixed(1)}px)`;
    }, reduceMotion ? 0 : 260);

    if (hint) hint.classList.add('used');
  };

  const endDrag = (e) => {
    if (!start) return;
    trail.classList.remove('on');
    const end = local(e);
    doCut(start, end, end.w, end.h);
    start = null;
  };

  hero.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('a, button, .hero-sub')) return;
    start = local(e);
    trailLine.setAttribute('x1', start.x);
    trailLine.setAttribute('y1', start.y);
    trailLine.setAttribute('x2', start.x);
    trailLine.setAttribute('y2', start.y);
    trail.classList.add('on');
    hero.setPointerCapture(e.pointerId);
  });
  hero.addEventListener('pointermove', (e) => {
    if (!start) return;
    const pt = local(e);
    trailLine.setAttribute('x2', pt.x);
    trailLine.setAttribute('y2', pt.y);
  });
  hero.addEventListener('pointerup', endDrag);
  hero.addEventListener('pointercancel', () => { start = null; trail.classList.remove('on'); });
}

/* ---------- Contracts: quest log ---------- */
const log = document.getElementById('log');
if (log) {
  const items = [...log.querySelectorAll('.contract')];
  const list = document.createElement('div');
  list.className = 'log-list';
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', 'Contracts');
  list.setAttribute('aria-orientation', 'vertical');

  const tabs = items.map((art) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'log-tab';
    btn.id = `tab-${art.id}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', art.id);
    const name = document.createElement('span');
    name.className = 'log-name';
    name.textContent = art.querySelector('.contract-client').textContent;
    const status = document.createElement('span');
    status.className = 'log-status';
    status.textContent = art.querySelector('.status').textContent.trim();
    btn.append(name, status);
    art.setAttribute('role', 'tabpanel');
    art.setAttribute('aria-labelledby', btn.id);
    list.appendChild(btn);
    return btn;
  });
  log.prepend(list);
  log.classList.add('is-tabs');

  const select = (index, focus) => {
    items.forEach((art, i) => {
      const on = i === index;
      art.classList.toggle('active', on);
      tabs[i].classList.toggle('active', on);
      tabs[i].setAttribute('aria-selected', String(on));
      tabs[i].tabIndex = on ? 0 : -1;
    });
    if (focus) tabs[index].focus();
  };

  tabs.forEach((btn, i) => {
    btn.addEventListener('click', () => select(i));
    btn.addEventListener('keydown', (e) => {
      const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
      if (e.key in keys) {
        e.preventDefault();
        select((i + keys[e.key] + tabs.length) % tabs.length, true);
      } else if (e.key === 'Home') { e.preventDefault(); select(0, true); }
      else if (e.key === 'End') { e.preventDefault(); select(tabs.length - 1, true); }
    });
  });

  const fromHash = () => {
    const i = items.findIndex((art) => `#${art.id}` === location.hash);
    if (i >= 0) {
      select(i);
      if (matchMedia('(min-width: 901px)').matches) log.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    return i >= 0;
  };
  if (!fromHash()) select(0);
  window.addEventListener('hashchange', fromHash);
}

/* ---------- Headings: macOS Dock magnification ---------- */
(() => {
  if (reduceMotion || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  // Split an element's text into word-wrapped letter spans; returns the letters.
  const split = (el) => {
    const text = el.textContent;
    const frag = document.createDocumentFragment();
    text.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
      const word = document.createElement('span');
      word.className = 'dock-word';
      [...part].forEach((ch) => {
        const l = document.createElement('span');
        l.className = 'dock-l';
        l.textContent = ch;
        word.appendChild(l);
      });
      frag.appendChild(word);
    });
    el.replaceChildren(frag);
    return [...el.querySelectorAll('.dock-l')];
  };

  // hoverEl: listens for the mouse. base: element the letters are measured against.
  // groups[0] is measured; every group gets the same transforms (for the stacked hero copies).
  const attach = (hoverEl, base, groups, { max = 0.42, range = 130, isPaused = () => false } = {}) => {
    const letters = groups[0];
    let frame = 0;
    let geo = null;
    const reset = () => groups.forEach((g) => g.forEach((l) => { l.style.transform = ''; l.classList.remove('hot'); }));

    const measure = () => {
      reset();
      const b = base.getBoundingClientRect();
      geo = letters.map((l) => {
        const r = l.getBoundingClientRect();
        return { x: r.left - b.left + r.width / 2, top: Math.round(r.top - b.top), w: r.width, h: r.height };
      });
    };

    const update = (mx, my) => {
      if (!geo) measure();
      const b = base.getBoundingClientRect();
      const x = mx - b.left;
      const y = my - b.top;
      const lines = new Map();
      geo.forEach((g, i) => { if (!lines.has(g.top)) lines.set(g.top, []); lines.get(g.top).push(i); });
      lines.forEach((idx, top) => {
        const lineH = geo[idx[0]].h;
        const near = y > top - lineH * 0.35 && y < top + lineH * 1.35;
        const scale = idx.map((i) => {
          if (!near) return 1;
          const t = Math.max(0, 1 - Math.abs(geo[i].x - x) / range);
          return 1 + max * (t * t * (3 - 2 * t)); // smoothstep falloff, like the Dock
        });
        // the letter nearest the cursor keeps its centre; the rest re-lay out outward at their new widths
        let a = 0;
        idx.forEach((i, k) => { if (Math.abs(geo[i].x - x) < Math.abs(geo[idx[a]].x - x)) a = k; });
        const c = idx.map((i) => geo[i].x);
        const w = idx.map((i) => geo[i].w);
        const nc = c.slice();
        for (let k = a + 1; k < idx.length; k++) {
          const gap = (c[k] - w[k] / 2) - (c[k - 1] + w[k - 1] / 2);
          nc[k] = nc[k - 1] + (w[k - 1] * scale[k - 1]) / 2 + gap + (w[k] * scale[k]) / 2;
        }
        for (let k = a - 1; k >= 0; k--) {
          const gap = (c[k + 1] - w[k + 1] / 2) - (c[k] + w[k] / 2);
          nc[k] = nc[k + 1] - (w[k + 1] * scale[k + 1]) / 2 - gap - (w[k] * scale[k]) / 2;
        }
        idx.forEach((i, k) => {
          const shift = nc[k] - c[k];
          const lift = (scale[k] - 1) * 0.32;
          const tf = (scale[k] === 1 && Math.abs(shift) < 0.1) ? '' : `translate(${shift.toFixed(1)}px, ${(-lift).toFixed(3)}em) scale(${scale[k].toFixed(3)})`;
          const hot = scale[k] > 1 + max * 0.7;
          groups.forEach((g) => { g[i].style.transform = tf; g[i].classList.toggle('hot', hot); });
        });
      });
    };

    hoverEl.addEventListener('mouseenter', () => { geo = null; hoverEl.classList.add('docking'); });
    hoverEl.addEventListener('mousemove', (e) => {
      cancelAnimationFrame(frame);
      if (isPaused()) { reset(); return; }
      frame = requestAnimationFrame(() => update(e.clientX, e.clientY));
    });
    hoverEl.addEventListener('mouseleave', () => {
      cancelAnimationFrame(frame);
      hoverEl.classList.remove('docking');
      reset();
    });
    window.addEventListener('resize', () => { geo = null; });
    return { reset };
  };

  // Section headings
  document.querySelectorAll('.section-title, .contact-title, .contract-client').forEach((h) => {
    h.setAttribute('aria-label', h.textContent.trim());
    const inner = document.createElement('span');
    inner.className = 'dock';
    inner.setAttribute('aria-hidden', 'true');
    inner.textContent = h.textContent;
    h.replaceChildren(inner);
    attach(h, inner, [split(inner)]);
  });

  // Hero headline: both cut halves magnify in sync; paused while a cut is being dragged
  const cutEl = document.querySelector('.cut');
  if (cutEl) {
    const a = cutEl.querySelector('.cut-a');
    const b = cutEl.querySelector('.cut-b');
    const la = split(a);
    const lb = split(b);
    let dragging = false;
    const size = parseFloat(getComputedStyle(a).fontSize) || 80;
    const dock = attach(cutEl, a, [la, lb], { max: 0.28, range: size * 1.7, isPaused: () => dragging });
    const heroEl = document.getElementById('hero');
    heroEl.addEventListener('pointerdown', () => { dragging = true; dock.reset(); });
    window.addEventListener('pointerup', () => { dragging = false; });
  }
})();
