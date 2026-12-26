/* PHerc. 0846B v3-contour — OpenSeadragon 5.0.1 Deep Zoom viewer */
(async function () {
  "use strict";
  const $ = (id) => document.getElementById(id);

  const [meta, labelsData] = await Promise.all([
    fetch("meta.json").then((r) => r.json()),
    fetch("labels.json").then((r) => r.json()),
  ]);

  const W = meta.width;
  const H = meta.height;

  // Populate subtitle & Mesh QA modal dynamically from verified meta.json
  $("sub").textContent =
    `${meta.wraps} packed intact 360° hero wraps · ${meta.area_cm2.toFixed(2)} cm² · ` +
    `z=[${meta.z_range[0]}..${meta.z_range[1]}] · ${meta.um_per_px.toFixed(1)} µm/px upright`;

  function populateQaModal() {
    const p = meta.provenance;
    const cal = p.calibration;
    const m = p.models;
    const cards = [
      ["Geometry Field", `${p.villa} · merge_workers=${p.merge_workers}`, `ov=${p.tile_ov}, trim=${p.border_trim}, pure CT (max_snap_vx=${p.max_snap_vx.toFixed(1)})`],
      ["Hero Sheet", `${meta.wraps} packed wraps · ${meta.area_cm2} cm²`, `${W.toLocaleString()} × ${H} px @ ${meta.um_per_px.toFixed(1)} µm/px · fill ${meta.valid_fill_pct}%`],
      ["Mesh Distortion", `SD4 p50/p95 = ${p.sd4_p50}/${p.sd4_p95}`, `sr p50/p95 = ${p.sr_p50}/${p.sr_p95} · ${p.n_tris.toLocaleString()} tris`],
      ["Topology & Ghost", `self_ov=${p.self_overlap_pct}% · flips=${p.flipped_tris}`, `ghostkit=${p.ghostkit_verdict} (${p.ghostkit_pct_4vx}% ≤ 4 vx)`],
      ["Calib: P1_b03", `med ${cal.P1_b03.med_dist_vx.toFixed(2)} vx`, `${cal.P1_b03.pct_le_5vx.toFixed(2)}% ≤ 5 vx (n=${cal.P1_b03.n_in_bbox} in z)`],
      ["Calib: P2_g161 / L3", `P2 ${cal.P2_g161.med_dist_vx.toFixed(2)} vx · L3 ${cal.L3_all.med_dist_vx.toFixed(2)} vx`, `P2 ${cal.P2_g161.pct_le_5vx.toFixed(2)}% ≤ 5 vx · L3 ${cal.L3_all.pct_le_5vx.toFixed(0)}% ≤ 5 vx (n=${cal.L3_all.n_in_bbox})`],
      ["Reader V5 Ink", `SHA ${m.rv5_sha256_prefix}`, `${m.rv5_order} · max ${m.rv5_max}/255 (mean ${m.rv5_mean_valid})`],
      ["Studio Parent Ink", `SHA ${m.studio_sha256_prefix}`, `${m.studio_order} · max ${m.studio_max}/255 (mean ${m.studio_mean_valid})`],
      ["Compute & Cost", p.render_device, `Vast spend: $${p.vast_spend_usd.toFixed(2)} · upright 180°`],
    ];
    $("qa-stats").innerHTML = cards
      .map(([k, v, s]) => `<div class="stat-card"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`)
      .join("");

    const seams = meta.seam_diffs
      .map((s) => `${s.seam}: rv5_med=${s.rv5_med_abs_diff}, stu_med=${s.stu_med_abs_diff}`)
      .join(" · ");
    const r2Rows = Object.entries(p.r2_objects)
      .map(([fn, info]) => `<div><b>${fn}</b> — ${(info.bytes / 1e6).toFixed(2)} MB · sha256 <code>${info.sha256_prefix}…</code></div>`)
      .join("");
    $("qa-r2").innerHTML =
      `<div><b>R2 Prefix:</b> <code>${p.r2_prefix}</code></div>` +
      r2Rows +
      `<div style="margin-top:6px"><b>Chunk overlap seams (128 map px):</b> ${seams}</div>` +
      `<div><b>TTA passes=4 windows:</b> P1_b03 (16118..17558), P2_g161 (chunk3_bench), top_unread (12694..13718)</div>`;
  }
  populateQaModal();

  // OpenSeadragon 5.0.1 setup
  const dzi = (name) => `dzi/${name}.dzi`;
  const viewer = OpenSeadragon({
    id: "view",
    drawer: "canvas",
    showNavigationControl: false,
    showNavigator: false, // Custom dual-band full-width panorama minimap below!
    maxZoomPixelRatio: 8,
    minZoomImageRatio: 0.92,
    visibilityRatio: 0.25,
    animationTime: 0.5,
    blendTime: 0.12,
    imageLoaderLimit: 14,
    maxImageCacheCount: 900,
    constrainDuringPan: true,
    gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true },
    gestureSettingsTouch: { clickToZoom: false, dblClickToZoom: true },
  });

  const add = (o) => new Promise((ok, no) => viewer.addTiledImage({ ...o, success: (e) => ok(e.item), error: no }));
  const [papyrusLayer, ctLayer, rv5Layer, studioLayer, pairedLayer, carbonLayer] = await Promise.all([
    add({ tileSource: dzi("papyrus"), opacity: 1 }),
    add({ tileSource: dzi("ct"), opacity: 0 }),
    add({ tileSource: dzi("rv5"), opacity: 0 }),
    add({ tileSource: dzi("studio"), opacity: 0 }),
    add({ tileSource: dzi("paired"), opacity: 0 }),
    add({ tileSource: dzi("carbon"), compositeOperation: "multiply", opacity: 0.85 }),
  ]);

  const refItem = papyrusLayer;
  const toView = (x, y) => refItem.imageToViewportCoordinates(x, y);
  const toImage = (p) => refItem.viewportToImageCoordinates(p);
  const toScreen = (ix, iy) => viewer.viewport.pixelFromPoint(toView(ix, iy), true);

  let curMode = "papyrus";
  let lastModel = "rv5";
  const MODE_DESC = {
    papyrus: "<b>Papyrus</b> · warm-tinted real L0 CT + carbon ink composite preview (RV5 + Studio)",
    ct: "<b>CT</b> · unedited grayscale real L0 CT (pure-CT geometry check)",
    rv5: "<b>RV5</b> · linear 0–255 Reader V5 (<code>f0b95b10be83</code>, reverse=True, TTA on P1/P2/top)",
    studio: "<b>Studio</b> · linear 0–255 Studio parent (<code>ec1f239a9764</code>, stride=64 Hann)",
    paired: "<b>Paired</b> · RV5 (cyan) + Studio (gold) over real L0 CT",
  };

  function applyLayers() {
    const rawChecked = $("raw-linear").checked;
    const inkFrac = Number($("ink").value) / 100;
    $("ink-val").textContent = `${Math.round(inkFrac * 100)}%`;

    document.querySelectorAll("#layer-seg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === curMode);
    });
    document.body.className = `mode-${curMode}` + (rawChecked ? " raw-active" : "");

    papyrusLayer.setOpacity(0);
    ctLayer.setOpacity(0);
    rv5Layer.setOpacity(0);
    studioLayer.setOpacity(0);
    pairedLayer.setOpacity(0);
    carbonLayer.setOpacity(0);

    if (rawChecked) {
      const m = curMode === "studio" ? "studio" : curMode === "rv5" ? "rv5" : lastModel;
      if (m === "studio") studioLayer.setOpacity(1);
      else rv5Layer.setOpacity(1);
      $("mode-badge").innerHTML =
        `<b>RAW LINEAR 0–255 (unedited)</b> · ${m === "studio" ? "Studio ec1f239a9764" : "Reader V5 f0b95b10be83"}`;
      $("ink").disabled = true;
      return;
    }

    $("ink").disabled = curMode === "ct" || curMode === "rv5" || curMode === "studio";
    if (curMode === "papyrus") {
      papyrusLayer.setOpacity(1);
      carbonLayer.setOpacity(inkFrac);
    } else if (curMode === "ct") {
      ctLayer.setOpacity(1);
    } else if (curMode === "rv5") {
      lastModel = "rv5";
      rv5Layer.setOpacity(1);
    } else if (curMode === "studio") {
      lastModel = "studio";
      studioLayer.setOpacity(1);
    } else if (curMode === "paired") {
      ctLayer.setOpacity(1);
      pairedLayer.setOpacity(inkFrac);
    }
    $("mode-badge").innerHTML = MODE_DESC[curMode];
  }

  document.querySelectorAll("#layer-seg button").forEach((btn) => {
    btn.onclick = () => {
      curMode = btn.dataset.mode;
      if (curMode === "rv5" || curMode === "studio") lastModel = curMode;
      $("raw-linear").checked = false;
      applyLayers();
    };
  });
  $("ink").addEventListener("input", applyLayers);
  $("raw-linear").addEventListener("change", applyLayers);
  $("labels").addEventListener("change", drawOverlay);

  // Lazy load coords.bin for instant hover/click (z, y, x)
  let coordsPromise = null;
  const getCoords = () =>
    (coordsPromise ||= fetch("coords.bin").then((r) => r.arrayBuffer()).then((b) => new Int16Array(b)));

  function lookupCoord(ix, iy) {
    if (!coordsReady) return null;
    const cols = meta.coord_cols;
    const rows = meta.coord_rows;
    const j = (ix / W) * cols - 0.5;
    const i = (iy / H) * rows - 0.5;
    const j0 = Math.floor(j);
    const i0 = Math.floor(i);
    if (i0 < 0 || j0 < 0 || i0 + 1 >= rows || j0 + 1 >= cols) return null;
    const fi = i - i0;
    const fj = j - j0;
    const out = [0, 0, 0];
    let sum = 0;
    for (const [r, c, w] of [
      [i0, j0, (1 - fi) * (1 - fj)],
      [i0, j0 + 1, (1 - fi) * fj],
      [i0 + 1, j0, fi * (1 - fj)],
      [i0 + 1, j0 + 1, fi * fj],
    ]) {
      const k = 3 * (r * cols + c);
      if (coordsReady[k] < 0) continue;
      sum += w;
      out[0] += w * coordsReady[k];
      out[1] += w * coordsReady[k + 1];
      out[2] += w * coordsReady[k + 2];
    }
    return sum > 0.35 ? out.map((v) => Math.round(v / sum)) : null;
  }

  let coordsReady = null;
  getCoords().then((arr) => { coordsReady = arr; }).catch(() => {});

  // Overlay canvas with zero-overlap dynamic badge collision avoidance
  const ovCanvas = $("ov");
  const ovCtx = ovCanvas.getContext("2d");

  function boxesOverlap(a, b, pad = 2) {
    return !(a.x + a.w + pad <= b.x || b.x + b.w + pad <= a.x || a.y + a.h + pad <= b.y || b.y + b.h + pad <= a.y);
  }

  function placeBadge(desiredX, desiredY, txt, fill, textCol, placed, vw, vh) {
    ovCtx.font = "700 11px ui-monospace, Menlo, monospace";
    const tw = ovCtx.measureText(txt).width;
    const bw = Math.ceil(tw + 10);
    const bh = 17;
    const candidates = [
      [desiredX - bw / 2, desiredY],
      [desiredX - bw / 2, desiredY - bh - 4],
      [desiredX - bw / 2, desiredY + bh + 4],
      [desiredX - bw - 4, desiredY],
      [desiredX + 4, desiredY],
    ];
    for (const [cx, cy] of candidates) {
      const bx = Math.max(4, Math.min(vw - bw - 4, cx));
      const by = Math.max(36, Math.min(vh - bh - 34, cy));
      const rect = { x: bx, y: by, w: bw, h: bh };
      if (placed.every((r) => !boxesOverlap(r, rect))) {
        placed.push(rect);
        ovCtx.fillStyle = fill;
        ovCtx.fillRect(bx, by, bw, bh);
        ovCtx.fillStyle = textCol;
        ovCtx.textBaseline = "middle";
        ovCtx.fillText(txt, bx + 5, by + bh / 2 + 0.5);
        return rect;
      }
    }
    return null;
  }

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

    // Subtle bowtie-gap ticks at top edge when reasonably zoomed in
    const k = refItem.viewportToImageZoom(viewer.viewport.getZoom(true));
    if (k >= 0.08) {
      ovCtx.fillStyle = "rgba(240, 207, 107, 0.25)";
      for (const [gx0, gx1] of meta.bowtie_gaps) {
        const s0 = toScreen(gx0, 0);
        const s1 = toScreen(gx1, 0);
        if (s1.x < 0 || s0.x > vw) continue;
        const w = Math.max(2, s1.x - s0.x);
        ovCtx.fillRect(s0.x, Math.max(0, s0.y - 6), w, 4);
      }
    }

    if (!$("labels").checked) return;

    const placed = [];

    // 1. Human page spans (strictly z in [5004..5496], dist <= 10 vx)
    for (const sp of labelsData.human_page_spans) {
      const p0 = toScreen(sp.x0, 0);
      const p1 = toScreen(sp.x1, H);
      if (p1.x < -20 || p0.x > vw + 20) continue;
      ovCtx.save();
      ovCtx.strokeStyle = sp.color;
      ovCtx.lineWidth = 2;
      ovCtx.beginPath();
      ovCtx.moveTo(p0.x, Math.max(30, p0.y - 6));
      ovCtx.lineTo(p1.x, Math.max(30, p0.y - 6));
      ovCtx.stroke();
      ovCtx.restore();
      if (p1.x - p0.x > 36) {
        placeBadge(
          (p0.x + p1.x) / 2,
          Math.max(36, p0.y - 28),
          `${sp.label} (human trace)`,
          sp.color === "#22c57a" ? "rgba(16,96,58,0.92)" : "rgba(116,32,128,0.92)",
          "#ffffff",
          placed,
          vw,
          vh
        );
      }
    }

    // 2. AI dual-ink candidate regions (dashed cyan, strictly labeled as unverified!)
    for (const c of labelsData.ai_candidates) {
      if (c.kind === "known_text_tta") continue;
      const p0 = toScreen(c.x0, 0);
      const p1 = toScreen(c.x1, H);
      if (p1.x < -20 || p0.x > vw + 20) continue;
      const bw = Math.max(4, p1.x - p0.x);
      if (bw < 18) continue;
      ovCtx.save();
      ovCtx.strokeStyle = "rgba(89,212,255,0.75)";
      ovCtx.setLineDash([5, 4]);
      ovCtx.lineWidth = 1.5;
      ovCtx.strokeRect(p0.x, p0.y, bw, p1.y - p0.y);
      ovCtx.restore();
      if (bw > 44) {
        placeBadge(
          (p0.x + p1.x) / 2,
          Math.min(vh - 54, p1.y + 8),
          `AI cand: ${c.tag} (${c.score.toFixed(2)})`,
          "rgba(11,56,74,0.90)",
          "#9be4ff",
          placed,
          vw,
          vh
        );
      }
    }

    // 3. Human verified 3D letters (δ, η, τ, ι) — high priority, hidden at extreme zoom-out
    if (k >= 0.35) {
      for (const lt of labelsData.human_letters) {
        const s = toScreen(lt.x, lt.y);
        if (s.x < -30 || s.x > vw + 30 || s.y < -30 || s.y > vh + 30) continue;
        const col = lt.status === "clear" ? "#22c57a" : "#f59e0b";
        const bg = lt.status === "clear" ? "rgba(14,102,60,0.95)" : "rgba(140,86,8,0.95)";
        const r = Math.max(5, Math.min(18, 9 * k));
        ovCtx.save();
        ovCtx.strokeStyle = col;
        ovCtx.fillStyle = lt.status === "clear" ? "rgba(34,197,122,0.16)" : "rgba(245,158,11,0.16)";
        ovCtx.lineWidth = 2;
        ovCtx.beginPath();
        ovCtx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ovCtx.fill();
        ovCtx.stroke();
        ovCtx.restore();
        const badgeTxt = `${lt.glyph} ${lt.letter} (${lt.dist_vx.toFixed(1)}vx)`;
        placeBadge(s.x, s.y - r - 20, badgeTxt, bg, "#ffffff", placed, vw, vh);
      }
    }
  }

  // Minimap (dual-band full 23,958 px strip + live viewport indicator)
  const mmCanvas = $("mm-ov");
  const mmCtx = mmCanvas.getContext("2d");
  const mmEl = $("minimap");
  const mmVp = $("mm-vp");

  function drawMinimapMarkers() {
    const mw = mmEl.clientWidth || 1;
    const mh = mmEl.clientHeight || 1;
    const dpr = window.devicePixelRatio || 1;
    if (mmCanvas.width !== Math.round(mw * dpr) || mmCanvas.height !== Math.round(mh * dpr)) {
      mmCanvas.width = Math.round(mw * dpr);
      mmCanvas.height = Math.round(mh * dpr);
    }
    mmCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mmCtx.clearRect(0, 0, mw, mh);

    // Bowtie gap hairlines along top
    mmCtx.fillStyle = "rgba(0,0,0,0.55)";
    for (const [gx0, gx1] of meta.bowtie_gaps) {
      const px = (gx0 / W) * mw;
      const pw = Math.max(1, ((gx1 - gx0) / W) * mw);
      mmCtx.fillRect(px, 0, pw, 4);
    }

    // Verified human P1 / P2 bars
    for (const sp of labelsData.human_page_spans) {
      const x0 = (sp.x0 / W) * mw;
      const w = Math.max(3, ((sp.x1 - sp.x0) / W) * mw);
      mmCtx.fillStyle = sp.color;
      mmCtx.fillRect(x0, 0, w, 4);
      mmCtx.fillRect(x0, mh - 4, w, 4);
    }

    // AI candidate ticks
    for (const c of labelsData.ai_candidates) {
      if (c.kind === "known_text_tta") continue;
      const x = (c.xc / W) * mw;
      mmCtx.fillStyle = "#59d4ff";
      mmCtx.fillRect(x - 1, mh - 10, 2, 6);
    }

    // Hairpin ticks
    for (const hp of meta.hairpins) {
      const x = (hp.x / W) * mw;
      mmCtx.fillStyle = "#f5b971";
      mmCtx.fillRect(x - 1, 4, 2, 6);
    }
  }

  function updateMinimapVp() {
    const mw = mmEl.clientWidth || 1;
    const b = viewer.viewport.getBounds(true);
    const tl = refItem.viewportToImageCoordinates(new OpenSeadragon.Point(b.x, b.y));
    const br = refItem.viewportToImageCoordinates(new OpenSeadragon.Point(b.x + b.width, b.y + b.height));
    const x0 = Math.max(0, Math.min(W, tl.x));
    const x1 = Math.max(0, Math.min(W, br.x));
    const left = (x0 / W) * mw;
    const width = Math.max(6, ((x1 - x0) / W) * mw);
    mmVp.style.left = `${left}px`;
    mmVp.style.width = `${Math.min(mw - left, width)}px`;
  }

  let mmDragging = false;
  function jumpMinimap(clientX) {
    const r = mmEl.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    const targetX = frac * W;
    const b = viewer.viewport.getBounds(true);
    const tl = refItem.viewportToImageCoordinates(new OpenSeadragon.Point(b.x, b.y));
    const br = refItem.viewportToImageCoordinates(new OpenSeadragon.Point(b.x + b.width, b.y + b.height));
    const curW = Math.max(300, br.x - tl.x);
    if (curW > W * 0.92) {
      fitXRange(targetX - 700, targetX + 700);
    } else {
      viewer.viewport.panTo(toView(targetX, H / 2), false);
    }
  }
  mmEl.addEventListener("pointerdown", (e) => { mmDragging = true; mmEl.setPointerCapture(e.pointerId); jumpMinimap(e.clientX); });
  mmEl.addEventListener("pointermove", (e) => { if (mmDragging) jumpMinimap(e.clientX); });
  mmEl.addEventListener("pointerup", () => { mmDragging = false; });

  // Scale bar & viewport update
  const RULER_STEPS = [
    [0.05, "0.5 mm"], [0.1, "1 mm"], [0.2, "2 mm"], [0.5, "5 mm"],
    [1, "1 cm"], [2, "2 cm"], [5, "5 cm"], [10, "10 cm"], [20, "20 cm"],
  ];

  function updateAll() {
    const k = refItem.viewportToImageZoom(viewer.viewport.getZoom(true));
    const pxPerCm = (k * 1e4) / meta.um_per_px;
    const [n, name] = RULER_STEPS.filter((s) => s[0] * pxPerCm <= 170).pop() || RULER_STEPS[0];
    $("ruler").firstElementChild.style.width = `${Math.max(18, Math.round(n * pxPerCm))}px`;
    $("ruler").lastElementChild.textContent = name;
    drawOverlay();
    updateMinimapVp();
  }

  viewer.addHandler("update-viewport", updateAll);
  viewer.addHandler("animation", updateAll);
  viewer.addHandler("resize", () => { drawMinimapMarkers(); updateAll(); });

  // Fit helper
  function fitXRange(x0, x1, padY = 26) {
    const cx0 = Math.max(-40, x0);
    const cx1 = Math.min(W + 40, x1);
    viewer.viewport.fitBounds(refItem.imageToViewportRectangle(cx0, -padY, cx1 - cx0, H + padY * 2));
  }

  // Toast
  let noteTimer = 0;
  function note(msg) {
    $("note").textContent = msg;
    $("note").classList.add("on");
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => $("note").classList.remove("on"), 2800);
  }

  // Bookmarks
  const jumpsMap = Object.fromEntries(meta.jumps.map((j) => [j.id, j]));
  let hpIdx = 0;

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.jump;
      if (id === "overview") {
        viewer.viewport.fitBounds(refItem.imageToViewportRectangle(-80, -30, W + 160, H + 60));
        note(`Overview — all ${meta.wraps} packed intact wraps (${meta.area_cm2} cm², ${W.toLocaleString()} × ${H} px)`);
        return;
      }
      if (id === "hairpins") {
        const hp = meta.hairpins[hpIdx % meta.hairpins.length];
        hpIdx += 1;
        fitXRange(hp.x - 420, hp.x + 420, 22);
        note(`${hp.label} · x=${hp.x} · CT (${hp.zyx.map(Math.round).join(" ")}) — click again to cycle`);
        return;
      }
      const j = jumpsMap[id];
      if (!j) return;
      fitXRange(j.x0, j.x1, 20);
      note(`${j.label} — ${j.desc}`);
    };
  });

  // Hover & click CT coordinates
  let pinEl = null;
  new OpenSeadragon.MouseTracker({
    element: viewer.container,
    moveHandler: (e) => {
      const q = toImage(viewer.viewport.pointFromPixel(e.position));
      if (q.x < 0 || q.x > W || q.y < 0 || q.y > H) {
        $("where").textContent = "";
        return;
      }
      const cm = ((q.x * meta.um_per_px) / 1e4).toFixed(2);
      const zyx = lookupCoord(q.x, q.y);
      $("where").textContent = zyx
        ? `x=${Math.round(q.x)} px (${cm} cm) · y=${Math.round(q.y)} · scan z ${zyx[0]} y ${zyx[1]} x ${zyx[2]}`
        : `x=${Math.round(q.x)} px (${cm} cm) · y=${Math.round(q.y)}`;
    },
  }).setTracking(true);

  viewer.addHandler("canvas-click", (e) => {
    if (!e.quick) return;
    const q = toImage(viewer.viewport.pointFromPixel(e.position));
    if (q.x < 0 || q.x > W || q.y < 0 || q.y > H) return;
    const zyx = lookupCoord(q.x, q.y);
    if (pinEl) viewer.removeOverlay(pinEl);
    pinEl = document.createElement("div");
    pinEl.className = "pin";
    viewer.addOverlay({ element: pinEl, location: toView(q.x, q.y), checkResize: false });

    const zyxTxt = zyx ? `${zyx[0]} ${zyx[1]} ${zyx[2]}` : "Outside valid CT mask";
    const card = $("card");
    const cm = ((q.x * meta.um_per_px) / 1e4).toFixed(2);
    card.innerHTML =
      `<b>x=${Math.round(q.x)} px, y=${Math.round(q.y)} px</b>` +
      `<div class="row">${cm} cm along packed strip · ${meta.um_per_px.toFixed(1)} µm/px</div>` +
      `<div class="row">Scan (z y x): <code>${zyxTxt}</code></div>` +
      `<button type="button" id="cp-zyx">Copy z y x</button>` +
      `<button type="button" id="cp-link">Copy link</button>` +
      `<button type="button" id="cl-card">Close</button>`;
    card.hidden = false;
    $("cp-zyx").onclick = () => navigator.clipboard?.writeText(zyxTxt).then(() => note(`Copied ${zyxTxt}`));
    $("cp-link").onclick = () => {
      const u = new URL(location.href);
      u.hash = `x=${Math.round(q.x)}&w=800&mode=${curMode}`;
      history.replaceState(null, "", u.hash);
      navigator.clipboard?.writeText(u.href).then(() => note("Permalink copied"));
    };
    $("cl-card").onclick = () => {
      if (pinEl) { viewer.removeOverlay(pinEl); pinEl = null; }
      card.hidden = true;
    };
  });

  // Mesh QA modal + Lightbox
  $("qa-open").onclick = () => { $("qa-modal").hidden = false; };
  $("qa-close").onclick = () => { $("qa-modal").hidden = true; };
  $("qa-modal").onclick = (e) => { if (e.target === $("qa-modal")) $("qa-modal").hidden = true; };

  document.querySelectorAll("[data-lightbox]").forEach((fig) => {
    fig.onclick = () => {
      $("lb-img").src = fig.dataset.lightbox;
      $("lb-cap").textContent = fig.dataset.cap || "";
      $("lightbox").hidden = false;
    };
  });
  $("lb-close").onclick = () => { $("lightbox").hidden = true; };
  $("lightbox").onclick = (e) => { if (e.target === $("lightbox")) $("lightbox").hidden = true; };

  addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!$("lightbox").hidden) $("lightbox").hidden = true;
      else if (!$("qa-modal").hidden) $("qa-modal").hidden = true;
    }
  });

  // Initial state: apply layers + gorgeous landing view centered on P1_b03 + adjacent wrap
  applyLayers();
  drawMinimapMarkers();

  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("mode") && MODE_DESC[h.get("mode")]) {
    curMode = h.get("mode");
    applyLayers();
  }
  if (h.has("x")) {
    const cx = Number(h.get("x"));
    const span = Math.max(300, Number(h.get("w")) || 1000);
    fitXRange(cx - span / 2, cx + span / 2, 22);
  } else {
    const [lx, , lw] = meta.landing_rect;
    viewer.viewport.fitBounds(refItem.imageToViewportRectangle(lx, -22, lw, H + 44), true);
  }
  updateAll();

  window.v3Viewer = viewer;
})();
