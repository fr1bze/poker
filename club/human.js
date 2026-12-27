import { gunzipSync } from 'fflate';
import humans from './assets/people.json';
import maps from './assets/maps.json';
import houseModel from './assets/dealer.json';
import houseMaps from './assets/dealer-maps.json';
Object.assign(maps, houseMaps);
const dealerId = humans.length;
const cast = ['Даниил', 'Майя', 'Виктор', 'София', 'Марк', 'Елена', 'Лев', 'Алиса'].map((name) => [name]);
const humanTex = {},
  humanGeo = {};
function loadGeometry(part, mirrorArm = false) {
  const [kind, key, n, blob] = part;
  const a = gunzipSync(Uint8Array.from(atob(blob), (s) => s.charCodeAt(0)));
  const bytes = new Int16Array(a.buffer, a.byteOffset, 7 * n);
  const g = new THREE.BufferGeometry(),
    pos = [],
    uv = [],
    bone = [];
  for (let i = 0; i < bytes.length; i += 7) {
    pos.push(bytes[i] / 9600, bytes[i + 1] / 9600, bytes[i + 2] / 9600);
    uv.push(bytes[i + 3] / 28000, bytes[i + 4] / 28000);
    const x = bytes[i] / 9600,
      y = bytes[i + 1] / 9600,
      z = bytes[i + 2] / 9600;
    const right =
      mirrorArm && x < -0.075 && y < 0.85 && z > 0.28
        ? -clamp((z - 0.27) / 0.78, 0, 1) * clamp((-x - 0.075) / 0.14, 0, 1)
        : 0;
    bone.push(right || bytes[i + 5] / 1200, bytes[i + 6] / 1200);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('bone', new THREE.Float32BufferAttribute(bone, 2));
  g.setIndex(
    new THREE.BufferAttribute(new Uint16Array(a.buffer, a.byteOffset + 14 * n, (a.length - 14 * n) / 2), 1),
  );
  g.computeVertexNormals();
  return g;
}
function avatar(id, idx, deg, n) {
  const [x, z] = ringPos(deg, 0.15);
  const a = group(room, x, 0, z);
  a.rotation.y = Math.atan2(-0.83 * sin(deg * rad), cos(deg * rad));
  const house = id === dealerId;
  const size = house ? 1.018 : 0.968;
  const base = group(a, 0, house ? 0.074 : 0.01, 0);
  base.scale.setScalar(size);
  const body = group(base),
    seat = group(base, 0, 0, -0.17);
  const head = group(base),
    eyes = group(head),
    arm = group(base);
  const model = house ? houseModel : humans[id],
    eye = V(...model.eye),
    pivot = V(...model.neck);
  if ([2, 4, 5].includes(id)) {
    const glasses = group(head, 0, eye.y - pivot.y + 0.002, eye.z - pivot.z + 0.073);
    const gold = id === 2 ? metal(0x9c6a37) : silk(0x211c1c);
    for (const d of [-1, 1]) {
      const rim = hoop(glasses, gold, d * 0.104, 0, 0, 0.082, 0.0052);
      rim.scale.y = 0.8;
      rim.rotation.y = d * 0.116;
      line3(
        glasses,
        gold,
        [
          [d * 0.185, 0.01, -0.015],
          [d * 0.231, 0.016, -0.051],
          [d * 0.246, 0.012, -0.245],
          [d * 0.244, -0.014, -0.329],
        ],
        0.006,
      );
      const glass = ball(
        glasses,
        new THREE.MeshPhysicalMaterial({
          color: 0x8caaab,
          transparent: true,
          opacity: 0.115,
          metalness: 0.6,
          roughness: 0.08,
        }),
        d * 0.104,
        0,
        0.001,
        0.083,
        0.061,
        0.007,
      );
      glass.rotation.y = d * 0.116;
    }
    line3(
      glasses,
      gold,
      [
        [-0.024, 0.018, 0.009],
        [0, 0.03, 0.01],
        [0.024, 0.018, 0.009],
      ],
      0.006,
    );
    bake(glasses);
  }
  head.position.copy(pivot);
  const pose = new THREE.Matrix3(),
    signal = V(0, 0, 0),
    hand = arm.position,
    other = V(0, 0, 0),
    lean = V(0, 0, 0);
  if (!house) {
    box(seat, 0x170f14, 0, 0.32, -0.54, 1.52, 2.1, 0.42, 0.18);
    box(seat, silk(0x482027), 0, 0.41, -0.487, 1.45, 1.93, 0.44, 0.17);
    for (let d of [-1, 1]) {
      line3(
        seat,
        metal(0xb2793d),
        [
          [d * 0.678, -0.3, -0.25],
          [d * 0.678, 1.11, -0.25],
          [d * 0.56, 1.31, -0.27],
          [0, 1.34, -0.27],
        ],
        0.015,
      );
      for (let j = 0; j < 5; j++) ball(seat, metal(brass), d * 0.65, 0.22 + j * 0.21, -0.256, 0.019);
    }
    bake(seat);
  }
  for (const part of model.parts) {
    const [kind, key] = part,
      k = id + '-' + kind,
      skin = kind === 'skin',
      eyeBall = kind === 'eye',
      hair = kind === 'hair',
      cloth = kind === 'cloth';
    const geometry = (humanGeo[k] ??= loadGeometry(part, !house));
    let tex = humanTex[key];
    if (!tex) {
      tex = humanTex[key] = new THREE.TextureLoader().load(maps[key], () => (dirty = true));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
    }
    const tone = cloth
      ? [0x99ccff, 0xd7b6de, 0xe3e0cf, 0xffdbbb, 0x86cbb0, 0xffb6a4, 0xb7d2ef, 0xeacab0, 0xffffff][id]
      : hair
        ? [0x8c644f, 0x432d29, 0xa7a19e, 0xffdfaf, 0x322c28, 0x9d4827, 0x442d28, 0x503839, 0x684839][id]
        : 0xffffff;
    const m = new THREE.MeshStandardMaterial({
      map: tex,
      color: tone,
      side: skin || eyeBall ? THREE.FrontSide : THREE.DoubleSide,
      roughness: skin ? 0.51 : eyeBall ? 0.21 : hair ? 0.52 : 0.83,
      metalness: 0,
      alphaTest: skin || cloth ? 0 : eyeBall ? 0.33 : 0.31,
    });
    m.alphaToCoverage = hair || kind === 'brow' || kind === 'lash';
    m.customProgramCacheKey = () => kind;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        gaze: { value: pose },
        eyesAt: { value: eye },
        pivot: { value: pivot },
        motion: { value: signal },
        reach: { value: hand },
        reach2: { value: other },
        torso: { value: lean },
      });
      shader.vertexShader =
        'attribute vec2 bone;uniform mat3 gaze; uniform vec3 eyesAt,pivot,motion,reach,reach2,torso; varying vec3 localPos;\n' +
        shader.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            '#include <beginnormal_vertex>\nobjectNormal=mix(objectNormal,gaze*objectNormal,bone.y);',
          )
          .replace(
            '#include <begin_vertex>',
            `
    #include <begin_vertex>
    localPos=position;
    vec3 orbit=vec3(abs(position.x),position.yz)-eyesAt;
    float lid=(1.-smoothstep(.032,.068,abs(orbit.y)))*(1.-smoothstep(.047,.075,abs(orbit.x)))*step(.016,orbit.z);
    ${skin || kind === 'lash' ? 'transformed.y-=lid*motion.x*(orbit.y+.005);transformed.z+=.008*motion.x*lid;' : ''}
    transformed=mix(transformed,gaze*(transformed-pivot)+pivot+vec3(0.,motion.y,motion.z),bone.y);
    // Tilt the torso around the hips and turn the shoulders; keep hand
    // targets in table coordinates as the dealer leans over the felt.
    float upper=smoothstep(-.30,.50,position.y)*(1.-abs(bone.x));
    vec3 local=transformed-vec3(0.,.04,0.);
    local.yz=mat2(cos(torso.x),sin(torso.x),-sin(torso.x),cos(torso.x))*local.yz;
    local.xz=mat2(cos(torso.y),-sin(torso.y),sin(torso.y),cos(torso.y))*local.xz;
    transformed=mix(transformed,local+vec3(0.,.04,0.),upper);
    transformed+=reach*max(0.,bone.x)+reach2*max(0.,-bone.x);
    `,
          );
      shader.fragmentShader =
        'varying vec3 localPos; uniform vec3 eyesAt;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
     #include <map_fragment>
     ${
       skin
         ? `
      vec3 eyeDist=vec3(abs(localPos.x),localPos.yz)-eyesAt;
      float shade=exp(-dot(eyeDist.xy*vec2(11.,13.),eyeDist.xy*vec2(11.,13.)))*smoothstep(-.06,.02,eyeDist.z);
      diffuseColor.rgb*=1.-.4*shade;
      diffuseColor.rgb*=1.-.45*exp(-pow(abs(localPos.y-1.42)*8.,2.))*smoothstep(-.15,.22,localPos.z);
     `
         : ''
     }
     ${cloth ? 'diffuseColor.rgb*=1.-.32*exp(-pow(abs(localPos.y-1.15)*4.,2.))*exp(-localPos.x*localPos.x*8.);' : ''}
     ${eyeBall ? 'diffuseColor.rgb*=1.13;' : ''}
    `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
      ${skin ? 'outgoingLight+=vec3(.155,.052,.026)*sqrt(diffuseColor.rgb)*(.7+edge*1.25);' : ''}
      outgoingLight=outgoingLight*(1.+noise*${cloth ? '.14' : '.065'})+edge*vec3(.06,.046,.032)*(.68+.3*normal.y);
      #include <opaque_fragment>
    `,
          );
    };
    const obj = shape(body, geometry, m, 0, 0, 0);
    obj.castShadow = skin || cloth;
    obj.receiveShadow = true;
  }
  return {
    a,
    base,
    body,
    head,
    eyes,
    arm,
    other,
    lean,
    id,
    deg,
    idx,
    pose,
    signal,
    baseY: pivot.y,
    phase: idx * 3.75,
    blink: 3.72 + idx * 0.33,
  };
}
function makeGlove() {
  glove = group(room);
  glove.visible = false;
  for (const part of humans[0].parts.filter((p) => ['skin', 'cloth'].includes(p[0]))) {
    const [kind, key] = part;
    const g = (humanGeo['0-' + kind] ??= loadGeometry(part, true)).clone(),
      indices = g.index.array;
    const pos = g.attributes.position;
    const keep = [];
    for (let i = 0; i < indices.length; i += 3) {
      const f = indices.slice(i, i + 3);
      if (f.every((x) => pos.getX(x) < -0.1 && pos.getZ(x) > 0.425 && pos.getY(x) < 0.75)) keep.push(...f);
    }
    g.setIndex(keep);
    // Keep only the forearm beyond the elbow. Extend the sleeve towards
    // the camera so the cut edge stays below the frame as the wrist turns.
    if (kind === 'cloth') {
      for (let j = 0; j < pos.count; j++) {
        const d = Math.max(0, 0.92 - pos.getZ(j));
        pos.setZ(j, pos.getZ(j) - d * 2.7);
      }
      g.computeVertexNormals();
    }
    g.translate(0.36, -0.19, -0.99);
    g.rotateY(pi);
    const tex = (humanTex[key] ??= new THREE.TextureLoader().load(maps[key]));
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.59, side: THREE.DoubleSide });
    const o = shape(glove, g, m, 0, 0, 0);
    o.castShadow = true;
  }
}
