/* ZEYOV Studio Pro (new page, separate from studio.js) — design editor for print-on-demand tees.
   Customer designs front/back, picks tee, print type and size quantities; everything is added to the
   Shopify cart with full print details (files, sizes in inches, placement) on each order line. */
(() => {
  'use strict';
  const root = document.querySelector('[data-zs]');
  if (!root) return;
  const CFG = JSON.parse(root.querySelector('[data-zs-config]').textContent);
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (c) => (window.ZeyovTheme && window.ZeyovTheme.money) ? window.ZeyovTheme.money(c) : '₹' + Math.round(c / 100).toLocaleString('en-IN');
  const toast = (m) => { const t = document.getElementById('Toast'); if (!t) return; t.textContent = m; t.classList.add('is-on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('is-on'), 2600); };
  const uid = () => Math.random().toString(36).slice(2, 9);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const slug = (s) => s.toLowerCase().replace(/\s+/g, '-');

  /* ---------- constants ---------- */
  const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const SWATCH = CFG.swatches;
  const PALETTE = ['#111111', '#FFFFFF', '#C0392B', '#E67E22', '#F1C40F', '#27AE60', '#1F4FBF', '#7D3CBF', '#8E8E8E', '#C9973F'];
  const FONTS = ['Archivo Black', 'Anton', 'Bebas Neue', 'Oswald', 'Poppins', 'Montserrat', 'Playfair Display', 'Pacifico', 'Permanent Marker', 'Graduate', 'Shrikhand', 'Black Ops One', 'UnifrakturMaguntia', 'Bungee', 'Lobster', 'Caveat'];
  const STYLES = {
    Classic: { font: 'Archivo Black', fill: '#111111', outline: null, outlineOnly: false, curve: 0, spacing: 0 },
    Varsity: { font: 'Graduate', fill: '#C0392B', outline: '#FFFFFF', outlineOnly: false, curve: 35, spacing: 2 },
    Retro: { font: 'Shrikhand', fill: '#E67E22', outline: '#111111', outlineOnly: false, curve: 20, spacing: 0 },
    Street: { font: 'Permanent Marker', fill: '#111111', outline: null, outlineOnly: false, curve: 0, spacing: 1 },
    Gothic: { font: 'UnifrakturMaguntia', fill: '#111111', outline: null, outlineOnly: false, curve: 0, spacing: 0 },
    Badge: { font: 'Black Ops One', fill: '#C9973F', outline: '#111111', outlineOnly: false, curve: 0, spacing: 3 },
    Hollow: { font: 'Anton', fill: '#111111', outline: '#111111', outlineOnly: true, curve: 0, spacing: 2 }
  };
  // Print areas on the 800 x 1000 mockup (px) and their size in inches (size M).
  // pixels per inch on the 800x1000 stage, measured from the real tee photos (body width vs real chest of size M)
  const PPI_FIT = { oversized: 26.7, regular: 27.7 };
  const ppi = () => PPI_FIT[(CFG.bases.find((b) => b.key === st.base) || {}).fit] || 23;
  // print area sized like the reference: ~88% of the torso width, from below the collar to near the hem
  const AREA = {
    // print zone: up to ~17.5 x 25 in (front) and ~17.5 x 25.5 in (back); above A2 is priced on confirmation
    oversized: { front: { x: 166, y: 236, w: 468, h: 668 }, back: { x: 166, y: 188, w: 468, h: 681 } },
    regular: { front: { x: 166, y: 236, w: 468, h: 668 }, back: { x: 166, y: 188, w: 468, h: 681 } }
  };
  // print-size presets per side; box = largest W x H (in) the design is fitted into (either orientation)
  const PRESETS_SIDE = {
    front: [
      ['Left chest', { box: [3, 3], dx: 4.2, top: 1.6 }], ['Centre chest', { box: [8.2, 8.2], top: 1.5 }],
      ['A6', { box: [4.1, 5.8], top: 1.5 }], ['A5', { box: [5.8, 8.2], top: 1.5 }], ['A4', { box: [8.2, 11.6], top: 1.5 }],
      ['Full front · A3', { box: [11.6, 16.4], top: 1.0 }], ['Max · A2', { box: [16.4, 23.3], top: 0.3 }], ['Larger than A2', { box: [99, 99], top: 0 }]
    ],
    back: [
      ['Below collar', { box: [2.5, 2.5], top: 0.5 }], ['Upper back', { box: [11.6, 8.2], top: 1.2 }],
      ['A6', { box: [4.1, 5.8], top: 1.2 }], ['A5', { box: [5.8, 8.2], top: 1.2 }], ['A4', { box: [8.2, 11.6], top: 1.2 }],
      ['Full back · A3', { box: [11.6, 16.4], top: 1.0 }], ['Max · A2', { box: [16.4, 23.3], top: 0.3 }], ['Larger than A2', { box: [99, 99], top: 0 }]
    ]
  };
  const presetsFor = (side) => PRESETS_SIDE[side] || PRESETS_SIDE.front;
  const PRESETS = PRESETS_SIDE.front.concat(PRESETS_SIDE.back.filter((x) => !PRESETS_SIDE.front.find((y) => y[0] === x[0])));
  const A2_MAX = [99, 99]; // no fixed cap: the print area is the limit; prints above A2 are priced on confirmation
  const PAPER = [['Logo', 3.2, 3.2], ['A6', 4.15, 5.85], ['A5', 5.85, 8.3], ['A4', 8.3, 11.7], ['A3', 11.7, 16.5], ['A2', 16.5, 23.4]];
  const paperOf = (w, h) => {
    const lo = Math.min(w, h); const hi = Math.max(w, h);
    if (hi <= 4.5 + 0.01 && w * h <= 10.5) return PAPER[0];
    return PAPER.find(([, a, c]) => lo <= a + 0.01 && hi <= c + 0.01) || ['XL', 99, 99];
  };
  const presetPrice = (n) => {
    const p = (PRESETS.find((x) => x[0] === n) || [])[1]; if (!p) return '';
    const t = paperOf(p.box[0], p.box[1]);
    if (t[0] === 'XL') return 'on request';
    return (CFG.print_prices || {})[t[0] + ' DTF'];
  };

  /* ---------- state ---------- */
  const st = {
    base: CFG.bases[0].key, color: CFG.bases[0].colors[0], side: 'front',
    layers: [], sel: null, assets: {},
    print: { front: 'DTF', back: 'DTF' }, files: {}, qty: { XS: 0, S: 0, M: 1, L: 0, XL: 0, XXL: 0 }, label: false, showArea: true
  };
  const hist = { past: [], future: [] };
  const snap = () => JSON.stringify({ layers: st.layers, print: st.print });
  function commit() { hist.past.push(snap()); if (hist.past.length > 60) hist.past.shift(); hist.future = []; syncUndo(); }
  function restore(s) { const o = JSON.parse(s); st.layers = o.layers; st.print = o.print; if (!st.layers.find((l) => l.id === st.sel)) st.sel = null; renderAll(); }
  function undo() { if (!hist.past.length) return; hist.future.push(snap()); restore(hist.past.pop()); syncUndo(); }
  function redo() { if (!hist.future.length) return; hist.past.push(snap()); restore(hist.future.pop()); syncUndo(); }
  function syncUndo() { $('[data-undo]').disabled = !hist.past.length; $('[data-redo]').disabled = !hist.future.length; }

  const base = () => CFG.bases.find((b) => b.key === st.base);
  const area = (side = st.side) => AREA[base().fit][side];
  const areaIn = (side = st.side) => ({ w: area(side).w / ppi(), h: area(side).h / ppi() });
  const sel = () => st.layers.find((l) => l.id === st.sel);
  const sideLayers = (side = st.side) => st.layers.filter((l) => l.side === side);
  const PHOTOS = CFG.photos || {};
  const teePhoto = (handle, color, side) => { const o = PHOTOS[`${handle}|${color}`]; return (o && o[side]) || `${CFG.assetBase}st-${handle}-${slug(color)}-${side}.webp`; };
  const mockSrc = (side = st.side) => teePhoto(base().handle, st.color, side);
  // admin fine-tuning for uploaded photos: zoom % and move x/y % so the tee lines up with the print area
  const photoFit = (handle, color) => { const o = PHOTOS[`${handle}|${color}`]; return o ? { z: (o.z || 100) / 100, x: o.x || 0, y: o.y || 0 } : { z: 1, x: 0, y: 0 }; };
  const fitCSS = (handle, color) => { const f = photoFit(handle, color); return f.z === 1 && !f.x && !f.y ? '' : `translate(${f.x}%, ${f.y}%) scale(${f.z})`; };

  /* ---------- text rendering (canvas) ---------- */
  const fontReady = {};
  async function ensureFont(f, bold, italic) {
    const key = f + bold + italic; if (fontReady[key]) return;
    try { await document.fonts.load(`${italic ? 'italic ' : ''}${bold ? '700 ' : '400 '}64px "${f}"`); } catch (e) { /* fallback font */ }
    fontReady[key] = true;
  }
  function caseText(l) {
    const t = l.text || ' ';
    if (l.textCase === 'upper') return t.toUpperCase();
    if (l.textCase === 'lower') return t.toLowerCase();
    if (l.textCase === 'title') return t.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
    return t;
  }
  // Renders a text layer at `ppi` pixels per inch, returns {canvas, aspect}
  function renderText(l, ppi) {
    const size = 1.2 * ppi; // base font size: 1.2 in cap height approx
    const font = `${l.italic ? 'italic ' : ''}${l.bold ? '700 ' : '400 '}${size}px "${l.font}", sans-serif`;
    const lines = caseText(l).split('\n');
    const m = document.createElement('canvas').getContext('2d');
    m.font = font; if ('letterSpacing' in m) m.letterSpacing = `${l.spacing * size / 20}px`;
    const lw = lines.map((s) => m.measureText(s).width + Math.max(0, s.length - 1) * ('letterSpacing' in m ? 0 : l.spacing * size / 20));
    const lineH = size * 1.15;
    const pad = size * 0.25 + (l.outline ? size * 0.08 : 0);
    let W = Math.max(...lw) + pad * 2; let H = lineH * lines.length + pad * 2;
    const curve = l.curve || 0; // -100..100
    let R = 0;
    if (curve && lines.length === 1) { R = (W * 100) / (Math.abs(curve) * Math.PI / 1.2); H += Math.min(W, W * W / (8 * R)) + size * 0.2; }
    const c = document.createElement('canvas'); c.width = Math.ceil(W); c.height = Math.ceil(H);
    const g = c.getContext('2d'); g.font = font; g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = `${l.spacing * size / 20}px`;
    let fill = l.fill;
    if (l.gradient) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, l.fill); gr.addColorStop(1, l.fill2 || '#C9973F'); fill = gr; }
    g.fillStyle = fill; g.lineJoin = 'round'; g.strokeStyle = l.outline || l.fill; g.lineWidth = size * (l.outlineOnly ? 0.06 : 0.12);
    const drawRun = (s, x, y) => { if (l.outline || l.outlineOnly) g.strokeText(s, x, y); if (!l.outlineOnly) g.fillText(s, x, y); };
    if (R) {
      const s = lines[0]; const chars = [...s];
      const widths = chars.map((ch) => g.measureText(ch).width + ('letterSpacing' in g ? 0 : l.spacing * size / 20));
      const total = widths.reduce((a, b) => a + b, 0);
      const dir = curve > 0 ? 1 : -1;
      const cx = W / 2; const cy = dir > 0 ? R + pad + size * 0.6 : H - R - pad - size * 0.6;
      let ang = -total / 2 / R;
      g.textAlign = 'center';
      chars.forEach((ch, i) => {
        const a = ang + widths[i] / 2 / R;
        g.save(); g.translate(cx + Math.sin(a) * R, cy - dir * Math.cos(a) * R); g.rotate(dir * a); drawRun(ch, 0, 0); g.restore();
        ang += widths[i] / R;
      });
    } else {
      g.textAlign = l.align || 'center';
      const x = l.align === 'left' ? pad : l.align === 'right' ? W - pad : W / 2;
      lines.forEach((s, i) => drawRun(s, x, pad + lineH * (i + 0.5)));
    }
    return { canvas: trim(c), aspect: 0 };
  }
  function trim(c) {
    const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width; let y0 = c.height; let x1 = 0; let y1 = 0;
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) return c;
    const p = 4; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(c.width, x1 + p); y1 = Math.min(c.height, y1 + p);
    const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0; o.getContext('2d').drawImage(c, -x0, -y0); return o;
  }
  async function refreshText(l) {
    await ensureFont(l.font, l.bold, l.italic);
    const { canvas } = renderText(l, 60);
    l.aspect = canvas.height / canvas.width;
    st.assets[l.id] = canvas.toDataURL('image/png');
  }

  /* ---------- canvas view ---------- */
  const stage = $('[data-stage]'); const mock = $('[data-mock]'); const areaEl = $('[data-area]'); const layersEl = $('[data-layers]');
  function scale() { return stage.clientWidth / 800; }
  function placeArea() {
    const a = area(); const s = scale();
    Object.assign(areaEl.style, { left: a.x * s + 'px', top: a.y * s + 'px', width: a.w * s + 'px', height: a.h * s + 'px' });
    areaEl.hidden = !st.showArea;
  }
  function layerBox(l) {
    const a = area(l.side); const s = scale();
    const w = l.w * ppi() * s; const h = w * (l.aspect || 1);
    return { cx: (a.x + l.x * ppi()) * s, cy: (a.y + l.y * ppi()) * s, w, h };
  }
  function keepInside(l) {
    const ai = areaIn(l.side); const b = inkBox(l);
    if (b.w > ai.w + 0.01 || b.h > ai.h + 0.01) { l.w = clampW(l, l.w); }
    const c = inkBox(l);
    if (c.x0 < 0) l.x -= c.x0; else if (c.x1 > ai.w) l.x -= c.x1 - ai.w;
    if (c.y0 < 0) l.y -= c.y0; else if (c.y1 > ai.h) l.y -= c.y1 - ai.h;
  }
  function renderStage() {
    st.layers.forEach(keepInside);
    mock.src = mockSrc(); mock.style.transform = fitCSS(base().handle, st.color);
    placeArea();
    layersEl.innerHTML = sideLayers().map((l) => {
      const b = layerBox(l);
      const src = l.type === 'image' ? st.assets[l.src] : st.assets[l.id];
      return `<div class="zs-layer ${l.id === st.sel ? 'is-sel' : ''}" data-layer="${l.id}" style="left:${b.cx}px;top:${b.cy}px;width:${b.w}px;height:${b.h}px;transform:translate(-50%,-50%) rotate(${l.rot}deg)">
        <img src="${src || ''}" alt="" draggable="false" style="transform:scaleX(${l.flip ? -1 : 1})">
        ${l.id === st.sel ? '<i class="zs-h nw" data-h="nw"></i><i class="zs-h ne" data-h="ne"></i><i class="zs-h sw" data-h="sw"></i><i class="zs-h se" data-h="se"></i><i class="zs-rot" data-h="rot"></i><button type="button" class="zs-del" data-del>✕ Delete</button>' : ''}
      </div>`;
    }).join('');
    $$('[data-side]').forEach((b) => {
      const n = sideLayers(b.dataset.side).length;
      b.classList.toggle('is-active', b.dataset.side === st.side); b.setAttribute('aria-selected', b.dataset.side === st.side);
      b.querySelector('i').textContent = n || ''; b.querySelector('i').hidden = !n;
    });
    renderThumbs();
    proStage();
  }
  function renderThumbs() {
    $$('[data-thumb-side]').forEach((t) => {
      const side = t.dataset.thumbSide;
      t.classList.toggle('is-active', side === st.side);
      t.querySelector('img').src = mockSrc(side); t.querySelector('img').style.transform = fitCSS(base().handle, st.color);
      t.querySelector('.zs-thumb__layers').innerHTML = sideLayers(side).map((l) => {
        const a = AREA[base().fit][side];
        const w = (l.w * ppi()) / 8; const h = w * (l.aspect || 1);
        return `<img src="${(l.type === 'image' ? st.assets[l.src] : st.assets[l.id]) || ''}" alt="" style="left:${(a.x + l.x * ppi()) / 8}%;top:${(a.y + l.y * ppi()) / 10}%;width:${w}%;transform:translate(-50%,-50%) rotate(${l.rot}deg) scaleX(${l.flip ? -1 : 1})">`;
      }).join('');
      void 0;
    });
  }

  /* ---------- pointer: move / resize / rotate ---------- */
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    const del = e.target.closest('[data-del]'); if (del) { removeLayer(st.sel); return; }
    const el = e.target.closest('[data-layer]');
    if (!el) { if (st.sel) { st.sel = null; renderAll(); } return; }
    const l = st.layers.find((x) => x.id === el.dataset.layer); if (!l) return;
    if (st.sel !== l.id) { st.sel = l.id; renderAll(); }
    const h = e.target.dataset.h || 'move';
    const r = stage.getBoundingClientRect(); const b = layerBox(l);
    drag = { l, h, sx: e.clientX, sy: e.clientY, x: l.x, y: l.y, w: l.w, rot: l.rot, cx: r.left + b.cx, cy: r.top + b.cy, d0: Math.hypot(e.clientX - (r.left + b.cx), e.clientY - (r.top + b.cy)), moved: false };
    stage.setPointerCapture(e.pointerId); e.preventDefault();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const { l } = drag; const s = scale(); const ai = areaIn(l.side);
    if (!drag.moved) { commit(); drag.moved = true; }
    if (drag.h === 'move') {
      l.x = clamp(drag.x + (e.clientX - drag.sx) / s / ppi(), 0, ai.w);
      l.y = clamp(drag.y + (e.clientY - drag.sy) / s / ppi(), 0, ai.h);
      // snap to centre line
      if (Math.abs(l.x - ai.w / 2) < 0.25) l.x = ai.w / 2;
    } else if (drag.h === 'rot') {
      let a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx) * 180 / Math.PI + 90;
      a = Math.round(a); if (Math.abs(a % 90) < 4) a = Math.round(a / 90) * 90; l.rot = ((a % 360) + 360) % 360; if (l.rot > 180) l.rot -= 360;
      l.w = clampW(l, l.w);
    } else {
      const d = Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy);
      l.w = clampW(l, drag.w * d / Math.max(10, drag.d0));
    }
    renderStage(); syncAdjust(true);
  });
  const endDrag = () => { if (drag) { drag = null; renderQuote(); } };
  stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', () => renderStage());
  const inkShare = (l) => { const k = l.type === 'image' && l.ink ? l.ink : { u0: 0, v0: 0, u1: 1, v1: 1 }; return [Math.max(0.02, k.u1 - k.u0), Math.max(0.02, k.v1 - k.v0)]; };
  function maxWOf(l) {
    const ai = areaIn(l.side); const a = l.aspect || 1; const r = (l.rot || 0) * Math.PI / 180;
    const c = Math.abs(Math.cos(r)); const sn = Math.abs(Math.sin(r)); const [iu, iv] = inkShare(l);
    const f1 = c * iu + a * iv * sn; const f2 = sn * iu + a * iv * c; // printed (ink) bbox width/height per inch of layer width
    const capA2 = Math.min(A2_MAX[0] / Math.min(f1, f2), A2_MAX[1] / Math.max(f1, f2));
    return Math.max(0.8, Math.min(capA2, ai.w / f1, ai.h / f2));
  }
  function clampW(l, w) { return clamp(w, 0.8, maxWOf(l)); }

  /* ---------- layers ---------- */
  async function addText() {
    commit();
    const ai = areaIn();
    const l = { id: uid(), type: 'text', side: st.side, text: 'YOUR TEXT', font: 'Archivo Black', bold: false, italic: false, align: 'center', textCase: 'as', fill: '#111111', fill2: '#C9973F', gradient: false, outline: null, outlineOnly: false, curve: 0, spacing: 0, x: ai.w / 2, y: Math.min(3, ai.h / 4), w: Math.min(10, ai.w * 0.7), rot: 0, flip: false };
    if (/black|navy|royal|green|red/i.test(st.color)) l.fill = '#FFFFFF';
    await refreshText(l); st.layers.push(l); st.sel = l.id; renderAll();
    if (window.matchMedia('(min-width: 990px)').matches) { const ta = $('[data-adj-text]'); if (ta) { ta.focus({ preventScroll: true }); ta.select(); } }
    else stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function addImage(file) {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) { toast('File is over 25 MB. Please use a smaller file.'); return; }
    if (!/image\/(png|jpe?g|webp|svg\+xml)/.test(file.type)) { toast('Please upload PNG, JPG, WEBP or SVG.'); return; }
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        commit();
        const key = 'a' + uid(); st.assets[key] = rd.result; st.files[key] = file; const ink = /svg/.test(file.type) ? null : inkFrom(img);
        const ai = areaIn(); const aspect = (img.naturalHeight || 1) / (img.naturalWidth || 1);
        const l = { id: uid(), type: 'image', side: st.side, src: key, name: file.name, svg: /svg/.test(file.type), natW: img.naturalWidth, natH: img.naturalHeight, aspect, ink, x: ai.w / 2, y: 0, w: 8.3, rot: 0, flip: false };
        l.w = clampW(l, 8.3); l.y = Math.min(ai.h / 2, l.w * aspect / 2 + 1);
        st.layers.push(l); st.sel = l.id; renderAll();
        if (!window.matchMedia('(min-width: 990px)').matches) stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const dpi = img.naturalWidth / l.w;
        if (img.naturalWidth && dpi < 150 && file.type !== 'image/svg+xml') toast(`Low resolution for this size (${Math.round(dpi)} DPI). Use a bigger image for a sharp print.`);
      };
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  }
  function removeLayer(id) { commit(); st.layers = st.layers.filter((l) => l.id !== id); if (st.sel === id) st.sel = null; renderAll(); }
  function moveLayer(id, dir) {
    commit(); const i = st.layers.findIndex((l) => l.id === id); const j = i + dir;
    if (j < 0 || j >= st.layers.length) return; [st.layers[i], st.layers[j]] = [st.layers[j], st.layers[i]]; renderAll();
  }
  function renderLayerList() {
    const list = sideLayers();
    $('[data-layer-list]').innerHTML = list.length ? list.slice().reverse().map((l) => {
      const src = l.type === 'image' ? st.assets[l.src] : st.assets[l.id];
      const label = l.type === 'image' ? esc(l.name || 'Image') : '“' + esc((l.text || '').slice(0, 24)) + '”';
      return `<div class="zs-li ${l.id === st.sel ? 'is-sel' : ''}" data-pick="${l.id}"><span class="zs-li__img"><img src="${src || ''}" alt=""></span><span class="zs-li__t"><b>${label}</b><small>${fmt(inkBox(l).w)} × ${fmt(inkBox(l).h)} in printed</small></span>
        <button type="button" data-up="${l.id}" aria-label="Bring forward">▲</button><button type="button" data-down="${l.id}" aria-label="Send back">▼</button><button type="button" data-rm="${l.id}" aria-label="Delete">✕</button></div>`;
    }).join('') : '';
    $('[data-side-label]').textContent = st.side === 'front' ? 'Front' : 'Back';
  }

  /* ---------- adjust panel ---------- */
  const adj = $('[data-adjust]');
  function swatches(name, cur, extra = '') {
    return `<div class="zs-sw">${extra}${PALETTE.map((c) => `<button type="button" class="${(cur || '').toLowerCase() === c.toLowerCase() ? 'is-on' : ''}" data-${name}="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}<label class="zs-sw__pick" title="Custom colour"><input type="color" data-${name}-pick value="${/^#/.test(cur || '') ? cur : '#111111'}"></label></div>`;
  }
  function renderAdjust() {
    const l = sel();
    adj.hidden = !l;
    if (!l) return;
    const ai = areaIn(l.side);
    const maxW = maxWOf(l);
    let html = `<div class="zs-card__head"><span class="zs-num">3</span><h2>Adjust <em>${l.type === 'text' ? '“' + esc((l.text || '').slice(0, 18)) + '”' : esc(l.name || 'image')}</em></h2></div>`;
    if (l.type === 'text') {
      html += `<label class="zs-lbl" for="ZsText">Text</label><textarea id="ZsText" class="input zs-ta" data-adj-text rows="2">${esc(l.text)}</textarea>
      <div class="zs-row"><details class="zs-fontpick"><summary aria-label="Font: ${esc(l.font)}"><small>Font</small><span style="font-family:'${l.font}'">${esc(l.font)}</span></summary>
          <div class="zs-fonts" role="listbox" aria-label="Choose font">${FONTS.map((f) => `<button type="button" role="option" aria-selected="${f === l.font}" data-font-pick="${f}" class="${f === l.font ? 'is-on' : ''}"><span style="font-family:'${f}'">${esc((l.text || 'Zeyov').split('\n')[0].slice(0, 14) || 'Zeyov')}</span><small>${f}</small></button>`).join('')}</div></details>
        <div class="zs-seg"><button type="button" data-tog="bold" class="${l.bold ? 'is-on' : ''}" aria-label="Bold"><b>B</b></button><button type="button" data-tog="italic" class="${l.italic ? 'is-on' : ''}" aria-label="Italic"><i>I</i></button>
        ${['left', 'center', 'right'].map((a) => `<button type="button" data-align="${a}" class="${l.align === a ? 'is-on' : ''}" aria-label="Align ${a}"><span class="zs-al zs-al--${a}"></span></button>`).join('')}</div></div>
      <div class="zs-chips">${[['as', 'As typed'], ['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['title', 'Title Case']].map(([k, t]) => `<button type="button" data-case="${k}" class="${l.textCase === k ? 'is-on' : ''}">${t}</button>`).join('')}</div>
      <p class="zs-lbl">Quick styles</p><div class="zs-styles">${Object.keys(STYLES).map((k) => `<button type="button" data-style="${k}" style="font-family:'${STYLES[k].font}'">${k}</button>`).join('')}</div>
      <p class="zs-lbl">Text colour</p>${swatches('fill', l.fill)}
      <label class="zs-check"><input type="checkbox" data-grad ${l.gradient ? 'checked' : ''}> Gradient <small>(top colour → bottom colour)</small></label>
      ${l.gradient ? `<p class="zs-lbl">Bottom colour</p>${swatches('fill2', l.fill2)}` : ''}
      <p class="zs-lbl">Outline</p>${swatches('outline', l.outline, `<button type="button" class="zs-none ${!l.outline ? 'is-on' : ''}" data-outline="" aria-label="No outline"></button>`)}
      <label class="zs-check"><input type="checkbox" data-hollow ${l.outlineOnly ? 'checked' : ''}> Outline only <small>(hollow letters)</small></label>
      <div class="zs-range"><span>Curve</span><small>${l.curve ? (l.curve > 0 ? 'Arch ' : 'Smile ') + Math.abs(l.curve) : 'Straight'}</small><input type="range" min="-100" max="100" value="${l.curve}" data-curve aria-label="Curve"></div>
      <div class="zs-range"><span>Letter spacing</span><small>${l.spacing}</small><input type="range" min="-2" max="20" value="${l.spacing}" data-spacing aria-label="Letter spacing"></div>`;
    }
    html += `<p class="zs-lbl">Print size <small>(real size on the tee)</small></p><div class="zs-chips sp-sizechips">${presetsFor(l.side).map(([n]) => `<button type="button" data-preset="${n}" class="${presetOn(l, n) ? 'is-on' : ''}" aria-pressed="${presetOn(l, n)}">${n}${presetPrice(n) ? ` <small>${presetPrice(n) === 'on request' ? 'Price on request' : '₹' + presetPrice(n)}</small>` : ''}</button>`).join('')}</div>
      <div class="zs-range"><span>Size</span><small data-size-out>${fmt(inkBox(l).w)} × ${fmt(inkBox(l).h)} in printed</small><input type="range" min="0.8" max="${fmt(maxW)}" step="0.1" value="${l.w}" data-w aria-label="Size"></div>
      <div class="zs-range"><span>Rotate</span><small data-rot-out>${Math.round(l.rot)}°</small><input type="range" min="-180" max="180" value="${l.rot}" data-rot aria-label="Rotate"></div>
      <div class="zs-chips"><button type="button" data-act="centre">Centre</button><button type="button" data-act="flip">Flip</button><button type="button" data-act="fit">Fit area</button><button type="button" data-act="dup">Duplicate</button><button type="button" data-act="copy">Copy to ${l.side === 'front' ? 'back' : 'front'}</button><button type="button" data-act="del" class="zs-danger">✕ Delete</button></div>
      ${l.type === 'text' ? '<p class="zs-note ok">Text prints crisp at any size.</p>' : dpiNote(l)}`;
    adj.innerHTML = html;
  }
  function dpiNote(l) {
    if (!l.natW || l.svg) return '<p class="zs-note ok">Vector artwork prints sharp at any size.</p>';
    const dpi = Math.round(l.natW / l.w);
    return dpi >= 200 ? `<p class="zs-note ok">Great quality at this size (${dpi} DPI).</p>` : dpi >= 120 ? `<p class="zs-note warn">OK quality (${dpi} DPI). A larger image prints sharper.</p>` : `<p class="zs-note bad">Low quality (${dpi} DPI). Reduce the size or upload a bigger image.</p>`;
  }
  function syncAdjust(soft) {
    const l = sel(); if (!l) return;
    if (!soft) { renderAdjust(); return; }
    const so = $('[data-size-out]', adj); if (so) so.textContent = `${fmt(inkBox(l).w)} × ${fmt(inkBox(l).h)} in printed`;
    const w = $('[data-w]', adj); if (w && document.activeElement !== w) w.value = l.w;
    const r = $('[data-rot]', adj); if (r && document.activeElement !== r) r.value = l.rot;
    const ro = $('[data-rot-out]', adj); if (ro) ro.textContent = Math.round(l.rot) + '°';
  }
  let textTimer;
  async function updText(patch, rebuild = true) {
    const l = sel(); if (!l) return;
    commit(); Object.assign(l, patch);
    await refreshText(l); l.w = clampW(l, l.w);
    renderStage(); renderLayerList(); renderQuote(); if (rebuild) renderAdjust(); else syncAdjust(true);
  }
  adj.addEventListener('input', (e) => {
    const l = sel(); if (!l) return; const t = e.target;
    if (t.matches('[data-adj-text]')) { clearTimeout(textTimer); textTimer = setTimeout(() => updText({ text: t.value }, false), 150); }
    else if (t.matches('[data-w]')) { l.w = clampW(l, parseFloat(t.value)); renderStage(); syncAdjust(true); renderLayerList(); }
    else if (t.matches('[data-rot]')) { l.rot = parseFloat(t.value); l.w = clampW(l, l.w); renderStage(); syncAdjust(true); }
    else if (t.matches('[data-curve]')) { t.previousElementSibling.textContent = t.value == 0 ? 'Straight' : (t.value > 0 ? 'Arch ' : 'Smile ') + Math.abs(t.value); clearTimeout(textTimer); textTimer = setTimeout(() => updText({ curve: parseInt(t.value, 10) }, false), 80); }
    else if (t.matches('[data-spacing]')) { t.previousElementSibling.textContent = t.value; clearTimeout(textTimer); textTimer = setTimeout(() => updText({ spacing: parseInt(t.value, 10) }, false), 80); }
    else if (t.matches('[data-fill-pick]')) updText({ fill: t.value }, false);
    else if (t.matches('[data-fill2-pick]')) updText({ fill2: t.value }, false);
    else if (t.matches('[data-outline-pick]')) updText({ outline: t.value }, false);
  });
  adj.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-font]')) updText({ font: t.value });
    else if (t.matches('[data-grad]')) updText({ gradient: t.checked });
    else if (t.matches('[data-hollow]')) updText({ outlineOnly: t.checked, outline: t.checked ? (sel().outline || sel().fill) : sel().outline });
    else if (t.matches('[data-w],[data-rot]')) { commit(); renderQuote(); }
  });
  adj.addEventListener('click', (e) => {
    const l = sel(); if (!l) return; const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.fontPick) updText({ font: d.fontPick });
    else if (d.tog) updText({ [d.tog]: !l[d.tog] });
    else if (d.align) updText({ align: d.align });
    else if (d.case) updText({ textCase: d.case });
    else if (d.style) updText(Object.assign({}, STYLES[d.style], /black|navy|royal|green|red/i.test(st.color) && d.style !== 'Badge' ? { fill: '#FFFFFF', outline: STYLES[d.style].outline === '#FFFFFF' ? '#111111' : STYLES[d.style].outline } : {}));
    else if (d.fill !== undefined) updText({ fill: d.fill });
    else if (d.fill2 !== undefined) updText({ fill2: d.fill2 });
    else if (d.outline !== undefined) updText({ outline: d.outline || null, outlineOnly: d.outline ? l.outlineOnly : false });
    else if (d.preset) applyPreset(l, d.preset);
    else if (d.act) action(l, d.act);
  });
  function presetW(l, name) {
    const p = PRESETS.find((x) => x[0] === name)[1]; const [iu, iv] = inkShare(l); const a = l.aspect || 1; const [bw, bh] = p.box;
    const ia = (a * iv) / iu; // ink height per ink width
    const inkW = Math.max(Math.min(bw, bh / ia), Math.min(bh, bw / ia)) - 0.02;
    return clampW(l, inkW / iu);
  }
  const presetOn = (l, n) => !!l && l.preset === n && Math.abs(l.w - presetW(l, n)) < 0.05;
  function applyPreset(l, name) {
    commit(); const p = PRESETS.find((x) => x[0] === name)[1]; const ai = areaIn(l.side);
    l.rot = 0; l.w = presetW(l, name); l.preset = name; const h = l.w * (l.aspect || 1);
    // place the visible art (ink), not the transparent margins: ink centred at dx, ink top at the preset gap
    l.rot = 0; const k = l.type === 'image' && l.ink ? l.ink : { u0: 0, v0: 0, u1: 1, v1: 1 }; const u0 = l.flip ? 1 - k.u1 : k.u0; const u1 = l.flip ? 1 - k.u0 : k.u1;
    const iw = (u1 - u0) * l.w; const ih = (k.v1 - k.v0) * h; const cx = ((u0 + u1) / 2 - 0.5) * l.w;
    const inkCx = clamp(ai.w / 2 + (p.dx || 0), iw / 2, ai.w - iw / 2); const inkTop = clamp(p.top != null ? p.top : 1.5, 0, Math.max(0, ai.h - ih));
    l.x = inkCx - cx; l.y = inkTop - (k.v0 - 0.5) * h;
    renderAll();
  }
  function action(l, a) {
    const ai = areaIn(l.side);
    if (a === 'del') return removeLayer(l.id);
    commit();
    if (a === 'centre') { l.x = ai.w / 2; }
    if (a === 'flip') { l.flip = !l.flip; }
    if (a === 'fit') { l.rot = 0; l.w = Math.min(ai.w, ai.h / (l.aspect || 1)); l.x = ai.w / 2; l.y = l.w * (l.aspect || 1) / 2; }
    if (a === 'dup' || a === 'copy') {
      const n = Object.assign({}, l, { id: uid() });
      if (a === 'dup') { n.x = clamp(l.x + 0.6, 0, ai.w); n.y = clamp(l.y + 0.6, 0, ai.h); } else { n.side = l.side === 'front' ? 'back' : 'front'; }
      if (n.type === 'text') st.assets[n.id] = st.assets[l.id];
      st.layers.push(n); st.sel = n.id; if (a === 'copy') { st.side = n.side; toast('Copied to ' + n.side); }
    }
    renderAll();
  }

  /* ---------- step 1: tee & colour ---------- */
  // each t-shirt remembers its own colour; only the selected tee changes when a colour is picked
  const colorBy = {};
  const tileColor = (b) => (b.key === st.base ? st.color : colorBy[b.key] && b.colors.includes(colorBy[b.key]) ? colorBy[b.key] : b.colors[0]);
  function renderTees() {
    $('[data-tees]').innerHTML = CFG.bases.map((b) => `<button type="button" class="zs-tee ${b.key === st.base ? 'is-on' : ''}" data-base="${b.key}" aria-pressed="${b.key === st.base}">
      <span class="zs-tee__img"><img src="${teePhoto(b.handle, tileColor(b), 'front')}" alt="${esc(b.name)}" loading="lazy"></span>
      <b>${esc(b.name)}</b><small>${esc(b.spec)}</small><strong>${priceOf(b) ? `${money(priceOf(b))} <em>+ print</em>` : 'Price on request'}</strong></button>`).join('');
    $('[data-colors]').innerHTML = base().colors.map((c) => `<button type="button" class="zs-color ${c === st.color ? 'is-on' : ''}" data-color="${esc(c)}"><i style="background:${SWATCH[c] || '#ccc'}"></i>${esc(c)}</button>`).join('');
    $('[data-color-name]').textContent = st.color;
  }
  // Single product "zeyov-studio-tee": Style × Front print × Back print. Size is a line-item property.
  // Pricing comes from the hidden product "zeyov-studio-tee": Style × Print total (front + back), size is a line property.
  const SO = (CFG.studio && CFG.studio.vmap) || null;
  const PP = CFG.print_prices || {};
  const printKey = (sum) => (sum > 0 ? `Print ₹${sum}` : 'No print');
  function priceOf(b) { const v = SO && SO[`${b.style}|No print`]; return v ? v[1] : (b.price || 0); }
  function printPrice(side, name) { return (PP[name] || 0) * 100; } // rupees → paise, same unit as variant prices
  function optName(side) { const pc = printClass(side); return pc ? pc.name : 'None'; }
  async function resolveVariant() {
    const sum = (printPrice("front", optName("front")) + printPrice("back", optName("back"))) / 100;
    const v = SO && SO[`${base().style}|${printKey(sum)}`];
    if (!v) throw new Error('This print option is not available yet. Please contact us.');
    if (!v[2]) throw new Error('This option is not available right now.');
    return { id: v[0], price: v[1] };
  }

  /* ---------- print classification & quote ---------- */
  function inkFrom(img) {
    try {
      const k = Math.min(1, 320 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
      const w = Math.max(1, Math.round((img.naturalWidth || img.width) * k)); const h = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data; let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return { u0: 0, v0: 0, u1: 1, v1: 1 };
      return { u0: x0 / w, v0: y0 / h, u1: (x1 + 1) / w, v1: (y1 + 1) / h };
    } catch (e) { return { u0: 0, v0: 0, u1: 1, v1: 1 }; }
  }
  // printed box of one layer (ink only), in inches on the print-area axes
  function inkBox(l) {
    const W = l.w; const H = l.w * (l.aspect || 1); const k = l.type === 'image' && l.ink ? l.ink : { u0: 0, v0: 0, u1: 1, v1: 1 };
    const ua = l.flip ? 1 - k.u1 : k.u0; const ub = l.flip ? 1 - k.u0 : k.u1;
    const xs = [(ua - 0.5) * W, (ub - 0.5) * W]; const ys = [(k.v0 - 0.5) * H, (k.v1 - 0.5) * H];
    const r = (l.rot || 0) * Math.PI / 180; const c = Math.cos(r); const sn = Math.sin(r);
    let x0 = 1e9; let y0 = 1e9; let x1 = -1e9; let y1 = -1e9;
    xs.forEach((x) => ys.forEach((y) => { const X = l.x + x * c - y * sn; const Y = l.y + x * sn + y * c; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }));
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  }
  function sideBox(side) {
    const ls = sideLayers(side); if (!ls.length) return null;
    let x0 = 1e9; let y0 = 1e9; let x1 = -1e9; let y1 = -1e9;
    ls.forEach((l) => { const b = inkBox(l); x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); y0 = Math.min(y0, b.y0); y1 = Math.max(y1, b.y1); });
    const ai = areaIn(side);
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(ai.w, x1); y1 = Math.min(ai.h, y1);
    return { x0, y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2 - ai.w / 2 };
  }
  function printClass(side) {
    const b = sideBox(side); if (!b) return null;
    if (st.print[side] === 'Embroidery') {
      const m = Math.max(b.w, b.h);
      const name = m <= 4 ? 'Embroidery up to 4 in' : m <= 7 ? 'Embroidery up to 7 in' : 'Embroidery up to 10 in';
      return { name, label: name.replace('Embroidery ', 'Embroidery · '), box: b, over: m > 10 };
    }
    const p = paperOf(b.w, b.h);
    if (p[0] === 'XL') return { name: 'XL DTF', label: 'Larger than A2 (price on confirmation)', box: b, tbc: true };
    const name = `${p[0]} DTF`;
    return { name, label: `${p[0]} DTF`, box: b };
  }
  const totalQty = () => SIZES.reduce((a, s) => a + (st.qty[s] || 0), 0);
  // Embroidery takes about 2 weeks; DTF prints 7–8 days
  function isEmb() { return ['front', 'back'].some((side) => { const pc = printClass(side); return pc && /^Embroidery/.test(pc.name); }); }
  function renderQuote() {
    const q = totalQty();
    const basePrice = priceOf(base());
    const prints = [];
    ['front', 'back'].forEach((side) => { const pc = printClass(side); if (pc) prints.push({ side, pc, pp: pc.tbc ? 0 : printPrice(side, pc.name) }); });
    const tbc = prints.some((p) => p.pc.tbc);
    const printSum = prints.reduce((a, p) => a + p.pp, 0);
    const per = basePrice + printSum;
    let html = `<div class="zs-qline"><span>T-shirt<small>${esc(base().name)} · ${esc(base().spec)} · ${esc(st.color)}</small></span><b>${money(basePrice)}</b></div>`;
    if (prints.length) {
      html += prints.map((p) => `<div class="zs-qsub"><span>${p.side === 'front' ? 'Front' : 'Back'} · ${esc(p.pc.label)}<small>${fmt(p.pc.box.w)} × ${fmt(p.pc.box.h)} in printed</small></span><b>${p.pc.tbc ? 'To confirm' : '≈ ' + money(p.pp)}</b></div>`).join('');
    } else {
      html += `<div class="zs-qline zs-qline--muted"><span>Printing<small>Add a design to see the approximate print cost</small></span><b>—</b></div>`;
    }
    if (tbc) html += '<p class="sp-tbc">A print larger than A2 needs a quick check. We will confirm its price on WhatsApp.</p>';
    html += `<div class="zs-qeta">${isEmb() ? '🧵 Embroidery: delivered in <b>about 2 weeks</b> after confirmation' : '🚚 Printed in 24–48 hrs after confirmation · delivered in <b>7–8 days</b>'}</div>`;
    $('[data-quote-rows]').innerHTML = html;
    $('[data-per]').textContent = tbc ? `${money(per)} + print to confirm` : `≈ ${money(per)}`;
    $('[data-qty-out]').textContent = `${q} pc${q === 1 ? '' : 's'}`;
    $('[data-total]').textContent = tbc ? 'To be confirmed' : `≈ ${money(per * q)}`;
    proQuote(per * q, q, tbc);
    $('[data-print-rows]').innerHTML = ['front', 'back'].map((side) => {
      const pc = printClass(side); if (!pc) return '';
      return `<div class="zs-pt"><div class="zs-pt__h"><b>${side === 'front' ? 'Front' : 'Back'}</b><small>${fmt(pc.box.w)} × ${fmt(pc.box.h)} in · ${esc(pc.label)}</small></div>
        <div class="zs-seg2"><button type="button" data-ptype="${side}|DTF" class="${st.print[side] === 'DTF' ? 'is-on' : ''}">DTF print</button><button type="button" data-ptype="${side}|Embroidery" class="${st.print[side] === 'Embroidery' ? 'is-on' : ''}">Embroidery</button></div>
        ${pc.over ? '<p class="zs-note bad">Embroidery is max 10 × 10 in. Make the design smaller or choose DTF.</p>' : '<p class="zs-note">Embroidery: max 10 × 10 in per design.</p>'}</div>`;
    }).join('') || '<p class="muted zs-empty">Add a design to choose DTF print or embroidery.</p>';
    const hint = !st.layers.length ? 'Add an image or text to your tee first.' : !q ? 'Choose at least 1 piece.' : ['front', 'back'].some((s2) => (printClass(s2) || {}).over) ? 'Embroidery is max 10 × 10 in. Make the design smaller or choose DTF.' : '';
    const send = $('[data-wa-send]'); if (send) send.disabled = !!hint;
    waSoon();
    const h = $('[data-wa-hint]'); if (h) h.textContent = hint;
    $$('[data-qty-size]').forEach((i) => { if (document.activeElement !== i) i.value = st.qty[i.dataset.qtySize]; i.closest('.zs-size').classList.toggle('is-on', st.qty[i.dataset.qtySize] > 0); });
  }

  function renderAll() { renderTees(); renderStage(); renderLayerList(); renderAdjust(); renderQuote(); }

  /* ---------- events ---------- */
  root.addEventListener('click', (e) => {
    const t = e.target.closest('button, [data-pick]'); if (!t) return;
    const d = t.dataset;
    if (d.side) { st.side = d.side; st.sel = null; renderAll(); }
    else if (d.thumbSide) { st.side = d.thumbSide; st.sel = null; renderAll(); }
    else if (d.base) { colorBy[st.base] = st.color; const nb = CFG.bases.find((x) => x.key === d.base); st.color = colorBy[d.base] && nb.colors.includes(colorBy[d.base]) ? colorBy[d.base] : nb.colors[0]; st.base = d.base; st.layers.forEach((l) => { l.w = clampW(l, l.w); const ai = areaIn(l.side); l.x = clamp(l.x, 0, ai.w); l.y = clamp(l.y, 0, ai.h); }); renderAll(); }
    else if (d.color) { st.color = d.color; colorBy[st.base] = d.color; renderAll(); }
    else if (t.hasAttribute('data-add-text')) addText();
    else if (t.hasAttribute('data-upload')) $('[data-file]').click();
    else if (d.pick) { st.sel = d.pick; renderAll(); }
    else if (d.up) moveLayer(d.up, 1);
    else if (d.down) moveLayer(d.down, -1);
    else if (d.rm) removeLayer(d.rm);
    else if (t.hasAttribute('data-undo')) undo();
    else if (t.hasAttribute('data-redo')) redo();
    else if (t.hasAttribute('data-download')) downloadMockup();
    else if (d.ptype) { const [s, v] = d.ptype.split('|'); commit(); st.print[s] = v; renderQuote(); }
    else if (d.step) { const s = d.step.split('|'); st.qty[s[0]] = Math.max(0, (st.qty[s[0]] || 0) + Number(s[1])); renderQuote(); }
    else if (t.hasAttribute('data-tip-btn')) { st.qty.M += Number(d.tipAdd || 0); renderQuote(); }
    else if (t.hasAttribute('data-add')) addToCart(t);
    else if (t.hasAttribute('data-reset')) resetDesign(true);
    else if (t.hasAttribute('data-keep')) { $('[data-done]').hidden = true; window.scrollTo({ top: root.offsetTop, behavior: 'smooth' }); }
  });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-file]')) { addImage(t.files[0]); t.value = ''; }
    else if (t.matches('[data-area-toggle]')) { st.showArea = t.checked; placeArea(); }
    else if (t.matches('[data-agree]')) { renderQuote(); }
    else if (t.matches('[data-qty-size]')) { st.qty[t.dataset.qtySize] = Math.max(0, parseInt(t.value, 10) || 0); renderQuote(); }
  });
  // drag & drop upload
  const drop = $('[data-dropzone]');
  ['dragenter', 'dragover'].forEach((ev) => stage.addEventListener(ev, (e) => { e.preventDefault(); stage.classList.add('is-drop'); }));
  ['dragleave', 'drop'].forEach((ev) => stage.addEventListener(ev, (e) => { e.preventDefault(); stage.classList.remove('is-drop'); if (ev === 'drop' && e.dataTransfer.files[0]) addImage(e.dataTransfer.files[0]); }));
  drop && ['dragover', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); if (ev === 'drop' && e.dataTransfer.files[0]) addImage(e.dataTransfer.files[0]); }));
  document.addEventListener('keydown', (e) => {
    if (/input|textarea|select/i.test(document.activeElement.tagName)) return;
    const l = sel();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (!l) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeLayer(l.id); }
    const step = e.shiftKey ? 0.5 : 0.1; const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv) { e.preventDefault(); const ai = areaIn(l.side); l.x = clamp(l.x + mv[0], 0, ai.w); l.y = clamp(l.y + mv[1], 0, ai.h); renderStage(); renderQuote(); }
  });

  /* ---------- export: mockups & print files ---------- */
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  async function layerBitmap(l, ppi) {
    if (l.type === 'text') { await ensureFont(l.font, l.bold, l.italic); return renderText(l, ppi).canvas; }
    return loadImg(st.assets[l.src]);
  }
  async function drawLayers(g, side, ppi, ox, oy) {
    for (const l of sideLayers(side)) {
      const bmp = await layerBitmap(l, ppi);
      const w = l.w * ppi; const h = w * (l.aspect || 1);
      g.save(); g.translate(ox + l.x * ppi, oy + l.y * ppi); g.rotate((l.rot || 0) * Math.PI / 180); if (l.flip) g.scale(-1, 1);
      g.drawImage(bmp, -w / 2, -h / 2, w, h); g.restore();
    }
  }
  async function mockupCanvas(side, shaded = true) {
    const c = document.createElement('canvas'); c.width = 800; c.height = 1000; const g = c.getContext('2d');
    { g.fillStyle = '#F1E8DB'; g.fillRect(0, 0, 800, 1000); const im = await loadImg(mockSrc(side)); const f = photoFit(base().handle, st.color); const sc = Math.max(800 / im.naturalWidth, 1000 / im.naturalHeight) * f.z; const w = im.naturalWidth * sc; const h = im.naturalHeight * sc; g.drawImage(im, (800 - w) / 2 + f.x * 8, (1000 - h) / 2 + f.y * 10, w, h); }
    const a = AREA[base().fit][side];
    g.save(); g.beginPath(); g.rect(a.x, a.y, a.w, a.h); g.clip();
    await drawLayers(g, side, ppi(), a.x, a.y); g.restore();
    if (shaded && sideLayers(side).length) await shadeCanvas(g, side, a);
    return c;
  }
  async function printCanvas(side) {
    const b = sideBox(side); if (!b) return null;
    let ppi = 300; const maxPx = 4800; if (Math.max(b.w, b.h) * ppi > maxPx) ppi = Math.floor(maxPx / Math.max(b.w, b.h));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.w * ppi)); c.height = Math.max(1, Math.round(b.h * ppi));
    const g = c.getContext('2d'); await drawLayers(g, side, ppi, -b.x0 * ppi, -b.y0 * ppi);
    return { c, ppi };
  }
  const toBlob = (c, type = 'image/png', q) => new Promise((r) => c.toBlob(r, type, q));
  async function downloadMockup() {
    try {
      const c = await mockupCanvas(st.side); const blob = await toBlob(c, 'image/jpeg', 0.92);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `zeyov-design-${st.side}.jpg`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { toast('Could not create the mockup image.'); }
  }

  /* ---------- add to cart (full print details on every line) ---------- */
  function sideSummary(side) {
    const pc = printClass(side); if (!pc) return null;
    const b = pc.box; const pos = Math.abs(b.cx) < 0.15 ? 'centred' : `${fmt(Math.abs(b.cx))} in to the ${b.cx < 0 ? 'left' : 'right'} of centre (as you look at the ${side})`;
    const items = sideLayers(side).map((l) => l.type === 'text'
      ? `Text “${l.text.replace(/\n/g, ' / ')}” (${l.font}${l.bold ? ' bold' : ''}${l.italic ? ' italic' : ''}, colour ${l.fill}${l.gradient ? '→' + l.fill2 : ''}${l.outline ? ', outline ' + l.outline : ''}${l.outlineOnly ? ' hollow' : ''}${l.curve ? ', curve ' + l.curve : ''}, ${fmt(l.w)}×${fmt(l.w * l.aspect)} in, rotate ${Math.round(l.rot)}°)`
      : `Image ${l.name} (${fmt(l.w)}×${fmt(l.w * l.aspect)} in, rotate ${Math.round(l.rot)}°${l.flip ? ', flipped' : ''})`).join(' | ');
    return { pc, text: `${pc.label} · ${fmt(b.w)} × ${fmt(b.h)} in · top edge ${fmt(b.y0)} in below print-area top (≈${fmt(b.y0 + (side === 'front' ? 3 : 3))} in below collar) · ${pos}`, items };
  }
  async function addToCart(btn) {
    if (btn.disabled) return;
    const sizes = SIZES.filter((s) => st.qty[s] > 0);
    if (window.ZeyovTheme && ZeyovTheme.restoreCart) await ZeyovTheme.restoreCart();
    if (!SO) { toast('Zeyov Studio is not set up yet. Please contact us.'); return; }
    btn.classList.add('is-loading'); btn.disabled = true;
    try {
      const v = await resolveVariant();
      const id = 'ZS-' + Date.now().toString(36).toUpperCase().slice(-6);
      const props = { Size: sizes[0], Colour: st.color, 'Design ID': id, 'Sizes in this design': sizes.map((s) => `${s}×${st.qty[s]}`).join(', '), Delivery: isEmb() ? 'About 2 weeks (embroidery)' : '7–8 days', Returns: 'Custom-made: no returns, refunds or exchanges' };
      props['Price per piece'] = money(v.price); props['Total pieces'] = String(sizes.reduce((a, s) => a + st.qty[s], 0));
      const files = {};
      for (const side of ['front', 'back']) {
        const sum = sideSummary(side); const S = side === 'front' ? 'Front' : 'Back';
        if (!sum) continue;
        props[`${S} print`] = sum.text;
        props[`${S} elements`] = sum.items;
        const pf = await printCanvas(side); files[`${S} print file (${pf.ppi} DPI PNG)`] = new File([await toBlob(pf.c)], `${id}-${side}-print.png`, { type: 'image/png' });
        files[`${S} mockup`] = new File([await toBlob(await mockupCanvas(side), 'image/jpeg', 0.9)], `${id}-${side}-mockup.jpg`, { type: 'image/jpeg' });
        for (const [i, l] of sideLayers(side).filter((x) => x.type === 'image').entries()) {
          let f = st.files[l.src];
          if (!f && st.assets[l.src]) { const b = await (await fetch(st.assets[l.src])).blob(); f = new File([b], l.name || `artwork-${i + 1}.png`, { type: b.type || 'image/png' }); }
          if (f) files[`${S} original artwork ${i + 1}`] = f;
        }
      }
      files['Design sheet (front + back)'] = new File([await toBlob(await sheetCanvas(id), 'image/jpeg', 0.9)], `${id}-design-sheet.jpg`, { type: 'image/jpeg' });
      // 1) first size line uploads every file
      const fd = new FormData();
      fd.append('id', v.id); fd.append('quantity', st.qty[sizes[0]]);
      Object.entries(props).forEach(([k, val]) => fd.append(`properties[${k}]`, val));
      Object.entries(files).forEach(([k, f]) => fd.append(`properties[${k}]`, f, f.name));
      const r1 = await fetch(CFG.routes.cartAdd + '.js', { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      const d1 = await r1.json();
      if (!r1.ok) throw new Error(d1.description || d1.message || 'Could not add to cart');
      const first = (d1.items && d1.items[0]) || d1;
      const shared = Object.assign({}, first.properties || props); // file properties now hold the uploaded file URLs
      // 2) other sizes: same variant (print included), only the Size property changes
      const items = sizes.slice(1).map((s) => ({ id: v.id, quantity: st.qty[s], properties: Object.assign({}, shared, { Size: s }) }));
      if (items.length) {
        const r2 = await fetch(CFG.routes.cartAdd + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items }) });
        if (!r2.ok) { const d2 = await r2.json(); throw new Error(d2.description || 'Could not add all sizes'); }
      }
      $('[data-done-id]').textContent = id;
      $('[data-done]').hidden = false;
      if (window.ZeyovTheme) { await window.ZeyovTheme.refreshCart(); }
      const drawer = document.getElementById('CartDrawer');
      document.querySelector('[data-open-cart]') && document.querySelector('[data-open-cart]').click();
      void drawer;
      toast(`Design ${id} added to cart`);
    } catch (err) {
      toast(err.message || 'Something went wrong. Please try again.');
    } finally { btn.classList.remove('is-loading'); btn.disabled = false; renderQuote(); }
  }
  function resetDesign(confirmFirst) {
    if (confirmFirst && st.layers.length && !resetDesign.armed) { resetDesign.armed = true; toast('Tap “Start a new design” again to clear everything.'); setTimeout(() => { resetDesign.armed = false; }, 3000); return; }
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    resetDesign.armed = false; st.layers = []; st.files = {}; st.sel = null; st.qty = { XS: 0, S: 0, M: 1, L: 0, XL: 0, XXL: 0 }; hist.past = []; hist.future = []; { const dn = $('[data-done]'); if (dn) dn.hidden = true; } syncUndo(); renderAll();
  }


  /* =====================================================================
     STUDIO PRO: steps, fabric shading, 3D view, placement, downloads,
     autosave, sticky bar, design sheet and AI virtual try-on
     ===================================================================== */
  const PRO = { mode: 'edit', step: 'product', shade: {}, ry: 0, rx: 0, spin: 0 };
  const isMobile = () => !window.matchMedia('(min-width: 990px)').matches;

  /* ---------- fabric shading: folds of the real tee photo show through the print ---------- */
  function shadeFor(src) {
    if (PRO.shade[src]) return PRO.shade[src];
    const p = loadImg(src).then((im) => {
      try {
        const c = document.createElement('canvas'); c.width = 80; c.height = 100; const g = c.getContext('2d');
        g.drawImage(im, 0, 0, 80, 100);
        const d = g.getImageData(22, 26, 36, 56).data; let sum = 0; let n = 0;
        for (let i = 0; i < d.length; i += 16) { sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++; }
        const L = Math.max(0.04, sum / n);
        return { b: clamp(0.94 / L, 1, 7), o: L > 0.55 ? 0.9 : L > 0.3 ? 0.65 : 0.42 };
      } catch (e) { return null; }
    }).catch(() => null);
    PRO.shade[src] = p; return p;
  }
  async function applyShadeEl() {
    const el = $('[data-shade]'); if (!el) return;
    const has = sideLayers().length > 0;
    const src = mockSrc();
    if (!has) { el.hidden = true; return; }
    const s = await shadeFor(src);
    if (!s || src !== mockSrc() || s.o < 0.8) { el.hidden = true; return; }
    const a = area();
    el.src = src; el.style.transform = fitCSS(base().handle, st.color);
    el.style.setProperty('--sb', s.b); el.style.setProperty('--so', s.o);
    el.style.clipPath = `inset(${a.y / 10}% ${100 - (a.x + a.w) / 8}% ${100 - (a.y + a.h) / 10}% ${a.x / 8}%)`;
    el.hidden = false;
  }
  async function shadeCanvas(g, side, a) {
    const src = teePhoto(base().handle, st.color, side);
    const s = await shadeFor(src); if (!s || !('filter' in g)) return;
    try {
      const im = await loadImg(src); const f = photoFit(base().handle, st.color);
      const sc = Math.max(800 / im.naturalWidth, 1000 / im.naturalHeight) * f.z; const w = im.naturalWidth * sc; const h = im.naturalHeight * sc;
      const S = document.createElement('canvas'); S.width = 800; S.height = 1000; const sg = S.getContext('2d');
      sg.filter = `grayscale(1) brightness(${s.b}) contrast(1.3)`;
      sg.drawImage(im, (800 - w) / 2 + f.x * 8, (1000 - h) / 2 + f.y * 10, w, h); sg.filter = 'none';
      const M = document.createElement('canvas'); M.width = 800; M.height = 1000; const mg = M.getContext('2d');
      mg.beginPath(); mg.rect(a.x, a.y, a.w, a.h); mg.clip(); await drawLayers(mg, side, ppi(), a.x, a.y);
      sg.globalCompositeOperation = 'destination-in'; sg.drawImage(M, 0, 0);
      g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = Math.max(s.o, 0.75); g.drawImage(S, 0, 0); g.restore();
    } catch (e) { /* shading is optional */ }
  }

  /* ---------- per-render hooks ---------- */
  function proStage() {
    const empty = $('[data-empty]'); if (empty) empty.hidden = sideLayers().length > 0;
    const place = $('[data-place]');
    if (place) {
      place.hidden = !sel() || PRO.mode !== 'edit';
      const l = sel(); const row = $('.sp-place__row', place);
      if (row && row.dataset.pside !== st.side) {
        row.dataset.pside = st.side;
        row.innerHTML = presetsFor(st.side).map(([n]) => { const pr = presetPrice(n); return `<button type="button" data-place-preset="${n}" aria-pressed="false">${n}${pr ? `<small>${pr === 'on request' ? 'Price on request' : '₹' + pr}</small>` : ''}</button>`; }).join('');
      }
      $$('[data-place-preset]', place).forEach((b) => { const on = presetOn(l, b.dataset.placePreset); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
      const now = $('[data-place-now]', place); const pc = printClass(st.side);
      if (now && l) now.innerHTML = `Printed size: <b>${fmt(inkBox(l).w)} × ${fmt(inkBox(l).h)} in</b>${pc ? ` · ${st.side === 'front' ? 'Front' : 'Back'} print: <b>${esc(pc.label)}</b>${pc.tbc ? '' : ' ≈ ₹' + ((CFG.print_prices || {})[pc.name] || '')}` : ''}${l.w >= maxWOf(l) - 0.03 ? ' · <span class="sp-max">Largest size that fits the print area</span>' : ''}`;
    }
    applyShadeEl();
    scheduleSave();
    if (PRO.mode === '3d') render3D();
  }
  function proQuote(total, q, tbc) {
    const t = $('[data-sticky-total]'); if (t) t.textContent = st.layers.length ? (tbc ? `Price to confirm · ${q} pc${q === 1 ? '' : 's'}` : `≈ ${money(total)} · ${q} pc${q === 1 ? '' : 's'}`) : 'Add a design';
    syncSticky();
  }

  /* ---------- steps ---------- */
  const STEPS = ['product', 'design', 'order'];
  function go(step, scroll) {
    PRO.step = step;
    if (step === 'order') waSoon();
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== step; });
    $$('.sp-steps [data-go]').forEach((b) => { const on = b.dataset.go === step; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); b.classList.toggle('is-done', STEPS.indexOf(b.dataset.go) < STEPS.indexOf(step)); });
    syncSticky();
    if (scroll) { const p = $(`[data-panel="${step}"]`); if (p && isMobile()) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  function syncSticky() {
    const b = $('[data-sticky-go]'); if (!b) return;
    b.textContent = PRO.step === 'product' ? 'Next: Design →' : PRO.step === 'design' ? 'Next: Sizes →' : 'Send on WhatsApp';
    const ws = $('[data-wa-send]'); b.classList.toggle('is-ready', PRO.step === 'order' && !!ws && !ws.disabled);
  }

  /* ---------- 3D view (2.5D turntable built from real front/back mockups) ---------- */
  async function render3D() {
    const load = $('[data-3d-load]'); load.hidden = false;
    clearTimeout(render3D.t);
    render3D.t = setTimeout(async () => {
      try {
        const [f, b] = await Promise.all([mockupCanvas('front', true), mockupCanvas('back', true)]);
        $('[data-3d-front]').src = keyOut(f).toDataURL('image/png');
        $('[data-3d-back]').src = keyOut(b).toDataURL('image/png');
      } catch (e) { toast('Could not render the 3D view.'); }
      load.hidden = true;
    }, 60);
  }
  // remove the plain photo background (flood fill from the edges) so only the tee turns in 3D
  function keyOut(c) {
    try {
      const W = c.width; const H = c.height; const g = c.getContext('2d'); const img = g.getImageData(0, 0, W, H); const d = img.data;
      const bgL = (i) => { const r = d[i]; const gg = d[i + 1]; const bb = d[i + 2]; return Math.min(r, gg, bb) > 232 && Math.max(r, gg, bb) - Math.min(r, gg, bb) < 14; };
      const seen = new Uint8Array(W * H); const stack = [];
      for (let x = 0; x < W; x++) { stack.push(x, (H - 1) * W + x); }
      for (let y = 0; y < H; y++) { stack.push(y * W, y * W + W - 1); }
      while (stack.length) {
        const p = stack.pop(); if (seen[p]) continue; seen[p] = 1;
        if (!bgL(p * 4)) continue;
        d[p * 4 + 3] = 0;
        const x = p % W; const y = (p / W) | 0;
        if (x > 0) stack.push(p - 1); if (x < W - 1) stack.push(p + 1); if (y > 0) stack.push(p - W); if (y < H - 1) stack.push(p + W);
      }
      // soften the cut edge
      for (let p = 0; p < W * H; p++) { if (d[p * 4 + 3] === 0) continue; const x = p % W; const y = (p / W) | 0; let n = 0; if (x > 0 && d[(p - 1) * 4 + 3] === 0) n++; if (x < W - 1 && d[(p + 1) * 4 + 3] === 0) n++; if (y > 0 && d[(p - W) * 4 + 3] === 0) n++; if (y < H - 1 && d[(p + W) * 4 + 3] === 0) n++; if (n) d[p * 4 + 3] = 255 - n * 50; }
      g.putImageData(img, 0, 0);
    } catch (e) { /* keep original */ }
    return c;
  }
  function setRot() {
    const card = $('[data-3d-card]'); if (!card) return;
    card.style.transform = `rotateX(${PRO.rx}deg) rotateY(${PRO.ry}deg)`;
    const sheen = $('[data-3d-sheen]'); if (sheen) sheen.style.backgroundPosition = `${50 + (((PRO.ry % 360) + 360) % 360 - 180) / 3}% 0`;
  }
  function setMode(m) {
    PRO.mode = m;
    $$('[data-mode]').forEach((b) => { const on = b.dataset.mode === m; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    $('[data-edit]').hidden = m !== 'edit'; $('[data-3d]').hidden = m !== '3d';
    if (m === '3d') { st.sel = null; renderAll(); PRO.ry = st.side === 'back' ? 180 : -18; PRO.rx = 4; setRot(); startSpin(true); }
    else { stopSpin(); renderAll(); }
  }
  function startSpin(short) {
    stopSpin(); let last = performance.now(); const until = short ? last + 1400 : Infinity;
    const tick = (now) => { PRO.ry += (now - last) * 0.045; last = now; setRot(); if (now < until) PRO.spin = requestAnimationFrame(tick); else PRO.spin = 0; };
    PRO.spin = requestAnimationFrame(tick);
  }
  function stopSpin() { if (PRO.spin) cancelAnimationFrame(PRO.spin); PRO.spin = 0; }
  (() => {
    const sc = $('[data-3d-scene]'); if (!sc) return; let d = null;
    sc.addEventListener('pointerdown', (e) => { stopSpin(); d = { x: e.clientX, y: e.clientY, ry: PRO.ry, rx: PRO.rx }; sc.setPointerCapture(e.pointerId); });
    sc.addEventListener('pointermove', (e) => { if (!d) return; PRO.ry = d.ry + (e.clientX - d.x) * 0.55; PRO.rx = clamp(d.rx - (e.clientY - d.y) * 0.15, -12, 12); setRot(); });
    const end = () => { d = null; }; sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
  })();

  /* ---------- downloads & design sheet ---------- */
  async function sheetCanvas(id) {
    const W = 1600; const H = 1000; const F = 190;
    const c = document.createElement('canvas'); c.width = W; c.height = H + F; const g = c.getContext('2d');
    const [f, b] = await Promise.all([mockupCanvas('front', true), mockupCanvas('back', true)]);
    g.drawImage(f, 0, 0); g.drawImage(b, 800, 0);
    g.fillStyle = '#15120E'; g.fillRect(0, H, W, F);
    g.fillStyle = '#C9973F'; g.font = '700 30px Poppins, sans-serif'; g.fillText('ZEYOV STUDIO' + (id ? ' · ' + id : ''), 36, H + 50);
    g.fillStyle = '#F4EDE2'; g.font = '400 22px Poppins, sans-serif';
    g.fillText(`${base().name} · ${base().spec} · ${st.color} · Sizes: ${SIZES.filter((s) => st.qty[s] > 0).map((s) => `${s}×${st.qty[s]}`).join(', ') || '—'}`, 36, H + 92);
    const lines = ['front', 'back'].map((s) => { const sm = sideSummary(s); return sm ? `${s === 'front' ? 'FRONT' : 'BACK'}: ${sm.text}` : null; }).filter(Boolean);
    g.font = '400 18px Poppins, sans-serif'; g.fillStyle = '#CFC6B8';
    lines.slice(0, 2).forEach((t, i) => g.fillText(t.length > 140 ? t.slice(0, 137) + '…' : t, 36, H + 128 + i * 28));
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '600 18px Poppins, sans-serif'; g.fillText('FRONT', 36, 40); g.fillText('BACK', 836, 40);
    return c;
  }
  async function download(kind) {
    try {
      const c = kind === 'both' ? await sheetCanvas() : await mockupCanvas(kind, true);
      const blob = await toBlob(c, 'image/jpeg', 0.92);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `zeyov-design-${kind}.jpg`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      const dl = $('.sp-dl'); if (dl) dl.open = false;
    } catch (e) { toast('Could not create the image. Please try again.'); }
  }

  /* ---------- autosave (this browser only) ---------- */
  const SAVE_KEY = 'zeyov-studio-pro-v1';
  function scheduleSave() {
    clearTimeout(scheduleSave.t);
    scheduleSave.t = setTimeout(() => {
      try {
        const used = {}; st.layers.forEach((l) => { const k = l.type === 'image' ? l.src : l.id; if (st.assets[k]) used[k] = st.assets[k]; });
        localStorage.setItem(SAVE_KEY, JSON.stringify({ t: Date.now(), base: st.base, color: st.color, side: st.side, layers: st.layers, assets: used, print: st.print, qty: st.qty }));
      } catch (e) { /* storage full: skip */ }
    }, 700);
  }
  function restoreSaved() {
    try {
      const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (!o || !o.layers || !o.layers.length || Date.now() - o.t > 14 * 864e5) return false;
      if (!CFG.bases.find((b) => b.key === o.base)) return false;
      Object.assign(st, { base: o.base, color: o.color, side: o.side || 'front', layers: o.layers, assets: o.assets || {}, print: o.print || st.print, qty: o.qty || st.qty, sel: null });
      return true;
    } catch (e) { return false; }
  }

  /* ---------- virtual try-on (AI) ---------- */
  const TRY = { person: null, garment: null };
  const tryM = document.getElementById('TryOn');
  function shrink(dataUrl, max) {
    return loadImg(dataUrl).then((im) => {
      const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.9);
    });
  }
  async function openTryOn() {
    if (!tryM) return;
    if (PRO.mode === '3d') setMode('edit');
    const c = await mockupCanvas('front', true); TRY.garment = c.toDataURL('image/jpeg', 0.9);
    tryM.querySelector('[data-try-garment]').src = TRY.garment;
    $('[data-try-trigger]').click();
    syncTry();
  }
  function syncTry() {
    if (!tryM) return;
    tryM.querySelector('[data-try-run]').disabled = !(TRY.person && tryM.querySelector('[data-try-agree]').checked);
  }
  async function runTryOn() {
    const ep = CFG.tryon && CFG.tryon.endpoint;
    if (!ep) { toast('Virtual try-on is being set up. Coming very soon!'); return; }
    const out = tryM.querySelector('[data-try-out]'); const spin = tryM.querySelector('[data-try-spin]'); const img = tryM.querySelector('[data-try-result]'); const acts = tryM.querySelector('[data-try-acts]');
    const btn = tryM.querySelector('[data-try-run]');
    out.hidden = false; spin.hidden = false; img.hidden = true; acts.hidden = true; btn.disabled = true; btn.classList.add('is-loading');
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 120000);
      const r = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model_image: TRY.person, garment_image: TRY.garment, category: 'tops' }), signal: ctl.signal });
      clearTimeout(to);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.image) throw new Error(d.error || 'The try-on could not be created. Please try a different photo.');
      img.src = d.image; img.hidden = false; acts.hidden = false;
      const save = tryM.querySelector('[data-try-save]'); save.href = d.image;
    } catch (e) {
      toast(e.name === 'AbortError' ? 'This is taking too long. Please try again.' : e.message);
      out.hidden = true;
    } finally { spin.hidden = true; btn.classList.remove('is-loading'); syncTry(); }
  }
  if (tryM) {
    tryM.addEventListener('change', async (e) => {
      const t = e.target;
      if (t.matches('[data-try-file]') && t.files[0]) {
        const f = t.files[0];
        if (!/image\/(png|jpe?g|webp)/.test(f.type)) { toast('Please use a JPG, PNG or WEBP photo.'); return; }
        const rd = new FileReader();
        rd.onload = async () => {
          TRY.person = await shrink(rd.result, 1280);
          const p = tryM.querySelector('[data-try-person]'); p.src = TRY.person; p.hidden = false; tryM.querySelector('[data-try-ph]').hidden = true; syncTry();
        };
        rd.readAsDataURL(f); t.value = '';
      } else if (t.matches('[data-try-agree]')) syncTry();
    });
    tryM.addEventListener('click', (e) => {
      if (e.target.closest('[data-try-run]')) runTryOn();
      else if (e.target.closest('[data-try-again]')) { tryM.querySelector('[data-try-file]').click(); }
    });
  }

  /* ---------- WhatsApp enquiry: one tap sends the details + 4 images together ---------- */
  const WA = { sig: '', files: null, building: null };
  const waSig = () => JSON.stringify([st.layers, st.color, base().name]);
  // the design itself for one side: the customer's own upload when it is a single image, else the design as it will print
  async function designFile(side, id) {
    const ls = sideLayers(side); if (!ls.length) return null;
    if (ls.length === 1 && ls[0].type === 'image') {
      const l = ls[0]; let f = st.files[l.src];
      if (!f && st.assets[l.src]) { const b = await (await fetch(st.assets[l.src])).blob(); f = new File([b], 'design.png', { type: b.type || 'image/png' }); }
      if (f) { const ext = ((f.type || '').split('/')[1] || 'png').replace('svg+xml', 'svg').replace('jpeg', 'jpg'); return new File([f], `${id}-${side}-design.${ext}`, { type: f.type || 'image/png' }); }
    }
    const b = sideBox(side); if (!b) return null;
    const ppi = Math.min(300, Math.floor(2400 / Math.max(b.w, b.h)));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.w * ppi)); c.height = Math.max(1, Math.round(b.h * ppi));
    await drawLayers(c.getContext('2d'), side, ppi, -b.x0 * ppi, -b.y0 * ppi);
    return new File([await toBlob(c)], `${id}-${side}-design.png`, { type: 'image/png' });
  }
  async function buildFiles(id) {
    const out = [];
    for (const side of ['front', 'back']) {
      if (!sideLayers(side).length) continue;
      out.push(new File([await toBlob(await mockupCanvas(side), 'image/jpeg', 0.9)], `${id}-${side}-tshirt.jpg`, { type: 'image/jpeg' }));
    }
    for (const side of ['front', 'back']) { const f = await designFile(side, id); if (f) out.push(f); }
    return out;
  }
  // get the images ready in the background on the last step, so the tap can share them straight away
  function waPrepare() {
    if (PRO.step !== 'order' || !st.layers.length) return;
    const sig = waSig(); if (WA.sig === sig && (WA.files || WA.building)) return;
    WA.sig = sig; WA.files = null; WA.id = 'ZS-' + Date.now().toString(36).toUpperCase().slice(-6);
    const run = WA.building = buildFiles(WA.id).then((f) => { if (WA.building === run) { WA.files = f; WA.building = null; } return f; }).catch(() => { if (WA.building === run) WA.building = null; return null; });
  }
  let waTimer; const waSoon = () => { clearTimeout(waTimer); waTimer = setTimeout(waPrepare, 600); };
  function waText(id) {
    const q = totalQty(); const sizes = SIZES.filter((x) => st.qty[x] > 0).map((x) => `${x}×${st.qty[x]}`).join(', ');
    const lines = ['Hi ZEYOV! I designed a custom T-shirt in Zeyov Studio and would like a quote. 👕', '', `Design ID: ${id}`, `T-shirt: ${base().name} · ${base().spec}`, `Colour: ${st.color}`, `Sizes: ${sizes} (${q} pc${q === 1 ? '' : 's'})`];
    let tbc = false; let printSum = 0;
    ['front', 'back'].forEach((side) => {
      const sm = sideSummary(side); if (!sm) return; const pc = sm.pc; if (pc.tbc) tbc = true; else printSum += printPrice(side, pc.name);
      lines.push(`${side === 'front' ? 'Front' : 'Back'}: ${st.print[side] === 'Embroidery' ? 'Embroidery' : 'DTF print'} · ${fmt(pc.box.w)} × ${fmt(pc.box.h)} in · ${pc.tbc ? 'larger than A2 (price to confirm)' : pc.label}`);
      lines.push(`   Placement: ${sm.text.split(' · ').slice(2).join(' · ')}`);
      if (sm.items) lines.push(`   Design: ${sm.items.length > 400 ? sm.items.slice(0, 400) + '…' : sm.items}`);
    });
    const per = priceOf(base()) + printSum;
    lines.push(tbc ? `Approx. price: ${money(per)} per piece + print price to confirm` : `Approx. price: ${money(per)} per piece · ${money(per * q)} for ${q} pc${q === 1 ? '' : 's'}`);
    const name = (($('[data-wa-name]') || {}).value || '').trim(); const note = (($('[data-wa-note]') || {}).value || '').trim();
    if (name) lines.push(`Name: ${name}`);
    if (note) lines.push(`Note: ${note}`);
    lines.push('', 'Design images attached: T-shirt front & back with the design, and the design files.');
    return lines.join('\n');
  }
  async function waSend(btn) {
    if (btn.disabled) return;
    const num = String(CFG.whatsapp || '').replace(/\D/g, '');
    if (!num) { toast('WhatsApp is not set up yet. Please contact us.'); return; }
    if (WA.sig !== waSig() || (!WA.files && !WA.building)) { WA.sig = ''; waPrepare(); }
    const canFiles = !!(navigator.share && navigator.canShare);
    if (!WA.files) {
      btn.classList.add('is-loading'); btn.disabled = true;
      try { await WA.building; } finally { btn.classList.remove('is-loading'); btn.disabled = false; }
      if (!WA.files) { toast('Could not prepare your design images. Please try again.'); return; }
      if (canFiles) { btn.dataset.ready = '1'; toast('Your design is ready. Tap “Send design on WhatsApp” again.'); return; }
    }
    const files = WA.files; const text = waText(WA.id);
    if (canFiles && navigator.canShare({ files })) {
      // phone: one share sends the images with all the details as the caption
      try { await navigator.share({ files, text, title: `ZEYOV Studio design ${WA.id}` }); delete btn.dataset.ready; }
      catch (e) {
        if (e && e.name === 'AbortError') return;
        try { await navigator.share({ files, text }); } catch (e2) { if (e2 && e2.name !== 'AbortError') toast('Could not open the share menu. Please try again.'); }
      }
      return;
    }
    // computer: open the ZEYOV chat with every detail and save the images in the same tap
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(text + '\n\nDesign images: ' + files.map((f) => f.name).join(', '))}`, '_blank', 'noopener');
    for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); await new Promise((r) => setTimeout(r, 250)); }
    toast('WhatsApp opened with your details. Your 4 design images are saved: attach them in the chat with 📎.');
  }

  /* ---------- events ---------- */
  root.addEventListener('click', (e) => {
    const t = e.target.closest('button, summary'); if (!t) return;
    if (t.hasAttribute('data-wa-send')) { waSend(t); return; }
    const d = t.dataset;
    if (d.go) go(d.go, true);
    else if (d.mode) setMode(d.mode);
    else if (d.placePreset) { const l = sel(); if (l) applyPreset(l, d.placePreset); }
    else if (d.dl) download(d.dl);
    else if (t.hasAttribute('data-spin')) { PRO.spin ? stopSpin() : startSpin(false); }
    else if (t.hasAttribute('data-tryon-open')) openTryOn();
    else if (t.hasAttribute('data-soon')) toast('Prints larger than A2 (16.5 × 23.4 in) are coming soon. A2 is the biggest size for now.');
    else if (t.hasAttribute('data-sticky-go')) {
      if (PRO.step === 'product') go('design', true);
      else if (PRO.step === 'design') go('order', true);
      else { const ws = $('[data-wa-send]'); if (ws && !ws.disabled) ws.click(); else { const h = $('[data-wa-hint]'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast((h && h.textContent) || 'Please complete the steps first.'); } }
    }
    else if (t.hasAttribute('data-upload') || t.hasAttribute('data-add-text')) { if (PRO.mode === '3d') setMode('edit'); if (PRO.step !== 'design') go('design'); }
  });
  // on phones keep the editing panel close to the tee
  root.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-layer]') && PRO.step !== 'design') go('design'); });

  if (restoreSaved()) {
    setTimeout(() => toast('We restored your last design. Tap “Start a new design” to clear it.'), 600);
    Promise.all(st.layers.filter((l) => l.type === 'image' && !l.ink && !l.svg && st.assets[l.src]).map((l) => loadImg(st.assets[l.src]).then((im) => { l.ink = inkFrom(im); }).catch(() => {}))).then(() => renderAll());
  }
  go('product');

  // first render
  syncUndo(); renderAll();
  window.ZeyovStudio = { st, addText, addImage, printClass, sideSummary };
})();

