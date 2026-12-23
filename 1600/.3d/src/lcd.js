// The LCD as a canvas: 26 x 4 characters of 6 x 8 dots plus the status line, and a very small RUN mode.
import FONT from "../assets/font.json";
import { FACE } from "./keys.js";
const K = 0.6, L = FACE.lcd, P = { x: 272, y: 229, w: 2060, h: 487 };
const MX0 = P.x + 0.05 * P.w, MX1 = P.x + 0.955 * P.w, MY0 = P.y + 0.18 * P.h, MY1 = P.y + P.h;
const DX = (MX1 - MX0) / 156, DY = (MY1 - MY0) / 32, DOT = Math.min(DX, DY) * 0.9;
const COLS = 26, ROWS = 4;

export class Lcd {
  constructor(onchange) {
    this.canvas = Object.assign(document.createElement("canvas"), { width: Math.round(L.w * K), height: Math.round(L.h * K) });
    this.on = true; this.power = true; this.onchange = onchange;
    this.lines = ['10 PRINT "Hello, World!"', "RUN", "Hello, World!", ">"]; this.fresh = true;
    this.draw();
  }
  setPower(p) { if (p !== this.power) { this.power = p; this.draw(); } }
  press(key) {
    if (!this.power) return;
    if (key.id === "on") { this.on = true; this.lines = [">"]; this.fresh = true; }
    else if (!this.on) return;
    else if (key.id === "off") this.on = false;
    else if (key.id === "cl") { this.lines = [">"]; this.fresh = true; }
    else if (key.ch === undefined) return;
    else {
      const n = this.lines.length - 1;
      if (key.ch === "\n") {
        const src = this.fresh ? "" : this.lines[n];
        if (src.trim()) { const r = run(src); if (r !== null) this.lines.push(r); }
        this.lines.push(">"); this.fresh = true;
      } else if (key.ch === "\b") { if (!this.fresh) this.lines[n] = this.lines[n].slice(0, -1); }
      else {
        if (this.fresh) { this.lines[n] = ""; this.fresh = false; }
        if (this.lines[n].length < COLS) this.lines[n] += key.ch;
      }
      this.lines = this.lines.slice(-ROWS);
    }
    this.draw();
  }
  draw() {
    const c = this.canvas.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createLinearGradient(0, 0, this.canvas.width, this.canvas.height);
    g.addColorStop(0, "#a6b19e"); g.addColorStop(1, "#8f9b89");
    c.fillStyle = g; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(K, 0, 0, K, -L.x * K, -L.y * K);
    if (this.on && this.power) {
      c.fillStyle = "rgba(30,40,32,.045)";
      for (let y = 0; y < 32; y++) for (let x = 0; x < 156; x++) c.fillRect(MX0 + x * DX, MY0 + y * DY, DOT, DOT);
      c.fillStyle = "#1c2420";
      this.lines.forEach((s, r) => [...s].forEach((ch, i) => (FONT[ch] || FONT["?"]).forEach((bits, y) => [...bits].forEach((b, x) => {
        if (b === "1") c.fillRect(MX0 + (i * 6 + x) * DX, MY0 + (r * 8 + y) * DY, DOT, DOT);
      }))));
      if (!this.fresh && this.lines.at(-1).length < COLS) {
        const r = this.lines.length - 1, i = this.lines[r].length;
        for (let x = 0; x < 5; x++) c.fillRect(MX0 + (i * 6 + x) * DX, MY0 + (r * 8 + 6) * DY, DOT, DOT);
      }
      c.font = "600 38px 'Helvetica Neue', Arial, sans-serif"; c.textBaseline = "top";
      c.fillText("DEG", P.x + 0.40 * P.w, P.y + 0.035 * P.h);
      c.fillText("RUN", P.x + 0.52 * P.w, P.y + 0.035 * P.h);
    }
    this.onchange?.();
  }
}

// Arithmetic only: numbers, + - * / and brackets. null = nothing to print (a numbered line, as in BASIC).
function run(src) {
  const s = src.replace(/\s+/g, "");
  if (/^\d+[A-Z]/.test(s)) return null;
  let i = 0;
  const bad = () => { throw 1; };
  const sum = () => { let v = mul(); for (;;) { if (s[i] === "+") { i++; v += mul(); } else if (s[i] === "-") { i++; v -= mul(); } else return v; } };
  const mul = () => { let v = atom(); for (;;) { if (s[i] === "*") { i++; v *= atom(); } else if (s[i] === "/") { i++; const d = atom(); if (!d) throw 38; v /= d; } else return v; } };
  const atom = () => {
    if (s[i] === "-") { i++; return -atom(); }
    if (s[i] === "+") { i++; return atom(); }
    if (s[i] === "(") { i++; const v = sum(); if (s[i++] !== ")") bad(); return v; }
    const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)); if (!m) bad();
    i += m[0].length; return +m[0];
  };
  try { const v = sum(); if (i < s.length) bad(); return String(+v.toPrecision(10)).replace("e", "E").padStart(COLS); }
  catch (e) { return "ERROR " + (e === 38 ? 38 : 1); }
}
