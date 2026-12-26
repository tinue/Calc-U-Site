// Calc-U-1600 — the site's own pages: home and play. The help is built from
// the help asset (.help/render.js); these pages link into it through HELP,
// and check.js fails on a link or an anchor that leads nowhere.

const { BASE, RELEASE, RELEASE_TAG, SOURCE, head, header, footer } = require("./template.js");

const HELP = {
  contents: `${BASE}/help/`,
  introduction: `${BASE}/help/01-introduction/`,
  started: `${BASE}/help/02-getting-started/getting-started/`,
  browser: `${BASE}/help/02-getting-started/getting-started/#the-browser-version`,
  media: `${BASE}/help/04-media/media/`,
  peripherals: `${BASE}/help/05-peripherals-and-paper/peripherals/`,
  presets: `${BASE}/help/06-presets/presets/`,
  basic: `${BASE}/help/09-product-topics/basic-programs/`,
  comPorts: `${BASE}/help/09-product-topics/com-ports/`,
  hostDrive: `${BASE}/help/09-product-topics/host-drive/`,
  models: `${BASE}/help/09-product-topics/models/`,
  ramCards: `${BASE}/help/04-media/media/#ram-cards`,
  ce126p: `${BASE}/help/05-peripherals-and-paper/peripherals/#the-ce-126p`,
  ce140f: `${BASE}/help/05-peripherals-and-paper/peripherals/#the-ce-140f`,
  debugger: `${BASE}/help/07-debugger/debugger/`,
};

const ASSET = (name) => `https://github.com/tinue/Calc-U/releases/download/${RELEASE_TAG}/${name}`;
const DOWNLOADS = [
  ["macOS (Apple silicon), disk image", "Calc-U-1600-mac-aarch64.dmg"],
  ["Windows x86_64, installer", "Calc-U-1600-windows-x86_64.exe"],
  ["Windows arm64, installer", "Calc-U-1600-windows-arm64.exe"],
  ["Linux x86_64, AppImage", "Calc-U-1600-linux-x86_64.AppImage"],
  ["Linux aarch64, AppImage", "Calc-U-1600-linux-aarch64.AppImage"],
];

// The models in three groups (the PC-1500 and PC-1600 family, and the SC61860
// models as the help names them), each model with what its card says. Its picture is
// assets/models/<model>.png (.site/pictures/make.js), its link starts it. A
// third item is one more link: [address, text].
const FAMILIES = [
  ["PC-1500 and PC-1600", [
    ["PC-1500", "The first of the family, with one memory slot and the CE-150 plotter."],
    ["PC-1500A", "The PC-1500 with 4 KB more memory built in."],
    ["PC-1600", "Four display lines, two memory slots, the CE-1600P plotter and floppy disks.", [`${BASE}/3d/`, "Take the PC-1600 apart in 3D"]],
  ]],
  ["PC-14xx", [
    ["PC-1403H", "Scientific calculator and BASIC computer with 32 KB."],
    ["PC-1403", "The same computer with 8 KB."],
    ["PC-1401", "Scientific calculator and BASIC computer with 4 KB."],
    ["PC-1402", "The PC-1401 with 10 KB."],
    ["PC-1421", "The financial calculator of the series, with 4 KB."],
    ["PC-1460", "Scientific calculator and BASIC computer, with its programs on a RAM card."],
    ["PC-1475", "Two display lines and two RAM cards, one of them as a RAM disk if you like."],
  ]],
  ["PC-1360, PC-1350 and PC-1261", [
    ["PC-1360", "Four display lines, with its programs on one or two RAM cards."],
    ["PC-1350", "Four display lines and 4 KB, with a slot for a RAM card."],
    ["PC-1350J", "The Japanese PC-1350, with katakana."],
    ["PC-1261", "Two display lines and 10 KB, with a slide switch for the modes."],
  ]],
];
const MODELS = FAMILIES.flatMap(([, models]) => models.map(([name]) => name));

// 560 px wide, in each faceplate's own proportion.
const MODEL_HEIGHT = { "PC-1500": 246, "PC-1500A": 246, "PC-1600": 249, "PC-1403H": 250, "PC-1403": 250, "PC-1401": 250, "PC-1402": 250, "PC-1421": 250, "PC-1460": 223, "PC-1475": 226, "PC-1360": 226, "PC-1350": 226, "PC-1350J": 226, "PC-1261": 295 };

function modelCard([name, text, more]) {
  return `<div class="panel model">
<a href="${BASE}/play/?model=${name}"><img src="${BASE}/assets/models/${name}.png" width="560" height="${MODEL_HEIGHT[name]}" loading="lazy" alt="The faceplate of the ${name} in Calc-U-1600"></a>
<h4 class="h3">${name}</h4>
<p>${text}</p>
<a class="card-link" href="${BASE}/play/?model=${name}">Start the ${name} →</a>${more ? `
<br><a class="card-link" href="${more[0]}">${more[1]} →</a>` : ""}
</div>`;
}

function card(chapter, title, text, href, more) {
  return `<div class="panel">
<p class="eyebrow" style="margin-bottom: 4px">Chapter ${chapter}</p>
<h3 class="h3">${title}</h3>
<p style="margin: 0 0 12px; font-size: 15px; color: var(--fg-2)">${text}</p>
<a class="card-link" href="${href}">${more} →</a>
</div>`;
}

function home() {
  return `${head({
    title: "Calc-U-1600 — Sharp PC-1500, PC-1600, PC-1403 and PC-1360 emulator",
    description: "Calc-U-1600 emulates fourteen Sharp pocket computers, from the PC-1500 and PC-1600 to the PC-1403H, PC-1475 and PC-1360, on macOS, Linux, Windows and in the browser.",
    path: `${BASE}/`,
  })}
<body>
${header("home")}
<main>
<section class="wrap home-hero">
<p class="eyebrow">Sharp pocket computer emulator for Mac, Windows, Linux and the browser</p>
<h1 class="title">Calc-U <em>1600</em></h1>
<p class="lede">Calc-U-1600 emulates fourteen Sharp pocket computers: the <strong>PC-1500, PC-1500A and PC-1600</strong>, and the <strong>PC-1403H, PC-1403, PC-1401, PC-1402, PC-1421, PC-1460, PC-1475, PC-1360, PC-1350, PC-1350J and PC-1261</strong>, together with their memory modules and RAM cards, plotters, printers, cassettes and floppy drives. It runs on macOS, Linux and Windows, and in your browser.</p>
<div class="home-actions">
<a class="btn primary" href="${BASE}/play/">Play in browser <span class="arrow">→</span></a>
<a class="btn dark" href="${HELP.contents}">Read the help</a>
<a class="btn grey" href="#download">Download</a>
</div>
</section>

<section class="home-shot">
<img class="shot" src="${BASE}/assets/pc1600.png" width="1200" height="534" alt="The PC-1600 faceplate of Calc-U-1600. Its display, in a double frame drawn by a BASIC program, reads: Welcome to Calc-U-1600. Below it the black QWERTY keys, the grey number block and the orange SHIFT keys.">
</section>

<div class="wrap" style="padding-top: 8px">
<h2 class="h2" id="models">The fourteen models</h2>
${FAMILIES.map(([family, models]) => `<h3 class="h3">${family}</h3>
<div class="grid-3">
${models.map(modelCard).join("\n")}
</div>`).join("\n")}

<h2 class="h2">Where to start</h2>
<div class="grid-3">
${card(2, "Getting started", "The faceplate, the keyboard, Copy Screen and Paste Text, the control bar and the menus.", HELP.started, "First steps")}
${card(4, "Modules and disks", "The slot pickers, from the CE-151 to the superRAM r4, the RAM cards, and floppy disks.", HELP.media, "Memory and media")}
${card(9, "BASIC programs", "Load a BASIC listing, a tokenized program or a cassette WAV into the computer, and the cassette's CLOAD and CSAVE.", HELP.basic, "Load a program")}
</div>

<h2 class="h2">What Calc-U-1600 plugs in</h2>
<div class="grid-2" style="align-items: start">
<div class="panel prose">
<ul style="margin: 0; padding-left: 20px">
<li>Fourteen models of two families, switched from the control bar (<a href="${HELP.models}">what differs by model</a>).</li>
<li><strong>Memory modules</strong> in the PC-1500's slot or the PC-1600's two (<a href="${HELP.media}">modules and disks</a>), and <strong>RAM cards</strong> in the PC-1360, PC-1350, PC-1460 and PC-1475 (<a href="${HELP.ramCards}">RAM cards</a>).</li>
<li>The <strong>CE-150 and CE-1600P plotters</strong> with their cassette interfaces, and the <strong>CE-1600F floppy drive</strong> (<a href="${HELP.peripherals}">peripherals</a>).</li>
<li>The <strong>CE-126P printer</strong> of every model from the PC-1403H to the PC-1261, with its cassette interface (<a href="${HELP.ce126p}">CE-126P</a>), and the <strong>CE-140F floppy drive</strong> of the PC-1403H, PC-1403, PC-1460, PC-1475 and PC-1360 (<a href="${HELP.ce140f}">CE-140F</a>).</li>
<li>The <strong>CE-158</strong> and the PC-1600's own RS-232C port, connected to your computer (<a href="${HELP.comPorts}">COM ports</a>).</li>
<li>A folder on your computer as a drive: <code>S3:</code> on the PC-1600, <code>X:</code> on the PC-1403H, PC-1403, PC-1460, PC-1475 and PC-1360 (<a href="${HELP.hostDrive}">host drive</a>).</li>
<li>A debugger in VS Code for BASIC and machine code (<a href="${HELP.debugger}">debugger</a>).</li>
</ul>
</div>
<img class="lcd-shot" src="${BASE}/assets/lcd-listing.png" width="553" height="131" alt="The PC-1600 display in PRO mode, listing the bundled Towers of Hanoi: 140:CURSOR 2,1:PRINT &quot;** Hanoy Towers **&quot;, 150:WAIT 100:CURSOR 0,2:PRINT &quot;Strategy-game for">
</div>

<div class="panel release" id="download">
<img src="${BASE}/assets/icon.png" alt="" width="72" height="72">
<div>
<h3 class="h3" style="margin: 0 0 4px">Version 1.2.0</h3>
<p style="margin: 0; font-size: 14px; color: var(--fg-2)">New: the PC-1350, PC-1350J, PC-1460, PC-1475, PC-1421 and PC-1261, a second ROM version of the PC-1360, and smaller downloads. Free downloads from <a href="${RELEASE}">GitHub</a>. In the browser it runs <a href="${BASE}/play/">without installing</a>, and installs as an app from <a href="${BASE}/calc/app/">calc-u.org/1600/calc/app/</a> (<a href="${HELP.browser}">what the browser version has</a>). Calc-U-1600 is free software; the source code is on <a href="${SOURCE}">GitHub</a>.</p>
<ul class="downloads">
${DOWNLOADS.map(([label, file]) => `<li><a href="${ASSET(file)}">${label}</a></li>`).join("\n")}
</ul>
</div>
</div>
</div>
</main>
${footer("calc-u.org/1600")}
</body>
</html>
`;
}

// The play page: CalcU1600 from calc/ (the pinned Web frontend), sized to
// its box by play.js. ?model= and ?preset= are handed on, as on the demo page.
function play() {
  return `${head({
    title: "Calc-U-1600 online — Sharp pocket computers in your browser",
    description: "Run a Sharp PC-1500, PC-1600, PC-1403H, PC-1360 and ten more in your browser: the Calc-U-1600 emulator in WebAssembly. Nothing to install.",
    path: `${BASE}/play/`,
    extra: `<link rel="stylesheet" href="${BASE}/calc/calc.css">\n`,
  })}
<body>
${header("play")}
<main class="wrap" style="padding-top: 24px">
<div id="calc" class="play-holder" style="height: min(calc(100vh - 140px), 980px); min-height: 520px"></div>
<div class="play-below prose">
<h1 class="title" style="font-size: clamp(28px, 6vw, 38px)">Calc-U-1600 online</h1>
<p>Above is the Calc-U-1600 emulator, compiled to WebAssembly and running in your browser. The model picker at the left of the control bar switches between the fourteen models: a click on an entry starts it, and its <strong>›</strong> shows the other models with the same ROM. The rest of the bar plugs in the modules, printers and floppy drives of the running model. <strong>File ▸ Examples</strong> opens the bundled programs for the running model, <strong>File ▸ Load Preset…</strong> your own. Files are read in your browser and never leave your machine.</p>
<p>Your saved modules, RAM cards, disks and cassettes stay in your browser from one visit to the next (<strong>File ▸ Saved Media…</strong>). What the browser version has and has not, compared with the desktop program, is in <a href="${HELP.browser}">The browser version</a>.</p>
<p>Prefer it without the page around it? <a href="${BASE}/calc/app/">Open the standalone app</a>: the same emulator alone, installable as an app that runs offline. For the desktop program, see <a href="${BASE}/#download">the downloads</a>.</p>
</div>
</main>
${footer("calc-u.org/1600/play")}
<script src="${BASE}/calc/vendor/react.production.min.js"></script>
<script src="${BASE}/calc/vendor/react-dom.production.min.js"></script>
<script src="${BASE}/calc/calc.js"></script>
<script src="${BASE}/play/play.js"></script>
</body>
</html>
`;
}

module.exports = { HELP, MODELS, home, play };
