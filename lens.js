/* Bends what is behind the floating glass near its edge, the way a curved piece of glass does.
   Only Chromium browsers can run an SVG filter on a backdrop. Safari accepts the CSS but draws nothing, so check the engine, not the syntax. */
(() => {
  const chromium = navigator.userAgentData?.brands.some((b) => b.brand === 'Chromium');
  if (!chromium || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  const NS = 'http://www.w3.org/2000/svg', BEND = 46, BEVEL = 18;
  const make = (tag, attrs, ...kids) => { const n = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); n.append(...kids); return n; };
  const svg = make('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' });
  document.body.append(svg);

  // Red and green say how far to shift each pixel across and down; mid-grey means no shift
  const mapFor = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d'), image = ctx.createImageData(w, h), r = h / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = x + 0.5, py = y + 0.5;
      const dx = px - Math.min(Math.max(px, r), w - r), dy = py - r;
      const away = Math.hypot(dx, dy) || 1;
      const depth = Math.max(0, r - away), slope = Math.max(0, 1 - depth / Math.min(BEVEL, r)) ** 2;
      const i = (y * w + x) * 4;
      image.data[i] = 128 - (dx / away) * slope * 127;
      image.data[i + 1] = 128 - (dy / away) * slope * 127;
      image.data[i + 2] = 128; image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL();
  };
  const fit = (el, id) => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (!w || !h || el.dataset.lens === `${w}x${h}`) return;
    el.dataset.lens = `${w}x${h}`;
    document.getElementById(id)?.remove();
    svg.append(make('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' },
      make('feImage', { href: mapFor(w, h), x: 0, y: 0, width: w, height: h, result: 'map' }),
      make('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: BEND, xChannelSelector: 'R', yChannelSelector: 'G' })));
    el.style.setProperty('--lens', `url(#${id})`);
    el.style.setProperty('--frost', '5px');
  };
  document.querySelectorAll('.bar, .ask-launch').forEach((el, i) => new ResizeObserver(() => fit(el, `lens${i}`)).observe(el));
})();
