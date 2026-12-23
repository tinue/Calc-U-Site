import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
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
  try { renderer = new T.WebGLRenderer({ canvas: $("view"), antialias: true, alpha: true }); }
  catch { $("wait").textContent = "This page needs WebGL, and the browser does not offer it."; return; }
  const [plate, face] = await Promise.all([image(plateUrl), image(faceUrl)]);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 0.94;
  const scene = new T.Scene(), pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.62;
  const camera = new T.PerspectiveCamera(26, 1, 20, 6000), controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.09; controls.minDistance = 90; controls.maxDistance = 2600; controls.zoomToCursor = true;

  let dirty = 3; const wake = (n = 2) => { dirty = Math.max(dirty, n); };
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

  // light, ground shadow
  scene.add(new T.HemisphereLight("#fff8ee", "#5b7076", 0.6));
  const sun = new T.DirectionalLight("#fff3e2", 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const fill = new T.DirectionalLight("#dfe9ff", 0.5); fill.position.set(-300, 120, 260); scene.add(fill);
  const head = new T.DirectionalLight("#fff4e6", 0); camera.add(head); head.position.set(-0.4, 0.5, 1); head.target = camera; scene.add(camera); // follows the eye, for the underside
  const ground = new T.Mesh(new T.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: "#04110f", opacity: 0.42 })); ground.receiveShadow = true; scene.add(ground);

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
  let t = 0, goal = null, from = 0, t0 = 0, dur = 1, fit0 = 0;
  const bounds = new T.Box3(), tmp = new T.Box3(), mid = new T.Vector3(), size = new T.Vector3(); let selected = null, isolate = false;
  function measure() {
    bounds.makeEmpty();
    for (const p of parts) { if (isolate && selected && p.no !== selected) continue; bounds.union(tmp.copy(p.box).translate(p.g.position)); }
    if (isolate && selected === "16") bounds.union(tmp.copy(tail.bot.box).translate(tail.bot.g.position)); // its tail reaches down to the clamp
    bounds.getCenter(mid); bounds.getSize(size);
    const v = Math.tan(camera.fov * Math.PI / 360), rh = Math.hypot(size.x, size.z * 0.6) / 2, rv = (size.y * (0.7 + 0.2 * t) + size.z * (0.68 - 0.2 * t)) / 2, w = innerWidth - (!$("parts").hidden && innerWidth >= 900 ? 350 : 0), h = innerHeight, free = Math.max(0.5, 1 - 190 / h);
    return Math.max(rv / v / free, rh / v / (w / h) / 0.94) + size.z * 0.35;
  }
  // the more it comes apart, the lower the camera looks, so that the gaps show
  const TILT = 0.34, sph = new T.Spherical(); let lastT = 0;
  const tilt = (d, a) => { if (!a) return; sph.setFromVector3(d); if (sph.phi < 1.6) { sph.phi = clamp(sph.phi + a, 0.05, 1.55); d.setFromSpherical(sph); } };
  function place() {
    for (const p of parts) { const e = ease(clamp((t - p.win[0]) / (p.win[1] - p.win[0]))); p.g.position.copy(p.off).multiplyScalar(e); if (p.loose) p.g.visible = e > 0.01 && (!isolate || !selected || p.no === selected); } // loose: a cap that is not on the machine in use
    bend(); lcd.setPower(t < 0.06);
    axisMat.opacity = clamp((t - 0.55) / 0.35) * 0.75;
    for (const [l, f] of axes) { l.visible = axisMat.opacity > 0.01 && !isolate; if (!l.visible) continue; const a = l.geometry.attributes.position; f().forEach((q, i) => a.setXYZ(i, ...q)); a.needsUpdate = true; l.computeLineDistances(); }
    const old = mid.clone(), fit = measure();
    if (fit0) { const d = camera.position.clone().sub(controls.target).multiplyScalar(fit / fit0); controls.target.add(mid).sub(old); tilt(d, (t - lastT) * TILT); camera.position.copy(controls.target).add(d); } lastT = t;
    fit0 = fit;
    ground.position.y = bounds.min.y - 1.5; const s = Math.max(size.x, size.y, size.z) * 0.75 + 30;
    sun.target.position.copy(mid); sun.position.set(mid.x - s * 0.5, mid.y + s * 2.4, mid.z + s * 0.55); Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: s * 5 }); sun.shadow.camera.updateProjectionMatrix();
    $("slider").value = Math.round(t * 1000); $("slider").style.setProperty("--p", t * 100 + "%");
    $("slider").setAttribute("aria-valuetext", Math.round(t * 100) + " percent apart");
    $("go").textContent = (goal ?? t) > 0.5 ? "Assemble" : "Explode"; wake();
  }
  function run(to) { if (still.matches) { goal = null; t = to; place(); return; } goal = to; from = t; t0 = performance.now(); dur = 5200 * Math.abs(to - from) + 300; $("go").textContent = to > 0.5 ? "Assemble" : "Explode"; wake(); }
  function home(dir = [0.2, 1.02, 0.95]) { fit0 = measure(); controls.target.copy(mid); const d = new T.Vector3(...dir).setLength(fit0); tilt(d, t * TILT); lastT = t; camera.position.copy(d).add(mid); controls.update(); wake(); }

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
  let numbers = innerWidth > 760; const tags = [], NS = "http://www.w3.org/2000/svg", v = new T.Vector3(), done = new Set();
  for (const p of parts) { if (p.quiet || done.has(p.no)) continue; done.add(p.no); const b = document.createElement("button"), l = document.createElementNS(NS, "line"); b.textContent = /^\d/.test(p.no) ? p.no : { AA: "AA", RAM: "CE-1600M" }[p.no]; b.title = CATALOG.get(p.no).name; b.tabIndex = -1; b.onclick = () => select(p.no === selected ? null : p.no); $("tags").append(b); $("lines").append(l); tags.push({ p, b, l, x: 0, y: 0 }); }
  function callouts() {
    const on = numbers && t > 0.5 && !isolate, W = innerWidth, H = innerHeight; $("tags").hidden = !on; $("lines").style.display = on ? "" : "none"; if (!on) return;
    const o = clamp((t - 0.6) / 0.3); $("tags").style.opacity = $("lines").style.opacity = o; $("tags").style.pointerEvents = o > 0.5 ? "" : "none";
    v.copy(mid).project(camera);
    for (const g of tags) {
      v.copy(g.p.anchor).add(g.p.g.position).project(camera); g.ax = (v.x + 1) / 2 * W; g.ay = (1 - v.y) / 2 * H; g.vis = v.z < 1 && g.ax > -20 && g.ax < W + 20 && g.ay > -20 && g.ay < H + 20;
      tmp.copy(g.p.box).translate(g.p.g.position).getCenter(v).project(camera); const cx = (v.x + 1) / 2 * W, side = g.ax >= cx ? 1 : -1; g.w = g.b.textContent.length * 8 + 10; g.x = g.ax + side * (18 + g.w / 2); g.y = g.ay - 9;
    }
    const L = tags.filter(g => g.vis);
    for (let k = 0; k < 24; k++) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], ox = (a.w + b.w) / 2 + 2 - Math.abs(a.x - b.x), oy = 19 - Math.abs(a.y - b.y); if (ox > 0 && oy > 0) { if (ox < oy) { const s = a.x < b.x ? -1 : 1; a.x += s * ox / 2; b.x -= s * ox / 2; } else { const s = a.y < b.y ? -1 : 1; a.y += s * oy / 2; b.y -= s * oy / 2; } } }
    for (const g of tags) { g.b.style.display = g.l.style.display = g.vis ? "" : "none"; if (!g.vis) continue; g.b.style.transform = `translate(${g.x.toFixed(1)}px,${g.y.toFixed(1)}px) translate(-50%,-50%)`; g.b.className = g.p.no === selected ? "on" : ""; g.l.setAttribute("x1", g.ax); g.l.setAttribute("y1", g.ay); g.l.setAttribute("x2", g.x); g.l.setAttribute("y2", g.y); }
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
  controls.addEventListener("change", () => wake());
  function resize() { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(r); renderer.setSize(w, h, false); camera.aspect = w / h; camera.setViewOffset(w, h, !$("parts").hidden && w >= 900 ? 175 : 0, w < 760 ? 0 : 10, w, h); camera.updateProjectionMatrix(); $("lines").setAttribute("viewBox", `0 0 ${w} ${h}`); const old = fit0; fit0 = measure(); if (old) camera.position.sub(controls.target).multiplyScalar(fit0 / old).add(controls.target); wake(3); }
  addEventListener("resize", resize);
  if (location.hash === "#exploded") t = 1;
  resize(); place(); home(); $("wait").remove(); document.body.classList.add("ready");
  renderer.setAnimationLoop(now => {
    if (goal !== null) { const q = clamp((now - t0) / dur), e = q < .5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2; t = from + (goal - from) * e; if (q >= 1) { t = goal; goal = null; } place(); }
    for (const p of keys) if (p.act) { const q = (now - p.down) / 170; p.g.position.y = p.off.y * ease(clamp((t - p.win[0]) / (p.win[1] - p.win[0]))) - 1.3 * Math.max(0, Math.sin(Math.min(q, 1) * Math.PI)); if (q >= 1) p.act = false; wake(); }
    controls.update(); if (dirty > 0) { head.intensity = 0.25 + 1.9 * clamp((mid.y - camera.position.y) / camera.position.distanceTo(mid) * 2); dirty--; callouts(); renderer.render(scene, camera); }
  });
  window.pc1600 = { set: x => { goal = null; t = x; place(); }, select, home, renderer };
}
start().catch(e => { console.error(e); if ($("wait")) $("wait").textContent = "The model could not be built: " + e.message; });
