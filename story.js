/* Plays the rendered house frames with the scroll. LMHouse.create(canvas) -> { set(p), side(s), run(on) }, p: 0..6. */
(() => {
  const SHOTS = { day: 44, desk: 84, build: 96, inside: 64, dusk: 48 };
  // [from, to, shot]: each shot covers part of the scroll and cross-fades into the next
  const CUTS = [[0, .6, 'day'], [.6, 3.3, 'desk'], [3.3, 4.5, 'build'], [4.5, 5.35, 'inside'], [5.35, 6, 'dusk']];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, FADE = .13;
  function create(canvas) {
    const g = canvas.getContext('2d', { alpha: true }); g.imageSmoothingQuality = 'high';
    const big = Math.max(screen.width, screen.height) * Math.min(devicePixelRatio || 1, 2) > 1700 && innerWidth > 820, dir = big ? 'l' : 's', KEEP = big ? 26 : 34;
    const files = {}, bits = new Map(); let p = 0, target = 0, dir_ = 1, side = 1, on = false, last = '', t0 = 0, dirty = true, busy = 0, want = [];
    const key = (s, i) => s + i, url = (s, i) => `frames/${dir}/${s}_${String(i).padStart(3, '0')}.avif`;
    // download: every frame is fetched once, coarse steps first, so any scroll position has a picture early
    const load = (s, i) => { const k = key(s, i); if (!files[k]) { const m = new Image(); m.decoding = 'async'; files[k] = m; m.p = new Promise((ok) => { m.onload = () => { m.ok = true; dirty = true; ok(); }; m.onerror = () => { m.bad = true; ok(); }; }); m.src = url(s, i); } return files[k]; };
    const order = []; for (let i = 0; i < SHOTS.day; i += 4) order.push(['day', i]); for (const step of [16, 8, 4, 2, 1]) for (const s in SHOTS) for (let i = 0; i < SHOTS[s]; i += step) order.push([s, i]);
    load('day', 0); let n = 0; const lane = async () => { while (n < order.length) { const [s, i] = order[n++]; if (!files[key(s, i)]) await load(s, i).p; } }; const start = () => { for (let k = 0; k < 8; k++) lane(); }; document.readyState === 'complete' ? start() : addEventListener('load', start);
    // decode: only frames around the current one stay in memory, ready to draw without a hitch
    function pump() {
      while (busy < 3 && want.length) {
        const [s, i] = want.shift(), k = key(s, i); if (bits.has(k) || !load(s, i).ok) continue;
        busy++; bits.set(k, null); createImageBitmap(files[k]).then((b) => { bits.set(k, b); dirty = true; }, () => bits.delete(k)).finally(() => { busy--; trim(); pump(); });
      }
    }
    const trim = () => { for (const [k, b] of bits) { if (bits.size <= KEEP) break; if (b) { bits.delete(k); b.close(); } } };
    const touch = (k) => { const b = bits.get(k); if (b) { bits.delete(k); bits.set(k, b); } return b; };
    function ask(s, i) { want = []; for (let d = 0; d < 9; d++) for (const j of d ? [i + d * dir_, ...(d < 4 ? [i - d * dir_] : [])] : [i]) if (j >= 0 && j < SHOTS[s]) want.push([s, j]); }
    function pick(s, i) { for (let d = 0; d < SHOTS[s]; d++) for (const j of [i - d, i + d]) if (j >= 0 && j < SHOTS[s]) { const b = touch(key(s, j)); if (b) return b; if (d > 5 && files[key(s, j)] && files[key(s, j)].ok) return files[key(s, j)]; } }
    const idx = (c) => Math.round((SHOTS[c[2]] - 1) * Math.min(1, Math.max(0, (p - c[0]) / (c[1] - c[0]) * (c[2] === 'desk' ? 1.1 : 1))));
    function draw(c, a) {
      const f = Math.min(1, Math.max(0, (p - c[0]) / (c[1] - c[0]))), m = pick(c[2], idx(c)); if (!m) return;
      const z = c[2] === 'desk' ? Math.min(1, Math.max(0, (f - .46) / .32)) : 0, push = z * z * (3 - 2 * z), mw = m.naturalWidth || m.width, mh = m.naturalHeight || m.height;
      const W = canvas.width, H = canvas.height, narrow = W / H < 1.05, h0 = narrow ? H * .62 : H, k = Math.max(W / mw, h0 / mh) * (narrow ? 1 : 1.06 + (side > 0 ? .6 : .25) * push), w = mw * k, h = mh * k;
      const mix = (u, v) => u + (v - u) * push, clamp = (v, lo) => Math.max(lo, Math.min(0, v));
      // the camera moves in on the permit stamp, which sits at 73% / 75% of the desk picture
      const x = clamp(mix(narrow ? (W - w) * .5 : (W - w) * (side > 0 ? 1 : 0), narrow ? W * .56 - w * .73 : W * (side > 0 ? .4 : .68) - w * .73), W - w);
      const y = narrow ? H - h : clamp(mix((H - h) / 2, H * .55 - h * .75), H - h); g.globalAlpha = a; g.drawImage(m, x, y, w, h);
    }
    function frame(t) {
      if (!on) return; requestAnimationFrame(frame); const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (!W) return;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; g.imageSmoothingQuality = 'high'; dirty = true; }
      const dt = Math.min(60, t - t0), old = p; t0 = t; p = still ? target : Math.abs(target - p) < .0004 ? target : p + (target - p) * (1 - Math.exp(-dt / 110)); if (p !== old) dir_ = p > old ? 1 : -1;
      const n_ = Math.max(0, CUTS.findIndex((x) => p <= x[1])), c = CUTS[n_], nx = CUTS[n_ + 1], k = p.toFixed(4) + side; if (k === last && !dirty) return; last = k; dirty = false;
      ask(c[2], idx(c)); if (nx && p > c[1] - FADE * 2) want.splice(4, 0, [nx[2], 0], [nx[2], 1], [nx[2], 2]); pump();
      g.globalAlpha = 1; g.clearRect(0, 0, W, H); draw(c, 1); if (nx && p > c[1] - FADE) draw(nx, (p - c[1] + FADE) / FADE);
    }
    return { set(x) { target = Math.min(6, Math.max(0, x)); }, side(s) { side = s; dirty = true; }, run(x) { if (x === on) return; on = x; if (on) requestAnimationFrame(frame); } };
  }
  window.LMHouse = { create };
})();
