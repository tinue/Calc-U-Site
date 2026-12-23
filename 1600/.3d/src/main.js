import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { studio } from "./studio.js";
import { build } from "./model.js";
import { Lcd } from "./lcd.js";
import { CATALOG, BASIS } from "./catalog.js";
import plateUrl from "../assets/plate.webp";
import faceUrl from "../assets/face.webp";

const $ = id => document.getElementById(id), still = matchMedia("(prefers-reduced-motion: reduce)");
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = x => x * x * (3 - 2 * x);

async function start() {
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: $("view"), antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: !!window.PC1600_KEEP }); }
  catch { $("wait").textContent = "This page needs WebGL, and the browser does not offer it."; return; }
  const [plate, face] = await Promise.all([image(plateUrl), image(faceUrl)]);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 1, 20, 6000), controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.16; controls.minDistance = 90; controls.maxDistance = 2600; controls.zoomToCursor = true;

  let dirty = 3, reshade = true; const wake = (n = 1, shadows = true) => { dirty = Math.max(dirty, n); reshade ||= shadows; };
  let model = null; const lcd = new Lcd(() => { if (model) model.lcdTex.needsUpdate = true; wake(); });
  model = build({ plate, face }, lcd);
  const { parts, keys, tail } = model, root = new T.Group(); parts.forEach(p => root.add(p.g)); scene.add(root);

  // flexible tail between the flexible board and its clamp
  const RN = 40, ribbon = new T.Mesh(new T.PlaneGeometry(1, 1, 8, RN), null);
  { const c = Object.assign(document.createElement("canvas"), { width: 1024, height: 256 }), g = c.getContext("2d"); g.fillStyle = "#a4500f"; g.fillRect(0, 0, 1024, 256); g.fillStyle = "#e09a3a"; for (let i = 0; i < 65; i++) g.fillRect(24 + i * 15.1, 0, 7, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; ribbon.material = new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: 0.42, metalness: 0.12 }); }
  ribbon.castShadow = ribbon.receiveShadow = true; ribbon.frustumCulled = false; ribbon.userData.part = tail.top; root.add(ribbon);
  function bend() {
    const a = tail.top.g.position, b = tail.bot.g.position, y0 = tail.yTop + a.y, y3 = tail.yBot + b.y, gap = y0 - y3, k = 8 + Math.max(0, gap - 6.5) * 0.75, p = ribbon.geometry.attributes.position;
    const z0 = tail.zTop, z3 = tail.zBot, c1 = z0 - k, c2 = z0 - k;
    for (let j = 0, i = 0; j <= RN; j++) {
      const t = j / RN, u = 1 - t, y = y0 * (u ** 3 + 3 * u * u * t) + y3 * (3 * u * t * t + t ** 3), z = z0 * u ** 3 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + z3 * t ** 3;
      const f = clamp((t - 0.72) / 0.2), l = tail.x0 + (tail.f0 - tail.x0) * f + b.x * t, r = tail.x1 + (tail.f1 - tail.x1) * f + b.x * t;
      for (let n = 0; n <= 8; n++, i++) p.setXYZ(i, l + (r - l) * n / 8, y, z);
    }
    p.needsUpdate = true; ribbon.geometry.computeVertexNormals();
  }

  const set = studio(renderer, scene, camera);
  root.traverse(o => { for (const m of [o.material].flat()) if (m?.userData.env) { m.envMap = scene.environment; m.envMapIntensity = m.userData.env; } }); // the display lies deep behind its window and needs its own share of light
  const head = new T.DirectionalLight("#fff4e6", 0); camera.add(head); head.position.set(-1.2, 0.7, 1); camera.add(head.target); scene.add(camera); // follows the eye, for the underside

  // boxes of the parts at rest, for framing and callouts
  root.updateMatrixWorld(true);
  parts.forEach(p => { p.box = new T.Box3().setFromObject(p.g); const c = p.box.getCenter(new T.Vector3()); p.anchor = p.at ? new T.Vector3(...p.at) : c; });

  // dash-dot assembly axes, as in the manual's drawing
  const axisMat = new T.LineDashedMaterial({ color: "#e8e4da", dashSize: 7, gapSize: 3, transparent: true, opacity: 0 });
  const top = parts.find(p => p.no === "12"), win = parts.find(p => p.no === "1"), base = parts.find(p => p.no === "34"), axes = [];
  const axis = f => { const l = new T.Line(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(9), 3)), axisMat); l.frustumCulled = false; l.raycast = () => {}; root.add(l); axes.push([l, f]); };
  parts.filter(p => p.axis).forEach(p => { const c = p.box.getCenter(new T.Vector3()); axis(() => { const x = c.x + p.g.position.x; return [[x, p.box.max.y + p.g.position.y, c.z], [x, 2 + base.g.position.y, c.z], [x, 2 + base.g.position.y, c.z]]; }); });
  axis(() => { const y = 24 + win.g.position.y + 14; return [[-34 + win.g.position.x, 25 + win.g.position.y, -20 + win.g.position.z], [-34 + win.g.position.x, y, -20 + win.g.position.z], [-34, 24 + top.g.position.y, -20]]; });

  /* ---------------------------------------------------------------- explode */
  let lit = true, t = 0, goal = null, from = 0, t0 = 0, dur = 1, fit0 = 0;
  const bounds = new T.Box3(), tmp = new T.Box3(), mid = new T.Vector3(), size = new T.Vector3(); let selected = null, isolate = false;
  function measure() {
    bounds.makeEmpty();
    for (const p of parts) { if (isolate && selected && p.no !== selected) continue; bounds.union(tmp.copy(p.box).translate(p.g.position)); }
    if (isolate && selected === "16") bounds.union(tmp.copy(tail.bot.box).translate(tail.bot.g.position)); // its tail reaches down to the clamp
    bounds.getCenter(mid); bounds.getSize(size);
    const v = Math.tan(camera.fov * Math.PI / 360), rh = Math.hypot(size.x, size.z * 0.6) / 2, rv = (size.y * (0.7 + 0.2 * t) + size.z * (0.68 - 0.2 * t)) / 2, w = innerWidth - (!$("parts").hidden && innerWidth >= 900 ? 350 : 0), h = innerHeight, free = Math.max(0.5, 1 - (225 - 45 * t) / h);
    return Math.max(rv / v / free, rh / v / (w / h) / 0.94) + size.z * 0.35;
  }
  // the more it comes apart, the lower the camera looks, so that the gaps show
  const TILT = 0.34, TURN = 0.42, sph = new T.Spherical(); let lastT = 0;
  const tilt = (d, a) => { if (!a) return; sph.setFromVector3(d); sph.theta += a / TILT * TURN; if (sph.phi >= 1.6) d.setFromSpherical(sph); if (sph.phi < 1.6) { sph.phi = clamp(sph.phi + a, 0.05, 1.55); d.setFromSpherical(sph); } };
  function place() {
    for (const p of parts) { const e = ease(clamp((t - p.win[0]) / (p.win[1] - p.win[0]))); p.g.position.copy(p.off).multiplyScalar(e); if (p.loose) p.g.visible = e > 0.01 && (!isolate || !selected || p.no === selected); } // loose: a cap that is not on the machine in use
    bend(); lcd.setPower(lit && t < 0.06);
    axisMat.opacity = clamp((t - 0.55) / 0.35) * 0.75;
    for (const [l, f] of axes) { l.visible = axisMat.opacity > 0.01 && !isolate; if (!l.visible) continue; const a = l.geometry.attributes.position; f().forEach((q, i) => a.setXYZ(i, ...q)); a.needsUpdate = true; l.computeLineDistances(); }
    const old = mid.clone(), fit = measure();
    if (fit0) { const d = camera.position.clone().sub(controls.target).multiplyScalar(fit / fit0); controls.target.add(mid).sub(old); tilt(d, (t - lastT) * TILT); camera.position.copy(controls.target).add(d); } lastT = t;
    fit0 = fit;
    set.stage(mid, size, bounds.min.y - 0.15, t);
    $("slider").value = Math.round(t * 1000); $("slider").style.setProperty("--p", t * 100 + "%");
    document.body.classList.toggle("apart", t > 0.5); $("slider").setAttribute("aria-valuetext", Math.round(t * 100) + " percent apart");
    $("go").textContent = (goal ?? t) > 0.5 ? "Assemble" : "Explode"; wake();
  }
  function run(to) { if (still.matches) { goal = null; t = to; place(); return; } goal = to; from = t; t0 = performance.now(); dur = 5200 * Math.abs(to - from) + 300; $("go").textContent = to > 0.5 ? "Assemble" : "Explode"; wake(); }
  function home(dir = [-0.36, 0.86, 1.02]) { fit0 = measure(); controls.target.copy(mid); const d = new T.Vector3(...dir).setLength(fit0); tilt(d, t * TILT); lastT = t; camera.position.copy(d).add(mid); controls.update(); wake(); }

  /* ---------------------------------------------------------------- selection */
  const glow = new Map(), hot = m => { if (!glow.has(m)) { const c = m.clone(); c.emissive?.set("#ff2a12"); c.emissiveIntensity = 0.42; if (c.transparent) c.opacity = Math.max(c.opacity, 0.55); glow.set(m, c); } return glow.get(m); };
  const paint = (o, on) => o.traverse(m => { if (!m.isMesh) return; m.userData.mat ??= m.material; const b = m.userData.mat; m.material = on ? (Array.isArray(b) ? b.map(hot) : hot(b)) : b; });
  function apply() {
    parts.forEach(p => { paint(p.g, p.no === selected && !isolate); p.g.visible = !isolate || !selected || p.no === selected; });
    paint(ribbon, selected === "16" && !isolate); ribbon.visible = !isolate || !selected || selected === "16";
    document.querySelectorAll("#list button").forEach(b => b.setAttribute("aria-pressed", b.dataset.no === selected));
    const c = selected && CATALOG.get(selected); $("card").hidden = !c;
    if (c) {
      const n = parts.filter(p => p.no === selected).length;
      $("cno").textContent = /^\d/.test(c.no) ? c.no : "–"; $("cname").textContent = c.name; $("ccode").textContent = c.code || "No part number"; $("ctext").textContent = c.text;
      $("cbasis").textContent = (n > 1 && c.no !== "AA" ? `${n} pieces in this model. ` : "") + BASIS[c.basis]; $("iso").textContent = isolate ? "Show all parts" : "Show only this part"; $("iso").setAttribute("aria-pressed", isolate);
    }
    place();
  }
  function select(no) { selected = no; if (!no) isolate = false; apply(); if (no) document.querySelector(`#list button[data-no="${no}"]`)?.scrollIntoView({ block: "nearest" }); }
  const ray = new T.Raycaster(), pt = new T.Vector2();
  const pick = e => { const r = renderer.domElement.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(pt, camera);
    for (const h of ray.intersectObjects(root.children.filter(o => o.visible), true)) { let o = h.object; while (o && !o.userData.part) o = o.parent; if (o) return o.userData.part; } return null; };
  function press(p) { p.down = performance.now(); p.act = true; lcd.press(p.key); wake(); }
  let dn = null;
  renderer.domElement.addEventListener("pointerdown", e => { dn = [e.clientX, e.clientY, e.pointerId]; });
  renderer.domElement.addEventListener("pointerup", e => { if (!dn || e.pointerId !== dn[2] || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 6) return; const p = pick(e);
    if (p?.key && t < 0.02 && !isolate) { press(p); return; } select(p && p.no !== selected ? p.no : null); });
  renderer.domElement.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !e.buttons) renderer.domElement.style.cursor = pick(e) ? "pointer" : "grab"; });
  const byChar = new Map(keys.filter(p => p.key.ch).map(p => [p.key.ch, p]));
  addEventListener("keydown", e => {
    if (e.key === "Escape") { if (!$("parts").hidden && innerWidth < 900) toggleList(false); select(null); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || t > 0.02 || e.target.closest?.("input,button,summary,a")) return;
    const p = byChar.get({ Enter: "\n", Backspace: "\b" }[e.key] || e.key.toUpperCase()); if (p) { e.preventDefault(); press(p); }
  });

  /* ---------------------------------------------------------------- callouts */
  // two columns beside the parts, in the order of height, as on an engineering drawing
  let intro = null, numbers = innerWidth > 760, moving = false; const tags = [], NS = "http://www.w3.org/2000/svg", v = new T.Vector3(), done = new Set();
  for (const p of parts) {
    if (p.quiet || done.has(p.no)) continue; done.add(p.no);
    const b = document.createElement("button"), i = document.createElement("b"), s = document.createElement("span"), l = document.createElementNS(NS, "polyline"), d = document.createElementNS(NS, "circle"), name = CATALOG.get(p.no).name;
    i.textContent = /^\d/.test(p.no) ? p.no : { AA: "AA", RAM: "RAM" }[p.no]; s.textContent = name; b.title = name; b.tabIndex = -1; b.append(i, s); d.setAttribute("r", 2);
    const g = { p, b, l, d, x: null, y: 0 }; b.onclick = () => select(p.no === selected ? null : p.no); b.onpointerenter = () => { l.classList.add("on"); d.classList.add("on"); }; b.onpointerleave = () => { l.classList.remove("on"); d.classList.remove("on"); };
    $("tags").append(b); $("lines").append(l, d); tags.push(g);
  }
  function callouts() {
    const on = numbers && t > 0.5 && !isolate && !intro, H = innerHeight, W = innerWidth - (!$("parts").hidden && innerWidth >= 900 ? 350 : 0); moving = false; $("tags").hidden = !on; $("lines").style.display = on ? "" : "none"; if (!on) return;
    const o = clamp((t - 0.62) / 0.3), names = W >= 1080; $("tags").className = names ? "names" : ""; $("tags").style.opacity = $("lines").style.opacity = o; $("tags").style.pointerEvents = o > 0.5 ? "" : "none";
    let x0 = Infinity, x1 = -Infinity;
    for (const g of tags) {
      v.copy(g.p.anchor).add(g.p.g.position).project(camera); g.ax = (v.x + 1) / 2 * innerWidth; g.ay = (1 - v.y) / 2 * H; g.vis = v.z < 1 && g.ax > 0 && g.ax < W && g.ay > 0 && g.ay < H;
      if (g.vis) for (let k = 0; k < 8; k++) { const q = g.p.box, m = g.p.g.position; v.set((k & 1 ? q.max : q.min).x + m.x, (k & 2 ? q.max : q.min).y + m.y, (k & 4 ? q.max : q.min).z + m.z).project(camera); const x = (v.x + 1) / 2 * innerWidth; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    }
    const L = tags.filter(g => g.vis).sort((a, b) => a.ax - b.ax), half = L.length >> 1, wide = names ? 206 : 34;
    [[L.slice(0, half), -1, Math.max(x0 - 30, 16 + wide)], [L.slice(half), 1, Math.min(x1 + 30, W - 16 - wide)]].forEach(([col, side, x]) => {
      if (!col.length) return; col.sort((a, b) => a.ay - b.ay);
      const edge = x + side * wide, top = side < 0 ? 124 : 92, foot = (innerWidth - 640) / 2, low = H - ((side < 0 ? Math.max(x, edge) > foot : Math.min(x, edge) < innerWidth - foot) ? 112 : 30), step = Math.min(21, (low - top) / Math.max(1, col.length - 1)), B = [];
      col.forEach((g, i) => { B.push([g.ay - i * step, 1]); while (B.length > 1 && B.at(-2)[0] > B.at(-1)[0]) { const [q, m] = B.pop(), e = B.at(-1); e[0] = (e[0] * e[1] + q * m) / (e[1] + m); e[1] += m; } }); // closest places that keep order and distance
      let i = 0; for (const [z, m] of B) for (let k = 0; k < m; k++, i++) { const g = col[i]; g.side = side; g.tx = x; g.ty = clamp(z, top, Math.max(top, low - (col.length - 1) * step)) + i * step; }
    });
    for (const g of tags) {
      for (const q of [g.b, g.l, g.d]) q.style.display = g.vis ? "" : "none"; if (!g.vis) { g.x = null; continue; }
      if (g.x === null || still.matches || o < 0.2) { g.x = g.tx; g.y = g.ty; } else { g.x += (g.tx - g.x) * 0.22; g.y += (g.ty - g.y) * 0.22; if (Math.abs(g.tx - g.x) + Math.abs(g.ty - g.y) > 0.3) moving = true; }
      g.b.style.transform = `translate(${g.x.toFixed(1)}px,${g.y.toFixed(1)}px) translate(${g.side < 0 ? "-100%" : "0"},-50%)`; g.b.className = (g.p.no === selected ? "on " : "") + (g.side < 0 ? "left" : "right");
      g.l.setAttribute("points", `${g.ax.toFixed(1)},${g.ay.toFixed(1)} ${(g.x - g.side * 16).toFixed(1)},${g.y.toFixed(1)} ${(g.x - g.side * 3).toFixed(1)},${g.y.toFixed(1)}`); g.d.setAttribute("cx", g.ax); g.d.setAttribute("cy", g.ay); g.l.classList.toggle("sel", g.p.no === selected);
    }
  }

  /* ---------------------------------------------------------------- page */
  $("list").append(...[...CATALOG.values()].map(c => { const li = document.createElement("li"), b = document.createElement("button"), n = document.createElement("span"), s = document.createElement("span"); n.textContent = /^\d/.test(c.no) ? c.no : ""; s.textContent = c.name; b.dataset.no = c.no; b.append(n, s); b.onclick = () => { if (t < 0.5 && !isolate) run(1); select(c.no === selected ? null : c.no); if (innerWidth < 900) toggleList(false); }; li.append(b); return li; }));
  const toggleList = on => { $("parts").hidden = !on; $("plist").setAttribute("aria-expanded", on); resize(); };
  $("find").oninput = () => { const q = $("find").value.trim().toLowerCase(); let n = 0; for (const li of $("list").children) { const c = CATALOG.get(li.firstChild.dataset.no); li.hidden = q && !(c.no.toLowerCase() === q || (c.name + " " + c.code + " " + c.text).toLowerCase().includes(q)); n += !li.hidden; } $("none").hidden = n > 0; };
  $("plist").onclick = () => toggleList($("parts").hidden); $("pclose").onclick = () => toggleList(false);
  $("slider").oninput = e => { goal = null; t = e.target.value / 1000; place(); };
  $("go").onclick = () => run((goal ?? t) > 0.5 ? 0 : 1);
  $("reset").onclick = () => home(); $("under").onclick = () => home([0.03, -1, -0.36]);
  $("nums").onclick = () => { numbers = !numbers; $("nums").setAttribute("aria-pressed", numbers); wake(); }; $("nums").setAttribute("aria-pressed", numbers);
  $("iso").onclick = () => { isolate = !isolate; apply(); }; $("close").onclick = () => select(null);
  // the glide after letting go ends as soon as it is too slow to see; its long tail would only keep the picture from settling
  const was = new T.Vector3(); let held = false; controls.addEventListener("start", () => { held = true; }); controls.addEventListener("end", () => { held = false; });
  function steer() { was.copy(camera.position); controls.update(); const d = camera.position.distanceTo(was) / camera.position.distanceTo(controls.target); if (!held && d > 0 && d < 0.0006) { controls.enableDamping = false; controls.update(); controls.enableDamping = true; } }
  controls.addEventListener("change", () => wake(1, false));
  let sharp = 1; // lowered step by step where the graphics chip cannot keep up
  function resize() {
    const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, 2, Math.sqrt(5.6e6 / (w * h))) * sharp; renderer.setPixelRatio(r); renderer.setSize(w, h, false); set.size(w, h, r); camera.aspect = w / h;
    camera.setViewOffset(w, h, !$("parts").hidden && w >= 900 ? 175 : 0, w < 760 ? 0 : -6, w, h); camera.updateProjectionMatrix(); $("lines").setAttribute("viewBox", `0 0 ${w} ${h}`);
    const old = fit0; fit0 = measure(); if (old) camera.position.sub(controls.target).multiplyScalar(fit0 / old).add(controls.target); wake();
  }
  addEventListener("resize", resize);
  if (location.hash === "#exploded") t = 1;

  /* ---------------------------------------------------------------- opening shot: the lamps come up, the camera rises from the keys, the display starts */
  const S0 = new T.Spherical(), S1 = new T.Spherical(), aimAt = new T.Vector3(), LENGTH = 4200, SHEEN = 0.62; // the lamps stand a little to the side, so that the sheen runs across the metal
  scene.environmentRotation.y = SHEEN;
  function opening(now) {
    const q = clamp((now - intro.t0) / LENGTH), e = q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2, k = 1 - e;
    S0.set(S1.radius * (1 - 0.6 * k), S1.phi + 0.52 * k, S1.theta - 0.95 * k); camera.position.setFromSpherical(S0); aimAt.set(-46, 8, 4).multiplyScalar(k); controls.target.copy(intro.mid).add(aimAt); camera.position.add(controls.target);
    set.level.value = ease(clamp(q / 0.42)); scene.environmentRotation.y = SHEEN + 0.9 * k; if (q > 0.6 && !lit) { lit = true; place(); } if (q >= 1) endIntro(); wake();
  }
  function endIntro() { if (!intro) return; intro = null; lit = true; set.level.value = 1; scene.environmentRotation.y = SHEEN; document.body.classList.add("open"); place(); }
  for (const e of ["pointerdown", "wheel", "keydown"]) addEventListener(e, endIntro, { capture: true, passive: true });

  resize(); place(); home(); $("wait").hidden = true; document.body.classList.add("ready");
  if (!still.matches && t === 0) { lit = false; S1.setFromVector3(camera.position.clone().sub(controls.target)); intro = { t0: 0, mid: controls.target.clone() }; place(); } else document.body.classList.add("open");

  const FRAMES = 24; let last = 0, slow = 0, seen = 0, batch = 2, busy = false; // batch: renders per screen refresh while the picture settles, as many as the machine keeps up with
  function frame() { // one exposure; at rest the picture goes on developing
    head.intensity = 0.1 + 3.4 * clamp((mid.y - camera.position.y) / camera.position.distanceTo(mid) * 2);
    if (set.frames === 0) { v.copy(mid).project(camera); set.follow(v); }
    else if (set.frames === 1) { pt.set(0, 0); ray.setFromCamera(pt, camera); const hit = ray.intersectObjects(root.children.filter(o => o.visible), true)[0]; focal = hit ? hit.distance : camera.position.distanceTo(controls.target); set.focus(focal); }
    document.body.classList.toggle("below", camera.position.y < mid.y); set.expose();
  }
  let focal = 300;
  function loop(now) {
    if (intro) { intro.t0 ||= now; opening(now); }
    if (goal !== null) { const q = clamp((now - t0) / dur), e = q < .5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2; t = from + (goal - from) * e; if (q >= 1) { t = goal; goal = null; } place(); }
    for (const p of keys) if (p.act) { const q = (now - p.down) / 170; p.g.position.y = p.off.y * ease(clamp((t - p.win[0]) / (p.win[1] - p.win[0]))) - 1.3 * Math.max(0, Math.sin(Math.min(q, 1) * Math.PI)); if (q >= 1) p.act = false; wake(); }
    steer();
    const dt = now - last; last = now; if (dirty > 0 && busy && dt < 2000) { slow += dt; if (++seen === 24) { if (slow / seen > 30 && sharp > 0.5) { sharp *= 0.75; resize(); } slow = seen = 0; } } busy = dirty > 0; // only frames in a row tell how fast the machine is
    if (dirty > 0) { dirty--; set.reset(reshade); reshade = false; camera.updateMatrixWorld(); callouts(); frame(); set.develop(); } else { if (moving) callouts(); const all = sharp < 0.6 ? FRAMES / 2 : FRAMES;
      if (set.frames <= all) { if (set.frames > 1) batch = clamp(batch + (dt < 21 ? 1 : dt > 30 ? -1 : 0), 1, 4); for (let i = 0; i < batch && set.frames <= all; i++) frame(); set.develop((set.frames - 1) / all); } }
  }
  renderer.setAnimationLoop(loop);
  window.pc1600 = { set: x => { goal = null; t = x; place(); }, select, home, renderer, camera, controls, intro: x => { renderer.setAnimationLoop(null); lit = false; intro ||= { t0: 1, mid: controls.target.clone() }; S1.setFromVector3(camera.position.clone().sub(controls.target)); intro.t0 = 1; opening(1 + x * LENGTH); }, shoot(n = FRAMES) { renderer.setAnimationLoop(null); controls.update(); camera.updateMatrixWorld(); set.reset(); callouts(); for (let i = 0; i <= n; i++) frame(); set.develop(); } };
}
start().catch(e => { console.error(e); if ($("wait")) $("wait").textContent = "The model could not be built: " + e.message; });
