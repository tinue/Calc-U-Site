// The photo studio around the model: softboxes, backdrop, mirror floor, and a camera that keeps exposing while nothing moves.
// Every still frame is the mean of many renders. Each one moves the lamps, the lens and the pixel grid a little, which gives
// soft shadows, contact shading, depth of field and clean edges. The model's own shapes and colours are not touched here.
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

const halton = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const FULL = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const mix = (a, b, k) => a + (b - a) * k;

// Softboxes, seen only as reflections. y up, the viewer stands at +z.
function softboxes(renderer) {
  const s = new T.Scene(), lamp = (x, y, z, w, h, k, col = "#ffffff", edge = 0.5) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { c: { value: new T.Color(col).multiplyScalar(k) }, e: { value: edge } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec2 vUv; uniform vec3 c; uniform float e; void main(){ vec2 q = smoothstep(0., e, vUv) * smoothstep(0., e, 1. - vUv); float f = q.x * q.y; if (f < .004) discard; gl_FragColor = vec4(c * f, 1.); }" }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new T.Mesh(new T.SphereGeometry(30, 32, 24), new T.ShaderMaterial({ side: T.BackSide, vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec3 p; void main(){ float y = normalize(p).y; gl_FragColor = vec4(mix(vec3(.17,.18,.185), vec3(.27,.29,.30), smoothstep(-.4, .9, y)), 1.); }" })));
  lamp(-6, 8.5, -8, 11, 7, 6.4, "#fff7ec", 0.55);          // the main bank, behind the machine: it draws the sheen over the faceplate
  lamp(0, 12, 3, 10, 5, 2.4, "#ffffff", 0.5);            // overhead
  lamp(-12, 3.5, 3, 5, 8, 3.4, "#ffe9cf", 0.4);          // warm, left
  lamp(12, 4, -3, 3, 9, 5.5, "#d6e8ff", 0.35);           // cool edge, right
  lamp(1, 2.6, 13, 18, 4.5, 5, "#fff4e4", 0.4);        // low strip in front, for the front edge
  lamp(0, -11, 3, 12, 6, 3.4, "#f6f2ea", 0.5);           // bounce from below, for the underside
  const pm = new T.PMREMGenerator(renderer), t = pm.fromScene(s, 0.012, 0.1, 100).texture; pm.dispose(); return t;
}

export function studio(renderer, scene, camera) {
  scene.environment = softboxes(renderer); 
  const lights = { key: new T.DirectionalLight("#fff1de", 1.5) }, sky = [0, 1, 2].map(j => lights["sky" + j] = new T.DirectionalLight("#eef4ff", 1 / 3)), SLOPE = 0.5;
  for (const l of Object.values(lights)) { l.castShadow = true; const m = l === lights.key ? 2048 : 1024; l.shadow.mapSize.set(m, m); l.shadow.bias = -0.0005; l.shadow.normalBias = l === lights.key ? 0.3 : 0.5; scene.add(l, l.target); }

  // backdrop, on layer 1 so that the mirror does not see it
  const glow = { value: new T.Vector2(0, 0) }, aspect = { value: 1 }, level = { value: 1 };
  const back = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { glow, aspect }, vertexShader: FULL, fragmentShader: `varying vec2 vUv; uniform vec2 glow; uniform float aspect;
    void main(){ vec2 p = vUv * 2. - 1. - glow; p.x *= mix(aspect, 1., .45); float d = length(p * vec2(.72, 1.)); vec3 a = vec3(.128,.205,.222), b = vec3(.030,.052,.058), c = vec3(.0065,.0105,.012);
      vec3 k = mix(a, b, smoothstep(0., .95, d)); k = mix(k, c, smoothstep(.55, 1.9, d)); gl_FragColor = vec4(k, 1.); }` }));
  back.frustumCulled = false; back.renderOrder = -10; back.layers.set(1); back.raycast = () => {}; camera.layers.enable(1); scene.add(back);

  // floor: shadow, then mirror image
  const floor = new T.Group(); scene.add(floor);
  const plane = () => new T.PlaneGeometry(6000, 6000);
  const shade = new T.Mesh(plane(), new T.ShadowMaterial({ color: "#010405", opacity: 0.62, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.receiveShadow = true; shade.renderOrder = -8; shade.raycast = () => {}; floor.add(shade);
  const mirror = new Reflector(plane(), { textureWidth: 1024, textureHeight: 640, multisample: 4, clipBias: 0.01, shader: { name: "Floor",
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, spin: { value: 0 }, blur: { value: 0.0045 }, ratio: { value: 1.6 }, mid: { value: new T.Vector3() }, reach: { value: 200 } },
    vertexShader: "uniform mat4 textureMatrix; varying vec4 vP; varying vec3 vW; void main(){ vP = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform float spin, blur, ratio, reach; uniform vec3 mid; varying vec4 vP; varying vec3 vW;
      void main(){ vec2 p = vP.xy / vP.w; vec4 s = vec4(0.); for (int i = 0; i < 14; i++) { float f = float(i), r = sqrt((f + .5) / 14.) * blur, a = f * 2.39996 + spin; s += texture2D(tDiffuse, p + r * vec2(cos(a), sin(a) * ratio)); } s /= 14.;
        vec3 v = normalize(cameraPosition - vW); float fr = .13 + .55 * pow(1. - clamp(v.y, 0., 1.), 3.), k = fr * (1. - smoothstep(.35, 1.5, length(vW.xz - mid.xz) / reach)); gl_FragColor = vec4(min(s.rgb, vec3(4.)), min(s.a, 1.)) * k; }` } });
  Object.assign(mirror.material, { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.02; mirror.renderOrder = -7; mirror.raycast = () => {}; floor.add(mirror);
  const mu = mirror.material.uniforms;

  // exposure: one multisampled frame, a running mean, and the print
  const float = renderer.extensions.has("EXT_color_buffer_float"), opt = { type: T.HalfFloatType, depthBuffer: false };
  const shot = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }), acc = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { ...opt, type: float ? T.FloatType : T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
  const live = acc[0].clone(), small = new T.WebGLRenderTarget(1, 1, { ...opt, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const pass = (fragmentShader, uniforms, more) => new T.ShaderMaterial({ uniforms, vertexShader: FULL, fragmentShader, depthTest: false, depthWrite: false, ...more });
  const mean = pass("varying vec2 vUv; uniform sampler2D a, b; uniform float k; void main(){ vec4 q = clamp(texture2D(b, vUv), 0., 9.); if (!(q.r + q.g + q.b >= 0.)) q = texture2D(a, vUv); gl_FragColor = k >= 1. ? q : mix(texture2D(a, vUv), q, k); }", { a: { value: null }, b: { value: null }, k: { value: 1 } }, { toneMapped: false });
  const bright = pass("varying vec2 vUv; uniform sampler2D a, m; uniform float f; void main(){ vec3 c = mix(texture2D(m, vUv).rgb, texture2D(a, vUv).rgb, f); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c * smoothstep(1., 2.6, l), vec3(6.)), 1.); }", { a: { value: null }, m: { value: null }, f: { value: 0 } }, { toneMapped: false });
  const print = pass(`varying vec2 vUv; uniform sampler2D a, g, m; uniform float level, f; uniform vec2 px;
    vec3 soft(float l){ vec2 r = vec2(1.) / vec2(textureSize(g, int(l))); vec3 s = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); s += w * textureLod(g, vUv + r * vec2(float(x), float(y)) * .8, l).rgb; } return s / 16.; }
    void main(){ vec3 c = mix(texture2D(m, vUv).rgb, texture2D(a, vUv).rgb, f) + soft(1.) * .05 + soft(2.5) * .05 + soft(4.) * .045; vec2 v = vUv - .5; c *= level * (1. - .38 * smoothstep(.25, 1.05, dot(v, v) * 2.)); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; }`, { a: { value: null }, g: { value: null }, m: { value: null }, f: { value: 0 }, level, px: { value: new T.Vector2() } });
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };

  let n = 0, cur = 0, W = 1, H = 1; const mid = new T.Vector3(); let span = 100, focus = 300;
  const pos = new T.Vector3(), rx = new T.Vector3(), ry = new T.Vector3(), dir = new T.Vector3();
  const aim = (l, d) => { l.target.position.copy(mid); l.position.copy(d).multiplyScalar(span * 2.6).add(mid); };
  const KEY = new T.Vector3();
  // Lamps in motion: one key light and three sky lamps around, blurred. At rest every render takes a fresh spot on the key lamp and
  // three on the sky; on average they weigh the same, so the picture only gets finer. Shadows do not depend on the camera: while
  // it alone moves, the shadow maps are kept.
  const REST = [0.15, 2.99, 4.71].map(a => new T.Vector3(SLOPE * Math.cos(a), Math.sqrt(1 - SLOPE * SLOPE), SLOPE * Math.sin(a)));
  let stale = true, apart = 0;
  function expose() {                                       // n = 0: the picture in motion; from then on, one more render into the running mean
    const first = n === 0, i = n - 1, e = camera.projectionMatrix.elements, e8 = e[8], e9 = e[9]; renderer.shadowMap.autoUpdate = false;
    if (first) { if (stale) { aim(lights.key, KEY); sky.forEach((l, j) => aim(l, REST[j])); } }
    else {
      const r = Math.sqrt(halton(i, 2)) * 0.2, a = halton(i, 3) * Math.PI * 2; aim(lights.key, dir.copy(KEY).add(rx.set(Math.cos(a) * r, 0, Math.sin(a) * r)).normalize());
      sky.forEach((l, j) => { const q = Math.sqrt(halton(i * 3 + j, 2)) * 0.985, b = halton(i * 3 + j, 3) * Math.PI * 2; aim(l, dir.set(q * Math.cos(b), Math.sqrt(1 - q * q), q * Math.sin(b))); });
    }
    renderer.shadowMap.needsUpdate = !first || stale; stale = !first;
    lights.key.shadow.radius = first ? 4 : 1.5; for (const l of sky) { l.shadow.radius = first ? 10 : 1.5; l.intensity = first ? 0.255 : 1 / 3; } // steeper lamps count for more, hence less light
    shade.material.opacity = first ? 0.62 - 0.2 * apart : 0.62; // far below the parts the averaged shadow is faint
    mu.spin.value = first ? 0 : n * 1.7; pos.copy(camera.position);
    if (!first) {
      const u = halton(i, 2), w = halton(i, 3), r = Math.sqrt(halton(i + 3, 3)) * focus * 0.0026, a = halton(i + 3, 2) * Math.PI * 2, dx = r * Math.cos(a), dy = r * Math.sin(a);
      rx.setFromMatrixColumn(camera.matrixWorld, 0); ry.setFromMatrixColumn(camera.matrixWorld, 1); camera.position.addScaledVector(rx, dx).addScaledVector(ry, dy);
      e[8] += -e[0] * dx / focus - (u - 0.5) * 2 / W; e[9] += -e[5] * dy / focus - (w - 0.5) * 2 / H;
    }
    renderer.setRenderTarget(shot); renderer.setClearColor(0, 0); renderer.render(scene, camera);
    camera.position.copy(pos); e[8] = e8; e[9] = e9; camera.updateMatrixWorld();
    mean.uniforms.a.value = acc[cur].texture; mean.uniforms.b.value = shot.texture; mean.uniforms.k.value = first ? 1 : 1 / n; if (first) draw(mean, live); else { cur = 1 - cur; draw(mean, acc[cur]); } n++;
  }
  // done: 0 to 1. The refined picture fades in over the one from the last movement, so nothing jumps
  function develop(done = 1) { const f = n < 2 ? 0 : done * done * (3 - 2 * done); for (const m of [bright, print]) { m.uniforms.a.value = acc[cur].texture; m.uniforms.m.value = live.texture; m.uniforms.f.value = f; } draw(bright, small); print.uniforms.g.value = small.texture; draw(print, null); }

  return {
    level, lights, floor, get frames() { return n; }, reset(shadows = true) { n = 0; stale ||= shadows; }, expose, develop,
    size(w, h, ratio) { W = Math.round(w * ratio); H = Math.round(h * ratio); shot.setSize(W, H); acc.forEach(t => t.setSize(W, H)); live.setSize(W, H); small.setSize(Math.ceil(W / 4), Math.ceil(H / 4)); const mw = Math.min(1024, W); mirror.getRenderTarget().setSize(mw, Math.round(mw * H / W)); mu.ratio.value = aspect.value = W / H; n = 0; stale = true; },
    focus(d) { focus = d; },
    stage(center, size, y, t) {
      apart = t;                                // the lamps and the floor follow the model as it comes apart
      KEY.set(-0.42, 1, 0.3 + 0.75 * t).normalize(); scene.environmentIntensity = 0.95 + 0.4 * t; // apart, the light comes more from the front and reaches between the boards
      mid.copy(center); span = Math.max(size.x, size.y, size.z) * 0.62 + 25; floor.position.y = y; mu.mid.value.copy(center); mu.reach.value = Math.hypot(size.x, size.z) * 0.62 + 40;
      for (const l of Object.values(lights)) { Object.assign(l.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: span * 5.2 }); l.shadow.camera.updateProjectionMatrix(); }
    },
    follow(p) { glow.value.set(mix(0, p.x, 0.5), mix(0, p.y, 0.5) + 0.06); },
  };
}
