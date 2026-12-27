import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const $ = (id) => document.getElementById(id);
const pi = Math.PI,
  tau = 2 * pi,
  sin = Math.sin,
  cos = Math.cos,
  rad = pi / 180;
const palette = [
  {
    name: 'Изумруд',
    felt: '#116452',
    wall: '#103737',
    light: 0xffd0bb,
    sky: ['#07132b', '#324982', '#f59583'],
    trim: '#69cdad',
    curtain: '#154541',
  },
  {
    name: 'Сапфир',
    felt: '#184779',
    wall: '#152945',
    light: 0xffebcd,
    sky: ['#0d1246', '#5b55aa', '#fe789d'],
    trim: '#7ec7ff',
    curtain: '#1c315d',
  },
  {
    name: 'Бордо',
    felt: '#872637',
    wall: '#401c29',
    light: 0xffc076,
    sky: ['#34224b', '#e46759', '#ffd083'],
    trim: '#ffb573',
    curtain: '#632138',
  },
];
const cocoa = 0x31171a,
  brass = 0xc58b46,
  ivory = 0xffeed4,
  ink = 0x171421;
let scene,
  camera,
  renderer,
  room,
  tableTop,
  interior,
  actors = [],
  markers = [],
  things,
  packets = [],
  positions3 = [],
  reserves = [],
  stackLayer,
  floats = [],
  mood = 0,
  quality = 1,
  sceneCount = 0;
let yaw = 0,
  pitch = 0,
  turnTo = 0,
  tiltTo = 0,
  playing = false,
  frame = 0,
  lastDraw = 0,
  dirty = true,
  still = false,
  grab = null,
  lookScale = 1,
  staging = false;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function add(p, obj, x = 0, y = 0, z = 0) {
  p.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
function group(p, x, y, z) {
  return add(p, new THREE.Group(), x, y, z);
}
const matCache = new Map(),
  geos = new Map();
function mat(c, kind = 'soft') {
  if (c?.isMaterial) return c;
  const id = c + '-' + kind;
  if (matCache.has(id)) return matCache.get(id);
  let m =
    kind === 'flat'
      ? new THREE.MeshBasicMaterial({ color: c })
      : new THREE.MeshPhongMaterial({
          color: c,
          shininess: kind === 'metal' ? 45 : kind === 'silk' ? 28 : 9,
          specular: kind === 'metal' ? 0xffdf99 : kind === 'silk' ? 0x615254 : 0x171314,
        });
  m.userData.kind = kind;
  matCache.set(id, m);
  return m;
}
const flat = (c) => mat(c, 'flat'),
  metal = (c) => mat(c, 'metal'),
  silk = (c) => mat(c, 'silk');
function shape(p, geo, c, x, y, z) {
  return add(p, new THREE.Mesh(geo, mat(c)), x, y, z);
}
function geometry(id, fn) {
  if (!geos.has(id)) geos.set(id, fn());
  return geos.get(id);
}
function box(p, c, x, y, z, w, h, d, r = 0) {
  const g = r
    ? geometry([w, h, d, r].join(), () => new RoundedBoxGeometry(w, h, d, 2, r))
    : geometry('cube', () => new THREE.BoxGeometry(1, 1, 1));
  const q = shape(p, g, c, x, y, z);
  if (!r) q.scale.set(w, h, d);
  return q;
}
function ball(p, c, x, y, z, w, h = w, d = w, seg = 20) {
  const o = shape(
    p,
    geometry('s' + seg, () => new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7))),
    c,
    x,
    y,
    z,
  );
  o.scale.set(w, h, d);
  return o;
}
function cyl(p, c, x, y, z, r, h, b = r, steps = 32) {
  const frac = b / r,
    g = geometry('c' + frac + 'x' + steps, () => new THREE.CylinderGeometry(1, frac, 1, steps));
  const o = shape(p, g, c, x, y, z);
  o.scale.set(r, h, r);
  return o;
}
function hoop(p, c, x, y, z, r, t = 0.01, horiz = false, arc = tau) {
  const o = shape(
    p,
    geometry(
      ['t', r, t, arc].join(),
      () => new THREE.TorusGeometry(r, t, 8, Math.max(14, Math.round((48 * arc) / tau)), arc),
    ),
    c,
    x,
    y,
    z,
  );
  if (horiz) o.rotation.x = pi / 2;
  return o;
}
function line3(p, c, points, t = 0.014, closed = false, steps = 15) {
  const path = new THREE.CatmullRomCurve3(
    points.map((x) => V(...x)),
    closed,
  );
  return shape(p, new THREE.TubeGeometry(path, steps, t, 7, closed), c, 0, 0, 0);
}
function texture(w, h, draw) {
  const a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  draw(a.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(a);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 4;
  return tx;
}
function plane(p, tx, x, y, z, w, h, opacity = 1, lit = false) {
  const params = { map: tx, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide };
  const o = shape(
    p,
    geometry('plane', () => new THREE.PlaneGeometry(1, 1)),
    lit ? new THREE.MeshLambertMaterial(params) : new THREE.MeshBasicMaterial(params),
    x,
    y,
    z,
  );
  o.scale.set(w, h, 1);
  return o;
}
function radial(c) {
  return texture(128, 128, (g) => {
    const a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let [n, o] of [
      [0, 1],
      [0.22, 0.72],
      [0.58, 0.22],
      [1, 0],
    ])
      a.addColorStop(n, 'rgba(' + c + ',' + o + ')');
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
  });
}
const darkSpot = radial('0,5,10'),
  warm = radial('255,170,54');
function shadow(p, x, y, z, w, h, o = 0.68) {
  const q = plane(p, darkSpot, x, y, z, w, h, o);
  q.rotation.x = -pi / 2;
  q.renderOrder = 1;
  return q;
}
function glow(p, x, y, z, w, h, o = 0.38) {
  let q = plane(p, warm, x, y, z, w, h, o);
  q.material.blending = THREE.AdditiveBlending;
  return q;
}
const mergedMat = {};
function bake(p) {
  // Batch opaque shapes by finish while retaining their vertex colours.
  const sets = {};
  p.updateWorldMatrix(true, true);
  const inv = p.matrixWorld.clone().invert();
  p.traverse((o) => {
    if (!o.isMesh || !o.material.userData.kind || o.material.vertexColors) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    g.deleteAttribute('uv');
    const attr = new Float32Array(g.attributes.position.count * 3),
      color = o.material.color;
    for (let i = 0; i < attr.length; i += 3) color.toArray(attr, i);
    g.setAttribute('color', new THREE.BufferAttribute(attr, 3));
    const k = o.material.userData.kind;
    (sets[k] ??= []).push([o, g]);
  });
  for (const [k, list] of Object.entries(sets)) {
    if (!mergedMat[k]) {
      const m = mat(0xffffff, k).clone();
      m.vertexColors = true;
      if (k !== 'flat')
        m.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
 outgoingLight=outgoingLight*(1.+grain*.07)+rim*(vec3(.11,.092,.063)*(.48+.52*normal.y)+.07*diffuseColor.rgb);
 #include <opaque_fragment>`,
          );
        };
      mergedMat[k] = m;
    }
    const geo = mergeGeometries(list.map((o) => o[1]));
    geo.userData.baked = true;
    list.forEach(([o, g]) => {
      o.removeFromParent();
      g.dispose();
    });
    shape(p, geo, mergedMat[k], 0, 0, 0);
  }
}
function discard(obj) {
  obj.removeFromParent();
  obj.traverse((o) => {
    if (o.geometry?.userData.baked) o.geometry.dispose();
    if (o.material?.isMeshStandardMaterial && !o.material.map) o.material.dispose();
    if (o.material?.map && !o.material.userData.shared) {
      if (o.material.map.userData.single) o.material.map.dispose();
      o.material.dispose();
    }
  });
}
function gradient(g, h, a) {
  const l = g.createLinearGradient(0, 0, 0, h);
  a.forEach((v, i) => l.addColorStop(i / (a.length - 1), v));
  return l;
}
function emblem(g, x, y, size, color) {
  g.save();
  g.translate(x, y);
  g.scale(size / 100, size / 100);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, -50);
  g.bezierCurveTo(-8, -34, -43, -15, -43, 7);
  g.bezierCurveTo(-43, 30, -19, 39, -5, 21);
  g.quadraticCurveTo(-6, 38, -20, 47);
  g.lineTo(20, 47);
  g.quadraticCurveTo(6, 38, 5, 21);
  g.bezierCurveTo(19, 39, 43, 30, 43, 7);
  g.bezierCurveTo(43, -15, 8, -34, 0, -50);
  g.fill();
  g.restore();
}
const logoTex = texture(1024, 420, (g, w, h) => {
  g.translate(w / 2, 0);
  g.textAlign = 'center';
  g.fillStyle = '#ffda8b';
  g.shadowColor = '#ffad30';
  g.shadowBlur = 22;
  emblem(g, 0, 98, 150, '#ffe5a0');
  g.strokeStyle = '#ffd38b';
  g.lineWidth = 5;
  for (let d of [-1, 1])
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(95 * d, 78 + 23 * i);
      g.lineTo((245 - 44 * i) * d, 78 + 23 * i);
      g.stroke();
    }
  g.font = 'bold 126px Georgia,serif';
  g.fillText('R I V E R', 0, 296);
  g.font = '600 55px Arial';
  g.fillText('C  L  U  B', 0, 383);
});
function skyline(pal) {
  return texture(2048, 1024, (g, w, h) => {
    g.fillStyle = gradient(g, 790, pal.sky);
    g.fillRect(0, 0, w, h);
    let seed = 384;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 330; i++) {
      g.fillStyle = 'rgba(240,250,255,' + rng() + ')';
      g.fillRect(rng() * w, rng() * 620, 1.8, 1.8);
    }
    g.fillStyle = '#fff5cf';
    g.shadowColor = '#ffefb5';
    g.shadowBlur = 85;
    g.beginPath();
    g.arc(1510, 415, 64, 0, tau);
    g.fill();
    g.shadowBlur = 0;
    for (let j = 0; j < 3; j++) {
      let x = -30;
      while (x < w) {
        const W = 33 + rng() * 82,
          Y = 650 + j * 115 - rng() * 230;
        const c = ['#474c78', '#252e56', '#141d37'][j];
        g.fillStyle = c;
        g.fillRect(x, Y, W, h - Y);
        if (rng() < 0.5) {
          g.fillRect(x + W * 0.15, Y - 30, W * 0.7, 31);
          g.fillRect(x + W * 0.45, Y - 83, 3, 69);
          g.fillStyle = '#ffb995';
          g.fillRect(x + W * 0.45, Y - 86, 4, 4);
        }
        for (let v = Y + 11; v < h; v += 17)
          for (let u = x + 6; u < x + W - 8; u += 13)
            if (rng() > 0.57) {
              g.fillStyle = ['#ffe2a1', '#9cccf3', '#e89160', '#8397cb'][~~(rng() * 4)];
              g.globalAlpha = 0.35 + rng() * 0.65;
              g.fillRect(u, v, 6, 8);
            }
        g.globalAlpha = 1;
        x += W + 3;
      }
    }
  });
}
function lamp(p, x, y, z, r) {
  const l = group(p, x, y, z);
  cyl(l, brass, 0, 1.7, 0, 0.027, 2.8);
  cyl(l, metal(brass), 0, 0.41, 0, 0.1, 0.24, 0.14);
  const sh = shape(
    l,
    geometry('dome', () => new THREE.SphereGeometry(1, 42, 18, 0, tau, 0, pi / 2)),
    silk(0x174139),
    0,
    0.035,
    0,
  );
  sh.scale.set(r, r * 0.57, r);
  for (let i = 0; i < 24; i++) {
    let a = (tau * i) / 24;
    line3(
      l,
      metal(0x93723c),
      Array.from({ length: 6 }, (_, j) => [
        sin(a) * cos(j * 0.24) * r,
        0.035 + r * 0.57 * sin(j * 0.24),
        cos(a) * cos(j * 0.24) * r,
      ]),
      0.009,
      false,
      8,
    );
  }
  cyl(l, metal(0xe4ad61), 0, 0.03, 0, r * 1.01, 0.066);
  cyl(l, flat(0xffcd74), 0, -0.01, 0, r * 0.98, 0.045);
  ball(l, flat(0xffedb2), 0, -0.09, 0, r * 0.79, r * 0.2, r * 0.79);
  hoop(l, metal(brass), 0, 0.23, 0, r * 0.85, 0.019, true);
  glow(l, 0, -0.16, r * 0.68, 3.8 * r, 2.5 * r, 0.46);
}
function plant(p, x, z) {
  let b = group(p, x, -1.7, z);
  shadow(b, 0, 0.025, 0, 2.6, 2.26, 0.9);
  cyl(b, metal(0xb17037), 0, 0.6, 0, 0.48, 1.2, 0.34);
  hoop(b, metal(brass), 0, 1.18, 0, 0.48, 0.036, true);
  for (let i = 0; i < 21; i++) {
    const a = i * 2.39,
      L = 1 + (i % 6) * 0.17,
      stem = group(b, 0, 1, 0);
    stem.rotation.y = a;
    const tip = 1.6 + cos(a * 5) * 0.8;
    line3(
      stem,
      0x275437,
      [
        [0, 0, 0],
        [0.09, tip * 0.4, 0],
        [0.48, tip * 0.73, 0],
      ],
      0.02,
    );
    let leaf = ball(
      stem,
      [0x235837, 0x44935f, 0x277057][i % 3],
      0.53,
      tip * 0.81,
      0,
      0.235,
      L * 0.64,
      0.075,
      10,
    );
    leaf.rotation.z = -0.42 - 0.4 * sin(a);
  }
}
function architecture() {
  const p = group(room),
    pal = palette[mood];
  interior = p;
  const bg = skyline(pal);
  bg.userData.single = true;
  const wall = pal.wall;
  box(p, 0x281a1c, 0, -1.82, 0, 26, 0.17, 26);
  for (let i = -16; i <= 16; i++) {
    const floor = box(
      p,
      [0x342123, 0x382527, 0x3e2723, 0x352125, 0x2d1f24][Math.abs(i) % 5],
      0,
      -1.728,
      i * 0.57,
      21,
      0.012,
      0.563,
    );
  }
  for (let r of [5.26, 5.34, 5.45]) hoop(p, metal(0x986633), 0, -1.714, 0, r, 0.014, true);
  box(p, 0x211c24, 0, 6.1, 0, 26, 0.27, 26);
  function wallPart(q, bar = false) {
    box(q, cocoa, 0, -0.71, 0, 21, 2.4, 0.4);
    for (let j = -49; j <= 49; j++) {
      const x = j * 0.195;
      box(q, [0x412328, 0x522825, 0x3c2226, 0x351e21][Math.abs(j) % 4], x, -0.55, 0.237, 0.172, 1.69, 0.13);
    }
    for (let h of [0.48, 0.27, -1.39, 5.1, 5.24]) box(q, metal(brass), 0, h, 0.28, 21, 0.06, 0.12);
    box(q, wall, 0, 5.63, 0, 21, 1, 0.4);
    const win = plane(q, bg, 0, 2.3, -0.25, 20, 7.65);
    win.material.transparent = false;
    win.material.depthWrite = true;
    for (let i = -9; i <= 9; i += 1.5) {
      box(q, 0x211723, i, 2.76, 0.11, 0.095, 4.6, 0.24);
      box(q, metal(0xb98850), i + 0.046, 2.76, 0.25, 0.016, 4.6, 0.04);
    }
    for (let y of [1.01, 3.98, 4.08]) box(q, 0x37242a, 0, y, 0.1, 20, 0.055, 0.18);
    for (let i of [-9, -3, 3, 9]) {
      for (let d of [-1, 1])
        for (let j = 0; j < 5; j++) {
          const c = cyl(
            q,
            silk(pal.curtain),
            i + d * (0.18 + j * 0.105),
            2.72,
            0.41 + 0.07 * (j % 2),
            0.156,
            4.81,
            0.12,
            12,
          );
          c.rotation.z = -d * (0.03 + j * 0.023);
        }
      box(q, 0x311c20, i, 2.78, 0.65, 0.38, 4.7, 0.28, 0.05);
      for (let d of [-1, 1]) box(q, metal(brass), i + d * 0.19, 2.78, 0.82, 0.035, 4.7, 0.05);
      box(q, metal(brass), i, 2.1, 0.89, 0.24, 1.34, 0.21, 0.04);
      cyl(q, flat(0xffdf95), i, 2.44, 1, 0.118, 1.13);
      for (let h of [1.85, 3.02]) cyl(q, metal(brass), i, h, 1, 0.17, 0.1);
      glow(q, i, 2.38, 1.13, 2.5, 3.6, 0.56);
    }
    const main = group(q, 0, 0, 0.45);
    box(main, wall, 0, 2.69, 0.06, 5.1, 5.4, 0.39);
    for (let d of [-1, 1])
      for (let j = 0; j < 4; j++)
        box(main, metal(brass), d * (2.37 - j * 0.11), 2.7, 0.32, 0.034, 4.95, 0.05);
    for (let j = 0; j < 3; j++) box(main, metal(brass), 0, 4.92 - j * 0.11, 0.32, 4.77, 0.035, 0.03);
    if (!bar) {
      for (let i = 0; i < 3; i++) {
        let f = hoop(main, metal(brass), 0, 2.14, 0.323, 1.87 - 0.13 * i, 0.018, false, pi);
        f.scale.y = 1.28;
        for (let d of [-1, 1]) box(main, metal(brass), d * (1.87 - 0.13 * i), 1.07, 0.323, 0.032, 2.15, 0.03);
      }
      plane(main, logoTex, 0, 3.18, 0.37, 4.5, 1.84);
      glow(main, 0, 2.95, 0.38, 5, 5, 0.1);
    } else {
      for (let j = 0; j < 3; j++) {
        const y = 0.53 + j * 1.11;
        box(main, cocoa, 0, y, 0.57, 4.09, 0.12, 0.8);
        box(main, flat(0xffbb60), 0, y + 0.07, 0.75, 4.05, 0.037, 0.04);
        for (let i = 0; i < 12; i++) {
          const x = -1.85 + i * 0.335,
            h = 0.36 + 0.14 * sin(i * 7.1 + j),
            c = silk([0x784023, 0x256050, 0x3e3337, 0x277278][(i + j) % 4]);
          cyl(main, c, x, y + 0.09 + h / 2, 0.61, 0.103, h, 0.114, 12);
          cyl(main, c, x, y + 0.17 + h, 0.61, 0.054, 0.21, 0.063, 12);
          cyl(main, ivory, x, y + 0.24, 0.61, 0.117, 0.138, 0.117, 12);
          cyl(main, brass, x, y + 0.3 + h, 0.61, 0.06, 0.08, 0.06, 10);
        }
        glow(main, 0, y + 0.22, 0.95, 5, 0.81, 0.29);
      }
      box(main, 0x532c24, 0, -0.63, 1.14, 6, 2.2, 1.1);
      for (let j = -16; j <= 16; j++) box(main, 0x311e20, j * 0.18, -0.63, 1.711, 0.04, 2.21, 0.06);
      for (let y of [-1.57, -1.28, 0.25, 0.33]) box(main, metal(brass), 0, y, 1.751, 5.97, 0.046, 0.09);
      for (let j = -1; j <= 1; j++) {
        const st = group(main, j * 1.94, -1.72, 2.57);
        cyl(st, metal(0x53392c), 0, 0.072, 0, 0.32, 0.115, 0.47);
        cyl(st, metal(0xb68b53), 0, 0.706, 0, 0.068, 1.38);
        hoop(st, metal(brass), 0, 0.5, 0, 0.338, 0.031, true);
        for (let d of [-1, 1]) box(st, metal(brass), 0, 0.5, d * 0.17, 0.026, 0.035, 0.32);
        cyl(st, metal(brass), 0, 1.31, 0, 0.48, 0.12, 0.43);
        ball(st, silk(0x642839), 0, 1.413, 0, 0.505, 0.15, 0.505, 28);
        shadow(st, 0, 0.019, 0, 1.5, 1.5, 0.87);
      }
      box(main, silk(0x2d1b20), 0, 0.53, 1.14, 6.54, 0.18, 1.64, 0.07);
    }
  }
  wallPart(group(p, 0, 0, -8.6));
  const rear = group(p, 0, 0, 8.6);
  rear.rotation.y = pi;
  wallPart(rear);
  for (const side of [-1, 1]) lamp(p, side * 3.4, 3.04, 3.93, 0.75);
  for (let d of [-1, 1]) {
    const side = group(p, d * 9.5, 0, 0.5);
    side.rotation.y = (-d * pi) / 2;
    wallPart(side, true);
    plant(p, d * 6.8, -6.2);
    plant(p, d * 7.5, 3.65);
    for (let j = 0; j < 3; j++) box(p, metal(brass), d * (2.6 + 0.12 * j), 5.87, 0, 0.055, 0.13, 20);
    lamp(p, d * 3.4, 3.04, -3.93, 0.75);
    lamp(p, d * 5.96, 2.95, 1.2, 0.76);
  }
  bake(p);
}
function ringPos(deg, extra = 0) {
  const a = rad * deg;
  return [(4.18 + extra) * sin(a), -(2.79 + extra) * cos(a)];
}
// The player leans further over the long ends of the oval. Keep their
// pockets, chip stacks and gestures in reach and above the private panel.
function heroReach() {
  return 1.38 + 0.45 * (rail - 2.79);
}
function populate(n, ids = opponents(n), places = chairs(n), field = n) {
  for (const a of actors) discard(a.a);
  actors = [];
  sceneCount = n;
  sceneChair = places[0];
  const angles = places.map((i) => layout(field)[i]);
  createDealer(0, field);
  const [hx, hz] = ringPos(angles[0]);
  sight = Math.atan2(hx, hz);
  rail = Math.hypot(hx, hz);
  const [x, z] = viewPoint(0, heroReach());
  positions3 = [{ x, z, deg: angles[0], ry: sight + pi }];
  for (let i = 1; i < angles.length; i++) {
    const deg = angles[i];
    const actor = avatar(ids[i - 1], i, deg, field);
    actor.chair = places[i];
    const point = actor.base.localToWorld(V(0, 0, 1.53));
    positions3.push({ x: point.x, z: point.z, deg, ry: actor.a.rotation.y });
    actors.push(actor);
  }
  reserves = chipPlaces(positions3);
  dirty = true;
}
function makeTable() {
  if (tableTop) discard(tableTop);
  const p = (tableTop = group(room)),
    pal = palette[mood];
  const felt = texture(2048, 1280, (g, w, h) => {
    g.fillStyle = pal.felt;
    g.fillRect(0, 0, w, h);
    const a = g.createRadialGradient(0, 0, 20, 0, 0, 990);
    a.addColorStop(0, '#7fffd31a');
    a.addColorStop(0.71, '#20122720');
    a.addColorStop(0.92, '#010c1c57');
    a.addColorStop(1, '#000414ed');
    g.save();
    g.translate(w / 2, h / 2);
    g.scale(1, 0.625);
    g.fillStyle = a;
    g.fillRect(-1024, -1024, 2048, 2048);
    g.restore();
    const data = g.getImageData(0, 0, w, h);
    for (let i = 0; i < data.data.length; i += 4) {
      const d = (Math.random() - 0.5) * 18;
      for (let j = 0; j < 3; j++) data.data[i + j] += d;
    }
    g.putImageData(data, 0, 0);
    g.translate(w / 2, h / 2);
    for (let [r, t] of [
      [0.72, 2],
      [0.731, 1],
      [0.964, 4],
    ]) {
      g.strokeStyle = '#ffdc8d85';
      g.lineWidth = t;
      g.beginPath();
      g.ellipse(0, 0, (w * r) / 2, (h * r) / 2, 0, 0, tau);
      g.stroke();
    }
  });
  felt.userData.single = true;
  const top = plane(p, felt, 0, 0.001, 0, 7.88, 4.84, 1, true);
  top.rotation.x = -pi / 2;
  top.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
   float nap=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
   float feltNoise=fract(sin(dot(floor(vMapUv*vec2(4900.,3000.)),vec2(12.9898,78.233)))*43758.5453)-.5;
   outgoingLight=outgoingLight*(1.+feltNoise*.14)+(.068*nap)*sqrt(diffuseColor.rgb);
   #include <opaque_fragment>`,
    );
    installBombShader(shader);
  };
  top.receiveShadow = true;
  top.material.transparent = false;
  top.material.depthWrite = true;
  top.geometry = geometry('felt', () => new THREE.CircleGeometry(0.5, 128));
  function ellipse(r, z, h, y, c) {
    const o = cyl(p, c, 0, y, 0, r, h, r, 112);
    o.scale.z = z;
    return o;
  }
  ellipse(4.14, 2.63, 0.37, -0.24, 0x391c20);
  ellipse(4.15, 2.64, 0.037, -0.13, metal(brass));
  ellipse(4.13, 2.62, 0.028, -0.37, metal(brass));
  function rim(rx, rz, y, t, c) {
    const pts = Array.from({ length: 96 }, (_, i) => [rx * sin((tau * i) / 96), y, rz * cos((tau * i) / 96)]);
    return line3(p, c, pts, t, true, 144);
  }
  const leather = new THREE.MeshStandardMaterial({ color: 0x33191a, roughness: 0.48, metalness: 0.065 });
  leather.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
    #include <roughnessmap_fragment>
    float pore=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    roughnessFactor+=.18*pore;
    diffuseColor.rgb*=1.+pore*.24;
   `,
    );
  };
  rim(3.895, 2.403, 0.026, 0.197, leather);
  for (let j = 0; j < 288; j++) {
    const a = (j * tau) / 288;
    const knot = box(p, 0xbd8656, 3.8 * sin(a), 0.201, 2.31 * cos(a), 0.043, 0.006, 0.007);
    knot.rotation.y = Math.atan2(2.31 * sin(a), 3.8 * cos(a));
  }
  rim(3.704, 2.208, 0.058, 0.021, metal(0xffcb76));
  rim(3.732, 2.228, 0.115, 0.008, metal(0xb79254));
  rim(3.86, 2.37, 0.223, 0.009, metal(0xae7342));
  for (let k = 0; k < 48; k++) {
    const a = (k * tau) / 48;
    let q = box(p, metal(0xf2bc70), 3.97 * sin(a), 0.207, 2.48 * cos(a), 0.039, 0.014, 0.039);
    q.rotation.y = pi / 4 - a;
  }
  bake(p);
}
const chipColors = [0xebbb6c, 0xc83536, 0x326dd9, 0x1eac82, 0x403551];
const stacksCache = new Map();
function chipStack(p, x, z, count, k, y = 0.01) {
  const key = count + '#' + k;
  if (!stacksCache.has(key)) {
    const q = new THREE.Group(),
      color = chipColors[k];
    for (let i = 0; i < count; i++) {
      let H = i * 0.033 + 0.016;
      cyl(q, color, 0, H, 0, 0.105, 0.032, 0.105, 22);
      for (let j = 0; j < 6; j++) {
        const a = (j * tau) / 6 + i * 0.24;
        box(q, 0xffefd7, 0.085 * sin(a), H, 0.085 * cos(a), 0.035, 0.0325, 0.042).rotation.y = a;
      }
      if (i === count - 1) {
        cyl(q, ivory, 0, H + 0.017, 0, 0.069, 0.004, 0.069, 24);
        cyl(q, color, 0, H + 0.02, 0, 0.058, 0.005, 0.058, 24);
        hoop(q, ivory, 0, H + 0.024, 0, 0.04, 0.003, true);
      }
    }
    bake(q);
    q.traverse((o) => {
      if (o.geometry) o.geometry.userData.baked = false;
    });
    stacksCache.set(key, q);
  }
  add(p, stacksCache.get(key).clone(), x, y, z);
  shadow(p, x, y - 0.003, z, 0.47, 0.44);
}
const textures = new Map();
function paper(c) {
  if (textures.has(c)) return textures.get(c);
  const tx = texture(256, 364, (g, w, h) => {
    g.beginPath();
    g.roundRect(2, 2, w - 4, h - 4, 17);
    g.clip();
    g.fillStyle = '#fffcf2';
    g.fillRect(0, 0, w, h);
    if (!c) {
      g.fillStyle = '#263d71';
      g.fillRect(9, 9, w - 18, h - 18);
      g.strokeStyle = '#99add6';
      g.lineWidth = 2;
      for (let i = -400; i < 680; i += 21)
        for (let d of [-1, 1]) {
          g.beginPath();
          g.moveTo(12, i);
          g.lineTo(244, i + d * 232);
          g.stroke();
        }
      g.strokeStyle = '#e2b569';
      g.lineWidth = 6;
      g.strokeRect(17, 17, w - 34, h - 34);
      g.fillStyle = '#263d71';
      g.beginPath();
      g.arc(128, 182, 76, 0, tau);
      g.fill();
      g.stroke();
      emblem(g, 128, 182, 105, '#ffd991');
    } else {
      g.textAlign = 'center';
      g.fillStyle = 'hd'.includes(c[1]) ? '#cf2042' : '#141926';
      g.font = '900 146px Arial';
      g.fillText(c[0] === 'T' ? '10' : c[0], 128, 149);
      g.font = '165px Georgia';
      g.fillText({ s: '♠', c: '♣', h: '♥', d: '♦' }[c[1]], 128, 316);
    }
  });
  const m = new THREE.MeshBasicMaterial({ map: tx, alphaTest: 0.5 });
  m.userData.shared = true;
  textures.set(c, m);
  return m;
}
// A close rectangular contact shadow keeps a resting card flush with the felt.
const cardShadow = texture(192, 256, (g, w, h) => {
  g.fillStyle = '#04110f';
  g.shadowColor = '#00100f';
  g.shadowBlur = 7;
  g.beginPath();
  g.roundRect(16, 14, w - 32, h - 28, 10);
  g.fill();
});
function orientShadow(shade, base, width) {
  shade.position.set(base.position.x + 0.005, 0.004, base.position.z + 0.012);
  shade.rotation.set(-pi / 2, base.rotation.y, 0, 'YXZ');
  shade.scale.set(1.2 * width, 1.598 * width, 1);
}
function dealMesh(p, x, z, y, w, c, angle, slot, folded = false) {
  const base = group(p, x, y, z),
    one = group(base);
  base.rotation.order = 'YXZ';
  base.rotation.y = angle;
  base.scale.setScalar(w);
  const geom = geometry('paper', () => new THREE.PlaneGeometry(1, 1));
  function side(code, reverse) {
    let finish = paper(code);
    if (folded) {
      if (!textures.has('fold')) {
        const muted = finish.clone();
        muted.color.set(0xa6adc2);
        textures.set('fold', muted);
      }
      finish = textures.get('fold');
    }
    const s = shape(one, geom, finish, 0, reverse ? -0.003 : 0.003, 0);
    s.rotation.x = -pi / 2;
    s.scale.set(1, 1.422, 1);
    if (reverse) s.rotation.y = pi;
  }
  side(null, false);
  if (c) side(c, true);
  const shade = plane(p, cardShadow, x, 0.004, z, 1, 1, 0.61);
  orientShadow(shade, base, w);
  if (!slot) {
    one.rotation.z = c ? pi : 0;
    return;
  }
  const packet = { base, one, shade, x, z, y, angle, c, ...slot };
  packets.push(packet);
  if (slot.target === 'muck') updateMuck(packet, 0);
  if (!slot.from) base.visible = shade.visible = false;
}

// Keep the club crest in the lobby and print five thin, rounded guides
// in the player's table axes for the entire hand, including preflop.
const crestPrint = texture(900, 340, (g, w, h) => {
  g.translate(w / 2, h / 2);
  g.textAlign = 'center';
  g.fillStyle = '#ffedb129';
  g.font = 'bold 80px Georgia,serif';
  g.fillText('R I V E R   C L U B', 0, 41);
  emblem(g, 0, -94, 115, '#ffe7a24f');
  for (let d of [-1, 1])
    for (let i = 0; i < 3; i++) {
      g.fillRect(d * 95, -113 + i * 18, d * (164 - 36 * i), 3);
    }
  for (let i = -5; i <= 5; i++) {
    g.save();
    g.translate(i * 43, 118);
    g.rotate(pi / 4);
    g.fillRect(-6, -6, 12, 12);
    g.restore();
  }
});
const guidePrint = texture(256, 350, (g, w, h) => {
  g.beginPath();
  g.roundRect(6, 6, w - 12, h - 12, 22);
  g.fillStyle = '#061d2026';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#ffeca7c9';
  g.stroke();
  emblem(g, w / 2, h / 2, 80, '#fce09c61');
});
function feltPrint(p, playingHand) {
  const local = group(p);
  local.rotation.y = sight;
  if (!playingHand) {
    plane(local, crestPrint, 0, 0.002, 0, 3.46, 1.3).rotation.x = -pi / 2;
    return;
  }
  for (const x of boardSlots) {
    const guide = plane(local, guidePrint, x, 0.002, 0, cardWidth + 0.055, cardHeight + 0.057);
    guide.rotation.x = -pi / 2;
  }
}
function drawMuck(p, h, timeline) {
  const { x, z } = house.muck;
  for (const [order, i] of muckOrder(h).entries()) {
    for (let j = 0; j < 2; j++) {
      const d = discardAt(order, j);
      const slot =
        timeline?.foldSeat === i
          ? {
              target: 'muck',
              from: true,
              index: i,
              j,
              start: pocketAt(positions3[i], i, j),
            }
          : null;
      dealMesh(p, x + d.offsetX, z + d.offsetZ, d.y, cardWidth, null, d.angle, slot, true);
    }
  }
}
function updateMuck(f, ms) {
  const {
    point: [x, z],
    angle,
  } = f.start;
  const seat = positions3[f.index];
  const [gatherX, gatherZ] = seatPoint(
    seat,
    (f.j * 2 - 1) * (f.index ? 0.037 : -0.037) + (f.index ? 0 : 0.175),
    f.index ? 0.297 : 0.39,
  );
  // Fingers pinch the pair and send it forward. A small delayed release
  // on the top card makes the two backs fan apart before coming to rest.
  const gather = ease((ms - 48 - f.j * 16) / 282);
  const u = clamp((ms - 309 - f.j * 36) / 665, 0, 1);
  const glide = 1 - (1 - u) ** 1.62,
    arc = sin(pi * glide);
  const beginX = x + (gatherX - x) * gather,
    beginZ = z + (gatherZ - z) * gather;
  const dx = f.x - beginX,
    dz = f.z - beginZ;
  const depth = clamp(Math.hypot(dx, dz) * 0.088, 0.08, 0.32);
  f.base.position.set(
    beginX + dx * glide + 0.082 * arc * dz,
    (0.012 + f.j * 0.006) * (1 - glide) + f.y * glide + depth * arc,
    beginZ + dz * glide - 0.082 * arc * dx,
  );
  const startAngle = angle + (seat.ry - (f.index ? 0 : pi) - angle) * gather * 0.7;
  const delta = f.angle - startAngle;
  f.base.rotation.y = startAngle + Math.atan2(sin(delta), cos(delta)) * glide + (f.j ? 0.42 : 0.23) * arc;
  f.base.rotation.x = 0.114 * arc;
  orientShadow(f.shade, f.base, cardWidth);
  f.shade.material.opacity = 0.61 - 0.44 * arc;
}

function drawStacks(h, paid = false) {
  if (stackLayer) discard(stackLayer);
  stackLayer = group(room);
  for (const [i, columns] of reserves.entries()) {
    const chips = h ? h.players[i].chips - (paid ? 0 : h.paid[i]) : 48 + ((i * 19) % 54);
    const heights = chipColumns(chips, h?.bb ?? 1);
    for (const [j, height] of heights.entries()) {
      chipStack(stackLayer, ...columns[j], height, (i + 1 + j) % 5);
    }
  }
}

function drawPieces(h = null, timeline = null) {
  if (things) discard(things);
  things = group(room);
  packets = [];
  dirty = true;
  const p = things;
  drawStacks(h);
  feltPrint(p, !!h);
  startBomb(h, timeline);
  const showdown = h?.done && live(h).length > 1;
  for (let i = h ? 0 : 1; i < positions3.length; i++) {
    const seat = positions3[i],
      { x, z, ry } = seat,
      s = h?.players[i];
    // The local player peeks via the private panel. The physical cards
    // stay face down, just like every opponent's, until a showdown.
    const open = showdown && !s.fold;
    if (!s?.fold)
      for (let j = 0; j < 2; j++) {
        const slot = timeline?.holes?.[i]?.[j];
        const { point, angle } = pocketAt(seat, i, j);
        const reveal = open ? pocketAt(seat, i, j, true) : null;
        dealMesh(
          p,
          ...(open && !slot ? reveal.point : point),
          0.012 + j * 0.006,
          cardWidth,
          open ? s.cards[j] : null,
          open && !slot ? reveal.angle : angle,
          slot && { ...slot, reveal },
        );
      }
    if (!i) continue;
    const b = group(p, x, 0, z);
    b.rotation.y = ry;
    shadow(b, 0, 0.005, -0.45, 1.82, 0.81, 0.42);
    for (let d of [-1, 1]) {
      const actor = actors[i - 1],
        loc = actor.base.localToWorld(V(d * 0.345, 0, 1.29));
      shadow(p, loc.x, 0.005, loc.z, 0.68, 0.67, 0.78);
    }
  }
  if (h) {
    drawMuck(p, h, timeline);
    for (let j = 0; j < h.burned.length; j++) {
      const { x, z } = house.burn;
      dealMesh(
        p,
        x - 0.012 * j,
        z + 0.026 * j,
        0.013 + 0.006 * j,
        cardWidth,
        null,
        0.22 - 0.17 * j,
        timeline?.burns[j],
      );
    }
    const d = positions3[h.btn];
    const [mx, mz] = seatPoint(d, h.btn ? -0.43 : 0.71, 0);
    const mark = group(p, mx, 0.036, mz);
    cyl(mark, ivory, 0, 0, 0, 0.124, 0.05);
    hoop(mark, brass, 0, 0.03, 0, 0.107, 0.008, true);
    const dt = texture(96, 96, (g) => {
      g.fillStyle = '#211816';
      g.font = '900 78px Arial';
      g.fillText('D', 21, 77);
    });
    dt.userData.single = true;
    mark.rotation.y = sight;
    plane(mark, dt, 0, 0.031, 0, 0.205, 0.205).rotation.x = -pi / 2;
    for (const [j, c] of h.board.entries()) {
      dealMesh(p, ...viewPoint(boardSlots[j], 0), 0.009, cardWidth, c, sight, timeline?.board[j]);
    }
    animateBets(h, timeline);
  } else {
    if (chipLayer) discard(chipLayer);
    chipLayer = null;
    chipMoves = [];
    if (glove) glove.visible = false;
    gesture = null;
  }
}
function updateFlight(ms) {
  const { origin: src, pack } = house;
  for (const f of packets) {
    if (f.target === 'muck') {
      updateMuck(f, ms);
      continue;
    }
    const t = ms - f.delay;
    if (t < -110 && !f.from) continue;
    f.base.visible = f.shade.visible = true;
    const lift = ease((t + 110) / 110);
    const u = f.from ? 1 : clamp(t / f.duration, 0, 1);
    const v = 1 - (1 - u) ** 1.56;
    const board = f.target === 'board';
    const a = f.c ? ease((ms - f.flip) / (board ? 410 : 490)) : 0;
    const spread = board ? ease((ms - f.flip - 186) / 619) : v;
    const arc = sin(pi * v);
    const turn = sin(pi * a);
    const destX = board ? (-0.28 + 0.076 * Math.min(2, f.index)) * (1 - spread) + f.x * spread : f.x;
    const destZ = board ? -1.05 * (1 - spread) + f.z * spread : f.z;
    const destY = board ? (0.029 + 0.012 * f.index) * (1 - spread) + f.y * spread : f.y;
    const dx = destX - src.x,
      dz = destZ - src.z;
    const pos = f.base.position;
    if (t < 0 && !f.from) {
      pos.lerpVectors(pack, src, lift);
      pos.y += 0.05 * sin(pi * lift);
    } else {
      pos.set(
        src.x + dx * v + 0.032 * arc * dz,
        src.y + (destY - src.y) * v + 0.132 * arc + 0.203 * turn + 0.124 * sin(pi * spread),
        src.z + dz * v - 0.032 * arc * dx,
      );
    }
    f.base.rotation.y = f.angle * spread + (-0.13 + 0.36 * lift) * (1 - spread) - 0.38 * arc * Math.sign(dx);
    if (f.reveal) {
      pos.x += (f.reveal.point[0] - pos.x) * a;
      pos.z += (f.reveal.point[1] - pos.z) * a;
      f.base.rotation.y += (f.reveal.angle - f.base.rotation.y) * a;
    }
    f.base.rotation.x = 0.18 * arc;
    // A sliding card briefly runs under the fingertips before being
    // drawn back into its resting position. Do not replay at showdown.
    if (f.target === 'seat' && !f.from) {
      const pull = pulse(t - f.duration, -115, 0, 208);
      const seat = positions3[f.index];
      pos.x += sin(seat.ry) * 0.084 * pull;
      pos.z += cos(seat.ry) * 0.084 * pull;
      f.base.rotation.y += 0.067 * pull;
    }
    f.one.rotation.z = pi * a + 0.17 * arc * Math.sign(dx);
    orientShadow(f.shade, f.base, f.base.scale.x);
    f.shade.material.opacity = 0.61 * (1 - 0.76 * clamp(pos.y * 3, 0, 1));
  }
}
function project(x, y, z) {
  const v = V(x, y, z).project(camera);
  return {
    x: ((1 + v.x) * worldW) / 2,
    y: ((1 - v.y) * worldH) / 2,
    show: v.z < 1 && v.z > 0 && Math.abs(v.x) < 1.07,
  };
}
let worldW = 0,
  worldH = 0,
  webgl = true;
function resize() {
  const w = $('world');
  worldW = w.offsetWidth;
  worldH = w.offsetHeight;
  if (!worldW || !worldH || !webgl) return;
  camera.aspect = worldW / worldH;
  renderer.setSize(worldW, worldH, false);
  const width = (sceneCount >= 8 ? 1.275 : 1.17) - 0.21 * (rail - 2.79);
  camera.fov = Math.max(
    playing ? 47 : 35,
    Math.min(playing ? 79 : 68, (2 * Math.atan(width / camera.aspect)) / rad),
  );
  camera.updateProjectionMatrix();
  dirty = true;
}
function resetLook() {
  turnTo = tiltTo = 0;
  dirty = true;
}
function changeMood(id) {
  mood = id;
  if (!webgl) return;
  if (interior) discard(interior);
  architecture();
  makeTable();
  scene.getObjectByName('warmKey').color.set(palette[mood].light);
  scene.background = new THREE.Color(palette[mood].wall);
  dirty = true;
}
function initWorld() {
  const w = $('world');
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    webgl = false;
    document.body.classList.add('simple');
    return;
  }
  renderer.setPixelRatio(Math.min(1.65, devicePixelRatio) * quality);
  w.append(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(49, 1, 0.045, 70);
  room = group(scene);
  add(scene, new THREE.HemisphereLight(0xd4e7fc, 0xab8063, 1.09));
  const sun = add(scene, new THREE.DirectionalLight(0xffdebc, 1.74), -4, 7, 3);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.021;
  sun.shadow.bias = -0.00043;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, bottom: -4, top: 4, near: 0.2, far: 16 });
  sun.shadow.camera.updateProjectionMatrix();
  add(scene, new THREE.DirectionalLight(0x8acce9, 3.04), 3, 3, -4);
  const key = add(scene, new THREE.PointLight(0xffd0bb, 34, 10, 2), 0, 3.8, 0.8);
  key.name = 'warmKey';
  for (let d of [-1, 1]) add(scene, new THREE.PointLight(0xffa653, 31, 7, 2), d * 3.4, 2.95, -3.9);
  changeMood(0);
  populate(6);
  drawPieces();
  resize();
  new ResizeObserver(resize).observe(w);
  w.onpointerdown = (e) => {
    if (e.button) return;
    grab = [e.clientX, e.clientY, turnTo, tiltTo];
    w.setPointerCapture(e.pointerId);
    w.classList.add('looking');
  };
  w.onpointermove = (e) => {
    if (!grab) return;
    turnTo = clamp(grab[2] + (((e.clientX - grab[0]) * 2.4) / worldW) * lookScale, -pi / 2, pi / 2);
    tiltTo = clamp(grab[3] + (((e.clientY - grab[1]) * 1.5) / worldH) * lookScale, -0.35, 0.32);
    dirty = true;
  };
  w.onlostpointercapture = () => {
    grab = null;
    w.classList.remove('looking');
  };
  w.ondblclick = resetLook;
  requestAnimationFrame(loop);
}
function loop(t) {
  requestAnimationFrame(loop);
  if (document.hidden || !worldH) return;
  const moving = Math.abs(turnTo - yaw) + Math.abs(tiltTo - pitch) > 0.001;
  if (t - lastDraw < (!moving && !dirty && !motionPlan ? 50 : 16) && !dirty) return;
  const dt = Math.min(0.1, (t - lastDraw) / 1000);
  lastDraw = t;
  yaw += (turnTo - yaw) * (1 - Math.exp(-dt * 13));
  pitch += (tiltTo - pitch) * (1 - Math.exp(-dt * 13));
  const besideDealer = cos(sight) < -0.6;
  const dist = rail + (playing ? 1.24 : 1.91) - (besideDealer ? 0.34 : 0);
  const eyeY = (playing ? 2.47 : 1.94) + (playing ? 0.29 : 0.18) * (rail - 2.79);
  camera.position.set(dist * sin(sight), eyeY, dist * cos(sight));
  camera.rotation.order = 'YXZ';
  camera.rotation.set(
    -Math.atan2(eyeY, dist) + (playing ? 0.151 - 0.064 * (rail - 2.79) : 0.28) + pitch,
    sight + yaw,
    0,
  );
  camera.updateMatrixWorld();
  const time = t / 1000;
  const ms = motionPlan ? motionPosition(motionPlan, t) : 0;
  for (let actor of actors) {
    const ph = actor.phase,
      s = playing ? G?.h?.players[actor.idx] : null;
    const active = s && !G.h.done && G.h.actor === actor.idx;
    const look = playing && G.h.actor > 0 ? positions3[G.h.actor].x * 0.095 : 0;
    actor.head.rotation.y +=
      (sin(ph + time * 0.65) * 0.14 + 0.09 * sin(actor.deg * rad) + look - actor.head.rotation.y) * dt * 4;
    actor.head.rotation.x =
      0.085 +
      2.5 * receiveCards(actor, ms) +
      0.042 * sin(ph + time * 0.93) +
      (s?.fold ? 0.16 : 0) +
      (active ? 0.087 * sin(time * 3) : 0);
    actor.head.rotation.z = 0.038 * cos(ph + time * 0.79);
    actor.head.position.y = actor.baseY + 0.006 * sin(ph + time * 2.35) + (active ? 0.025 : 0);
    actor.pose.setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(actor.head.rotation));
    actor.signal.set(
      Math.max(0, 1 - Math.abs(((time + ph) % actor.blink) - 0.11) / 0.11),
      actor.head.position.y - actor.baseY,
      0.009 * cos(time + ph),
    );
  }
  updateDealer(t, ms, dt);
  updateBomb(ms);
  if (packets.length) updateFlight(ms);
  if (playing && motionPlan) {
    pickupCards(ms);
    updateChips(ms);
    updateCue(ms);
  }
  if (dirty || moving || frame % 20 === 0) {
    locateDealer();
    if (!playing) placeChairPins();
  }
  renderView();
  if (playing && (dirty || moving || frame % 20 === 0)) projectLabels();
  dirty = false;
  frame++;
}
let chipMoves = [],
  gesture = null,
  glove,
  chipLayer;
function seatStack(i, j = 0) {
  return reserves[i][j];
}
function spot(i) {
  const p = positions3[i];
  if (!i) return viewPoint(0.42, 1.06);
  return [p.x * 0.76, p.z * 0.76];
}
function addFlight(a, b, total, start, duration, color = 1) {
  const q = group(chipLayer);
  chipStack(q, 0, 0, clamp(Math.round((total / G.h.bb) * 0.4) + 1, 1, 7), color);
  chipMoves.push({ q, a, b, start, duration });
  q.position.set(a[0], 0, a[1]);
}
function animateBets(h, plan) {
  if (chipLayer) discard(chipLayer);
  chipLayer = group(room);
  chipMoves = [];
  gesture = null;
  if (!glove) makeGlove();
  glove.visible = false;
  const { actor, old, add: inc, collect, deal: dealing, settleAt } = plan;
  // Keep the main pot clear of the dealer's flip and spread motion.
  const side = sin(sight) > 0.17 ? -1 : 1;
  const center = (i) => viewPoint(side * 0.52 + ((i % 3) - 1) * 0.212, -0.966 + 0.164 * Math.floor(i / 3));
  if (typeof actor === 'number' && plan.foldSeat == null) {
    gesture = { i: actor, action: plan.action };
    if (inc > 0) addFlight(seatStack(actor), spot(actor), inc, 160, 505, actor % 4);
  }
  let total = 0;
  for (const p of h.players) {
    const i = p.i;
    let amount = old ? old[i] : 0;
    const init = h.events.find((e) => e.i === i);
    if (dealing && init && ['sb', 'bb', 'bomb'].includes(init.key)) {
      let to = h.bomb ? center(i) : spot(i);
      addFlight(seatStack(i), to, init.add, 80 + i * 60, 510, i % 4);
      continue;
    }
    if (amount > 0 && !plan.fast) addFlight(spot(i), spot(i), amount, 0, 1, 1);
    if (collect && (amount || (i === actor && inc)) && !plan.fast) {
      for (const f of chipMoves.filter((f) => f.b[0] === spot(i)[0] && f.b[1] === spot(i)[1])) {
        f.second = center(i);
        f.when = inc ? 735 : 220;
      }
    }
    if (!collect && plan.fast && p.round) addFlight(spot(i), spot(i), p.round, 0, 1);
    total += p.total - p.round;
  }
  if (h.done) {
    for (const p of h.players)
      if (h.paid[p.i]) {
        for (let j = 0; j < 3; j++) {
          const end = seatStack(p.i, j);
          addFlight(center(j + 3), end, Math.ceil(h.paid[p.i] / 3), settleAt + 80 * j, 610, (j + 1) % 4);
          chipMoves.at(-1).pay = true;
        }
      }
  }
  if (!dealing && total > 0 && (!collect || h.stage > 1 || h.done || plan.fast || h.bomb)) {
    for (let j = 0; j < 3; j++)
      addFlight(center(j + 3), center(j + 3), Math.max(h.bb, total / (j + 1)), 0, 1, j + 1);
  }
}
function updateChips(ms) {
  for (const f of chipMoves) {
    const u = clamp((ms - f.start) / f.duration, 0, 1);
    const a = f.second && ms >= f.when ? f.b : f.a,
      b = f.second && ms >= f.when ? f.second : f.b;
    const v = f.second && ms >= f.when ? clamp((ms - f.when) / 512, 0, 1) : u;
    const t = v * v * (3 - 2 * v);
    f.q.position.set(a[0] + (b[0] - a[0]) * t, 0.042 * sin(pi * v), a[1] + (b[1] - a[1]) * t);
    f.q.rotation.y = t * 0.66;
    f.q.visible = !f.pay || ms >= f.start;
    if (G.h.done && !f.pay && ms > motionPlan.settleAt)
      f.q.scale.setScalar(Math.max(0, 1 - (ms - motionPlan.settleAt) / 170));
  }
  if (gesture) {
    const t = clamp(ms / (motionPlan.add ? 870 : 500), 0, 1),
      v = sin(t * pi) ** 2;
    if (gesture.i === 0) {
      glove.visible = t > 0 && t < 1;
      const [x, z] = viewPoint(
        1.14 - 0.41 * v,
        rail - 0.03 - (rail - heroReach() + (motionPlan.add ? 0.05 : -0.25)) * v,
      );
      glove.position.set(x, 0.186 + 0.09 * sin(t * tau) + 0.138 * (1 - v), z);
      glove.rotation.set(-0.04 - 0.08 * v, sight + 0.64 + 0.05 * v, 0.11 * (1 - v), 'YXZ');
    }
    const who = actors[gesture.i - 1];
    if (who) {
      who.arm.position.z = (motionPlan.add ? 0.375 : 0.075) * v;
      who.arm.position.y = 0.065 * v + 0.026 * sin(t * tau) * v;
      who.arm.position.x = 0.055 * v;
      who.body.rotation.x = 0.038 * v;
    }
  }
}
