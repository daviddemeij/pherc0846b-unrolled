/* PHerc. 0846B CORE_360 — full-resolution OpenSeadragon Deep Zoom viewer + optional traces/labels */
(async function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const P = await fetch("turns.json").then((r) => r.json());
  const turns = P.turns; // left-to-right upright order: w=-4 .. w=-19
  const byNumber = Object.fromEntries(turns.map((v) => [v.t, v]));

  const ovCanvas = $("ov");
  const ovCtx = ovCanvas.getContext("2d");
  const legendEl = $("legend");

  const LABEL_COLORS = {
    confirmed: { stroke: "#2b7de9", fill: "rgba(43,125,233,0.11)", badge: "rgba(20,70,150,0.88)", name: "Confirmed FL" },
    vincent: { stroke: "#a26df0", fill: "rgba(162,109,240,0.11)", badge: "rgba(95,52,155,0.88)", name: "Verified" },
    clear: { stroke: "#22c57a", fill: "rgba(34,197,122,0.10)", badge: "rgba(18,112,68,0.88)", name: "New clear" },
    uncertain: { stroke: "#f59e0b", fill: "rgba(245,158,11,0.10)", badge: "rgba(155,95,8,0.88)", name: "New uncertain" },
  };
  let labelData = null;
  fetch("labels.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      labelData = d;
      if (d && d.items) {
        legendEl.innerHTML =
          `<span><i style="background:${LABEL_COLORS.confirmed.stroke}"></i>Confirmed FL</span>` +
          `<span><i style="background:${LABEL_COLORS.vincent.stroke}"></i>Verified</span>` +
          `<span><i style="background:${LABEL_COLORS.clear.stroke}"></i>New clear</span>` +
          `<span><i style="background:${LABEL_COLORS.uncertain.stroke}"></i>New uncertain (&middot;)</span>`;
        drawOverlay();
      }
    })
    .catch(() => {});

  const dzi = (name) => ({
    Image: {
      xmlns: "http://schemas.microsoft.com/deepzoom/2008",
      Url: name + "_files/",
      Format: "jpg",
      Overlap: "0",
      TileSize: String(P.tile),
      Size: { Width: String(P.width), Height: String(P.height) },
    },
  });

  const viewer = OpenSeadragon({
    id: "view",
    drawer: "canvas",
    showNavigationControl: false,
    showNavigator: true,
    navigatorId: "strip",
    navigatorBorderColor: "#f0cf6b",
    navigatorBackground: "#060606",
    maxZoomPixelRatio: 4,
    minZoomImageRatio: 0.9,
    visibilityRatio: 0.3,
    animationTime: 0.6,
    imageLoaderLimit: 12,
    maxImageCacheCount: 900,
    gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true },
    gestureSettingsTouch: { clickToZoom: false, dblClickToZoom: true },
  });

  const add = (o) => new Promise((ok, no) => viewer.addTiledImage({ ...o, success: (e) => ok(e.item), error: no }));
  const scan = await add({ tileSource: dzi("scan") });
  const ink = await add({ tileSource: dzi("ink"), compositeOperation: "multiply", opacity: 0.85 });
  const raw = await add({ tileSource: dzi("raw"), opacity: 0 });

  const toView = (x, y) => scan.imageToViewportCoordinates(x, y);
  const toImage = (p) => scan.viewportToImageCoordinates(p);
  const toScreen = (ix, iy) => viewer.viewport.pixelFromPoint(toView(ix, iy), true);

  for (const v of turns) {
    const e = document.createElement("div");
    e.className = "turn" + (v.label ? " star" : "");
    e.textContent = v.label ? `w=${v.t} ★ ${v.label}` : `w=${v.t}`;
    v.el = e;
    viewer.addOverlay({
      element: e,
      location: toView(v.x + 12, v.y),
      placement: OpenSeadragon.Placement.BOTTOM_LEFT,
      checkResize: false,
    });
  }

  const steps = [
    [0.1, "1 mm"], [0.2, "2 mm"], [0.5, "5 mm"],
    [1, "1 cm"], [2, "2 cm"], [5, "5 cm"],
    [10, "10 cm"], [20, "20 cm"], [50, "50 cm"], [100, "1 m"],
  ];

  function drawOverlay() {
    const vw = ovCanvas.clientWidth || 1;
    const vh = ovCanvas.clientHeight || 1;
    const dpr = window.devicePixelRatio || 1;
    if (ovCanvas.width !== Math.round(vw * dpr) || ovCanvas.height !== Math.round(vh * dpr)) {
      ovCanvas.width = Math.round(vw * dpr);
      ovCanvas.height = Math.round(vh * dpr);
    }
    ovCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ovCtx.clearRect(0, 0, vw, vh);

    const show = $("labels").checked && labelData && labelData.items;
    legendEl.hidden = !show;
    if (!show) return;

    const k = scan.viewportToImageZoom(viewer.viewport.getZoom(true));
    const sw = Math.max(1.6, Math.min(5.5, 4.2 * k));
    ovCtx.lineCap = "round";
    ovCtx.lineJoin = "round";

    for (const it of labelData.items) {
      const [bx0, by0, bx1, by1] = it.box;
      const p0 = toScreen(bx0, by0);
      const p1 = toScreen(bx1, by1);
      if (p1.x < -30 || p0.x > vw + 30 || p1.y < -30 || p0.y > vh + 30) continue;

      const c = LABEL_COLORS[it.status] || LABEL_COLORS.uncertain;
      const bw = Math.max(2, p1.x - p0.x);
      const bh = Math.max(2, p1.y - p0.y);

      // Subtle rounded bounding box
      ovCtx.fillStyle = c.fill;
      ovCtx.strokeStyle = c.stroke;
      ovCtx.lineWidth = 1.25;
      ovCtx.globalAlpha = 0.85;
      const rad = Math.min(4, bw * 0.2, bh * 0.2);
      ovCtx.beginPath();
      ovCtx.moveTo(p0.x + rad, p0.y);
      ovCtx.lineTo(p1.x - rad, p0.y);
      ovCtx.quadraticCurveTo(p1.x, p0.y, p1.x, p0.y + rad);
      ovCtx.lineTo(p1.x, p1.y - rad);
      ovCtx.quadraticCurveTo(p1.x, p1.y, p1.x - rad, p1.y);
      ovCtx.lineTo(p0.x + rad, p1.y);
      ovCtx.quadraticCurveTo(p0.x, p1.y, p0.x, p1.y - rad);
      ovCtx.lineTo(p0.x, p0.y + rad);
      ovCtx.quadraticCurveTo(p0.x, p0.y, p0.x + rad, p0.y);
      ovCtx.closePath();
      ovCtx.fill();
      ovCtx.stroke();

      // Hand-traced polylines
      if (it.strokes && it.strokes.length) {
        ovCtx.strokeStyle = c.stroke;
        ovCtx.lineWidth = sw;
        ovCtx.globalAlpha = 0.78;
        for (const poly of it.strokes) {
          if (poly.length < 2) continue;
          ovCtx.beginPath();
          const s0 = toScreen(poly[0][0], poly[0][1]);
          ovCtx.moveTo(s0.x, s0.y);
          for (let i = 1; i < poly.length; i++) {
            const si = toScreen(poly[i][0], poly[i][1]);
            ovCtx.lineTo(si.x, si.y);
          }
          ovCtx.stroke();
        }
      }

      // Greek letter glyph badge when box is big enough
      if (bw >= 14) {
        const fs = Math.max(10, Math.min(15, Math.round(bw * 0.42)));
        ovCtx.font = `700 ${fs}px Georgia, "Times New Roman", serif`;
        const txt = it.status === "uncertain" ? `${it.glyph}·` : it.glyph;
        const tw = ovCtx.measureText(txt).width;
        const bx = p0.x;
        const by = Math.max(2, p0.y - fs - 4);
        ovCtx.globalAlpha = 0.92;
        ovCtx.fillStyle = c.badge;
        ovCtx.fillRect(bx, by, tw + 6, fs + 3);
        ovCtx.fillStyle = "#ffffff";
        ovCtx.textBaseline = "top";
        ovCtx.fillText(txt, bx + 3, by + 1);
      }
    }
    ovCtx.globalAlpha = 1.0;
  }

  function labels() {
    const k = scan.viewportToImageZoom(viewer.viewport.getZoom(true));
    for (const v of turns) {
      v.el.style.visibility = v.W * k > 44 || (v.label && v.W * k > 18) ? "visible" : "hidden";
    }
    const pxPerCm = (k * 1e4) / P.um;
    const [n, name] = steps.filter((s) => s[0] * pxPerCm <= 180).pop() || steps[0];
    $("ruler").firstElementChild.style.width = Math.max(20, Math.round(n * pxPerCm)) + "px";
    $("ruler").lastElementChild.textContent = name;
    drawOverlay();
  }
  viewer.addHandler("update-viewport", labels);
  viewer.addHandler("animation", drawOverlay);
  viewer.addHandler("resize", drawOverlay);

  const nodes = {};
  const loadCoords = (v) => (nodes[v.t] ||= fetch(v.bin).then((r) => r.arrayBuffer()).then((b) => new Int16Array(b)));

  function place(v, c, x, y) {
    const j = ((x - v.x) / v.W) * v.cols - 0.5;
    const i = ((y - v.y) / v.H) * v.rows - 0.5;
    const j0 = Math.floor(j), i0 = Math.floor(i);
    if (i0 < 0 || j0 < 0 || i0 + 1 >= v.rows || j0 + 1 >= v.cols) return null;
    const fi = i - i0, fj = j - j0;
    const out = [0, 0, 0];
    let sum = 0;
    const wts = [
      [i0, j0, (1 - fi) * (1 - fj)],
      [i0, j0 + 1, (1 - fi) * fj],
      [i0 + 1, j0, fi * (1 - fj)],
      [i0 + 1, j0 + 1, fi * fj],
    ];
    for (const [a, b, w] of wts) {
      const k = 3 * (a * v.cols + b);
      if (c[k] < 0) continue;
      sum += w;
      out[0] += w * c[k];
      out[1] += w * c[k + 1];
      out[2] += w * c[k + 2];
    }
    return sum > 0.3 ? out.map((q) => Math.round(q / sum)) : null;
  }

  function findLabel(x, y) {
    if (!$("labels").checked || !labelData || !labelData.items) return null;
    let best = null, bestA = Infinity;
    for (const it of labelData.items) {
      const [x0, y0, x1, y1] = it.box;
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) {
        const a = (x1 - x0) * (y1 - y0);
        if (a < bestA) { best = it; bestA = a; }
      }
    }
    return best;
  }

  async function find(x, y) {
    for (const v of turns) {
      if (x < v.x || x > v.x + v.W || y < v.y || y > v.y + v.H) continue;
      const p = place(v, await loadCoords(v), x, y);
      if (p) return { v, p, x, y, hit: findLabel(x, y) };
    }
    return null;
  }

  let hover = 0;
  new OpenSeadragon.MouseTracker({
    element: viewer.container,
    moveHandler: async (e) => {
      const q = toImage(viewer.viewport.pointFromPixel(e.position));
      const me = ++hover;
      const f = await find(q.x, q.y);
      if (me !== hover) return;
      if (!f) { $("where").textContent = ""; return; }
      const cm = ((q.x * P.um) / 1e4).toFixed(1);
      const ltxt = f.hit ? ` · ${f.hit.glyph} (${f.hit.raw_status})` : "";
      $("where").textContent = `w=${f.v.t} · ${cm} cm · z ${f.p[0]}  y ${f.p[1]}  x ${f.p[2]}${ltxt}`;
    },
  }).setTracking(true);

  let pin = null;
  let timer = 0;
  const note = (t) => {
    $("note").textContent = t;
    $("note").classList.add("on");
    clearTimeout(timer);
    timer = setTimeout(() => $("note").classList.remove("on"), 2600);
  };

  const makeLink = (f) => {
    const u = new URL(location.href);
    const lflag = $("labels").checked ? "&labels=1" : "";
    u.hash = `z=${f.p[0]}&y=${f.p[1]}&x=${f.p[2]}&zoom=${viewer.viewport.getZoom().toPrecision(4)}&ink=${$("ink").value}&turn=${f.v.t}${lflag}`;
    return u.href;
  };

  function showCard(f) {
    if (pin) viewer.removeOverlay(pin);
    pin = document.createElement("div");
    pin.className = "pin";
    viewer.addOverlay({ element: pin, location: toView(f.x, f.y), checkResize: false });
    const v = f.v;
    const zyx = `${f.p[0]} ${f.p[1]} ${f.p[2]}`;
    const cm = ((f.x * P.um) / 1e4).toFixed(1);
    const stats =
      v.blind_r_gt05 != null
        ? `R=${v.r_gt05.toFixed(2)}% &middot; B=${v.blind_r_gt05.toFixed(2)}% &middot; R/B=${v.rb_ratio}&times;`
        : `R=${v.r_gt05.toFixed(2)}% &middot; ${v.n_strokes} strokes`;
    const hitHtml = f.hit
      ? `<div style="color:${(LABEL_COLORS[f.hit.status] || LABEL_COLORS.uncertain).stroke};font-weight:600">Letter: ${f.hit.glyph} (${f.hit.letter}, ${f.hit.raw_status})</div>`
      : "";
    const c = $("card");
    c.innerHTML = `
      <b>w=${v.t}${v.label ? " &middot; " + v.label : ""}</b>
      ${hitHtml}
      <div>${cm} cm along strip &middot; ${v.cm2.toFixed(1)} cm&sup2;</div>
      <div>${stats}</div>
      <div>Scan (z y x): <code>${zyx}</code></div>
      <button type="button" id="copy-zyx">Copy z y x</button>
      <button type="button" id="copy-link">Copy link</button>
      <button type="button" id="close-card">Close</button>
    `;
    c.hidden = false;
    $("copy-zyx").onclick = () => navigator.clipboard?.writeText(zyx).then(() => note("Copied " + zyx));
    $("copy-link").onclick = () => {
      const l = makeLink(f);
      history.replaceState(null, "", new URL(l).hash);
      navigator.clipboard?.writeText(l).then(() => note("Link copied"));
    };
    $("close-card").onclick = () => {
      if (pin) { viewer.removeOverlay(pin); pin = null; }
      c.hidden = true;
    };
  }

  viewer.addHandler("canvas-click", async (e) => {
    if (!e.quick) return;
    const q = toImage(viewer.viewport.pointFromPixel(e.position));
    const f = await find(q.x, q.y);
    if (f) showCard(f);
    else {
      if (pin) { viewer.removeOverlay(pin); pin = null; }
      $("card").hidden = true;
    }
  });

  const toTurn = (t, padFrac = 0.03) => {
    const v = byNumber[t];
    if (!v) return note(`Available windings: w=${turns[0].t} to w=${turns[turns.length - 1].t}`);
    const padX = v.W * padFrac;
    viewer.viewport.fitBounds(scan.imageToViewportRectangle(v.x - padX, v.y - 160, v.W + 2 * padX, v.H + 260));
    note(`w=${v.t}${v.label ? " — " + v.label : ""} (${v.cm2.toFixed(1)} cm²)`);
  };

  async function toPoint(z, y, x, zoom, turn) {
    note("Looking for that place...");
    let best = { d: Infinity };
    const cand = turn && byNumber[turn] ? [byNumber[turn]] : turns;
    for (const v of cand) {
      if (z < v.z_min - 300 || z > v.z_max + 300) continue;
      const c = await loadCoords(v);
      for (let k = 0; k < c.length; k += 3) {
        if (c[k] < 0) continue;
        const d = (c[k] - z) ** 2 + (c[k + 1] - y) ** 2 + (c[k + 2] - x) ** 2;
        if (d < best.d) {
          const idx = k / 3;
          best = { d, v, i: Math.floor(idx / v.cols), j: idx % v.cols, p: [c[k], c[k + 1], c[k + 2]] };
        }
      }
    }
    if (!best.v) return note("No surface at those coordinates");
    const fx = best.v.x + ((best.j + 0.5) / best.v.cols) * best.v.W;
    const fy = best.v.y + ((best.i + 0.5) / best.v.rows) * best.v.H;
    const f = { v: best.v, p: best.p, x: fx, y: fy, hit: findLabel(fx, fy) };
    viewer.viewport.zoomTo(zoom || scan.imageToViewportZoom(0.9), null, true);
    viewer.viewport.panTo(toView(f.x, f.y), true);
    showCard(f);
    const mm = (Math.sqrt(best.d) * P.volume_um) / 1000;
    note(mm < 0.6 ? `w=${f.v.t}` : `Nearest sheet w=${f.v.t} (${mm.toFixed(1)} mm away)`);
  }

  $("tools").addEventListener("submit", (e) => {
    e.preventDefault();
    const n = ($("goto").value.match(/-?\d+(\.\d+)?/g) || []).map(Number);
    if (n.length === 1) {
      let wid = Math.round(n[0]);
      if (wid > 0 && byNumber[-wid] && !byNumber[wid]) wid = -wid;
      toTurn(wid);
    } else if (n.length >= 3) {
      toPoint(n[0], n[1], n[2]);
    } else {
      note("Enter a winding (e.g. -15) or z y x");
    }
  });

  function layers() {
    const isRaw = $("raw").checked;
    const paper = $("scan").checked && !isRaw;
    if (isRaw) {
      scan.setOpacity(0);
      ink.setOpacity(0);
      raw.setOpacity(1);
    } else {
      raw.setOpacity(0);
      scan.setOpacity(paper ? 1 : 0);
      ink.setOpacity(paper ? $("ink").value / 100 : 1);
    }
    document.body.classList.toggle("white", !paper && !isRaw);
    document.body.classList.toggle("raw", isRaw);
  }
  $("ink").addEventListener("input", layers);
  $("scan").addEventListener("change", () => { if ($("scan").checked) $("raw").checked = false; layers(); });
  $("raw").addEventListener("change", layers);
  $("labels").addEventListener("change", drawOverlay);

  const walk = (delta) => {
    const c = toImage(viewer.viewport.getCenter()).x;
    const near = turns.reduce((a, b) => (Math.abs(b.x + b.W / 2 - c) < Math.abs(a.x + a.W / 2 - c) ? b : a));
    const idx = Math.max(0, Math.min(turns.length - 1, turns.indexOf(near) + delta));
    toTurn(turns[idx].t);
  };
  addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" && e.target.type === "text") return;
    if (e.key === "Escape") $("about").hidden = true;
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    e.stopPropagation();
    walk(e.key === "ArrowRight" ? 1 : -1);
  }, true);
  $("prev").onclick = () => walk(-1);
  $("next").onclick = () => walk(1);
  $("jmp-p1").onclick = () => toTurn(-15);
  $("jmp-p2").onclick = () => toTurn(-8);
  $("about-open").onclick = () => { $("about").hidden = false; };
  $("about-close").onclick = () => { $("about").hidden = true; };
  $("about").onclick = (e) => { if (e.target === $("about")) $("about").hidden = true; };

  $("sub").textContent = `${turns.length} windings · ${(P.total_cm / 100).toFixed(2)} m · ${P.total_cm2.toFixed(0)} cm² · ${P.um.toFixed(1)} µm/px Deep Zoom`;
  $("about-stats").textContent =
    `PHerc. 0846B is a carbonised papyrus scroll scanned at ${P.volume_um} µm. ` +
    `This Deep Zoom strip shows ${turns.length} consecutive full-360° windings (${P.total_cm.toFixed(0)} cm / ${(P.total_cm / 100).toFixed(2)} m long, ` +
    `${P.height_cm.toFixed(1)} cm tall, ${P.total_cm2.toFixed(0)} cm² valid area, ${P.width.toLocaleString()} × ${P.height.toLocaleString()} px) ` +
    `extracted from pure-CT WSM v3 (CORE_360, overlap 76) and rotated 180° upright.`;

  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("labels") === "1") $("labels").checked = true;
  if (h.has("ink")) { $("ink").value = h.get("ink"); layers(); }
  if (h.has("z")) toPoint(+h.get("z"), +h.get("y"), +h.get("x"), +h.get("zoom") || 0, +h.get("turn") || 0);
  else if (h.has("turn")) toTurn(+h.get("turn"));
  else if (P.start_rect) {
    const v = viewer.viewport;
    const springs = [v.zoomSpring, v.centerSpringX, v.centerSpringY];
    const [sx, sy, sw, sh] = P.start_rect;
    v.goHome(true);
    setTimeout(() => {
      springs.forEach((q) => { q.animationTime = 2.6; });
      v.fitBounds(scan.imageToViewportRectangle(sx - 60, sy - 80, sw + 120, sh + 160));
      setTimeout(() => springs.forEach((q) => { q.animationTime = 0.6; }), 2800);
    }, 800);
  }
  labels();
  window.viewer = viewer;
})();
