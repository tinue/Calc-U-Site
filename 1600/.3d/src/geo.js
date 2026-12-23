// Geometry helpers. Millimetres; x to the right, y up, z towards the user. The origin is the middle of the case, y = 0 its underside.
import * as T from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
export { mergeGeometries };

export function rrect(x0, z0, x1, z1, r = 0) {       // a rounded rectangle; in shapes, y = -z
  const s = new T.Shape(), a = x0, b = -z1, c = x1, d = -z0;
  r = Math.min(r, (c - a) / 2 - 1e-3, (d - b) / 2 - 1e-3);
  if (r <= 0) { s.moveTo(a, b); s.lineTo(c, b); s.lineTo(c, d); s.lineTo(a, d); s.closePath(); return s; }
  s.moveTo(a + r, b); s.lineTo(c - r, b); s.absarc(c - r, b + r, r, -Math.PI / 2, 0); s.lineTo(c, d - r); s.absarc(c - r, d - r, r, 0, Math.PI / 2);
  s.lineTo(a + r, d); s.absarc(a + r, d - r, r, Math.PI / 2, Math.PI); s.lineTo(a, b + r); s.absarc(a + r, b + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
export function poly(pts) { const s = new T.Shape(); pts.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); s.closePath(); return s; }
export function disc(x, z, r) { const s = new T.Shape(); s.absarc(x, -z, r, 0, Math.PI * 2); return s; }

// A flat plate from y0 to y0 + h. Groups: 0 top, 1 bottom, 2 sides. uv: rectangle [x0, z0, x1, z1] that the texture covers.
export function plateGeo(shape, y0, h, { holes = [], bevel = 0, uv } = {}) {
  shape.holes.push(...holes);
  const g0 = new T.ExtrudeGeometry(shape, { depth: h - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 });
  g0.rotateX(-Math.PI / 2); g0.translate(0, y0 + bevel, 0);
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, tris = [[], [], []];
  for (let i = 0; i < p.count; i += 3) { const ny = (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3; tris[ny > 0.4 ? 0 : ny < -0.4 ? 1 : 2].push(i); }
  g.computeBoundingBox(); const b = g.boundingBox, [ux0, uz0, ux1, uz1] = uv || [b.min.x, b.min.z, b.max.x, b.max.z];
  const P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3), U = new Float32Array(p.count * 2);
  const out = new T.BufferGeometry(); let k = 0;
  tris.forEach((list, gi) => {
    const start = k;
    for (const t of list) for (let j = t; j < t + 3; j++, k++) {
      P.set([p.getX(j), p.getY(j), p.getZ(j)], k * 3); N.set([n.getX(j), n.getY(j), n.getZ(j)], k * 3);
      U.set([(p.getX(j) - ux0) / (ux1 - ux0), 1 - (p.getZ(j) - uz0) / (uz1 - uz0)], k * 2);
    }
    if (k > start) out.addGroup(start, k - start, gi);
  });
  out.setAttribute("position", new T.BufferAttribute(P, 3)); out.setAttribute("normal", new T.BufferAttribute(N, 3)); out.setAttribute("uv", new T.BufferAttribute(U, 2));
  return out;
}
export function plate(shape, y0, h, mats, opt) { // mats: one material, or [top, bottom, sides]
  return mesh(plateGeo(shape, y0, h, opt), Array.isArray(mats) ? mats : [mats, mats, mats]);
}
export function mesh(geo, mat) { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; }
export function boxGeo(x0, y0, z0, x1, y1, z1) { return new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
export function box(x0, y0, z0, x1, y1, z1, mat) { return mesh(boxGeo(x0, y0, z0, x1, y1, z1), mat); }
export function boxes(list, mat) { return mesh(mergeGeometries(list.map(b => boxGeo(...b))), mat); }
export function cylGeo(x, y0, z, r, h, r2 = r, seg = 28) { return new T.CylinderGeometry(r2, r, h, seg).translate(x, y0 + h / 2, z); }
export function group(...o) { const g = new T.Group(); g.add(...o); return g; }

// The walls of a case: a rounded rectangle lofted through levels [y, inset], with openings.
// A level may have a third value: extra inset of the front side. gaps: side "C" opens the four corners.
// gaps: { side: "L" | "R" | "F" | "B", a, b (range along the side), y0, y1 (must be levels) }
export function shell(w, d, r, levels, th, gaps, mat) {
  const cuts = { L: [], R: [], F: [], B: [] }; gaps.forEach(g => cuts[g.side]?.push(g.a, g.b));
  const D = [], A = 8, edge = (side, from, to) => {
    const l = [from, ...cuts[side], to].sort((p, q) => from < to ? p - q : q - p); l.forEach(c => D.push({ side, c }));
  }, arc = (cx, cz, a0) => { for (let i = 1; i < A; i++) D.push({ cx, cz, a: a0 + i / A * Math.PI / 2 }); };
  const X = w / 2 - r, Z = d / 2 - r;
  edge("B", -X, X); arc(1, -1, -Math.PI / 2); edge("R", -Z, Z); arc(1, 1, 0); edge("F", X, -X); arc(-1, 1, Math.PI / 2); edge("L", Z, -Z); arc(-1, -1, Math.PI);
  const at = (q, inset, front = 0) => {
    const hw = w / 2 - inset, hd = d / 2 - inset, rr = Math.max(r - inset * 0.4, 0.4), cl = (v, m) => Math.max(-m, Math.min(m, v));
    if (q.a !== undefined) return [q.cx * (hw - rr) + rr * Math.cos(q.a), q.cz * (hd - rr) + rr * Math.sin(q.a) - (q.cz > 0 ? front : 0)];
    const lim = q.side === "B" || q.side === "F" ? hw - rr : hd - rr, c = Math.abs(Math.abs(q.c) - (q.side === "B" || q.side === "F" ? X : Z)) < 1e-6 ? Math.sign(q.c) * lim : cl(q.c, lim);
    return q.side === "B" ? [c, -hd] : q.side === "F" ? [c, hd - front] : [q.side === "L" ? -hw : hw, c === lim ? c - front : Math.min(c, lim - front)];
  };
  const n = D.length, m = levels.length - 1, solid = (i, j) => {
    if (j < 0 || j >= m) return false;
    const a = D[i % n], b = D[(i + 1) % n], y = (levels[j][0] + levels[j + 1][0]) / 2;
    if (!a.side || a.side !== b.side) return !gaps.some(g => g.side === "C" && y > g.y0 && y < g.y1);
    const c = (a.c + b.c) / 2; return !gaps.some(g => g.side === a.side && c > g.a && c < g.b && y > g.y0 && y < g.y1);
  };
  const V = [], quad = (...q) => [0, 1, 2, 0, 2, 3].forEach(k => V.push(...q[k]));
  const O = (i, j) => { const [x, z] = at(D[i % n], levels[j][1], levels[j][2]); return [x, levels[j][0], z]; }, I = (i, j) => { const [x, z] = at(D[i % n], levels[j][1] + th, levels[j][2]); return [x, levels[j][0], z]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (solid(i, j)) {
    quad(O(i, j), O(i + 1, j), O(i + 1, j + 1), O(i, j + 1)); quad(I(i, j), I(i, j + 1), I(i + 1, j + 1), I(i + 1, j));
    if (!solid(i, j - 1)) quad(O(i, j), I(i, j), I(i + 1, j), O(i + 1, j));
    if (!solid(i, j + 1)) quad(O(i, j + 1), O(i + 1, j + 1), I(i + 1, j + 1), I(i, j + 1));
    if (!solid(i + n - 1, j)) quad(O(i, j), O(i, j + 1), I(i, j + 1), I(i, j));
    if (!solid(i + 1, j)) quad(O(i + 1, j), I(i + 1, j), I(i + 1, j + 1), O(i + 1, j + 1));
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(V, 3)); g.computeVertexNormals();
  const c = toCreasedNormals(g, 0.5); boxUv(c); return mesh(c, mat);
}

// Texture coordinates in units of 20 mm. On all four sides u runs along the case and v up.
export function boxUv(g) {
  const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getX(i)) > Math.abs(n.getZ(i)); u[i * 2] = (side ? p.getZ(i) : p.getX(i)) / 20; u[i * 2 + 1] = (Math.abs(n.getY(i)) > 0.8 ? p.getZ(i) : p.getY(i)) / 20; }
  g.setAttribute("uv", new T.BufferAttribute(u, 2)); return g;
}
export function planarUv(g, [x0, z0, x1, z1]) { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = (p.getX(i) - x0) / (x1 - x0); u[i * 2 + 1] = 1 - (p.getZ(i) - z0) / (z1 - z0); } g.setAttribute("uv", new T.BufferAttribute(u, 2)); return g; }

// Pan-head screw with a cross slot. dir = 1: head on top; -1: head at the bottom. y = the face the head rests on.
export function screw(x, y, z, len, dir, M, { r = 1, head = 1.9, hh = 1.2 } = {}) {
  const parts = [new T.CylinderGeometry(head * 0.82, head, hh, 20).translate(0, hh / 2, 0), new T.CylinderGeometry(r * 0.8, r * 0.8, len, 10).translate(0, -len / 2, 0)];
  for (let t = 0.6; t < len - 0.4; t += 0.62) parts.push(new T.CylinderGeometry(r * 0.8, r, 0.3, 10).translate(0, -t, 0));
  const s = [new T.BoxGeometry(head * 1.15, 0.05, 0.42).translate(0, hh + 0.01, 0), new T.BoxGeometry(0.42, 0.05, head * 1.15).translate(0, hh + 0.01, 0)];
  const g = group(mesh(mergeGeometries(parts), M.screw), mesh(mergeGeometries(s), M.black));
  if (dir < 0) g.rotation.x = Math.PI; g.position.set(x, y, z); return g;
}
export function coil(r0, r1, h, turns, wire, mat) { // spring along +y
  class C extends T.Curve { getPoint(t, o = new T.Vector3()) { const a = t * turns * Math.PI * 2, r = r0 + (r1 - r0) * t; return o.set(r * Math.cos(a), t * h, r * Math.sin(a)); } }
  return mesh(new T.TubeGeometry(new C(), Math.round(turns * 18), wire, 6), mat);
}
