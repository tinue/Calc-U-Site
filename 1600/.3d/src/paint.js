// Canvas textures: board artwork, chip labels. The copper is drawn by a small random router, not copied from the manual's scans;
// chip positions, pads, connectors and outlines follow the manual's board drawings.
import * as T from "three";
export const rng = seed => () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function tex(canvas) { const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

// draw(ctx) works in millimetres of the board's top view; for the underside, mirrored text goes through under()
export function sheet([x0, z0, x1, z1], ppm, draw) {
  const c = Object.assign(document.createElement("canvas"), { width: Math.round((x1 - x0) * ppm), height: Math.round((z1 - z0) * ppm) });
  const g = c.getContext("2d"); g.setTransform(ppm, 0, 0, ppm, -x0 * ppm, -z0 * ppm); g.lineCap = g.lineJoin = "round"; draw(g); return tex(c);
}
export function text(g, s, x, z, size, { col = "#eef0e4", under = false, rot = 0, align = "center", weight = 600 } = {}) {
  g.save(); g.translate(x, z); if (under) g.scale(-1, 1); g.rotate(rot); g.scale(0.1, 0.1);
  g.font = `${weight} ${size * 10}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(s, 0, 0); g.restore();
}
// Which pixels of the artwork are bare metal: metalness in blue, roughness in green. f(r, g, b, x, y) -> [roughness, metalness], 0 to 1
export function surface(img, f, max = 1400) {
  const k = Math.min(1, max / img.width), c = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * k), height: Math.round(img.height * k) }), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0, n = 0; i < p.length; i += 4, n++) { const [r, m] = f(p[i], p[i + 1], p[i + 2], n % c.width, n / c.width | 0); p[i] = 255; p[i + 1] = r * 255; p[i + 2] = m * 255; p[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
}
const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
export function route(g, [x0, z0, x1, z1], { seed, pitch = 0.85, col, via, n = 160, keep = [], inside = () => true, pour }) {
  const R = rng(seed), W = Math.floor((x1 - x0) / pitch), H = Math.floor((z1 - z0) / pitch), occ = new Uint8Array(W * H);
  const X = i => x0 + (i + 0.5) * pitch, Z = j => z0 + (j + 0.5) * pitch;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!inside(X(i), Z(j)) || keep.some(k => X(i) > k[0] && X(i) < k[2] && Z(j) > k[1] && Z(j) < k[3])) occ[j * W + i] = 1;
  const free = (i, j) => i >= 0 && j >= 0 && i < W && j < H && !occ[j * W + i];
  g.strokeStyle = col; const vias = [];
  for (let b = 0; b < n; b++) {
    const si = R() * W | 0, sj = R() * H | 0, d0 = (R() < 0.6 ? 0 : 2) + (R() < 0.5 ? 4 : 0), k = 2 + (R() * 9 | 0), plan = [];
    for (let s = 0; s < 260; s++) plan.push(R() < 0.07 ? (R() < 0.5 ? 1 : -1) : 0);
    const len = 20 + R() * 200, home = d0;
    for (let q = 0; q < k; q++) {
      let i = si + (d0 % 4 === 0 ? 0 : q), j = sj + (d0 % 4 === 0 ? q : 0), d = d0; if (!free(i, j)) continue;
      const pts = [[i, j]]; occ[j * W + i] = 1;
      for (let s = 0; s < len; s++) {
        let want = (d + plan[s % 260] + 8) % 8; const off = (want - home + 12) % 8 - 4; if (Math.abs(off) > 2) want = d;
        const next = [want, (want + 1) % 8, (want + 7) % 8].find(e => { const [u, v] = DIR[e]; return free(i + u, j + v) && (!u || !v || free(i + u, j) || free(i, j + v)); });
        if (next === undefined) break;
        d = next; i += DIR[d][0]; j += DIR[d][1]; occ[j * W + i] = 1; pts.push([i, j]);
      }
      if (pts.length < 6) continue;
      g.lineWidth = b % 9 === 0 ? pitch * 0.75 : pitch * 0.42; g.beginPath(); pts.forEach(([a, c], m) => m ? g.lineTo(X(a), Z(c)) : g.moveTo(X(a), Z(c))); g.stroke();
      vias.push(pts[0], pts.at(-1));
    }
  }
  if (pour) { g.fillStyle = pour; for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) if (!occ[j * W + i] && free(i - 1, j) && free(i + 1, j) && free(i, j - 1) && free(i, j + 1)) g.fillRect(X(i) - pitch / 2, Z(j) - pitch / 2, pitch * 1.02, pitch * 1.02); }
  for (const [i, j] of vias) { g.fillStyle = via; g.beginPath(); g.arc(X(i), Z(j), pitch * 0.42, 0, 7); g.fill(); g.fillStyle = "#1a1c14"; g.beginPath(); g.arc(X(i), Z(j), pitch * 0.17, 0, 7); g.fill(); }
}
