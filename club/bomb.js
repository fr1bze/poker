// The felt shares one uniform across theme changes. Reach is in table units,
// so the wave is circular even when the camera looks down the long rail.
const bombFelt = { value: new THREE.Vector3() };
function installBombShader(shader) {
  shader.uniforms.uBombFelt = bombFelt;
  shader.fragmentShader =
    'uniform vec3 uBombFelt;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    if (uBombFelt.x > 0.) {
      vec2 offsetBB = (vMapUv - .5) * vec2(7.88, 4.84);
      float radiusBB = length(offsetBB);
      float frontBB = radiusBB - uBombFelt.x;
      float warmBB = 1. - smoothstep(-.44, .12, frontBB);
      // Retain shadows, the weave and the gold pinstripes on all three felts.
      float valueBB = max(max(outgoingLight.r, outgoingLight.g),outgoingLight.b);
      float goldBB = smoothstep(.22,.40,min(diffuseColor.r,diffuseColor.g));
      vec3 copperBB = vec3(1.23,.46,.164) * valueBB + vec3(.022,.007,.002);
      outgoingLight = mix(outgoingLight, copperBB, warmBB * (.97 - .67*goldBB));
      if (uBombFelt.y > 0.) {
        float rimBB = exp(-frontBB*frontBB*67.) + .46*exp(-frontBB*frontBB*4.);
        outgoingLight += vec3(.79,.295,.042) * rimBB * uBombFelt.y;
      }
      outgoingLight += vec3(1.,.345,.063)*uBombFelt.z*exp(-radiusBB*radiusBB*1.72);
    }
    #include <opaque_fragment>`,
    );
}

// Keep the transient props separate from the hands, deck and chip layers.
// Reuse them between hands. Only the resources owned here are freed on exit.
let bombFx, bombRun;
function createBombFx() {
  const resources = [];
  const own = (o) => {
    resources.push(o);
    return o;
  };
  const root = new THREE.Group();
  const body = group(root);
  const gold = metal(0xf1ad48);
  const shell = own(
    new THREE.MeshPhongMaterial({
      color: 0x191724,
      specular: 0x998578,
      shininess: 39,
      emissive: 0xff4c09,
      emissiveIntensity: 0,
    }),
  );
  ball(body, shell, 0, 0, 0, 0.316, 0.316, 0.316, 48);
  const bezel = group(body);
  bezel.rotation.x = -0.46;
  cyl(bezel, metal(0x99520d), 0, 0, 0.289, 0.173, 0.055).rotation.x = pi / 2;
  hoop(bezel, gold, 0, 0, 0.111, 0.295, 0.009);
  hoop(bezel, gold, 0, 0, 0.278, 0.175, 0.016);
  hoop(bezel, metal(0x9a5d2e), 0, 0, 0.257, 0.201, 0.007);
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    ball(bezel, gold, 0.248 * cos(a), 0.248 * sin(a), 0.196, 0.012);
  }
  // An enamel chip on the casing carries the actual compulsory ante.
  const badges = {};
  for (const amount of [3, 4]) {
    const tx = own(
      texture(256, 256, (g, w, h) => {
        g.beginPath();
        g.arc(w / 2, h / 2, 126, 0, tau);
        g.fillStyle = '#ffdb91';
        g.fill();
        g.fillStyle = amount === 3 ? '#39212a' : '#7b1d1b';
        g.textAlign = 'center';
        g.font = 'bold 140px Georgia,serif';
        g.fillText(amount, 128, 149);
        g.font = 'bold 42px Arial,sans-serif';
        g.fillText('ББ', 128, 204);
        for (const x of [49, 207]) emblem(g, x, 110, 43, g.fillStyle);
      }),
    );
    const face = plane(bezel, tx, 0, 0, 0.319, 0.344, 0.344);
    own(face.material);
    badges[amount] = face;
  }
  const cap = group(body);
  cap.rotation.z = -0.37;
  cyl(cap, metal(0x763715), 0, 0.337, 0, 0.079, 0.095, 0.115);
  hoop(cap, gold, 0, 0.302, 0, 0.109, 0.013, true);
  hoop(cap, gold, 0, 0.38, 0, 0.082, 0.014, true);
  const cord = new THREE.CatmullRomCurve3([
    V(0, 0.381, 0),
    V(0.007, 0.495, 0),
    V(0.103, 0.563, 0.013),
    V(0.232, 0.529, 0.022),
    V(0.293, 0.445, 0.024),
  ]);
  const wick = own(new THREE.TubeGeometry(cord, 72, 0.019, 8, false));
  shape(cap, wick, 0xebaf68, 0, 0, 0);
  const tip = group(cap);
  ball(tip, flat(0xffefac), 0, 0, 0, 0.034);
  const shade = shadow(root, 0, 0.006, 0, 1.05, 0.96);
  own(shade.material);

  function sprite(parent, map, color, additive = true) {
    const material = own(
      new THREE.SpriteMaterial({
        map,
        color,
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      }),
    );
    return add(parent, new THREE.Sprite(material));
  }
  const flare = sprite(tip, warm, 0xffdb94);
  const light = sprite(root, warm, 0xffde99);
  const core = sprite(root, own(radial('255,246,199')), 0xffedc2);
  // One soft cloud texture, layered at different angles and depths.
  const mist = own(
    texture(128, 128, (g) => {
      for (let i = 0; i < 48; i++) {
        const r = 30 * Math.sqrt(i / 48),
          a = i * 2.39996;
        const x = 64 + r * cos(a),
          y = 64 + r * sin(a);
        const gradient = g.createRadialGradient(x, y, 0, x, y, 18 + 10 * sin(i * 7));
        gradient.addColorStop(0, 'rgba(255,255,255,.52)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gradient;
        g.fillRect(0, 0, 128, 128);
      }
    }),
  );
  const clouds = Array.from({ length: 9 }, () => sprite(root, mist, 0xffb354, false));
  // All the tumbling sparks and fuse embers share a single draw call.
  const sparks = own(
    new THREE.InstancedMesh(
      geometry('plane', () => new THREE.PlaneGeometry(1, 1)),
      own(
        new THREE.MeshBasicMaterial({
          map: own(radial('255,255,255')),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          forceSinglePass: true,
        }),
      ),
      112,
    ),
  );
  sparks.frustumCulled = false;
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(sparks);
  const seed = (i) => (Math.sin(i * 37.8 + 3.1) * 28581.3) % 1;
  const dust = Array.from({ length: 112 }, (_, i) => {
    const a = i * 2.39996,
      speed = 1.52 + 0.99 * seed(i);
    return {
      vx: cos(a) * speed,
      vz: sin(a) * speed,
      vy: 1.55 + 1.66 * seed(i + 132),
      delay: 0.06 * (1 + seed(i + 41)),
      life: 0.67 + 0.33 * seed(i + 240),
      color: new THREE.Color([0xff6920, 0xffac27, 0xffd469, 0xfff0ac][i % 4]),
    };
  });
  return {
    root,
    body,
    shell,
    badges,
    cord,
    wick,
    tip,
    flare,
    light,
    core,
    shade,
    clouds,
    sparks,
    dust,
    ember: new THREE.Object3D(),
    color: new THREE.Color(),
    point: new THREE.Vector3(),
    resources,
  };
}

function startBomb(h, timeline) {
  if (bombRun) finishBomb();
  const amount = h?.bomb;
  const active = amount === 3 || amount === 4;
  bombFelt.value.set(active ? 5 : 0, 0, 0);
  if (!h && bombFx) {
    for (const resource of bombFx.resources) resource.dispose();
    bombFx = null;
  }
  if (!active || !timeline?.deal || reduced) return;
  const fx = (bombFx ??= createBombFx());
  const end = Math.min(2600, (timeline.burns?.[0]?.delay ?? 2800) - 155);
  if (end < 400) return;
  bombRun = { timeline, end, amount, key: scene.getObjectByName('warmKey') };
  fx.badges[3].visible = amount === 3;
  fx.badges[4].visible = amount === 4;
  fx.root.rotation.y = sight;
  room.add(fx.root);
  updateBomb(0);
}
function finishBomb() {
  if (!bombRun) return;
  bombRun.key.color.set(palette[mood].light);
  bombFx.root.removeFromParent();
  bombFelt.value.set(5, 0, 0);
  bombRun = null;
  dirty = true;
}

function updateBomb(ms) {
  if (!bombRun) return;
  const { timeline, end, amount, key } = bombRun;
  if (ms >= end || motionPlan !== timeline) return finishBomb();
  const fx = bombFx;
  const t = (ms * 2600) / end,
    since = t - 1250,
    strong = amount === 4;
  const rise = ease(t / 360),
    charge = ease((t - 710) / 540);
  const flash = pulse(t, 1050, 1325, 1920);
  const burst = ease(since / 945);
  const radius = 0.64 * ease(t / 1100) + 4.04 * (1 - (1 - burst) ** 1.55);
  bombFelt.value.set(
    radius,
    0.13 * pulse(t, 0, 700, 1400) + 0.59 * pulse(t, 1140, 1440, 2180),
    charge * (1 - burst) * 0.21 + flash * (strong ? 0.99 : 0.74),
  );
  key.color.set(palette[mood].light).lerp(fx.color.set(0xff8529), flash * 0.38);

  fx.body.visible = since < 115;
  fx.body.position.y = 0.32 + 0.118 * sin(pi * rise) + 0.038 * charge;
  fx.body.scale.setScalar(
    Math.max(0.001, (rise + 0.14 * sin(pi * rise) + 0.1 * charge) * (1 - ease(since / 115))),
  );
  fx.body.rotation.z = -0.19 * (1 - rise) + 0.024 * sin(0.006 * t);
  fx.shell.emissiveIntensity = charge ** 3 * 0.49;
  fx.shade.material.opacity = 0.64 * rise * (1 - ease(since / 330));
  const unburnt = 1 - ease((t - 175) / 1090);
  fx.wick.setDrawRange(0, 48 * Math.ceil(unburnt * 72));
  fx.cord.getPointAt(unburnt, fx.tip.position);
  fx.flare.scale.setScalar(0.32 + 0.045 * sin(t * 0.022) + 0.17 * charge);
  fx.flare.material.opacity = 0.88;
  const bloom = ease((since + 145) / 680);
  for (const o of [fx.light, fx.core]) {
    const outer = o === fx.light;
    o.position.set(0, 0.339 + 0.26 * bloom, 0.024);
    o.scale.setScalar((outer ? 3.9 : 1.84) * (0.25 + 0.75 * bloom) * (strong ? 1.12 : 1));
    o.material.opacity = outer ? flash * 0.93 : pulse(t, 1160, 1340, 1650);
  }
  for (const [i, p] of fx.clouds.entries()) {
    const u = clamp((since - i * 17) / 1140, 0, 1);
    const a = i * 2.39996,
      reach = (0.28 + 0.075 * i) * (1 - (1 - u) ** 3);
    p.position.set(reach * cos(a), 0.28 + u * (1.12 - 0.094 * i), reach * sin(a));
    p.scale.setScalar(0.23 + 0.91 * Math.sqrt(u));
    p.material.rotation = a + 1.2 * u;
    p.material.color.set(0xffb042).lerp(fx.color.set(0x955952), ease(u * 2.1));
    p.material.opacity = 0.68 * pulse(u, 0, 0.18, 1);
  }
  updateBombSparks(fx, t, since, strong);
}

function updateBombSparks(fx, t, since, strong) {
  const { dust, sparks, ember, color, point } = fx;
  const fuse = since < 0;
  if (fuse) {
    fx.tip.updateWorldMatrix(true, false);
    fx.tip.getWorldPosition(point);
    fx.root.worldToLocal(point);
  }
  let n = 0;
  for (let i = 0; i < (fuse ? 14 : strong ? 112 : 87); i++) {
    const s = dust[i];
    const age = fuse ? ((t + i * 23) % 235) / 1000 : since / 1000 - s.delay;
    const life = fuse ? 0.235 : s.life;
    if (age < 0 || age > life) continue;
    const power = fuse ? 0.45 : strong ? 1.11 : 1;
    const velocity = age * power;
    const y = (fuse ? point.y : 0.35) + s.vy * velocity - 4.3 * age * age;
    if (y < 0.016) continue;
    ember.position.set((fuse ? point.x : 0) + s.vx * velocity, y, (fuse ? point.z : 0) + s.vz * velocity);
    const fade = (1 - ease(age / life)) * (fuse ? 0.68 * ease(t / 275) : 1);
    const dx = s.vx * power,
      dy = 0.89 * (s.vy * power - 8.6 * age) - 0.46 * s.vz * power;
    ember.rotation.set(-0.48, 0, Math.atan2(dy, dx));
    ember.scale.set((0.081 + 0.062 * Math.hypot(dx, dy)) * fade, 0.032 * fade, 1);
    ember.updateMatrix();
    sparks.setMatrixAt(n, ember.matrix);
    sparks.setColorAt(n++, color.copy(s.color).multiplyScalar(2.3 * fade));
  }
  sparks.count = n;
  sparks.instanceMatrix.needsUpdate = true;
  if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
}
