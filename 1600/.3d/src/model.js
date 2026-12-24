// The parts of the PC-1600 in their assembled place. Units: millimetres (see geo.js). Every part goes through add().
// Millimetre positions of chips, connectors, cut-outs and board outlines are read off the board drawings in the Service
// Manual, 2nd edition, printed pages 39-54; the three functions below turn drawing pixels into case coordinates.
import * as T from "three";
import { rrect, poly, disc, plate, plateGeo, mesh, box, boxes, boxGeo, cylGeo, group, shell, planarUv, screw, coil, mergeGeometries } from "./geo.js";
import { sheet, text, route, tex, rng, surface } from "./paint.js";
import { KEYS, SOFT, FACE } from "./keys.js";

const S = 195 / FACE.W, SZ = 86 / FACE.H;                              // faceplate units -> mm
const fx = x => x * S - 97.5, fz = y => y * SZ - 43;
const R = (r, i = 0) => [fx(r.x) + i, fz(r.y) + i, fx(r.x + r.w) - i, fz(r.y + r.h) - i];
const flexX = p => 94.5 - ((p - 340) / 0.8275 + 77) / 7.4, flexZ = p => 38.5 - (1055 - p) / 6.12; // flexible board drawing
const conX = p => 95 - (p - 30) / 7.4, conZ = p => 40 - (p - 1402) / 7.4;                          // connector board drawing

export function build(images, lcd) {
  const parts = [], keys = [];
  const add = (no, obj, off, win, opt = {}) => {
    const g = new T.Group(); g.add(obj); no = String(no);
    const p = { no, g, off: new T.Vector3(...off), win, ...opt }; g.userData.part = p; parts.push(p); return p;
  };
  const std = (color, roughness = 0.6, metalness = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide, ...more });
  const M = {
    alu: std("#c9cdd1", 0.38, 0.75), steel: std("#c4c7c6", 0.36, 0.85), screw: std("#cbb26a", 0.3, 0.9), zinc: std("#c3c4bb", 0.62, 0.35), smdR: std("#1c4a35", 0.45), smdC: std("#b99a80", 0.6), blue: std("#1f3fa8", 0.32), sky: std("#3f7fc4", 0.35), wireB: std("#1f4fd0", 0.4), wireR: std("#c8161c", 0.4), wireK: std("#161616", 0.45), gold: std("#d9b45c", 0.32, 0.9),
    black: std("#1b1918", 0.62), band: std("#4c3625", 0.42), bronze: std("#87725a", 0.72), rim: std("#987d5d", 0.42), bronzeIn: std("#78664f", 0.7),
    rubber: std("#3a3a3c", 0.88), grey: std("#8d9091", 0.7), chip: std("#201f20", 0.5), tin: std("#cfd2d2", 0.3, 0.9), board: std("#5f7a3c", 0.7),
    flex: std("#8f430c", 0.4, 0.1), foil: std("#d5d8d8", 0.28, 0.9), clearSheet: std("#e9e4c8", 0.4, 0, { transparent: true, opacity: 0.62 }),
    fish: std("#3f4744", 0.75), white: std("#ecebe5", 0.7), glass: new T.MeshPhysicalMaterial({ color: "#000000", roughness: 0.05, ior: 1.49, userData: { env: 0.6 }, transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
    polar: std("#6d7768", 0.2, 0, { transparent: true, opacity: 0.5, userData: { env: 2 } }), cap: std("#b98a3e", 0.4, 0.1), wire: std("#d8d4cb", 0.6), red: std("#a5312a", 0.6),
  };
  { // the leather-like grain of the lower case
    const c = Object.assign(document.createElement("canvas"), { width: 256, height: 256 }), g = c.getContext("2d"), q = rng(7); g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const x = q() * 256, y = q() * 256, a = q() * 2.4 + 1.2; g.fillStyle = q() < 0.5 ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.2)"; for (const u of [0, 256]) for (const v of [0, 256]) { g.beginPath(); g.ellipse(x - u + 1, y - v + 1, a * 1.5, a, q() * 3, 0, 7); g.fill(); } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; M.bronze.bumpMap = t; M.bronze.bumpScale = 1.1; }
  { // brushed sides of the aluminium plate
    const c = Object.assign(document.createElement("canvas"), { width: 512, height: 4 }), g = c.getContext("2d"), q = rng(3); for (let i = 0; i < 512; i++) { const v = 205 + q() * 50 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i, 0, 1, 4); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; M.brushed = M.alu.clone(); M.brushed.map = t; M.brushed.color.set("#dfe2e4"); }
  const GRAIN = [0, 0, 20, 20];
  const load = img => { const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 12; t.needsUpdate = true; return t; };
  const plateTex = load(images.plate), faceTex = load(images.face), CASE = [-97.5, -43, 97.5, 43];

  /* ---------------------------------------------------------------- top cabinet (12) */
  const holes = () => [rrect(...R(FACE.bezel, -0.15), 0.8), ...KEYS.map(k => rrect(...R(k), 0.7)), ...SOFT.map(k => rrect(...R(k), 0.6))];
  // heights and openings from photos of a PC-1600: aluminium 20.4-24.6, brown band 8.2-20.4, tan rim 5-8.2, grained base 0-5
  // bare brushed aluminium where the artwork is a neutral light grey, printed ink elsewhere; the brush lines run along x
  const streak = (() => { const q = rng(11), rows = Array.from({ length: 1400 }, () => q()), slow = Array.from({ length: 64 }, () => q()); return (x, y) => rows[y] * 0.6 + slow[(y * 7 + (x / 90 | 0)) & 63] * 0.4; })();
  const metal = (r, g, b, x, y) => { const hi = Math.max(r, g, b), sat = hi - Math.min(r, g, b), k = Math.min(1, Math.max(0, (hi - 118) / 40)) * Math.min(1, Math.max(0, (46 - sat) / 16)); return [0.5 - 0.17 * k + (streak(x, y) - 0.5) * 0.13, 0.3 + 0.6 * k]; };
  const alloy = (map, img, more) => { const s = surface(img, metal); return new T.MeshPhysicalMaterial({ map, roughness: 1, metalness: 1, roughnessMap: s, metalnessMap: s, anisotropy: 0.62, anisotropyRotation: Math.PI / 2, ...more }); };
  const faceMat = alloy(plateTex, images.plate, { side: T.DoubleSide });
  const skin = plate(rrect(-96.9, -42.4, 96.9, 39.85, 1.6), 24, 0.6, [faceMat, M.black, M.alu], { holes: holes(), uv: CASE });
  const inner = plate(rrect(-95.6, -41.2, 95.6, 39.2, 1.6), 22.6, 1.4, M.black, { holes: holes() });
  const edge = shell(195, 86, 2.6, [[22.2, 0, 0], [23.95, 0, 2.3], [24.6, 0.6, 2.6]], 0.7, [], Object.assign(faceMat.clone(), { anisotropy: 0 })); planarUv(edge.geometry, CASE);
  const lip = shell(195, 86, 2.6, [[20.4, 0], [22.2, 0]], 1.2, [], M.brushed);
  const [G0, G1] = [13.5, 15.6], sideGaps = [
    { side: "L", a: -25.2, b: 33.4, y0: 8.2, y1: 20.4 }, { side: "R", a: -40.4, b: -15.3, y0: 8.2, y1: 20.4 }, { side: "R", a: -1, b: 18.2, y0: G0, y1: 20.4 }, { side: "B", a: 65.9, b: 75, y0: 8.2, y1: 20.4 },
    { side: "F", a: -99, b: 99, y0: G0, y1: G1 }, { side: "B", a: -99, b: 99, y0: G0, y1: G1 }, { side: "L", a: -43, b: -29, y0: G0, y1: G1 }, { side: "C", y0: G0, y1: G1 }];
  const topWall = shell(195, 86, 2.6, [[8.2, 0.3], [G0, 0.3], [G1, 0.3], [20.4, 0.3]], 1.6, sideGaps, M.band);
  const groove = shell(195, 86, 2.6, [[G0 - 0.4, 1.7], [G1 + 0.4, 1.7]], 0.5, [{ side: "L", a: -28, b: 38, y0: 0, y1: 30 }, { side: "R", a: -39, b: 38, y0: 0, y1: 30 }, { side: "B", a: 65.9, b: 75, y0: 0, y1: 30 }], M.black);
  // printing and grip pads: thin sheets just outside a wall. face: R, L, F or B; c = position along the wall
  const decal = (face, c, y, w, h, draw, { at: gap = 0.12, ...more } = {}) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: sheet([-w / 2, -h / 2, w / 2, h / 2], 24, draw), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, ...more }));
    m.rotation.y = { R: Math.PI / 2, L: -Math.PI / 2, F: 0, B: Math.PI }[face]; const d = gap;
    m.position.set(face === "R" ? 97.5 + d : face === "L" ? -97.5 - d : c, y, face === "F" ? 43 + d : face === "B" ? -43 - d : c); return m;
  };
  const print = (face, str, c) => decal(face, c, 21.75, 18, 3, g => text(g, str, 0, 0.1, 2.15, { col: "#5a4634", weight: 400 }));
  const pads2 = [["B", 76.6, 93.4], ["B", 54.8, 64.8], ["B", -93.6, -53.7], ["F", -93, -49.6], ["F", 57, 94.4]].flatMap(([f, a, b]) => [[8.8, 13], [16, 19.9]].map(([y0, y1]) => {
    const w = b - a, h = y1 - y0, m = decal(f, (a + b) / 2, (y0 + y1) / 2, w, h, g => { for (let x = -w / 2 + 0.3; x < w / 2; x += 0.62) for (let z = -h / 2 + 0.3; z < h / 2; z += 0.62) { g.fillStyle = "rgba(10,5,2,.75)"; g.fillRect(x - 0.27, z - 0.27, 0.54, 0.54); g.fillStyle = "#b39a86"; g.fillRect(x - 0.17, z - 0.21, 0.26, 0.26); } }, { roughness: 0.3 });
    m.position.z += f === "F" ? -0.3 : 0.3; return m; }));
  // bevelled recess of the contrast wheel
  const funnel = (() => {
    const o = [[-1, 20.4], [18.2, 20.4], [18.2, G0], [-1, G0]], i = [[1.6, 18.3], [15.4, 18.3], [15.4, 14.6], [1.6, 14.6]], v = [];
    for (let k = 0; k < 4; k++) { const n = (k + 1) % 4, A = [97.2, o[k][1], o[k][0]], B = [97.2, o[n][1], o[n][0]], C = [95.4, i[n][1], i[n][0]], E = [95.4, i[k][1], i[k][0]]; v.push(...A, ...B, ...C, ...A, ...C, ...E); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); return mesh(g, M.band);
  })();
  const dark = box(84, 14.1, -0.6, 84.4, 19.5, 17.8, M.black); // behind the wheel
  const emboss = decal("R", 9, 10.9, 14, 3, g => { text(g, "RS-232C", 0.08, 0.1, 2.3, { col: "#120904", weight: 400 }); text(g, "RS-232C", 0, 0, 2.3, { col: "#6a4b35", weight: 400 }); }, { at: -0.26 });
  const L = { lcd: [0.6, 1], top: [0.45, 0.95] };
  add(12, group(skin, inner, edge, lip, topWall, groove, funnel, dark, box(84, 13.7, -1, 95.3, 14.5, 18.2, M.black), box(84, 14, -1.4, 95.3, 19.5, -0.4, M.black), box(84, 14, 16.8, 95.3, 19.5, 17.8, M.black), box(65.2, 8.4, -41, 66.1, 20.2, -38, M.black), box(74.8, 8.4, -41, 75.7, 20.2, -38, M.black), emboss, ...pads2, print("R", "SIO", -34.7), print("R", "ANALOG IN", -22.6), print("R", "CONTRAST", 8.5), print("B", "ADAPTOR", 70.4)), [0, 104, 0], L.top, { at: [60, 24, -42] });

  /* ---------------------------------------------------------------- key tops (46-60) */
  const capSide = { black: std("#1d1917", 0.42), grey: std("#a9acae", 0.45, 0.25), grey16: std("#8b8e91", 0.45, 0.25), orange: std("#cf6f1c", 0.45), red: std("#b22a32", 0.42) };
  const capTop = new T.MeshStandardMaterial({ map: faceTex, roughness: 0.42, metalness: 0.05 });
  const seen = new Set();
  for (const k of KEYS) {
    const r = [fx(k.x + 16), fz(k.y + 14), fx(k.x + k.w - 16), fz(k.y + k.h - 20)], side = capSide[k.col];
    const cap = plate(rrect(...r, 0.5), 20.9, 4.7, [capTop, side, side], { bevel: 0.32, uv: CASE });
    const foot = box(r[0] - 0.75, 20.7, r[1] - 0.6, r[2] + 0.75, 21.7, r[3] + 0.6, side);
    const p = add(k.no, group(cap, foot), [0, 77, 0], [0.42, 0.92], { key: k, quiet: seen.has(k.no) }); seen.add(k.no); keys.push(p);
  }

  /* ---------------------------------------------------------------- display stack (1-9, 44) */
  const LX = -128, bz = R(FACE.bezel), wd = R(FACE.window);
  const frameMat = alloy(faceTex, images.face);
  add(1, group(plate(rrect(...bz, 0.7), 23.7, 1.15, [frameMat, M.black, M.black], { holes: [rrect(...wd, 0.4)], uv: CASE, bevel: 0.1 }), plate(rrect(...wd, 0.4), 23.9, 0.6, M.glass)), [LX, 122, 6], L.lcd, { at: [bz[0], 24, bz[1]] });
  add(2, plate(rrect(-90.5, -34.2, 21.5, -6.6, 1), 23.45, 0.12, std("#e6dfb4", 0.5, 0, { transparent: true, opacity: 0.85 }), { holes: [rrect(-87, -33.4, 18.5, -7.4, 0.6)] }), [LX, 109, 6], L.lcd, { at: [-90, 23, -20] });
  add(3, plate(rrect(-89.5, -34, 20.5, -6.8, 0.6), 23.25, 0.12, M.black, { holes: [rrect(wd[0] - .1, wd[1] - .1, wd[2] + .1, wd[3] + .1, 0.3)] }), [LX, 98, 6], L.lcd, { at: [-89, 23, -8] });
  add(4, plate(rrect(-88.5, -33.8, 19.5, -7, 0.4), 23.05, 0.15, M.polar), [LX, 87, 6], L.lcd, { at: [19, 23, -8] });
  const lcdTex = tex(lcd.canvas), lx = R(FACE.lcd);
  const bent = [-80, -45, -10, 14].flatMap(x => [[x - 1, 18.2, -36.6, x + 1, 19.8, -35.8], [x - 1, 18.2, -5.2, x + 1, 19.8, -4.4]]);
  add(7, group(plate(rrect(-90.5, -36.8, 21.5, -4.2, 0.6), 19.7, 3.3, M.black, { holes: [rrect(-87.5, -34, 18.6, -6.7, 0.4)], bevel: 0.2 }), plate(rrect(-87.4, -33.9, 18.5, -6.8), 20.6, 2.35, [new T.MeshStandardMaterial({ map: lcdTex, roughness: 0.35, metalness: 0, userData: { env: 3 } }), M.fish, M.fish], { uv: lx }), boxes(bent, M.black)), [LX, 54, 6], L.lcd, { at: [21, 22, -36], lcd: true });
  const zebra = z => boxes(Array.from({ length: 54 }, (_, i) => [-88 + i * 2, 19.55, z, -87 + i * 2, 21.4, z + 1.4]), M.rubber);
  const zeb = z => group(box(-88.4, 19.55, z + 0.1, 20.6, 21.3, z + 1.3, std("#d8d3c6", 0.8)), zebra(z));
  add(8, zeb(-33.6), [LX, 40, 2], L.lcd, { at: [-88, 20, -33] }); add(8, zeb(-9), [LX, 40, 10], L.lcd, { quiet: true });

  /* soft key unit (5), its rubber connector (6), tape (44) */
  const soft = group(box(-90, 20.4, -4.4, 24, 21.4, 0.5, M.black), box(-90, 21.4, -4.2, 24, 21.9, 0.3, std("#b9b19a", 0.6)));
  SOFT.forEach(k => { const r = R(k, 0.45); soft.add(plate(rrect(...r, 0.35), 21.9, 3, [capTop, capSide.black, std("#55585a", 0.5)], { uv: CASE, bevel: 0.15 })); });
  soft.add(boxes([-70, -40, -10, 18].map(x => [x, 19.6, 0.3, x + 3, 20.6, 1.6]), M.black), boxes(Array.from({ length: 11 }, (_, i) => [25 + i * 0.8, 20.5, -4.1, 25.4 + i * 0.8, 20.6, 0]), M.gold), box(24, 20.3, -4.4, 34, 20.5, 0.4, M.flex));
  add(5, soft, [LX, 74, 6], L.lcd, { at: [-90, 21, 0] });
  add(6, group(box(24.6, 18.8, -3.6, 33.6, 20.2, -0.4, std("#d8d3c6", 0.8)), boxes(Array.from({ length: 11 }, (_, i) => [25 + i * 0.8, 18.75, -3.7, 25.4 + i * 0.8, 20.25, -0.3]), M.rubber)), [LX + 6, 62, 8], L.lcd, { at: [34, 19, 0] });
  add(44, plate(rrect(23, -4.8, 36, 0.8, 0.3), 20.7, 0.12, M.clearSheet), [LX + 4, 86, 6], L.lcd, { at: [36, 21, -4] });
  /* Angle A (10), static springs (9) */
  add(10, group(plate(poly([[-94, -41], [40, -41], [40, -37.6], [20, -37.6], [18, -38.6], [-94, -38.6]]), 21.3, 0.8, M.zinc, { holes: [-84, -62, -52, -28, 2, 34].map(x => disc(x, -39.8, 0.8)) }), box(-94, 19.8, -38.9, -86, 21.3, -38.2, M.zinc)), [-34, 122, -62], [0.62, 1], { at: [30, 22, -40] });
  [-84, 34].forEach((x, i) => { const s = coil(1.1, 1.1, 1.9, 5, 0.18, M.steel); s.position.set(x, 22.1, -39.8); add(9, s, [-34, 136, -62], [0.62, 1], { quiet: i > 0 }); });
  [-62, -28, 2].forEach((x, i) => add(11, screw(x, 21.3, -39.8, 2.6, -1, M), [-34, 110, -62], [0.62, 1], { quiet: true }));

  /* ---------------------------------------------------------------- rubber sheet (13), key board (14), buzzer (15) */
  const domes = [], keyC = KEYS.map(k => [fx(k.x + k.w / 2), fz(k.y + k.h / 2), k.w]);
  keyC.forEach(([x, z, w]) => (w > 300 ? [-6, 6] : [0]).forEach(d => domes.push(cylGeo(x + d, 19.95, z, 2.9, 0.85, 1.9, 20))));
  add(13, group(plate(poly([[-93, 2.6], [31, 2.6], [31, -14.4], [94, -14.4], [94, 39.6], [-93, 39.6]]), 19.55, 0.5, M.grey), mesh(mergeGeometries(domes), M.grey)), [0, 60, 0], [0.4, 0.88], { at: [93, 20, -14] });

  const KB = [-92.6, -40.2, 94.5, 39.5], kbShape = [[-92.6, -40.2], [26.8, -40.2], [26.8, -36], [31.2, -36], [31.2, -40.2], [60.5, -40.2], [60.5, -27.5], [74.6, -27.5], [74.6, -30.2], [94.5, -30.2], [94.5, 39.5], [-92.6, 39.5]];
  const inPoly = pts => (x, z) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
  const pads = (g, col, x, z, n, dx, w, h) => { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(x + i * dx - w / 2, z - h / 2, w, h); };
  const TEAL = "#0d5745", TEAL2 = "#35967a", DEEP = "#0a4c26", DEEP2 = "#23753c"; const GREEN = "#1f6b3c", COPPER = "#3f9a55", GOLD = "#e0bf63";
  const kbTop = sheet(KB, 11, g => {
    g.fillStyle = GREEN; g.fillRect(-100, -50, 200, 100);
    route(g, KB, { seed: 16, col: COPPER, via: "#d9c070", n: 420, keep: [...keyC.map(([x, z, w]) => [x - (w > 300 ? 10 : 4), z - 3.2, x + (w > 300 ? 10 : 4), z + 3.2]), [-90, -35, 21, -32], [-90, -9.5, 21, -6.6], [36, -39, 60, -29]], pour: "#2a7a45" });
    pads(g, GOLD, -88, -33.4, 180, 0.6, 0.34, 2.4); pads(g, GOLD, -88, -8.2, 180, 0.6, 0.34, 2.4); pads(g, GOLD, 25.2, -2, 11, 0.8, 0.45, 4);
    keyC.forEach(([x, z, w], i) => {
      (w > 300 ? [-6, 6] : [0]).forEach(d => {
        g.fillStyle = "#16241b"; g.beginPath(); g.arc(x + d, z, 2.7, 0, 7); g.fill(); g.strokeStyle = "#2f3331"; g.lineWidth = 0.5;
        g.fillStyle = "#55605a"; for (let q = -2; q <= 2; q++) g.fillRect(x + d - 1.9, z + q * 0.9 - 0.25, 3.8, 0.5);
      });
      g.strokeStyle = "rgba(240,240,228,.75)"; g.lineWidth = 0.16; const k = KEYS[i]; g.strokeRect(fx(k.x), fz(k.y), k.w * S, k.h * SZ);
      const cap = { cl: "CL", mode: "MODE", left: "◄", right: "►", shift2: "SHIFT", down: "↓", up: "↑", rsv: "↕" }[k.id] || k.id.toUpperCase(); text(g, cap, x, z - 2.35, 1.3);
    });
    g.strokeStyle = "#eef0e4"; g.lineWidth = 0.22; g.beginPath(); g.arc(46.5, -27, 13, 0, 7); g.stroke(); text(g, "BUZZER", 46.5, -38.4, 1.6); pads(g, GOLD, 48, -34, 5, 4, 2.4, 3.4);
  });
  const IC = { ic4: [83.5, -19.5, 14.5, 14.5], ic1: [-7.8, -19.3, 14.4, 20.4], ic3: [-40.1, -19.3, 14.4, 20.4], ic2: [-67, -19.3, 14.4, 20.4] };
  const kbBot = sheet(KB, 11, g => {
    g.fillStyle = TEAL; g.fillRect(-100, -50, 200, 100); const ic = Object.values(IC);
    route(g, KB, { seed: 61, col: TEAL2, via: "#d9c070", n: 460, keep: ic.map(([x, z, w, h]) => [x - w / 2 - 2.6, z - h / 2 - 2.6, x + w / 2 + 2.6, z + h / 2 + 2.6]), pour: "#126653" });
    [[92, 10], [82, 9], [62, 18], [34, 18], [-20, 14], [-52, 20]].forEach(([x, n]) => pads(g, GOLD, x - n * 1.25, 37, n, 1.25, 0.7, 4));
    [["IC4", 83.5, -29], ["IC1", -7.8, -32.6], ["IC3", -40.1, -32.6], ["IC2", -67, -32.6], ["VR", 80, 16]].forEach(([s, x, z]) => text(g, s, x, z, 1.8, { under: true }));
    text(g, "KEY PWB  N1010EC", 45, -36, 1.8, { under: true });
  });
  // gold and tin pads shine, copper glows through the film, solder mask is satin, the white print is matt
  const board = (r, g, b) => r > 185 && g > 150 && r - b > 62 ? [0.26, 0.95] : r > 170 && r - b > 110 ? [0.34, 0.5] : r > 188 && r < 214 && r - b < 14 ? [0.3, 0.9] : r > 222 ? [0.7, 0] : [0.4, 0.06];
  const pcb = t => { const s = surface(t.image, board); return new T.MeshStandardMaterial({ map: t, roughness: 1, metalness: 1, roughnessMap: s, metalnessMap: s, bumpMap: t, bumpScale: 0.35 }); };
  // flat chip, leads on four sides, standing on y = 0
  const chip = (name, [x, z, w, d], y, dir, [nx, nz], sub = "SHARP", rot = 0) => {
    const h = 1.75, leads = [], pin = (a, b, c, e) => leads.push(boxGeo(a, 0, b, c, 0.18, e));
    const px = (w - 1.6) / (nx - 1), pz = (d - 1.6) / (nz - 1);
    for (let i = 0; i < nx; i++) { const a = -w / 2 + 0.8 + i * px; pin(a - px * .22, d / 2 + 0.3, a + px * .22, d / 2 + 2.1); pin(a - px * .22, -d / 2 - 2.1, a + px * .22, -d / 2 - 0.3); leads.push(boxGeo(a - px * .22, 0, d / 2 - .2, a + px * .22, 0.95, d / 2 + 0.45), boxGeo(a - px * .22, 0, -d / 2 - .45, a + px * .22, 0.95, -d / 2 + 0.2)); }
    for (let i = 0; i < nz; i++) { const a = -d / 2 + 0.8 + i * pz; pin(w / 2 + 0.3, a - pz * .22, w / 2 + 2.1, a + pz * .22); pin(-w / 2 - 2.1, a - pz * .22, -w / 2 - 0.3, a + pz * .22); leads.push(boxGeo(w / 2 - .2, 0, a - pz * .22, w / 2 + .45, 0.95, a + pz * .22), boxGeo(-w / 2 - .45, 0, a - pz * .22, -w / 2 + .2, 0.95, a + pz * .22)); }
    const lab = sheet([-w / 2, -d / 2, w / 2, d / 2], 22, g => {
      g.fillStyle = "#232122"; g.fillRect(-20, -20, 40, 40); g.fillStyle = "#121111"; g.beginPath(); g.arc(-w / 2 + 1.8, d / 2 - 1.8, 0.75, 0, 7); g.fill();
      g.save(); g.rotate(rot); const m = rot ? d : w; text(g, sub, 0, -2.2, 1.7, { col: "#c9c6bd" }); text(g, name, 0, 0.3, Math.min(2.5, m / name.length * 1.45), { col: "#e4e1d8", weight: 700 }); text(g, "JAPAN", 0, 2.6, 1.3, { col: "#aaa79f" }); g.restore();
    });
    const o = group(plate(rrect(-w / 2, -d / 2, w / 2, d / 2, 0.4), 0.15, h, [new T.MeshStandardMaterial({ map: lab, roughness: 0.5 }), M.chip, M.chip], { bevel: 0.2 }), mesh(mergeGeometries(leads), M.tin));
    if (dir < 0) o.rotation.x = Math.PI; o.position.set(x, y, z); return o;
  };
  const smd = (list, y, dir, body = M.smdR) => group(boxes(list.map(([x, z, r]) => r ? [x - .5, y, z - .9, x + .5, y + dir * .8, z + .9] : [x - .9, y, z - .5, x + .9, y + dir * .8, z + .5]).map(b => b[1] > b[4] ? [b[0], b[4], b[2], b[3], b[1], b[5]] : b), body), boxes(list.flatMap(([x, z, r]) => r ? [[x - .52, z - 1, x + .52, z - .6], [x - .52, z + .6, x + .52, z + 1]] : [[x - 1, z - .52, x - .6, z + .52], [x + .6, z - .52, x + 1, z + .52]]).map(([a, b, c, d]) => [a, Math.min(y, y + dir * .84), b, c, Math.max(y, y + dir * .84), d]), M.tin));
  const lead = (pts, rad, mat) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), pts.length * 10, rad, 8), mat);
  // blue ceramic resonator lying flat under a board: body at (x, z), legs towards (dx, dz)
  const resonator = (x, z, y, dx, dz) => group(plate(rrect(x - (dx ? 2.2 : 4), z - (dx ? 4 : 2.2), x + (dx ? 2.2 : 4), z + (dx ? 4 : 2.2), 1.6), y - 2.6, 2.2, M.sky, { bevel: 0.7 }), ...[-2.6, 2.6].map(q => lead([[x + dx * 1.8 + (dx ? 0 : q), y - 1.4, z + dz * 1.8 + (dx ? q : 0)], [x + dx * 3.4 + (dx ? 0 : q), y - 1.2, z + dz * 3.4 + (dx ? q : 0)], [x + dx * 4.6 + (dx ? 0 : q), y - 0.2, z + dz * 4.6 + (dx ? q : 0)]], 0.3, M.tin)));
  // tantalum drop
  const drop = (x, z, y, dz) => group(mesh(new T.SphereGeometry(1, 18, 14).scale(1.25, 1.1, 2.1).translate(x, y - 1.3, z), M.blue), ...[-1, 1].map(q => lead([[x + q * 0.6, y - 1.2, z + dz * 1.5], [x + q * 1.3, y - 1, z + dz * 3], [x + q * 1.4, y - 0.1, z + dz * 5]], 0.22, M.tin)));
  const wheel = group(mesh(cylGeo(88.8, 14.9, 8.2, 7.6, 2.6, 7.6, 48), M.black), boxes(Array.from({ length: 72 }, (_, i) => { const a = i / 72 * 6.2832; return [88.8 + 7.6 * Math.cos(a) - .12, 15, 8.2 + 7.6 * Math.sin(a) - .12, 88.8 + 7.6 * Math.cos(a) + .12, 17.4, 8.2 + 7.6 * Math.sin(a) + .12]; }), M.black), mesh(cylGeo(88.8, 14.7, 8.2, 2.2, 3.8), M.tin));
  add(14, group(
    plate(poly(kbShape), 18.5, 1, [pcb(kbTop), pcb(kbBot), M.board], { holes: [[-76.5, 38], [-71, 17.8], [-28, 17.8], [25, 17.8], [45, 2.5], [81, 0], [69, -14]].map(([x, z]) => disc(x, Math.min(z, 36.5), 1.2)), uv: KB }),
    chip("TC8576AF", IC.ic4, 18.5, -1, [16, 16], "TOSHIBA"), chip("HD61203", IC.ic1, 18.5, -1, [20, 30], "HITACHI"), chip("HD61202", IC.ic3, 18.5, -1, [20, 30], "HITACHI"), chip("HD61202", IC.ic2, 18.5, -1, [20, 30], "HITACHI"),
    smd([[91, -3, 0], [87, -3, 0], [83, -3, 0], [91, -5, 0], [75, -8, 1], [57, -31, 1], [52, -31, 1], [46, -31, 1], [-23, -20, 1], [-89, -30, 1], [-90, 14, 0], [-90, 17, 0], [-90, 20, 0], [-90, 23, 0]], 18.5, -1), wheel),
    [0, 42, 0], [0.38, 0.84], { at: [94, 19, 30] });
  add(15, group(mesh(cylGeo(46.5, 19.8, -27, 12.3, 0.4, 12.3, 48), M.gold), mesh(cylGeo(46.5, 20.2, -27, 9.6, 0.25, 9.6, 48), M.white), plate(disc(46.5, -27, 12.6), 19.55, 0.2, M.black, { holes: [disc(46.5, -27, 10)] }), boxes([[52, 20.2, -38, 52.6, 20.7, -28], [54, 20.2, -38, 54.6, 20.7, -29]], M.red)), [58, 56, -24], [0.4, 0.88], { at: [58, 20, -30] });

  /* ---------------------------------------------------------------- flexible board (16), insulators, Angle B, screws */
  const F = [flexX(1383), flexZ(600), flexX(290), 38.5];
  const fp = [[290, 1055], [290, 940], [333, 940], [336, 872], [372, 850], [378, 750], [407, 745], [409, 655], [435, 628], [480, 618], [500, 603], [835, 603], [836, 725], [854, 742], [873, 725], [873, 605], [1235, 605], [1235, 750], [1350, 750], [1383, 795], [1383, 1055], [965, 1055], [965, 995], [850, 995], [850, 1055]].map(([a, b]) => [flexX(a), flexZ(b)]);
  const FI = { cpu: [flexX(679), flexZ(749), 14.4, 20], lh: [flexX(486), flexZ(766), 16.4, 17], ga: [flexX(954), flexZ(870), 18.6, 13.6], sub: [flexX(1196), flexZ(868), 18.6, 14.2] };
  const flexArt = (seed, under) => sheet(F, 11, g => {
    g.fillStyle = "#8a3f0a"; g.fillRect(-100, -50, 200, 100); const ic = Object.values(FI);
    route(g, F, { seed, pitch: 0.72, col: "#d5872a", via: "#f3cf7c", n: 520, inside: inPoly(fp), keep: under ? ic.map(([x, z, w, h]) => [x - w / 2 - 2.6, z - h / 2 - 2.6, x + w / 2 + 2.6, z + h / 2 + 2.6]) : [], pour: "#a4500f" });
    [[flexX(340), 8], [flexX(440), 9], [flexX(530), 19]].forEach(([x, n]) => pads(g, "#f1d58a", x - n * 1.25, 34, n, 1.25, 0.65, 8)); pads(g, "#f1d58a", flexX(1172), 34, 27, 1.25, 0.65, 8);
    if (under) { text(g, "SHARP", 62, 27.4, 3, { under: true, col: "#fff4d6", weight: 700 }); [["IC1", 28.8, -25], ["IC2", 60, -20.5], ["IC4", -16, -1.5], ["IC3", -56, -2.5]].forEach(([s, x, z]) => text(g, s, x, z, 1.7, { under: true, col: "#fff4d6" })); }
  });
  // positions read from photos: [pixel, pixel] on the picture of the gate array side and of the LH5803 side
  const pa = ([a, b]) => [-16.2 - (a - 600) / 10.6, 8.3 + (b - 1920) / 10.6], pb = ([a, b]) => [60.3 - (a - 500) / 9.6, -8.7 + (b - 540) / 9.6];
  const flexR = [...[[280, 1620], [262, 1655], [262, 1712], [290, 1712], [315, 1720], [290, 1775], [315, 1775], [390, 1800], [415, 1800], [395, 1835], [358, 1858], [397, 1870], [677, 1753], [770, 1780], [815, 1806], [815, 1833], [900, 1760], [1038, 1753], [1063, 1753], [1090, 1753], [1117, 1753], [1157, 1757], [1207, 1733], [1238, 1733], [1271, 1733], [1145, 1792], [1180, 1792], [1283, 1834], [1310, 1990], [1262, 2018], [835, 1993]].map(pa),
    ...[[350, 690], [392, 690], [392, 716], [392, 741], [404, 765], [349, 775], [404, 790], [345, 800], [517, 783], [575, 783], [680, 750], [727, 727], [727, 751], [680, 776], [727, 776], [680, 801], [727, 801], [603, 380], [603, 404], [650, 404]].map(pb)].map(p => [...p, 0]);
  const flexC = [...[[95, 1487], [145, 1487], [345, 1655], [340, 1682], [408, 1905], [677, 1780], [815, 1753], [815, 1780], [835, 1935], [835, 1965], [1157, 1730], [1260, 1990]].map(pa), ...[[350, 716], [603, 356], [650, 356], [650, 380]].map(pb)].map(p => [...p, 0]);
  const soic = group(box(-79.6, 16.4, -5.8, -74.4, 17.9, -1.6, M.chip), boxes(Array.from({ length: 4 }, (_, i) => [-79.3 + i * 1.3, 17.6, -7, -78.8 + i * 1.3, 17.95, -0.4]), M.tin));
  const crystal = group(mesh(new T.CylinderGeometry(1.45, 1.45, 8.6, 20).rotateZ(Math.PI / 2).translate(-81, 16.5, 11.2), M.tin), ...[-0.6, 0.6].map(q => lead([[-76.8, 16.5, 11.2 + q], [-74.6, 16.8, 11.2 + q * 2], [-73, 17.9, 11.2 + q * 2.6]], 0.2, M.tin)));
  const trap = group(box(-36.8, 15.7, 12.4, -31.2, 17.6, 18.6, M.sky), ...[-1.4, 1.4].map(q => lead([[-34 + q, 16.8, 12.6], [-34 + q, 17, 10.8], [-34 + q, 17.9, 9.6]], 0.25, M.tin)));
  const patch = group(lead([[75.9, 17.7, 18.4], [70, 15.7, 19.4], [40, 15.6, 20.6], [2.7, 15.6, 20.2], [-35, 15.2, 16.8], [-62, 15.5, 11], [-79, 17.7, 5.5]], 0.38, M.wireB), lead([[-36, 17.7, -2.1], [-42, 15.6, 2.5], [-54, 15.4, 8], [-66, 15.5, 9.8], [-78, 17.7, 7.8]], 0.38, M.sky));
  add(16, group(plate(poly(fp), 18.1, 0.22, [pcb(flexArt(5)), pcb(flexArt(9, true)), M.flex], { holes: [[-71, 17.8], [-28, 17.8], [25, 17.8], [45, 2.5]].map(([x, z]) => disc(x, z, 2)), uv: F }),
    chip("SC7852", FI.cpu, 18.1, -1, [20, 30]), chip("LH5803", FI.lh, 18.1, -1, [19, 20]), chip("LR38041", FI.ga, 18.1, -1, [19, 13]), chip("LU57813A", FI.sub, 18.1, -1, [19, 13]),
    smd(flexR, 18.1, -1), smd(flexC, 18.1, -1, M.smdC), soic, crystal, trap, patch, resonator(58.2, -25.6, 18.1, -1, 0), resonator(12.6, -29.4, 18.1, 1, 0),
    drop(56.6, -31.8, 18.1, -1), drop(50.9, -31.8, 18.1, -1), drop(44.5, -31.8, 18.1, -1), drop(76, -8.7, 18.1, -1)), [0, 20, 0], [0.34, 0.78], { at: [92, 18, 30] });
  add(43, plate(rrect(-58, -28, -10, -6, 0.5), 18.36, 0.1, M.clearSheet), [0, 29, 0], [0.36, 0.8], { at: [-58, 18, -28] });
  [[-71, 17.8], [-28, 17.8], [25, 17.8], [45, 2.5], [81, 0], [69, -14]].forEach(([x, z], i) => add(11, screw(x, 18.1, z, 4, -1, M), [0, 7, 0], [0.32, 0.72], { quiet: i !== 4 }));
  const bx = [-76.5, -42, 3, 45, 81], bShape = () => poly([[-92, 41], [-92, 33], [-70, 33], [-70, 36], [-48, 36], [-48, 33], [-36, 33], [-36, 36], [-4, 36], [-4, 33], [10, 33], [10, 36], [38, 36], [38, 33], [52, 33], [52, 36], [74, 36], [74, 33], [92, 33], [92, 41]]);
  const bh = () => bx.map(x => disc(x, 38, 1.1));
  add(20, plate(bShape(), 17.9, 0.12, M.clearSheet, { holes: bh() }), [0, 3, 0], [0.31, 0.7], { at: [-92, 18, 36] });
  add(21, group(plate(bShape(), 17.1, 0.75, M.zinc, { holes: bh() }), box(-92, 14.6, 40.3, 92, 17.6, 41, M.zinc), boxes([[-92, 14.6, 34, -85, 15.3, 41], [85, 14.6, 34, 92, 15.3, 41], [-7, 14.6, 37.5, 5, 15.3, 41]], M.zinc)), [0, -9, 0], [0.3, 0.68], { at: [-92, 16, 40] });
  bx.forEach((x, i) => add(22, screw(x, 17.1, 38, 4, -1, { ...M, screw: M.wireK, black: M.steel }), [0, -20, 0], [0.28, 0.64], { quiet: i !== 1 }));

  /* ---------------------------------------------------------------- connector board (28) and what sits on it */
  const C = [-95, -39.5, 95, 40], cut = [conX(650), conZ(1838), conX(210), 40.1], cShape = [[-95, -39.5], [95, -39.5], [95, 40], [cut[2], 40], [cut[2], 27], [cut[2] + 1, 27], [cut[2] + 1, cut[1]], [cut[0], cut[1]], [cut[0], 27], [cut[0] + 1, 27], [cut[0] + 1, 40], [-83, 40], [-83, 39], [-95, 39]];
  // a plate drawn as (z, -height) stood up in the right wall, or as (x, -height) in the rear wall; `at` is its outer face
  const toRight = (o, at) => { o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(-1, 0, 0), new T.Vector3(0, -1, 0))); o.position.x = at; return o; };
  const toRear = (o, at) => { o.rotation.x = Math.PI / 2; o.position.z = at; return o; };
  // photo of the open machine: pixel to millimetre
  const px = a => 95 - (a - 113) / 6.9, pz = b => 41 - (b - 345) / 6.9;
  // IC5, IC4 (RAM), IC8, IC7, IC6 (ROM 3, 2, 1), with the lines printed on them
  const MEM = [["TOSHIBA", "TC5565AFL-15L", "JAPAN 8908HCK", 1050, 535], ["TOSHIBA", "TC5565AFL-15L", "JAPAN 8908HCK", 1185, 535], ["SHARP", "SC53257F 5223", "7247-5223 8844EBI", 910, 697], ["SHARP", "SC53257F 5222", "7247-5222 8839EBI", 1047, 697], ["LH5357T1", "SHARP", "JAPAN 8903 D", 1184, 697]].map(([a, b, c, x, z]) => [[a, b, c], px(x), pz(z)]);
  const FOOT = [px(838), pz(526)];                                       // IC2, the kanji ROM of the PC-1600K: not fitted
  const conArt = (seed, under) => sheet(C, 11, g => {
    g.fillStyle = DEEP; g.fillRect(-100, -50, 200, 100);
    route(g, C, { seed, col: under ? "#35a05a" : DEEP2, via: under ? "#6bb683" : "#d9c070", pitch: 0.72, n: 620, inside: inPoly(cShape), keep: [[-82, 34, 9, 41], ...(under ? [] : MEM).map(([, x, z]) => [x - 7.4, z - 9.8, x + 7.4, z + 9.8]), ...(under ? [[-74, -32, 10, -23], [-91, -19, -79, 28]] : [[FOOT[0] - 11, FOOT[1] - 11, FOOT[0] + 11, FOOT[1] + 11]])], pour: "#0d5829" });
    if (!under) {
      pads(g, GOLD, -80, 37, 65, 1.32, 0.75, 4.6);
      MEM.forEach(([, x, z]) => { for (const q of [-5.7, 5.7]) { g.fillStyle = "#8d7a2e"; g.fillRect(x + q - 1.5, z - 9.2, 3, 18.4); } });
      const [fx0, fz0] = FOOT; g.fillStyle = GOLD; for (let i = -4.5; i <= 4.5; i++) { g.fillRect(fx0 + i * 0.95 - 0.33, fz0 - 9.4, 0.66, 2.2); g.fillRect(fx0 + i * 0.95 - 0.33, fz0 + 7.2, 0.66, 2.2); g.fillRect(fx0 - 9.8, fz0 + i * 0.95 - 0.33, 2.4, 0.66); g.fillRect(fx0 + 7.4, fz0 + i * 0.95 - 0.33, 2.4, 0.66); }
      g.fillStyle = "#c9cac4"; for (const [x, z] of [[89.6, 36.4], [-90, 36.4], [-88, -36.4]]) g.fillRect(x - 3.2, z - 3.2, 6.4, 6.4);
    }
    g.fillStyle = GOLD; for (const [x, z] of [[89.6, 36.4], [-90, 36.4], [-88, -36.4], ...(under ? [] : [[26, -37]])]) { g.beginPath(); g.arc(x, z, 2, 0, 7); g.fill(); }
    if (under) {
      g.fillStyle = "#c98f1e"; g.fillRect(-84, 39, 93, 1.2); g.fillStyle = "#d9b45a"; g.fillRect(56.8, -38.4, 7, 7.4); g.fillRect(86.6, -8, 8, 2);
      for (const [x, z] of [[89.6, 36.4], [-90, 36.4], [-88, -36.4]]) { g.fillStyle = "#d9b45a"; g.fillRect(x - 3.8, z - 3.4, 7.6, 7); g.fillStyle = "#c9cac4"; g.fillRect(x - 2.8, z - 2.6, 5.6, 5.4); }
      for (let i = 0; i < 6; i++) { g.fillStyle = "#e0bf63"; g.beginPath(); g.arc(72.2, 5.8 + i * 2.05, 0.8, 0, 7); g.fill(); g.fillStyle = "#1a1c14"; g.beginPath(); g.arc(72.2, 5.8 + i * 2.05, 0.4, 0, 7); g.fill(); }
      g.fillStyle = "#b8973c"; g.fillRect(79.6, -3, 6, 20.4);
    }
  });
  const CS = [[-90, 36.4], [89.6, 36.4], [-88, -36.4], [81.3, -36.4]], CH = [[5.9, -21.8], [-25.4, -21.8], [-35.9, -21.8], [-68, -21.8], [-30.4, -34.5], [89.3, -14.4], [60.2, -34.8], ...CS], cy = 10.2, ct = 11.4;
  // 28-pin memory chip, soldered straight onto the board
  const sop = (lines, x, z, y) => {
    const lab = sheet([-4, -9.2, 4, 9.2], 24, g => { g.fillStyle = "#242223"; g.fillRect(-10, -10, 20, 20); g.fillStyle = "#0f0e0e"; g.beginPath(); g.arc(0, -9.2, 1, 0, 7); g.fill(); lines.forEach((t, i) => text(g, t, [1.9, -0.2, -2.2][i], 0, i < 2 ? 1.7 : 1.3, { rot: Math.PI / 2, col: i < 2 ? "#dcd9d0" : "#b5b2a9", weight: t === "SHARP" || t === "TOSHIBA" ? 700 : 500 })); });
    const l = []; for (let i = 0; i < 14; i++) for (const e of [-1, 1]) { const c = -8.25 + i * 1.27, a = [e * 3.9, e * 5.2], f = [e * 5, e * 6.9]; l.push([Math.min(...a), 1, c - .24, Math.max(...a), 1.25, c + .24], [Math.min(...f), 0, c - .24, Math.max(...f), 0.3, c + .24], [Math.min(e * 5, e * 5.25), 0, c - .24, Math.max(e * 5, e * 5.25), 1.25, c + .24]); }
    const o = group(plate(rrect(-4, -9.2, 4, 9.2, 0.2), 0.2, 2.2, [new T.MeshStandardMaterial({ map: lab, roughness: 0.5 }), M.chip, M.chip], { bevel: 0.2 }), boxes(l, M.tin)); o.position.set(x, y, z); return o;
  };
  const topLabel = ([x0, z0, x1, z1], y, draw, more) => { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: sheet([x0, z0, x1, z1], 20, draw), transparent: true, roughness: 0.5, ...more })); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); return m; };
  const axial = (x0, x1, z, y, r, mat) => group(mesh(new T.CylinderGeometry(r, r, (x1 - x0) * 0.5, 16).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y + r, z), mat), lead([[x0, y, z], [x0 + 0.8, y + r, z], [x1 - 0.8, y + r, z], [x1, y, z]], 0.28, M.tin));
  // the power supply 50347C (IC3): a small yellow-green board on its own row of pins
  const supply = (() => {
    const [a, b, c, d] = [px(701), pz(855), px(373), pz(782)], y = ct + 1.8, X = (q, w) => [px(q), pz(w)];
    const art = sheet([a, b, c, d], 16, g => { g.fillStyle = "#c3cb86"; g.fillRect(a, b, c - a, d - b); route(g, [a + 0.6, b + 0.6, c - 0.6, d - 0.6], { seed: 7, pitch: 0.9, col: "#a3ab5c", via: "#9aa257", n: 90, pour: "#adb566" }); text(g, "96D1", ...X(600, 808), 1.9, { rot: 0, col: "#26261c", weight: 500 }); text(g, "50347C", ...X(660, 848), 1.3, { rot: 0, col: "#26261c", weight: 500 }); });
    const ic = [[455, 840, 1.8, 1.4], [485, 820, 0.9, 1.2], [497, 845, 1, 1], [532, 830, 0.9, 1.2]].map(([q, w, e, f]) => { const [x, z] = X(q, w); return [x - e, y + .8, z - f, x + e, y + 2, z + f]; });
    const pin = Array.from({ length: 13 }, (_, i) => px(430 + i * 17.8)).flatMap(x => [[x - .35, y + .8, d - 1.6, x + .35, y + 1, d + 0.4], [x - .35, ct, d + .2, x + .35, y + 1, d + .45]]);
    const di = (q, w, col) => { const [x, z] = X(q, w), o = axial(x - 3.4, x + 3.4, z, y + 0.8, 0.85, std(col, 0.3)); return o; };
    return group(plate(rrect(a, b, c, d, 0.2), y, 0.8, [new T.MeshStandardMaterial({ map: art, roughness: 0.4 }), M.board, M.board]), boxes(ic, M.chip), boxes(pin, M.tin), di(410, 843, "#dd5a1c"), di(598, 837, "#2fa03c"), di(668, 818, "#2fa03c"), smd([[...X(393, 815), 0], [...X(420, 815), 0]], y + .8, 1, M.smdC));
  })();
  const wave = Array.from({ length: 13 }, (_, i) => [75.6, ct + 1.6, -9.4 + i * 2.35, 79, ct + 2.15, -8.5 + i * 2.35]);
  const pins = Array.from({ length: 30 }, (_, i) => [0, 1].flatMap(r => [[-84.6, 13 + r * 3.4, -18.8 + i * 1.5 + r * .7, -81.4 + r * 2.2, 13.4 + r * 3.4, -18.4 + i * 1.5 + r * .7], [-81.8 + r * 2.2, ct, -18.8 + i * 1.5 + r * .7, -81.4 + r * 2.2, 13.4 + r * 3.4, -18.4 + i * 1.5 + r * .7]])).flat();
  const conn = std("#2b2a2a", 0.42), copper = std("#b5673a", 0.3, 0.6), ferrite = std("#2f3031", 0.55);
  const underLabel = ([x0, z0, x1, z1], y, draw) => { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: sheet([x0, z0, x1, z1], 20, draw), transparent: true, roughness: 0.5, side: T.DoubleSide })); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); return m; };
  // ring core with its winding, lying flat under the board
  const toroid = (x, z, R, q, n, core, mats, wire) => {
    const y = cy - q - wire * 2 - 0.1, turns = mats.map(() => []);
    for (let i = 0; i < n; i++) { const a = i / n * 5.8 + 0.3; turns[i % mats.length].push(new T.TorusGeometry(q + wire, wire, 8, 20).rotateY(-a).translate(x + R * Math.cos(a), y, z + R * Math.sin(a))); }
    return group(mesh(new T.TorusGeometry(R, q, 14, 40).rotateX(Math.PI / 2).translate(x, y, z), core), ...turns.map((t, i) => mesh(mergeGeometries(t), mats[i])));
  };
  // electrolytic capacitor or diode lying under the board, along x or z
  const lying = (x, z, len, rad, along, mat = M.wireK, band = M.tin) => { const o = group(mesh(new T.CylinderGeometry(rad, rad, len, 28), mat), mesh(new T.CylinderGeometry(rad * 0.82, rad * 0.82, len + 0.1, 28), band), mesh(new T.CylinderGeometry(rad + 0.02, rad + 0.02, len * 0.12, 28).translate(0, len * 0.3, 0), M.grey)); if (along === "x") o.rotation.z = Math.PI / 2; else o.rotation.x = Math.PI / 2; o.position.set(x, cy - rad, z); return o; };
  const beads = (list, rad, h = 0.9) => mesh(mergeGeometries(list.map(([x, z]) => new T.SphereGeometry(rad, 12, 8).scale(1, h / rad, 1).translate(x, cy - 0.1, z))), M.tin);
  const underside = () => {
    const coilG = std("#5cc48a", 0.45), wb = std("#1c5fb8", 0.3), wy = std("#d8c84a", 0.35), pin = (i, k) => -2.4 + i * 1.3 + k * 0.65;
    return group(
      toroid(19.8, -30.7, 5.1, 2, 26, coilG, [wb, wy], 0.42), toroid(86.9, -25.7, 1.75, 0.65, 20, ferrite, [copper], 0.17), toroid(74.6, -7.7, 1.75, 0.65, 20, ferrite, [copper], 0.17),
      plate(disc(49.4, -30.7, 6.2), cy - 5.2, 5.2, ferrite, { bevel: 0.5 }), plate(disc(49.4, -30.7, 4), cy - 5.35, 0.3, M.black, { holes: [disc(49.4, -30.7, 3.7)] }),
      mesh(cylGeo(37.7, cy - 6.4, -35, 3.1, 6.4), M.wireK), mesh(cylGeo(37.7, cy - 6.5, -35, 2.6, 0.2), M.tin), lying(38.5, -28.1, 7.4, 2, "x"), lying(80.2, -5.6, 7.4, 2, "z"), lying(-78.6, -21.4, 6, 1.7, "z"),
      lying(83.1, -19.5, 4.4, 1.15, "z", M.black, M.black), lead([[83.1, cy, -24.2], [83.1, cy - 1.1, -23.2], [83.1, cy - 1.1, -15.8], [83.1, cy, -14.8]], 0.32, M.tin),
      boxes([[86.6, 3.6, -6, 94.4, cy, 21.6]], conn), boxes(Array.from({ length: 15 }, (_, i) => [0, 1].map(k => [80 + k * 3.4, cy - 0.7 - k * 1.6, pin(i, k) - .22, 86.8, cy - 0.3 - k * 1.6, pin(i, k) + .22])).flat(), M.gold), boxes(Array.from({ length: 15 }, (_, i) => [93.5, 6.6, -2.3 + i * 1.45, 94.5, 7.8, -1.7 + i * 1.45]), M.gold),
      underLabel([86.6, -6, 94.4, 21.6], 3.57, g => { text(g, "JAE", 92, 8, 2.6, { under: true, rot: -Math.PI / 2 }); text(g, "15S", 88.6, 8, 2.6, { under: true, rot: -Math.PI / 2 }); }),
      box(73.4, cy - 0.7, 27.6, 94.6, cy - 0.2, 32.2, M.steel), mesh(cylGeo(75.4, cy - 1.3, 29.9, 1, 0.7), M.tin),
      beads(Array.from({ length: 60 }, (_, i) => [-80.9 - (i % 4) * 2.7, -17.4 + (i >> 2) * 3 + (i % 2) * 1.5]), 0.85, 1.3), beads(Array.from({ length: 13 }, (_, i) => [48.3 - i * 2.54, -20.9]), 0.85), beads([...Array.from({ length: 10 }, (_, i) => [72.2, -15 + i * 2.08]), ...Array.from({ length: 5 }, (_, i) => [72.2, 18 + i * 2.05])], 0.8),
      beads([[89.2, -37], [91.6, -36.2], [87, -36.8], [89, -34], [91.8, -33.4], [86.8, -34.2], [92, -30.6]], 0.95, 1.2), boxes([[66.6, cy - 0.8, -34.6, 71.4, cy, -31.6], [64.4, cy - 0.8, -32.6, 67, cy, -29.6], [67, cy - 0.8, -29.4, 71.6, cy, -26.4], [87, cy - 0.9, -20, 90.4, cy, -17.8]], M.tin),
      ...[[-87, -22.6], [-87.6, 30.4]].map(([x, z]) => mesh(new T.CylinderGeometry(1.9, 1.5, 1.2, 20).translate(x, cy - 0.6, z), M.screw)));
  };
  const slot = c => { // connector of a module slot, seen in the photos of the underside: black body, two ears with nuts, gold pins to the rear
    const X = i => c - 14.6 + i * 1.537, hex = e => new T.CylinderGeometry(1.9, 1.9, 1, 6).translate(c + e * 18.3, 4.5, -27.1);
    return group(boxes([[c - 15.7, 3.6, -30.6, c + 15.7, cy, -23.7], [c - 21, 5, -29.8, c - 15.7, cy, -24.2], [c + 15.7, 5, -29.8, c + 21, cy, -24.2]], conn), mesh(mergeGeometries([hex(-1), hex(1)].map(g => g.toNonIndexed())), M.steel),
      boxes(Array.from({ length: 20 }, (_, i) => [[X(i) - .3, 6.4, -32, X(i) + .3, 6.8, -30.5], [X(i) - .3, 6.4, -32.4, X(i) + .3, cy, -32], [X(i) - .3, 5.4, -23.8, X(i) + .3, 7.6, -23.5]]).flat(), M.gold),
      underLabel([c - 15, -30, c + 15, -24.4], 3.57, g => text(g, "5Y1", c + 7, -27, 2.4, { under: true, rot: Math.PI })));
  };
  const busHoles = boxes(Array.from({ length: 60 }, (_, i) => [-95.1, 13 + (i % 2) * 2.4, -18.6 + (i >> 1) * 1.5, -94.9, 14 + (i % 2) * 2.4, -17.8 + (i >> 1) * 1.5]), M.gold);
  add(28, group(plate(poly(cShape), cy, 1.2, [pcb(conArt(28)), pcb(conArt(82, true)), M.board], { holes: [...CH.slice(0, -1).map(([x, z]) => disc(x, z, 1.3)), rrect(77.4, -38.4, 85.2, -33.6, 2.3)], uv: C }),
    box(-95, ct, -19.6, -84.5, 17.8, 27.4, std("#2c2c2d", 0.5)), box(-94, ct, -22, -84, 15.6, 30, M.black), boxes(pins, M.gold), busHoles,
    slot(-11.15), slot(-54.45), underside(),
    boxes(wave, M.tin), box(77.3, ct, -10.6, 80, ct + 2, 20.4, M.white), box(80, ct, -10, 95, ct + 2, 20, M.black),                 // RS-232C unit BX7269W (IC1) under the black sheet
    ...MEM.map(([t, x, z]) => sop(t, x, z, ct)), supply, axial(px(690), px(590), pz(885), ct, 1.3, M.wireK), axial(px(335), px(258), pz(785), ct, 1.1, M.wireK), axial(px(335), px(258), pz(807), ct, 1.1, M.wireK),
    lead([[px(262), ct + .3, pz(728)], [px(275), ct + 2.6, pz(765)], [px(345), ct + 3.4, pz(832)], [px(420), ct + 3.4, pz(860)], [px(560), ct + 3.4, pz(866)], [px(690), ct + .4, pz(880)]], 0.6, M.wireR),
    lead([[px(240), ct + .3, pz(372)], [px(272), ct + 1.4, pz(395)], [px(268), ct + 1.4, pz(560)], [px(262), ct + 1.4, pz(735)], [px(242), ct + 1.4, pz(752)], [px(242), ct + 1.4, pz(700)], [px(264), ct + 2, pz(520)], [px(268), ct + 2, pz(420)], [px(244), ct + .4, pz(385)]], 0.55, M.wireK),
    boxes([755, 1040].flatMap(q => Array.from({ length: 10 }, (_, i) => [0, 1].map(e => { const x = px(q + 4 + i * 18 + e * 7), z = pz(823 + e * 15); return [x - .45, ct, z - .55, x + .45, ct + 1.3, z + .55]; })).flat()), M.tin),
    box(85.6, ct, -39.6, 92.6, 19.6, -29.8, M.black), box(92.6, ct - 2.2, -40.2, 96.6, ct + 0.35, -15.6, M.black), box(92.6, 9.4, -39.6, 93.2, 19.6, -29.8, M.black), mesh(new T.CylinderGeometry(3.7, 3.7, 1.2, 40).rotateZ(Math.PI / 2).translate(93.2, 14.4, -34.7), std("#4a4a4c", 0.5)),   // SIO socket, five holes
    mesh(mergeGeometries([[0, 1.7], [1.7, 1.5], [-1.7, 1.5], [1.1, -1.5], [-1.1, -1.5]].map(([z, y]) => new T.CylinderGeometry(0.42, 0.42, 0.1, 14).rotateZ(Math.PI / 2).translate(93.83, 14.4 + y, -34.7 + z))), M.black),
    box(84.6, ct, -27.6, 93, 17.4, -18.4, M.black), toRight(plate(disc(-23, -13.6, 2.9), 0, 1, M.steel, { holes: [disc(-23, -13.6, 1.75)] }), 94),                                         // analog jack
    toRear(plate(rrect(66.3, -20.2, 74.6, -10.4, 0.3), 0, 1.2, M.black, { holes: [disc(70.4, -16.2, 3.2)] }), -42.6), box(66.3, ct, -40.6, 74.6, 18.2, -30, M.black), mesh(new T.CylinderGeometry(0.8, 0.8, 4, 16).rotateX(Math.PI / 2).translate(70.4, 16.2, -41.2), M.gold),
    ...[[222, 777], [208, 838]].map(([a, b]) => group(mesh(cylGeo(px(a), ct, pz(b), 2.5, 4.8), M.wireK), mesh(cylGeo(px(a), ct + 4.8, pz(b), 2.1, 0.15), M.tin))),
    topLabel([-94.8, -19, -91, 27], 17.84, g => { text(g, "JAE", -92.9, 21, 2.6, { rot: -Math.PI / 2 }); text(g, "PICL-60S-LT1", -92.9, -5, 2.6, { rot: -Math.PI / 2 }); }),
    smd([[1283, 633], [1283, 663], [1283, 718], [1283, 752]].map(([a, b]) => [px(a), pz(b), 1]), ct, 1, M.wireK), smd([[1350, 820], [1384, 836], [178, 440]].map(([a, b]) => [px(a), pz(b), 0]), ct, 1, M.smdC), smd([[762, 632], [762, 768], [937, 457], [212, 457], [250, 420]].map(([a, b]) => [px(a), pz(b), 0]), ct, 1, M.chip)),
    [0, -58, 0], [0.24, 0.6], { at: [-94, 11, 39] });
  // jumper cable (23): two clear flat cables over the battery bay, five and twelve conductors
  add(23, group(...[[14.6, 26.2, 5], [-18.6, 3, 12]].map(([z0, z1, n]) => {
    const x0 = 6, x1 = 73.4, prof = x => 11.65 + 5.35 * Math.min(1, Math.min(x - x0, x1 - x) / 6);
    const g = new T.PlaneGeometry(x1 - x0, z1 - z0, 96, 1).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, prof(p.getX(i)) + 0.25 * Math.max(0, 1 - Math.abs(p.getX(i) - 45) / 3));
    g.computeVertexNormals();
    const t = sheet([x0, z0, x1, z1], 14, c => { c.fillStyle = "rgba(226,214,178,.42)"; c.fillRect(x0, z0, x1 - x0, z1 - z0); const q = (z1 - z0) / n; for (let i = 0; i < n; i++) { c.fillStyle = "#d9d5c4"; c.fillRect(x0, z0 + q * (i + .19), x1 - x0, q * .62); c.fillStyle = "#b9ab7c"; c.fillRect(x0, z0 + q * (i + .19), x1 - x0, q * .1); } });
    return mesh(g, new T.MeshStandardMaterial({ map: t, transparent: true, side: T.DoubleSide, roughness: 0.3, metalness: 0.45 }));
  })), [112, 14, 0], [0.32, 0.76], { at: [70, 16, -14] });
  add(27, plate(rrect(80.2, -10.6, 95.6, 20.4, 0.2), ct + 2.1, 0.3, std("#23272d", 0.9)), [0, -46, 0], [0.26, 0.64], { at: [94, 14, 20] });
  add(26, group(toRight(plate(rrect(-40.3, -20.3, -15.4, -8.3, 0.2), 0, 1.1, M.band, { holes: [disc(-34.7, -14.4, 4.7), disc(-23, -13.6, 3.7)] }), 96.7), toRight(plate(disc(-34.7, -14.4, 5), 0, 2.6, M.band, { holes: [disc(-34.7, -14.4, 4.55)] }), 95.7), box(96.55, 8.4, -28.8, 96.74, 20.2, -28.6, M.black)), [30, -58, 0], [0.22, 0.6], { at: [95, 18, -38] });
  const plug = (z, y, r, mat) => group(mesh(new T.CylinderGeometry(r, r, 1.1, 32).rotateZ(Math.PI / 2).translate(97.5, y, z), mat), mesh(new T.CylinderGeometry(r - .7, r - .9, 2, 32).rotateZ(-Math.PI / 2).translate(95.6, y, z), mat));
  add(25, plug(-34.7, 14.4, 4.4, M.band), [50, -58, 0], [0.1, 0.4], { at: [97, 18, -34.6], loose: true }); add(45, plug(-23, 13.6, 3.3, std("#5e4632", 0.5)), [50, -58, 0], [0.1, 0.4], { at: [97, 18, -23] });
  CH.slice(0, 7).forEach(([x, z], i) => add(29, screw(x, ct, z, 5, 1, M), [0, -44, 0], [0.26, 0.64], { quiet: i !== 1 }));

  /* tail clamp (17, 18, 19), flexible tail (drawn live in main.js) */
  add(17, group(plate(rrect(-84, 34, 11, 40, 0.5), 12.1, 1.5, M.steel, { bevel: 0.15 }), mesh(mergeGeometries([[-81.6, 37], [8.6, 37]].map(([x, z]) => cylGeo(x, 10.6, z, 1, 1.8))), M.steel)), [-6, -34, 0], [0.28, 0.68], { at: [-84, 13, 40] });
  add(18, plate(rrect(-81, 34.4, 8, 39.6, 0.2), 11.95, 0.1, M.clearSheet), [-6, -41, 0], [0.27, 0.66], { at: [-81, 12, 38] });
  [[-82, -38], [-35, 9]].forEach(([a, b], i) => add(19, group(box(a, 13.7, 34.5, b, 14.3, 41, M.steel), box(a, 9.2, 40.5, b, 14.3, 41, M.steel), box(a, 9.2, 37, b, 9.7, 41, M.steel)), [-6, -58, 26], [0.2, 0.56], { quiet: i > 0, at: [a, 11, 41] }));
  const tail = { x0: flexX(1235), x1: flexX(873), f0: -82, f1: 8.6, yTop: 18.2, zTop: flexZ(605), yBot: 11.7, zBot: 39, top: parts.find(p => p.no === "16"), bot: parts.find(p => p.no === "18") };

  /* system bus parts (30, 31, 61, 67), RS-232C cover (32) */
  const chrome = std("#4b4644", 0.16, 0.85);
  const ring = group(boxes([[-97.3, 8.2, -25.2, -93.6, 9.6, 33.4], [-97.3, 19.1, -25.2, -93.6, 20.4, 33.4], [-97.3, 9.6, -25.2, -93.6, 19.1, -23], [-97.3, 9.6, 31.2, -93.6, 19.1, 33.4]], chrome), boxes([[-94.8, 11.5, 32, -89, 12.7, 34.6], [-94.8, 11.5, -27, -89, 12.7, -24.6]], M.grey));
  add(30, ring, [-34, -58, 0], [0.18, 0.56], { at: [-97, 18, 29] });
  [33.4, -25.8].forEach(z => add(29, screw(-91.5, 12.7, z, 3.4, 1, M), [-34, -47, 0], [0.18, 0.56], { quiet: true }));
  add(31, group(box(-97.6, 8.9, -24.6, -96.6, 19.9, 32.8, M.band), boxes([[-96.7, 12, 28, -93.8, 13, 30.6], [-96.7, 12, -22.6, -93.8, 13, -20]], M.band)), [-60, -58, 0], [0.02, 0.3], { at: [-97, 11, 27] });
  add(32, group(box(96.4, 2.8, -7.8, 98, 9.2, 24.4, M.band), boxes([[93.8, 4, -6, 96.6, 5, -3], [93.8, 4, 19.4, 96.6, 5, 22.4]], M.band)), [40, -112, 0], [0.02, 0.3], { at: [97, 9, 20] });
  add(61, box(-95, 17.88, -19.4, -91.4, 17.98, 7, std("#d79a12", 0.25, 0, { transparent: true, opacity: 0.8 })), [-8, -44, 0], [0.24, 0.62], { at: [-93, 18, -18] });
  add(67, boxes([[-84.8, 15.5, -24, -83, 17.4, -22], [-84.8, 15.5, 26, -83, 17.4, 28]], M.rubber), [-8, -47, 0], [0.24, 0.62], { at: [-84, 17, -24] });

  /* ---------------------------------------------------------------- shields and sheets (33, 63-66, 62) */
  add(33, group(plate(poly([[-92, -40], [92, -40], [92, -24], [80, -24], [76, -32], [56, -32], [52, -35], [-20, -35], [-24, -33], [-34, -33], [-38, -35], [-78, -35], [-78, 30], [-56, 30], [-56, 38], [-92, 38]]), 9.3, 0.5, M.foil, { holes: [disc(-86, 33.5, 1.4), disc(-86, -36.5, 1.4), disc(88, -36.5, 1.4)] }), boxes([[-92.3, 5, -30, -91.8, 9.8, 36], [-60, 5.6, -40.2, 50, 9.8, -39.8]], M.foil)), [0, -84, 0], [0.18, 0.54], { at: [92, 9, -40] });
  add(64, plate(poly([[-74, -22], [6, -22], [6, 34], [-30, 34], [-30, 26], [-46, 26], [-46, 34], [-74, 34]]), 9.15, 0.1, M.clearSheet), [-118, -84, 0], [0.17, 0.54], { at: [-74, 9, -22] });
  add(65, plate(rrect(13, -18.9, 68.6, 34.2, 0.3), 16.6, 0.12, M.foil, { holes: [rrect(18.6, 5.6, 32, 16.8, 5.4)] }), [112, -10, 0], [0.3, 0.72], { at: [68, 17, 34] });
  add(63, plate(poly([[-74, -38], [20, -38], [20, -30], [-18, -30], [-20, -33], [-26, -33], [-28, -30], [-74, -30]]), 9, 0.15, M.foil), [-118, -68, -10], [0.18, 0.56], { at: [20, 9, -38] });
  add(66, plate(poly([[74, 22], [93, 22], [93, 36], [88, 36], [86, 32], [82, 32], [80, 36], [74, 36]]), 9, 0.1, M.clearSheet), [48, -84, 6], [0.16, 0.5], { at: [93, 9, 36] });

  /* ---------------------------------------------------------------- bottom cabinet (34) */
  const seam = std("#5b4b39", 0.8);
  const slots = [[-31.6, 9.3], [-74.9, -34]], bay = [11.2, -26.4, 73.8, 38.1];
  const floorHoles = [...slots.map(([a, b]) => rrect(a + .5, -16.6, b - .5, 35.2, 0.6)), rrect(...bay, 0.6), rrect(-92.4, -19.3, -78.4, -11, 0.3), rrect(-92.4, 17, -78.4, 25, 0.3), rrect(66, -31, 89.2, -28.4, 0.2), disc(81.5, 28, 4), ...CS.map(([x, z], i) => disc(x, z, i === 3 ? 2.6 : 2.1))];
  const lower = [{ side: "R", a: -8.6, b: 23.6, y0: 2.4, y1: 8.2 }, { side: "F", a: 12, b: 73, y0: 0, y1: 5 }, { side: "L", a: -19.3, b: -11, y0: 0, y1: 0.8 }, { side: "L", a: 17, b: 25, y0: 0, y1: 0.8 }];
  const wall = shell(195, 86, 2.6, [[0, 4.4], [0.8, 4.05], [2.4, 3.4], [5, 2.3], [5.2, 2.3]], 1.5, lower, M.bronze), rim = shell(195, 86, 2.6, [[5, 0], [8, 0], [8.2, 0.15]], 2.6, [lower[0]], M.rim);
  // skirt around the RS-232C connector, tab under the adaptor socket
  const skirt = boxes([[92.6, 1.3, 23.4, 97.3, 5.4, 26], [92.6, 1.3, -11, 97.3, 5.4, -8.4], [92.6, 1.3, -11, 97.3, 2.5, 26], [66.1, 8, -42.8, 74.8, 10.2, -41.4]], M.rim);
  const ribs = [], cellZ = [-11.2, 3.4, 18, 32.6];
  ribs.push([10, 0.4, -26.4, 11.2, 9.4, 38], [70, 0.4, -26.4, 71.2, 9.4, 38], [10, 0.4, -26.6, 71.2, 9.4, -25.4], [10, 1.4, -20, 71.2, 2.2, -18.9]);
  for (const [a, b] of slots) ribs.push([a - .6, 1.2, -23.5, a + .5, 8.8, 37], [b - .5, 1.2, -23.5, b + .6, 8.8, 37], [a, 1.2, -23.6, b, 4.4, -22.6]);
  const bosses = CS.map(([x, z]) => new T.CylinderGeometry(3, 3.3, 7.6, 24, 1, true).translate(x, 5.2, z)), mounts = CH.slice(0, 7).map(([x, z]) => cylGeo(x, 1.2, z, 2, 7.4));
  // roofs of the battery bay and of both module slots, and the post that comes up through the foil
  const roof = [plate(rrect(12.2, -18.6, 69.6, 38, 0.4), 15.9, 0.6, M.bronzeIn), box(12.2, 1.4, 37.4, 69.6, 16.4, 38, M.bronzeIn), ...slots.map(([a, b]) => plate(rrect(a - .4, -22.8, b + .4, 36.6, 0.4), 8.85, 0.25, M.bronzeIn)),
    plate(disc(22.7, 11.3, 4), 16.5, 0.6, M.bronze, { holes: [disc(22.7, 11.3, 1)] }), plate(disc(22.7, 11.3, 2.4), 17.1, 1, M.bronze, { holes: [disc(22.7, 11.3, 1)] })];
  // lettering of the underside, seen from below: a sheet just under the floor
  const label = ([x0, z0, x1, z1], draw, more) => { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshStandardMaterial({ map: sheet([x0, z0, x1, z1], 16, draw), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, side: T.DoubleSide, ...more })); m.geometry.rotateX(-Math.PI / 2); m.position.set((x0 + x1) / 2, -0.03, (z0 + z1) / 2); return m; };
  const relief = (g, str, x, z, size, o = {}) => { text(g, str, x - 0.09, z + 0.1, size, { under: true, weight: 400, col: "#4c3e2e", ...o }); text(g, str, x, z, size, { under: true, weight: 400, col: "#a8947a", ...o }); };
  const plateText = label([-57.7, -38, -5.7, -19.6], g => {
    g.fillStyle = "rgba(70,56,40,.45)"; g.fillRect(-58, -39, 60, 20); const l = { align: "left" }, e = { align: "right" };
    relief(g, "ELECTRONIC CALCULATOR", -8, -36, 2, l); relief(g, "PC-1600", -55.6, -36, 2, e); relief(g, "1.5V × 4 ⎓ (DC)", -8, -33.8, 1.8, l); relief(g, "0.48W", -55.6, -33.8, 1.8, e); relief(g, "(AC ADAPTOR EA-160)", -8, -31.7, 1.8, l);
    relief(g, "SHARP CORPORATION", -8, -29.6, 1.8, l); relief(g, "MADE IN JAPAN", -55.6, -29.6, 1.8, e); relief(g, "FABRIQUÉ AU JAPON", -55.6, -27.4, 1.8, e);
    g.fillStyle = "#4c3e2e"; g.fillRect(-55.6, -26.2, 47.6, 0.18); relief(g, "NO.", -8, -21.9, 1.6, l); g.fillStyle = "#d7d8d8"; g.fillRect(-42, -23.8, 24.4, 3.7); text(g, "00001600", -29.8, -21.9, 3, { under: true, col: "#1c1c1c", weight: 500 });
  });
  const small = [label([73, 33, 90, 36.4], g => relief(g, "RESET", 81.5, 34.7, 2.3)), ...slots.map(([a, b], i) => label([(a + b) / 2 - 9, 35.4, (a + b) / 2 + 9, 38.4], g => { g.fillStyle = "rgba(60,47,33,.4)"; g.beginPath(); const c = (a + b) / 2; g.moveTo(c - 8.8, 38.4); g.lineTo(c - 7.4, 35.6); g.lineTo(c + 7.4, 35.6); g.lineTo(c + 8.8, 38.4); g.fill(); relief(g, "S" + (i + 1), c, 37, 2); }))];
  const sticker = label([-74.6, -33.6, -64, -21.3], g => { g.fillStyle = "#8d9090"; g.fillRect(-75, -34, 12, 14); g.strokeStyle = "#2b2b2b"; g.lineWidth = 0.35; for (const q of [1.6, 2.7, 3.5]) { g.beginPath(); g.arc(-69.3, -28, q, 0, 7); g.stroke(); } }, { metalness: 0.5, roughness: 0.4 });
  const well = group(mesh(new T.CylinderGeometry(1.2, 4, 4, 32, 1, true).translate(81.5, 2, 28), M.bronzeIn), mesh(cylGeo(81.5, 3.6, 28, 1.3, 0.3), M.black), box(66, 1.4, -31.4, 89.2, 1.6, -28, M.black));
  add(34, group(...roof, wall, rim, skirt, well, plateText, sticker, ...small, plate(rrect(-93.05, -38.55, 93.05, 38.55, 1.6), 0, 1.4, [M.bronzeIn, M.bronze, M.bronzeIn], { holes: floorHoles, uv: GRAIN }), boxes(ribs, M.bronzeIn), mesh(mergeGeometries([...bosses, ...mounts]), M.bronzeIn)), [0, -118, 0], [0.14, 0.48], { at: [95, 6, 42] });

  /* covers (41, 42), battery terminals (37-40), batteries, sheets (62), case screws (35, 36), module */
  slots.forEach(([a, b], i) => {
    const c = (a + b) / 2, z0 = -16.4; // sizes from memory-slot-cover.scad: plate 40.9 x 52.7, clips, latch
    add(41, group(plate(rrect(c - 19.8, z0, c + 19.8, z0 + 51.4, 0.6), 0, 0.7, M.bronze, { uv: GRAIN }), plate(rrect(c - 19.6, z0 + .2, c + 19.6, z0 + 51, 0.6), 0.7, 0.8, M.bronzeIn), plate(rrect(c - 20.4, z0 - .6, c + 20.4, z0 + 52, 0.6), 1.45, 0.25, seam), boxes([[c - 19, 1.4, z0 - 1.4, c - 16.3, 2.7, z0 + 2.4], [c + 16.3, 1.4, z0 - 1.4, c + 19, 2.7, z0 + 2.4], [c - 2, 1.4, z0 + 46.5, c + 2, 7.6, z0 + 48], [c - 2, 6, z0 + 48, c + 2, 7.6, z0 + 49]], M.bronzeIn)), [i ? -14 : 0, -182, 26], [0, 0.26], { quiet: i > 0, at: [c + 19, 1, 35] });
  });
  const lipG = new T.BufferGeometry(); { const y = [0, 0.8, 4.9], ins = [4.4, 4.05, 2.35], v = []; for (let i = 0; i < 2; i++) { const a = 43 - ins[i], b = 43 - ins[i + 1]; for (const e of [0, 1.3]) v.push(12.2, y[i], a - e, 72.8, y[i], a - e, 72.8, y[i + 1], b - e, 12.2, y[i], a - e, 72.8, y[i + 1], b - e, 12.2, y[i + 1], b - e); } lipG.setAttribute("position", new T.Float32BufferAttribute(v, 3)); lipG.computeVertexNormals(); lipG.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); }
  add(42, group(plate(rrect(11.5, -26.1, 73.5, 38.55, 0.6), 0, 1.3, [M.bronzeIn, M.bronze, M.bronze], { uv: GRAIN }), plate(rrect(10.5, -27, 74.5, 38.2, 0.6), 1.45, 0.25, seam), mesh(lipG, M.bronze), boxes([[18, 1.2, -26.6, 23, 2.4, -23], [58, 1.2, -26.6, 63, 2.4, -23], [36, 1.2, -26.6, 45, 4.4, -24]], M.bronzeIn), label([32.3, -23.7, 55, -12.5], g => { g.fillStyle = "rgba(56,43,30,.55)"; g.beginPath(); g.roundRect(32.3, -23.7, 22.7, 11.2, 0.8); g.fill(); for (let i = 0; i < 4; i++) { g.fillStyle = "#3f3224"; g.fillRect(33.2, -22.3 + i * 1.35, 20.9, 0.4); g.fillStyle = "#a08b70"; g.fillRect(33.2, -21.9 + i * 1.35, 20.9, 0.25); } g.strokeStyle = "#a08b70"; g.lineWidth = 0.25; g.beginPath(); g.moveTo(42.4, -16); g.lineTo(44.9, -16); g.lineTo(43.65, -13.7); g.closePath(); g.stroke(); })), [26, -182, 34], [0, 0.26], { at: [73, 1, 38] });
  const cellTex = sheet([0, 0, 45.6, 50.5], 16, g => {
    g.fillStyle = "#c98a2c"; g.fillRect(0, 0, 46, 51); g.fillStyle = "#1f1b19"; g.fillRect(0, 15, 46, 36);
    [11, 34].forEach(x => { text(g, "AA", x, 27, 9, { rot: Math.PI / 2, col: "#f3eee3", weight: 700 }); text(g, "1.5 V  R6", x, 41, 2.8, { rot: Math.PI / 2, col: "#c98a2c" }); text(g, "+", x, 6, 7, { col: "#1f1b19" }); });
  });
  const cellMat = new T.MeshStandardMaterial({ map: cellTex, roughness: 0.35, metalness: 0.35 });
  cellZ.forEach((z, i) => {
    const o = group(mesh(new T.CylinderGeometry(7.1, 7.1, 48.5, 40).translate(0, -0.5, 0), [cellMat, M.tin, M.tin]), mesh(cylGeo(0, 23.7, 0, 2.7, 1.4), M.tin), mesh(cylGeo(0, 23.7, 0, 6.2, 0.5), M.tin));
    o.rotation.set(0, 0, i % 2 ? Math.PI / 2 : -Math.PI / 2); o.position.set(40.6, 8.5, z); add("AA", o, [12, -150, 10], [0.03, 0.34], { quiet: i !== 3, at: [66, 10, 40] });
  });
  const spring = (x, z, s) => { const c = coil(4.6, 2, 3.4, 3.5, 0.32, M.steel); c.rotation.z = -s * Math.PI / 2; c.position.set(x, 8.5, z); return c; };
  const tab = (x, a, b) => box(x - .2, 3.4, a, x + .2, 13.2, b, M.steel);
  const nub = (x, z, s) => mesh(new T.CylinderGeometry(2.4, 3, 0.9, 24).rotateZ(-s * Math.PI / 2).translate(x + s * .4, 8.5, z), M.steel);
  // cells 1..4: + ends right, left, right, left. Left side: two double terminals (38). Right side: + (37), double (39), − (40)
  const lft = 11.8, rgt = 69.4;
  [[0, 1], [2, 3]].forEach(([a, b], i) => add(38, group(tab(lft, cellZ[a] - 5, cellZ[b] + 5), spring(lft + .2, cellZ[a], 1), nub(lft + .2, cellZ[b], 1)), [-10, -136, 12], [0.1, 0.42], { quiet: i > 0, at: [lft, 13, cellZ[a]] }));
  add(39, group(tab(rgt, cellZ[1] - 5, cellZ[2] + 5), spring(rgt - .2, cellZ[1], -1), nub(rgt - .2, cellZ[2], -1)), [16, -136, 12], [0.1, 0.42], { at: [rgt, 13, cellZ[2]] });
  add(37, group(tab(rgt, cellZ[0] - 5, cellZ[0] + 5), nub(rgt - .2, cellZ[0], -1), box(rgt - .2, 13.2, cellZ[0] - 1.5, rgt + .2, 15.5, cellZ[0] + 1.5, M.steel)), [16, -136, 12], [0.1, 0.42], { at: [rgt, 14, cellZ[0]] });
  add(40, group(tab(rgt, cellZ[3] - 5, cellZ[3] + 5), spring(rgt - .2, cellZ[3], -1)), [16, -136, 12], [0.1, 0.42], { at: [rgt, 13, cellZ[3] + 4] });
  add(62, plate(rrect(-93, -20.5, -77.6, 26, 0.3), 1.45, 0.12, std("#2a1713", 0.25)), [-14, -106, 0], [0.16, 0.48], { at: [-92, 1, 25] });
  add(62, plate(rrect(58, -24.4, 68, -20.4, 0.3), 2.3, 0.12, M.black), [0, -106, 0], [0.16, 0.48], { quiet: true });
  CS.forEach(([x, z], i) => add(35, screw(x, i === 3 ? 4.6 : 1.4, z, i === 3 ? 15.5 : 18.6, -1, { ...M, screw: M.steel }, { r: 1.2, head: 1.6, hh: 1.1 }), [0, -156, 0], [0.06, 0.38], { quiet: i !== 1, at: [x + 2, 1, z], axis: true }));
  add(36, screw(40.6, 2.4, -22.4, 6, -1, M, { r: 1.1, head: 1.6 }), [0, -146, 0], [0.06, 0.38], { axis: true });
  const mod = [slots[1][0] + 1.2, -21.5, slots[1][1] - 1.2, 22];
  const modLab = sheet(mod, 14, g => { g.fillStyle = "#2a2725"; g.fillRect(-100, -50, 200, 100); g.fillStyle = "#c9ccce"; g.fillRect(mod[0] + 4, -8, 30.6, 22); g.fillStyle = "#22201e"; text(g, "CE-1600M", (mod[0] + mod[2]) / 2, -3, 4, { under: true, col: "#22201e", weight: 700 }); text(g, "PROGRAM MODULE", (mod[0] + mod[2]) / 2, 2, 2.1, { under: true, col: "#22201e" }); text(g, "32K BYTE RAM", (mod[0] + mod[2]) / 2, 6, 2.1, { under: true, col: "#22201e" }); });
  add("RAM", group(plate(rrect(...mod, 1), 2, 6.8, [M.black, new T.MeshStandardMaterial({ map: modLab, roughness: 0.55 }), M.black], { bevel: 0.35 }), boxes(Array.from({ length: 14 }, (_, i) => [mod[0] - .2, 3, -16 + i * 1.6, mod[0] + .3, 7.8, -15.3 + i * 1.6]), M.black), boxes(Array.from({ length: 20 }, (_, i) => [mod[0] + 5 + i * 1.45, 5, mod[1] - .1, mod[0] + 5.7 + i * 1.45, 6.4, mod[1] + .2]), M.gold)), [-14, -156, 18], [0.02, 0.32], { at: [mod[0], 5, 22] });

  parts.forEach(p => p.pre?.(p.g));
  return { parts, keys, tail, lcdTex, flexMat: M.flex };
}
