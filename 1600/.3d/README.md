# PC-1600 in 3D

An interactive 3D model of the Sharp PC-1600 that comes apart into its numbered parts.

The source of the page https://calc-u.org/1600/3d/. The build writes it as one file, `../3d/index.html`, which loads
nothing from elsewhere. Commit it together with the source: CI rebuilds it and fails on a difference.

`/1600/3d/#exploded` opens with the parts already apart.

## Where the shapes come from

- Faceplate, key caps, LCD layout, font: the Calc-U-1600 faceplate generator (`make-assets.sh`).
- Part numbers, names, codes and the order of the parts: PC-1600 Service Manual, 2nd edition (July 1986),
  section 12, printed pages 57 and 58. The 1st edition (June 1986) shows an older machine, with RAM and ROMs on a separate
  memory board (part 24), and numbers two sheets differently (61, 68).
- Case size, 195 × 86 × 25.5 mm: Service Manual, section 2.
- Board outlines, chips, connectors, battery cut-out: measured on the board drawings, printed pages 39 to 54.
- Module covers: `memory-slot-cover.scad` in Calc-U-1600.
- Invented: the copper tracks, most small components, the exact sizes of sheets, springs and brackets, and all heights
  inside the case. Every part's card on the page says how its shape was made (`src/catalog.js`).

No scan from the manual is in the page. The sides, the underside, the boards and the colours follow photos of real machines (the inside from one with 1988/89 date codes, whose connector board is the one of the 2nd edition); the photos are not in the page either, and the serial number is made up.

## How the picture is made

Light and surface response only; shapes, artwork and base colours come from `model.js`. While something moves, each frame
is one render with one key lamp and three sky lamps, placed so that it looks as close as possible to the picture at rest.
At rest, 24 renders with moved lamps, lens and pixel grid are averaged (up to four per screen refresh) and faded in: soft
shadows, contact shading, depth of field and clean edges. Then drawing stops. Slow machines get a lower resolution and
fewer renders. While only the camera moves, the shadow maps are kept.
Bare metal on the faceplate and on the boards is told from ink and solder mask by the colour of the artwork (`surface()`).
With "reduce motion" switched on, the opening shot is left out.

## Change it

    npm ci               # once
    npm run build        # src/ -> ../3d/index.html

| File | |
|---|---|
| `src/model.js` | all parts, in millimetres, with their exploded offsets and timing |
| `src/catalog.js` | part list texts |
| `src/main.js` | camera, opening shot, animation, selection, callouts |
| `src/studio.js` | light, backdrop, mirror floor, and the exposure that refines a still picture |
| `src/geo.js`, `src/paint.js` | geometry helpers, board and label textures |
| `src/lcd.js`, `src/keys.js` | the working display (arithmetic only), key positions |

three.js is bundled under the MIT licence.
