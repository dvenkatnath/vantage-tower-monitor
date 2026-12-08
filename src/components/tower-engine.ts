// @ts-nocheck
/* Shared with artifacts/vantage/index.html. Plain JS kept untyped on purpose so both builds use one file. */
import type { CameraMode, FocusId, Site } from "@/data/intel";

export type Telemetry = { altM: number; rangeM: number; heading: number; gimbal: number; battery: number; photos: number; wind: number };
export type SceneApi = { focus: FocusId; cameraMode: CameraMode; reduce: boolean; onTelemetry: (t: Telemetry) => void };
export type SceneHandle = { setSite: (s: Site) => void; dispose: () => void };

/* Vantage scene engine. Plain JS so the standalone page and the React app share it.
   mountScene(THREE, canvas, api) -> { setSite(site), dispose() }
   api: { focus, cameraMode, reduce, onTelemetry(t) } — read every frame, so mutate it freely. */
export function mountScene(THREE: typeof import("three"), canvas: HTMLCanvasElement, api: SceneApi): SceneHandle {
  const trash = [];
  const keep = (x) => (trash.push(x), x);

  const CM = THREE.ColorManagement;
  if (CM) { if ("enabled" in CM) CM.enabled = true; else if ("legacyMode" in CM) CM.legacyMode = false; }
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  else renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2a3440, 30, 95);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
  camera.position.set(16, 9, 16);

  const hemi = new THREE.HemisphereLight(0xdfe9f2, 0x2b2a26, 0.8);
  const sun = new THREE.DirectionalLight(0xffd7a8, 1.7);
  sun.position.set(-20, 18, 12);
  const rim = new THREE.DirectionalLight(0x8fb6d9, 0.9);
  rim.position.set(16, 10, -18);
  scene.add(hemi, sun, rim);

  /* ---------- canvas textures ---------- */
  function canvasTex(w, h, paint) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    paint(c.getContext("2d"), w, h);
    const tex = keep(new THREE.CanvasTexture(c));
    if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace; else tex.encoding = THREE.sRGBEncoding;
    return tex;
  }
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");
  function skyTex(stops) {
    return canvasTex(4, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      stops.forEach(([p, c]) => gr.addColorStop(p, hex(c)));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  }
  const glow = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.25, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
  function glowSprite(color, size) {
    const m = keep(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const s = new THREE.Sprite(m);
    s.scale.setScalar(size);
    return s;
  }
  function label(text, color) {
    const pad = 22, fs = 34;
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    g.font = `600 ${fs}px Inter, system-ui, sans-serif`;
    const w = Math.ceil(g.measureText(text).width) + pad * 2 + 26;
    c.width = w; c.height = 64;
    g.font = `600 ${fs}px Inter, system-ui, sans-serif`;
    g.fillStyle = "rgba(10,12,14,0.82)";
    g.beginPath(); g.roundRect ? g.roundRect(0, 0, w, 64, 32) : g.rect(0, 0, w, 64); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(pad + 6, 32, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f4f6f8"; g.textBaseline = "middle"; g.fillText(text, pad + 24, 34);
    const tex = keep(new THREE.CanvasTexture(c));
    if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
    const m = keep(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, sizeAttenuation: false }));
    const s = new THREE.Sprite(m);
    s.scale.set((w / 64) * 0.042, 0.042, 1);
    s.renderOrder = 10;
    return s;
  }

  /* ---------- materials ---------- */
  const STEEL = new THREE.Color(0xc4ccd3), STEEL_HOT = new THREE.Color(0x2a1d6e);
  const steel = keep(new THREE.MeshStandardMaterial({ color: STEEL.clone(), metalness: 0.7, roughness: 0.34 }));
  const brace = keep(new THREE.MeshStandardMaterial({ color: 0xa9b3bb, metalness: 0.6, roughness: 0.42 }));
  const deckMat = keep(new THREE.MeshStandardMaterial({ color: 0x5d666e, metalness: 0.4, roughness: 0.55 }));
  const PANEL = new THREE.Color(0xeef2f4), PANEL_HOT = new THREE.Color(0xff8a2a);
  const panelMat = keep(new THREE.MeshStandardMaterial({ color: PANEL.clone(), metalness: 0.15, roughness: 0.4, emissive: 0x000000 }));
  const rruMat = keep(new THREE.MeshStandardMaterial({ color: 0x3a4148, metalness: 0.4, roughness: 0.5, emissive: 0x000000 }));
  const wireMat = keep(new THREE.LineBasicMaterial({ color: 0x9aa4ad, transparent: true, opacity: 0.7 }));

  /* ---------- geometry helpers ---------- */
  const UP = new THREE.Vector3(0, 1, 0);
  function strut(group, a, b, r, mat, samples) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = new THREE.Vector3().subVectors(B, A);
    const len = d.length();
    if (len < 1e-4) return;
    const geo = keep(new THREE.CylinderGeometry(r, r, len, 6));
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, d.normalize());
    group.add(m);
    if (samples) {
      const n = Math.max(2, Math.round(len * 9));
      for (let i = 0; i <= n; i++) samples.push(new THREE.Vector3().lerpVectors(A, B, i / n));
    }
  }
  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    return m;
  }
  function rand(seed) {
    let s = seed;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  }

  /* ---------- site variants ---------- */
  const LOOKS = {
    rooftop: { sky: [[0, 0x0a1424], [0.55, 0x283c58], [0.82, 0x8a5a6a], [1, 0xe39a6b]], fog: 0x3b3a48, ground: 0x25292e, sun: 0xffb98a },
    harbour: { sky: [[0, 0x0d1b2e], [0.5, 0x2f5878], [0.8, 0xc9875e], [1, 0xf6c27a]], fog: 0x6a6a72, ground: 0x3b4636, sun: 0xffc48a },
    hill: { sky: [[0, 0x16324a], [0.55, 0x4f7d9c], [0.85, 0xa9c3cf], [1, 0xe7dcc4]], fog: 0x8ea3ad, ground: 0x2e3f2b, sun: 0xfff0d6 },
    plain: { sky: [[0, 0x1a3a5c], [0.5, 0x5b8db3], [0.82, 0xe0c08f], [1, 0xf4d9a2]], fog: 0xb59c78, ground: 0x7a6440, sun: 0xffe2b0 },
    guyed: { sky: [[0, 0x1e2a36], [0.5, 0x4d5f6e], [0.85, 0x9aa8b1], [1, 0xc9d0d2]], fog: 0x9aa6ad, ground: 0x34432f, sun: 0xf2efe6 },
  };
  const THERMAL_SKY = skyTex([[0, 0x06021a], [0.6, 0x140a3a], [1, 0x2a0f4a]]);
  const SCAN_SKY = skyTex([[0, 0x020a12], [0.6, 0x06202e], [1, 0x0b3344]]);

  let siteGroup = null;
  let rig = null; // per-site handles

  function buildLattice(group, base, H, halfBase, halfTop, samples) {
    const levels = [0, 0.18, 0.35, 0.51, 0.66, 0.8, 0.905].map((f) => f * H);
    const corners = (y) => {
      const t = y / H, h = halfBase * (1 - t) + halfTop * t;
      return [[-h, base + y, -h], [h, base + y, -h], [h, base + y, h], [-h, base + y, h]];
    };
    for (let i = 0; i < 4; i++)
      for (let L = 0; L < levels.length - 1; L++) strut(group, corners(levels[L])[i], corners(levels[L + 1])[i], 0.05, steel, samples);
    for (const y of levels) {
      const c = corners(y);
      for (let i = 0; i < 4; i++) strut(group, c[i], c[(i + 1) % 4], 0.03, steel, samples);
    }
    for (let L = 0; L < levels.length - 1; L++) {
      const a = corners(levels[L]), b = corners(levels[L + 1]);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        strut(group, a[i], b[j], 0.017, brace, samples);
        strut(group, a[j], b[i], 0.017, brace, samples);
      }
    }
    const decks = [levels[3], levels[5]];
    decks.forEach((y) => {
      const h = corners(y)[1][0] * 1.2;
      group.add(box(h * 2, 0.06, h * 2, deckMat, 0, base + y, 0));
    });
    // ladder
    const lx = corners(0)[0][0] * 0.2;
    strut(group, [lx - 0.12, base, halfBase * 0.98], [lx - 0.12, base + H * 0.9, halfTop * 1.02], 0.012, brace);
    strut(group, [lx + 0.12, base, halfBase * 0.98], [lx + 0.12, base + H * 0.9, halfTop * 1.02], 0.012, brace);
    return { top: base + H, crown: base + levels[5] + 0.7, decks: decks.map((y) => base + y), halfAt: (y) => corners(y - base)[1][0] };
  }

  function buildGuyed(group, base, H, samples) {
    const r = 0.42;
    const pts = (y) => [0, 1, 2].map((k) => [Math.cos((k * 2 * Math.PI) / 3) * r, base + y, Math.sin((k * 2 * Math.PI) / 3) * r]);
    const step = H / 14;
    for (let L = 0; L < 14; L++) {
      const a = pts(L * step), b = pts((L + 1) * step);
      for (let k = 0; k < 3; k++) {
        strut(group, a[k], b[k], 0.04, steel, samples);
        strut(group, a[k], b[(k + 1) % 3], 0.014, brace, samples);
        strut(group, a[k], a[(k + 1) % 3], 0.02, steel, samples);
      }
    }
    // stays
    const anchors = [0, 1, 2].map((k) => new THREE.Vector3(Math.cos((k * 2 * Math.PI) / 3 + 0.5) * 8, base - 0.6, Math.sin((k * 2 * Math.PI) / 3 + 0.5) * 8));
    const segs = [];
    [0.35, 0.62, 0.88].forEach((f) => anchors.forEach((a, k) => {
      const ang = (k * 2 * Math.PI) / 3 + 0.5;
      segs.push(a.x, a.y, a.z, Math.cos(ang) * r, base + f * H, Math.sin(ang) * r);
    }));
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    group.add(new THREE.LineSegments(g, wireMat));
    group.add(box(1.4, 0.06, 1.4, deckMat, 0, base + H * 0.62, 0));
    return { top: base + H, crown: base + H * 0.86, decks: [base + H * 0.62], halfAt: () => r };
  }

  function addAntennas(group, t) {
    const panels = [];
    const y = t.crown;
    const h = t.halfAt(y) + 0.25;
    const geo = keep(new THREE.BoxGeometry(0.12, 0.85, 0.3));
    const rgeo = keep(new THREE.BoxGeometry(0.2, 0.3, 0.14));
    [0, 1, 2].forEach((k) => {
      const ang = (k * 2 * Math.PI) / 3 + 0.3;
      for (const off of [-0.32, 0.32]) {
        const m = new THREE.Mesh(geo, panelMat);
        const px = Math.cos(ang) * h - Math.sin(ang) * off, pz = Math.sin(ang) * h + Math.cos(ang) * off;
        m.position.set(px, y, pz);
        m.rotation.y = -ang;
        group.add(m);
        const rr = new THREE.Mesh(rgeo, rruMat);
        rr.position.set(px * 0.86, y - 0.7, pz * 0.86);
        rr.rotation.y = -ang;
        group.add(rr);
        panels.push({ pos: m.position.clone(), rru: rr.position.clone(), ang });
      }
    });
    const dish = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.32, 0.22, 0.12, 24)), panelMat);
    dish.rotation.z = Math.PI / 2;
    dish.position.set(t.halfAt(t.decks[0]) + 0.3, t.decks[0] + 0.7, 0.2);
    group.add(dish);
    strut(group, [0, t.top, 0], [0, t.top + 1.1, 0], 0.02, steel);
    return panels;
  }

  function buildings(group, seed, count, spread, minR) {
    const r = rand(seed);
    const winTex = canvasTex(64, 128, (g) => {
      g.fillStyle = "#1b1f24"; g.fillRect(0, 0, 64, 128);
      for (let y = 4; y < 128; y += 10) for (let x = 4; x < 64; x += 10) {
        g.fillStyle = r() > 0.55 ? `rgba(255,${190 + Math.floor(r() * 50)},120,${0.55 + r() * 0.4})` : "#262b31";
        g.fillRect(x, y, 6, 6);
      }
    });
    winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
    const mat = keep(new THREE.MeshStandardMaterial({ color: 0x4a525b, roughness: 0.8, map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.55 }));
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2, d = minR + r() * spread;
      const h = 2 + r() * 7, w = 2 + r() * 3;
      group.add(box(w, h, w, mat, Math.cos(a) * d, h / 2, Math.sin(a) * d));
    }
  }

  function palms(group, seed, count, spread, minR, base, tall) {
    const r = rand(seed);
    const trunk = keep(new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 }));
    const leaf = keep(new THREE.MeshStandardMaterial({ color: 0x2f5a32, roughness: 0.8, side: THREE.DoubleSide }));
    const leafGeo = keep(new THREE.ConeGeometry(0.16, 1.6, 4));
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2, d = minR + r() * spread, h = (tall ? 3.2 : 2.2) + r() * 1.4;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      strut(group, [x, base, z], [x + (r() - 0.5) * 0.5, base + h, z], 0.07, trunk);
      for (let k = 0; k < 7; k++) {
        const l = new THREE.Mesh(leafGeo, leaf);
        const la = (k / 7) * Math.PI * 2;
        l.position.set(x + Math.cos(la) * 0.6, base + h, z + Math.sin(la) * 0.6);
        l.rotation.set(Math.sin(la) * 1.25, 0, -Math.cos(la) * 1.25);
        group.add(l);
      }
    }
  }

  function mound(group, color, x, z, rx, ry, rz) {
    const m = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 40, 20)), keep(new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: false })));
    m.scale.set(rx, ry, rz);
    m.position.set(x, 0, z);
    group.add(m);
    return m;
  }

  function buildSite(site) {
    const look = LOOKS[site.variant];
    const g = new THREE.Group();
    const samples = [];
    const groundMat = keep(new THREE.MeshStandardMaterial({ color: look.ground, roughness: 1 }));
    const ground = new THREE.Mesh(keep(new THREE.CircleGeometry(140, 64)), groundMat);
    ground.rotation.x = -Math.PI / 2;
    g.add(ground);
    let base = 0, t;

    if (site.variant === "rooftop") {
      base = 5;
      const bmat = keep(new THREE.MeshStandardMaterial({ color: 0x3d434a, roughness: 0.85 }));
      g.add(box(8, 5, 8, bmat, 0, 2.5, 0));
      g.add(box(8.3, 0.3, 8.3, keep(new THREE.MeshStandardMaterial({ color: 0x2c3136, roughness: 0.9 })), 0, 5.1, 0));
      buildings(g, 7, 34, 30, 9);
      t = buildLattice(g, base + 0.2, 7, 0.75, 0.32, samples);
    } else if (site.variant === "harbour") {
      const sea = new THREE.Mesh(keep(new THREE.PlaneGeometry(200, 120)), keep(new THREE.MeshStandardMaterial({ color: 0x1c4057, roughness: 0.15, metalness: 0.55 })));
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.03, -66);
      g.add(sea);
      g.add(box(1.4, 0.3, 14, keep(new THREE.MeshStandardMaterial({ color: 0x6c6358 })), 6, 0.15, -12));
      palms(g, 3, 16, 18, 6, 0, true);
      t = buildLattice(g, 0, 10, 1.3, 0.42, samples);
    } else if (site.variant === "hill") {
      base = 2.4;
      mound(g, 0x324a2e, 0, 0, 11, 2.45, 11);
      [[-26, -30, 18, 8], [30, -36, 22, 11], [-40, 10, 16, 7], [34, 22, 18, 9], [0, -60, 30, 14]].forEach(([x, z, rr, h]) => mound(g, 0x2c4430, x, z, rr, h, rr));
      const lake = new THREE.Mesh(keep(new THREE.CircleGeometry(7, 40)), keep(new THREE.MeshStandardMaterial({ color: 0x2a5268, roughness: 0.1, metalness: 0.5 })));
      lake.rotation.x = -Math.PI / 2; lake.scale.set(1.6, 1, 1); lake.position.set(-18, 0.04, 14);
      g.add(lake);
      palms(g, 11, 10, 14, 12, 0, false);
      t = buildLattice(g, base, 9.4, 1.2, 0.4, samples);
    } else if (site.variant === "plain") {
      palms(g, 5, 46, 40, 7, 0, true);
      t = buildLattice(g, 0, 10.5, 1.35, 0.42, samples);
    } else {
      base = 1.6;
      mound(g, 0x3a4a33, 0, 0, 26, 1.65, 9);
      [[-30, -36, 26, 12], [26, -44, 30, 15], [0, -70, 40, 20]].forEach(([x, z, rr, h]) => mound(g, 0x2f3d2e, x, z, rr, h, rr));
      t = buildGuyed(g, base, 12, samples);
    }

    g.add(box(1.1, 0.7, 0.7, keep(new THREE.MeshStandardMaterial({ color: 0xd8dcdf, roughness: 0.6 })), 2.4, base + 0.35, 1.6));
    const panels = addAntennas(g, t);

    // pilot on the ground
    const pilotY = site.variant === "rooftop" ? 5.2 : site.variant === "hill" ? 1.9 : site.variant === "guyed" ? 1.4 : 0;
    const pilotMat = keep(new THREE.MeshStandardMaterial({ color: 0xff6a3d, roughness: 0.6 }));
    const pilot = new THREE.Group();
    pilot.add(box(0.28, 0.7, 0.2, pilotMat, 0, 0.35, 0));
    const head = new THREE.Mesh(keep(new THREE.SphereGeometry(0.13, 12, 8)), keep(new THREE.MeshStandardMaterial({ color: 0xf2f2f2 })));
    head.position.y = 0.85; pilot.add(head);
    pilot.position.set(site.variant === "rooftop" ? 3.2 : 5.5, pilotY, site.variant === "rooftop" ? 3.2 : 4.5);
    g.add(pilot);

    // beacon
    const beacon = glowSprite(0xff2a1a, 1.4);
    beacon.position.set(0, t.top + 1.15, 0);
    g.add(beacon);

    // thermal hotspots on two RRUs
    const hot = [panels[1].rru, panels[4].rru].map((p, i) => {
      const s = glowSprite(i === 0 ? 0xffd23a : 0xff7a1a, i === 0 ? 1.5 : 1.0);
      s.position.copy(p);
      g.add(s);
      return s;
    });

    // lidar cloud
    samples.sort((a, b) => a.y - b.y);
    const cloudGeo = keep(new THREE.BufferGeometry().setFromPoints(samples.map((p) => p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.05, 0, (Math.random() - 0.5) * 0.05)))));
    const cloud = new THREE.Points(cloudGeo, keep(new THREE.PointsMaterial({ color: 0x22d8ff, size: 0.15, transparent: true, opacity: 0.95, depthWrite: false })));
    g.add(cloud);

    // hazard pins
    const hz = [
      { p: new THREE.Vector3(0.1, t.decks[0] + 0.5, t.halfAt(t.decks[0]) + 0.1), text: "Nest on ladder cage" },
      { p: new THREE.Vector3(-0.1, base + 1.6, t.halfAt(base + 1.6) + 0.05), text: "Bent rung" },
    ].map(({ p, text }) => {
      const grp = new THREE.Group();
      const pin = glowSprite(0xff3b2f, 0.9); pin.position.copy(p);
      const lb = label(text, "#ff3b2f"); lb.position.copy(p).add(new THREE.Vector3(1.8, 0.4, 0.6));
      grp.add(pin, lb);
      g.add(grp);
      return grp;
    });

    // azimuth rays
    const az = new THREE.Group();
    panels.forEach((p, i) => {
      if (i % 2) return;
      const drift = i === 2 ? 0.2 : 0;
      const a = p.ang + drift;
      const geo = keep(new THREE.BufferGeometry().setFromPoints([p.pos, new THREE.Vector3(p.pos.x + Math.cos(a) * 5, p.pos.y - 0.25, p.pos.z + Math.sin(a) * 5)]));
      az.add(new THREE.Line(geo, keep(new THREE.LineBasicMaterial({ color: drift ? 0xff4a3a : 0x6cf2b0, transparent: true, opacity: 0.9 }))));
      if (drift) {
        const lb = label("Sector 2 · 2.1° off plan", "#ff4a3a");
        lb.position.set(p.pos.x + Math.cos(a) * 4, p.pos.y + 0.5, p.pos.z + Math.sin(a) * 4);
        az.add(lb);
      }
    });
    g.add(az);

    // AI boxes
    const ai = new THREE.Group();
    [
      [new THREE.Vector3(t.halfAt(t.decks[0]), t.decks[0], 0.3), 0.7, "Missing bolt · 0.94", "#5ff2ff"],
      [new THREE.Vector3(-t.halfAt(base + 2.6), base + 2.6, -t.halfAt(base + 2.6)), 0.9, "Corrosion +18% · 0.88", "#ffb02e"],
      [panels[2].pos.clone(), 1.0, "Tilt drift · 0.81", "#ff4a3a"],
    ].forEach(([p, s, text, col]) => {
      const e = new THREE.LineSegments(keep(new THREE.EdgesGeometry(keep(new THREE.BoxGeometry(s, s, s)))), keep(new THREE.LineBasicMaterial({ color: col })));
      e.position.copy(p);
      const lb = label(text, col);
      lb.position.copy(p).add(new THREE.Vector3(0, s * 0.5 + 0.45, 0));
      ai.add(e, lb);
    });
    g.add(ai);

    // approved flight volume
    const fence = new THREE.Group();
    const fgeo = keep(new THREE.CylinderGeometry(9, 9, t.top - base + 4, 48, 1, true));
    fence.add(new THREE.Mesh(fgeo, keep(new THREE.MeshBasicMaterial({ color: 0x6cf2b0, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }))));
    fence.add(new THREE.LineSegments(keep(new THREE.EdgesGeometry(fgeo, 1)), keep(new THREE.LineBasicMaterial({ color: 0x6cf2b0, transparent: true, opacity: 0.5 }))));
    const rings = new THREE.Group();
    for (let i = 0; i <= 4; i++) {
      const rg = new THREE.Mesh(keep(new THREE.RingGeometry(8.95, 9.05, 96)), keep(new THREE.MeshBasicMaterial({ color: 0x6cf2b0, transparent: true, opacity: 0.35, side: THREE.DoubleSide })));
      rg.rotation.x = -Math.PI / 2; rg.position.y = -(t.top - base + 4) / 2 + (i * (t.top - base + 4)) / 4;
      rings.add(rg);
    }
    fence.add(rings);
    fence.position.y = base + (t.top - base + 4) / 2;
    const fl = label("CAASL approved volume · MOD cleared", "#6cf2b0");
    fl.position.set(0, (t.top - base + 4) / 2 + 0.8, 0);
    fence.add(fl);
    g.add(fence);

    // planned orbit ring
    const orbitPts = [];
    for (let i = 0; i <= 96; i++) orbitPts.push(new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2), 0, Math.sin((i / 96) * Math.PI * 2)));
    const plan = new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(orbitPts)), keep(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 })));
    g.add(plan);

    // lidar sweep ring
    const sweep = new THREE.Mesh(keep(new THREE.RingGeometry(1, 1.08, 64)), keep(new THREE.MeshBasicMaterial({ color: 0x5ff2ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })));
    sweep.rotation.x = -Math.PI / 2;
    g.add(sweep);

    return { g, look, base, t, panels, beacon, hot, cloud, cloudN: samples.length, hz, az, ai, fence, plan, sweep, groundMat, GROUND: new THREE.Color(look.ground) };
  }

  /* ---------- drone ---------- */
  const drone = new THREE.Group();
  const bodyMat = keep(new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 0.35, roughness: 0.3 }));
  const darkMat = keep(new THREE.MeshStandardMaterial({ color: 0x1b1f24, metalness: 0.5, roughness: 0.4 }));
  const rotorMat = keep(new THREE.MeshBasicMaterial({ color: 0xcfd6dc, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  drone.add(box(0.36, 0.12, 0.56, bodyMat, 0, 0, 0));
  drone.add(box(0.3, 0.06, 0.3, darkMat, 0, 0.08, 0.05));
  const rotors = [];
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz], i) => {
    const arm = box(0.62, 0.035, 0.05, darkMat, sx * 0.22, 0.02, sz * 0.22);
    arm.rotation.y = sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4;
    drone.add(arm);
    drone.add(box(0.07, 0.08, 0.07, darkMat, sx * 0.42, 0.06, sz * 0.42));
    const disc = new THREE.Mesh(keep(new THREE.CircleGeometry(0.24, 24)), rotorMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(sx * 0.42, 0.11, sz * 0.42);
    drone.add(disc);
    rotors.push(disc);
    const led = glowSprite(sz < 0 ? (sx > 0 ? 0x3dff7a : 0xff3030) : 0xffffff, 0.32);
    led.position.set(sx * 0.42, 0.0, sz * 0.42);
    led.userData.blink = sz > 0;
    drone.add(led);
  });
  const gimbal = new THREE.Mesh(keep(new THREE.SphereGeometry(0.07, 12, 8)), darkMat);
  gimbal.position.set(0, -0.11, -0.24);
  drone.add(gimbal);
  drone.scale.setScalar(1.35);
  scene.add(drone);
  const strobes = drone.children.filter((c) => c.userData && c.userData.blink);

  // camera frustum beam
  const beamMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const cone = new THREE.Mesh(keep(new THREE.ConeGeometry(0.9, 3.2, 4, 1, true)), beamMat);
  cone.rotation.x = -Math.PI / 2; cone.rotation.y = Math.PI / 4;
  cone.position.z = 1.6;
  const beam = new THREE.Group();
  beam.add(cone);
  scene.add(beam);

  // trail
  const TRAIL = 120;
  const trailPos = new Float32Array(TRAIL * 3);
  const trailGeo = keep(new THREE.BufferGeometry());
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  const trailMat = keep(new THREE.LineBasicMaterial({ color: 0xff6a3d, transparent: true, opacity: 0.75 }));
  const trail = new THREE.Line(trailGeo, trailMat);
  trail.frustumCulled = false;
  scene.add(trail);
  let trailInit = false;

  // rain
  const RAIN = 1400;
  const rainPos = new Float32Array(RAIN * 6);
  for (let i = 0; i < RAIN; i++) {
    const x = (Math.random() - 0.5) * 50, y = Math.random() * 26, z = (Math.random() - 0.5) * 50;
    rainPos.set([x, y, z, x - 0.12, y - 0.55, z], i * 6);
  }
  const rainGeo = keep(new THREE.BufferGeometry());
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, keep(new THREE.LineBasicMaterial({ color: 0xbfd2e2, transparent: true, opacity: 0.0 })));
  rain.frustumCulled = false;
  scene.add(rain);

  function setSite(site) {
    if (siteGroup) {
      scene.remove(siteGroup);
      trash.splice(rig.trashFrom).forEach((x) => x.dispose && x.dispose());
    }
    const trashFrom = trash.length;
    rig = buildSite(site);
    rig.trashFrom = trashFrom;
    rig.site = site;
    siteGroup = rig.g;
    scene.add(siteGroup);
    rig.skyTex = skyTex(rig.look.sky);
    scene.background = rig.skyTex;
    scene.fog.color.setHex(rig.look.fog);
    rig.FOG = new THREE.Color(rig.look.fog);
    sun.color.setHex(rig.look.sun);
    trailInit = false;
  }

  /* ---------- flight plan per job ---------- */
  function plan(focus, t) {
    const T = rig.t, b = rig.base, mid = (b + T.top) / 2;
    switch (focus) {
      case "visual": return { y: mid + Math.sin(t * 0.5) * (T.top - b) * 0.32, r: 3.4, spd: 0.34 };
      case "thermal": return { y: T.crown - 0.6, r: 3.6, spd: 0.3 };
      case "twin": return { y: b + 1 + (((t * 0.09) % 1) * (T.top - b)), r: 4.6, spd: 0.5 };
      case "hazard": return { y: b + 2.4 + Math.sin(t * 0.4) * 1.2, r: 3.0, spd: 0.28 };
      case "antenna": return { y: T.crown + 0.4, r: 2.9, spd: 0.32 };
      case "storm": return { y: mid + 1.5 + Math.sin(t * 0.7) * 0.6, r: 5.4, spd: 0.45 };
      case "ai": return { y: mid, r: 4.2, spd: 0.38 };
      case "rules": return { y: mid + 2, r: 7.2, spd: 0.26 };
      default: return { y: mid + Math.sin(t * 0.3) * 2.5, r: 4.2, spd: 0.4 };
    }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w < 2 || h < 2) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 52 : 38;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  let visible = true;
  const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; });
  io.observe(canvas);

  const state = { y: 6, r: 4, ang: 0, m: { thermal: 0, twin: 0, hazard: 0, antenna: 0, storm: 0, ai: 0, rules: 0, orbit: 0, visual: 0 } };
  const look = new THREE.Vector3(), want = new THREE.Vector3(), ahead = new THREE.Vector3(), tmp = new THREE.Color();
  let last = performance.now(), tAcc = 0, lastReport = 0, frames = 8, flash = 0, frame = 0;

  function loop() {
    frame = requestAnimationFrame(loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible || !rig) return;
    const reduce = api.reduce;
    tAcc += dt * (reduce ? 0.35 : 1);
    const t = tAcc;
    const focus = api.focus;
    const mode = api.cameraMode;
    const T = rig.t, b = rig.base;

    for (const k in state.m) state.m[k] += ((focus === k ? 1 : 0) - state.m[k]) * Math.min(1, dt * 3);
    const M = state.m;

    const p = plan(focus, t);
    state.y += (p.y - state.y) * Math.min(1, dt * 1.6);
    state.r += (p.r - state.r) * Math.min(1, dt * 1.2);
    state.ang += dt * p.spd * (reduce ? 0.4 : 1);
    const a = state.ang;
    drone.position.set(Math.cos(a) * state.r, state.y + Math.sin(t * 2.1) * 0.05, Math.sin(a) * state.r);
    ahead.set(Math.cos(a + 0.3) * state.r, state.y, Math.sin(a + 0.3) * state.r);
    drone.lookAt(ahead);
    drone.rotateZ(-0.12 - M.storm * Math.sin(t * 3) * 0.12);
    rotors.forEach((r, i) => (r.rotation.z = t * (40 + i)));
    strobes.forEach((s) => (s.material.opacity = (t * 1.3) % 1 < 0.08 ? 1 : 0.15));

    // camera beam aims at the mast
    const aim = focus === "antenna" || focus === "thermal" ? T.crown : focus === "hazard" ? state.y - 0.4 : state.y - 0.2;
    look.set(0, aim, 0);
    beam.position.copy(drone.position);
    beam.lookAt(look);
    const beamOn = Math.max(M.visual, M.thermal, M.antenna, M.ai, M.hazard);
    beam.visible = beamOn > 0.02;
    beamMat.color.setHex(focus === "thermal" ? 0xff8a2a : focus === "ai" ? 0x5ff2ff : 0xffffff);
    beamMat.opacity = beamOn * (0.1 + Math.sin(t * 6) * 0.03);

    // trail
    if (!trailInit) { for (let i = 0; i < TRAIL; i++) trailPos.set([drone.position.x, drone.position.y, drone.position.z], i * 3); trailInit = true; }
    trailPos.copyWithin(3, 0, (TRAIL - 1) * 3);
    trailPos.set([drone.position.x, drone.position.y, drone.position.z], 0);
    trailGeo.attributes.position.needsUpdate = true;
    trailMat.color.setHex(focus === "thermal" ? 0xffd23a : 0xff6a3d);

    // planned ring follows the drone's height
    rig.plan.position.y = state.y;
    rig.plan.scale.set(state.r, 1, state.r);
    rig.plan.material.opacity = 0.12 + M.orbit * 0.3;

    // beacon
    rig.beacon.material.opacity = (t % 1.6) < 0.7 ? 1 : 0.12;

    // thermal look
    const th = M.thermal;
    steel.color.lerpColors(STEEL, STEEL_HOT, th);
    steel.transparent = brace.transparent = M.twin > 0.02;
    steel.opacity = brace.opacity = 1 - M.twin * 0.7;
    brace.color.lerpColors(STEEL, STEEL_HOT, th);
    panelMat.color.lerpColors(PANEL, PANEL_HOT, th);
    rruMat.emissive.setRGB(th * 0.9, th * 0.32, 0);
    const tw = M.twin;
    rig.groundMat.color.lerpColors(rig.GROUND, tmp.setHex(0x120a30), th).lerp(tmp.setHex(0x06161f), tw);
    scene.background = th > 0.5 ? THERMAL_SKY : tw > 0.5 ? SCAN_SKY : rig.skyTex;
    rig.hot.forEach((s, i) => { s.material.opacity = th * (0.75 + Math.sin(t * 4 + i) * 0.25); s.visible = th > 0.02; });

    // fog: storm and thermal
    tmp.copy(rig.FOG).lerp(new THREE.Color(0x3a4450), M.storm).lerp(new THREE.Color(0x0c0826), th).lerp(new THREE.Color(0x041219), M.twin);
    scene.fog.color.copy(tmp);
    scene.fog.near = 42 - M.storm * 26 - (rig.site.variant === "guyed" ? 8 : 0);
    scene.fog.far = 130 - M.storm * 70 - (rig.site.variant === "guyed" ? 20 : 0);

    // lidar
    rig.cloud.visible = M.twin > 0.02;
    rig.cloud.material.opacity = M.twin;
    const prog = ((t * 0.09) % 1);
    rig.cloud.geometry.setDrawRange(0, Math.floor(rig.cloudN * Math.min(1, prog * 1.05 + 0.02)));
    rig.sweep.visible = M.twin > 0.02;
    rig.sweep.position.y = b + prog * (T.top - b);
    rig.sweep.scale.setScalar(T.halfAt(Math.min(T.top - 0.01, rig.sweep.position.y)) * 1.9 + 0.5);
    rig.sweep.material.opacity = M.twin * 0.8;

    // overlays
    rig.hz.forEach((g) => { g.visible = M.hazard > 0.05; g.children.forEach((c) => (c.material.opacity = M.hazard * (c.isSprite && c.scale.x < 1.2 ? 0.7 + Math.sin(t * 5) * 0.3 : 1))); });
    rig.az.visible = M.antenna > 0.05;
    rig.az.children.forEach((c) => (c.material.opacity = M.antenna));
    rig.ai.visible = M.ai > 0.05;
    rig.ai.children.forEach((c, i) => (c.material.opacity = M.ai * (c.isSprite ? 1 : 0.6 + Math.sin(t * 3 + i) * 0.4)));
    rig.fence.visible = M.rules > 0.03;
    rig.fence.children.forEach((c) => c.material && (c.material.opacity = c.material.userData.o0 === undefined ? (c.material.userData.o0 = c.material.opacity) * M.rules : c.material.userData.o0 * M.rules));

    // storm
    rain.visible = M.storm > 0.03;
    rain.material.opacity = M.storm * 0.55;
    if (rain.visible) {
      for (let i = 0; i < RAIN; i++) {
        const o = i * 6;
        let y = rainPos[o + 1] - dt * 22;
        let x = rainPos[o] - dt * 4;
        if (y < 0) { y += 26; x = (Math.random() - 0.5) * 50; }
        rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 3] = x - 0.12; rainPos[o + 4] = y - 0.55;
      }
      rainGeo.attributes.position.needsUpdate = true;
      if (!reduce && Math.random() < dt * 0.12 * M.storm) flash = 1;
    }
    flash *= 0.86;
    hemi.intensity = 0.8 - M.storm * 0.35 - th * 0.45 - M.twin * 0.5 + flash * 2.5;
    sun.intensity = 1.7 - M.storm * 1.1 - th * 1.4;
    rig.g.rotation.z = M.storm * Math.sin(t * 1.4) * 0.004;

    // camera
    const mid = (b + T.top) / 2;
    if (mode === "crown") want.set(4.2, T.top + 3.4, 5.6);
    else if (mode === "bay") want.set(-6.5, mid + 0.5, 5.2);
    else if (mode === "chase") want.set(drone.position.x * 1.7, drone.position.y + 1.4, drone.position.z * 1.7);
    else if (reduce) want.set(15, mid + 4, 15);
    else want.set(Math.cos(t * 0.06 + 0.8) * 17, mid + 4.5 + M.rules * 4, Math.sin(t * 0.06 + 0.8) * 17);
    camera.position.lerp(want, Math.min(1, dt * (mode === "chase" ? 4 : 1.6)));
    const ly = mode === "crown" ? T.crown : mode === "chase" ? drone.position.y - 0.3 : mid;
    look.set(0, ly, 0);
    camera.lookAt(look);

    if (now - lastReport > 250) {
      lastReport = now;
      const ground0 = rig.site.variant === "rooftop" ? 0 : b;
      const scale = rig.site.heightM / (T.top - ground0);
      const flat = Math.hypot(drone.position.x, drone.position.z);
      if (focus !== "rules") frames += beamOn > 0.5 ? 2 : 1;
      api.onTelemetry({
        altM: (drone.position.y - ground0) * scale,
        rangeM: (flat - T.halfAt(Math.min(T.top - 0.01, Math.max(b, drone.position.y)))) * scale,
        heading: ((Math.atan2(drone.position.x, drone.position.z) * 180) / Math.PI + 360) % 360,
        gimbal: (Math.atan2(aim - drone.position.y, flat) * 180) / Math.PI,
        battery: Math.max(38, 97 - t * 0.18),
        photos: frames,
        wind: (M.storm * 9 + 3.2 + Math.sin(t * 0.7) * 0.8 + M.storm * Math.sin(t * 2.3) * 2.5),
      });
    }
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(loop);

  return {
    setSite,
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      trash.forEach((x) => x.dispose && x.dispose());
      renderer.dispose();
    },
  };
}
