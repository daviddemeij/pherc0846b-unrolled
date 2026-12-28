"use strict";
const $ = (id) => document.getElementById(id);
const labels = [
  "Possible missed sheet",
  "Possible missed sheet",
  "Possible missed sheet",
  "Off-center contour",
  "Possible split",
];
const questions = [
  "Did WSM miss this sheet?",
  "Did WSM miss this sheet?",
  "Did WSM miss this sheet?",
  "Is the contour following the edge?",
  "Did WSM split one sheet in two?",
];
const leads = [
  "Follow the bright strip near the center. The yellow line passes above it and the green line below it. Should a winding run through the strip itself?",
  "Look just above the wide dark gap. A bright strip continues between the purple and lime contours. Does it form a separate sheet?",
  "Follow the narrow bright strip above the lower dark gap. Neither neighboring contour runs through its center. Is it a separate sheet?",
  "Look below the wide dark gap. The yellow contour follows the lower side of the bright strip. Check where its center lies.",
  "The pink and yellow contours run close together along a bright strip. Follow it through Z to check whether there are one or two layers.",
];
let data,
  patch,
  images,
  rows,
  states,
  s = 8,
  band = false,
  compare = false;
let shift = false,
  timer,
  undo = [],
  stroke,
  revision = 0,
  key;
const plane = document.createElement("canvas");
plane.width = plane.height = 64;
const ctx = plane.getContext("2d", { willReadFrequently: true });
const pixel = (v) => 10 * v + 5;

function saveLocal() {
  try {
    localStorage.setItem(key, JSON.stringify({ rows, states }));
  } catch {
    $("warning").textContent =
      "Local storage unavailable. Export before switching patches or leaving.";
  }
}
function stop() {
  clearInterval(timer);
  timer = null;
  $("play").textContent = "Play slices";
}
function line(g, pts, color, width) {
  g.beginPath();
  for (const [x, y] of pts) g.lineTo(pixel(x), pixel(y));
  g.lineJoin = "round";
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}
function draw() {
  if (!images) return;
  const view = patch.windows[+shift];
  const draft = patch.x.map((x, i) => [x, rows[s][i]]);
  for (const id of ["raw", "pred", "edit"]) {
    const g = $(id).getContext("2d");
    const heat = id === "pred" && band;
    ctx.drawImage(
      images[heat ? 1 + Number(shift) : 0],
      0,
      64 * s,
      64,
      64,
      0,
      0,
      64,
      64,
    );
    if (!heat) {
      const frame = ctx.getImageData(0, 0, 64, 64),
        a = frame.data;
      for (let i = 0; i < a.length; i += 4)
        a[i] = a[i + 1] = a[i + 2] = ((a[i] - 40) * 255) / 145;
      ctx.putImageData(frame, 0, 0);
    }
    g.drawImage(plane, 0, 0, 640, 640);
    if (id === "pred" && !band)
      for (const [color, path] of view.contours[s])
        line(g, path, "#" + color, 3.8);
    if (id === "edit" || (compare && id === "pred")) {
      line(g, draft, "#00323eb3", 6);
      line(g, draft, "#38fcff", 3.6);
      if (id === "edit")
        for (const [x, y] of draft) {
          g.beginPath();
          g.arc(pixel(x), pixel(y), 5, 0, Math.PI * 2);
          g.fillStyle = "#62fcff";
          g.fill();
          g.strokeStyle = "#003237";
          g.lineWidth = 1.8;
          g.stroke();
        }
    }
  }
  $("z").textContent = "Z " + (patch.crop_zyx[0] + s);
  $("slice").value = s;
  $("prev").disabled = s === 0;
  $("next").disabled = s === 16;
  $("undo").disabled = !undo.length;
  $("model").textContent =
    (band ? "WSM band " : "WSM phase ") + (shift ? "B" : "A");
  $("lead").textContent = shift
    ? patch.id === "270-1"
      ? "With a shifted window, the contours still pass on either side of the bright strip. Is it a separate sheet?"
      : "With a shifted window, a contour runs closer to the bright strip. Use the CT to decide whether it follows the same sheet."
    : leads[data.cases.indexOf(patch)];
  $("evidence").textContent =
    "Median distance along Y from the initial trace to the nearest phase line across 187 points is " +
    view.median_y_offset +
    " voxels. Median CT is " +
    patch.ct_center +
    " on that trace and " +
    patch.ct_flanks +
    " at the two flanking minima (averaged per point). Median band score is " +
    view.band_median +
    ". Measurements refer to the initial suggestion, before edits.";
  $("where").textContent =
    "L0 Z, Y, X · 9.362 µm · 64 × 64 × 17 crop starts at " +
    patch.crop_zyx.join(", ") +
    ". Input window starts at " +
    view.origin_zyx.join(", ") +
    ".";
  $("toggle").textContent = band ? "Show phase" : "Show band";
  $("key").textContent =
    states[s] === "approved"
      ? "Approved trace"
      : states[s] === "uncertain"
        ? "Uncertain"
        : JSON.stringify(rows[s]) === JSON.stringify(patch.proposal_y[s])
          ? "Proposed trace"
          : "Edited trace";
  const n = states.filter((v) => v === "approved").length;
  $("progress").textContent =
    n + " / 17 approved" + (n === 17 ? " · Ready for conversion" : " · Draft");
  $("track")
    .querySelectorAll("button")
    .forEach((el, i) => {
      el.className =
        (i === s ? "current " : "") +
        (states[i] === "approved"
          ? "ok"
          : states[i] === "uncertain"
            ? "skip"
            : "");
      el.setAttribute(
        "aria-label",
        "Z " + (patch.crop_zyx[0] + i) + ", " + states[i],
      );
    });
}
function go(i) {
  if (!images || stroke) return;
  stop();
  s = Math.max(0, Math.min(16, i));
  draw();
}
function remember() {
  undo.push([s, rows[s].slice(), states[s]]);
}
function classify(v) {
  if (!images || stroke) return;
  stop();
  remember();
  states[s] = v;
  saveLocal();
  for (let n = 1; n < 17; n++)
    if (states[(s + n) % 17] === "pending") {
      s = (s + n) % 17;
      break;
    }
  draw();
}
function drag(e) {
  if (!stroke || stroke.id !== e.pointerId) return;
  const r = $("edit").getBoundingClientRect();
  const x = Math.min(
    10,
    Math.max(0, Math.round((((e.clientX - r.left) * 64) / r.width - 22.5) / 2)),
  );
  const y =
    Math.round(
      Math.min(63, Math.max(0, ((e.clientY - r.top) * 64) / r.height - 0.5)) *
        100,
    ) / 100;
  const steps = Math.abs(x - stroke.x);
  for (let n = 1; n < steps; n++)
    rows[s][stroke.x + Math.sign(x - stroke.x) * n] =
      Math.round((stroke.y + ((y - stroke.y) * n) / steps) * 100) / 100;
  rows[s][x] = y;
  stroke.x = x;
  stroke.y = y;
  states[s] = "pending";
  draw();
}
$("edit").onpointerdown = (e) => {
  if (!images || stroke || e.button !== 0) return;
  const r = $("edit").getBoundingClientRect(),
    x = ((e.clientX - r.left) * 64) / r.width;
  if (x < 20 || x > 45) return;
  stop();
  remember();
  stroke = { id: e.pointerId, x: NaN };
  $("edit").setPointerCapture(e.pointerId);
  drag(e);
};
$("edit").onpointermove = drag;
$("edit").onlostpointercapture = () => {
  stroke = null;
  saveLocal();
};
$("undo").onclick = () => {
  if (!undo.length || stroke) return;
  stop();
  const [i, row, state] = undo.pop();
  s = i;
  rows[s] = row;
  states[s] = state;
  saveLocal();
  draw();
};
$("reset").onclick = () => {
  if (!images || stroke) return;
  stop();
  remember();
  rows[s] = patch.proposal_y[s].slice();
  states[s] = "pending";
  saveLocal();
  draw();
};
$("accept").onclick = () => classify("approved");
$("reject").onclick = () => classify("uncertain");
$("prev").onclick = () => go(s - 1);
$("next").onclick = () => go(s + 1);
$("slice").oninput = (e) => go(+e.target.value);
$("play").onclick = () => {
  if (timer) return stop();
  if (!images || stroke) return;
  $("play").textContent = "Pause";
  timer = setInterval(() => {
    s = (s + 1) % 17;
    draw();
  }, 330);
};
$("shift").onclick = () => {
  $("shift").setAttribute("aria-pressed", (shift = !shift));
  draw();
};
$("ghost").onclick = () => {
  $("ghost").setAttribute("aria-pressed", (compare = !compare));
  draw();
};
$("toggle").onclick = () => {
  band = !band;
  draw();
};
document.addEventListener("keydown", (e) => {
  if (e.target.matches("select,input") || e.metaKey || e.ctrlKey || e.altKey)
    return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight")
    go(s + (e.key === "ArrowLeft" ? -1 : 1));
});
$("save").onclick = () => {
  if (!images || stroke) return;
  stop();
  const obj = {
    schema: "pherc0846b-review-v1",
    id: patch.id,
    scan: data.scan,
    cube_sha256: patch.cube_sha256,
    checkpoint_sha256: data.checkpoint_sha256,
    origin: "machine_proposal",
    wrap_id: -1,
    axes: "ZYX",
    level: 0,
    slices: rows.map((row, i) => ({
      z: patch.crop_zyx[0] + i,
      status: states[i],
      y: row.map((v) => v + patch.crop_zyx[1]),
    })),
    x: patch.x.map((v) => v + patch.crop_zyx[2]),
  };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }),
  );
  link.download = "0846B-" + patch.id + "-review.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
async function load() {
  const request = ++revision;
  stop();
  stroke = null;
  images = null;
  undo = [];
  s = 8;
  band = false;
  shift = false;
  $("shift").setAttribute("aria-pressed", "false");
  $("warning").textContent = "";
  const c =
    data.cases.find((p) => p.id === location.hash.slice(1)) || data.cases[0];
  const index = data.cases.indexOf(c);
  $("cases").value = c.id;
  for (const id of ["raw", "pred", "edit"])
    $(id).getContext("2d").clearRect(0, 0, 640, 640);
  const loaded = await Promise.all(
    ["", "-band", "-shift-band"].map(async (suffix) => {
      const im = new Image();
      im.src = c.id + suffix + ".png";
      await im.decode();
      return im;
    }),
  );
  if (request !== revision) return;
  images = loaded;
  patch = c;
  key = "pherc0846b-v1-" + c.id + "-" + c.archive_sha256;
  rows = structuredClone(c.proposal_y);
  states = Array(17).fill("pending");
  try {
    const cached = JSON.parse(localStorage.getItem(key));
    if (cached?.rows?.length === 17 && cached.states?.length === 17) {
      rows = cached.rows;
      states = cached.states;
    }
  } catch {
    $("warning").textContent =
      "Local storage unavailable. Export before leaving.";
  }
  $("question").textContent = questions[index];
  draw();
}
function fail() {
  $("warning").textContent =
    "Could not load the scan. Reload the page before reviewing.";
}
fetch("patches.json")
  .then((r) => r.json())
  .then((d) => {
    data = d;
    d.cases.forEach((c, i) =>
      $("cases").add(new Option(c.id + " · " + labels[i], c.id)),
    );
    for (let i = 0; i < 17; i++) {
      const b = document.createElement("button");
      b.textContent = i + 1;
      b.onclick = () => go(i);
      $("track").append(b);
    }
    $("cases").onchange = () => {
      location.hash = $("cases").value;
    };
    window.onhashchange = () => load().catch(fail);
    return load();
  })
  .catch(fail);
