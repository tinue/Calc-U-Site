// Key wells in faceplate units (4000 x 1777), from Calc-U-1600's PC-1600 key table.
// [id, x, y, w, h, part number, cap colour, character typed on the LCD]
const rows = [];
const put = (id, x, y, w, h, no, col, ch) => rows.push({ id, x, y, w, h, no: String(no), col, ch });
put("bs", 2699, 663, 176, 102, 49, "grey", "\b");
put("shift2", 2946, 663, 176, 102, 48, "orange");
put("off", 3441, 663, 176, 102, 47, "grey");
put("on", 3686, 663, 177, 102, 46, "grey");
const NX = [2691, 2939, 3186, 3433, 3680], NY = [877, 1093, 1309, 1526];
[["7", "8", "9", "/", "cl"], ["4", "5", "6", "*", "mode"], ["1", "2", "3", "-", "left"], ["0", ".", "=", "+", "right"]]
  .forEach((r, j) => r.forEach((k, i) => put(k, NX[i], NY[j], 194, 144, k === "cl" ? 50 : 51, k === "cl" ? "red" : "grey16", k.length === 1 ? k : undefined)));
const col = (x0, i) => Math.round(x0 + i * 247.3);
[..."QWERTYUIOP"].forEach((c, i) => put(c, col(205, i), 956, 178, 130, 60, "black", c));
[..."ASDFGHJKL"].forEach((c, i) => put(c, col(266, i), 1152, 178, 130, 60, "black", c));
put("ctrl", 142, 1349, 178, 130, 59, "grey");
[..."ZXCVBNM()"].forEach((c, i) => put(c, col(390, i), 1349, 178, 130, 60, "black", c));
put("shift", 143, 1546, 178, 128, 58, "orange");
put("sml", 390, 1546, 178, 128, 57, "grey");
put("rsv", 637, 1546, 178, 128, 56, "grey");
put("rcl", 885, 1546, 178, 128, 55, "grey");
put("space", 1132, 1546, 426, 128, 54, "black", " ");
put("down", 1626, 1546, 178, 128, 53, "grey");
put("up", 1873, 1546, 178, 128, 53, "grey");
put("enter", 2120, 1546, 428, 128, 52, "grey", "\n");
export const KEYS = rows;
export const SOFT = [241, 487, 773, 1059, 1346, 1632, 1918, 2235].map(x => ({ x, y: 820, w: 114, h: 48 }));
export const FACE = { W: 4000, H: 1777, bezel: { x: 148, y: 170, w: 2303, h: 593 }, window: { x: 254, y: 211, w: 2093, h: 519 }, lcd: { x: 262, y: 219, w: 2077, h: 505 } };
