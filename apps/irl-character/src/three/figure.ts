import * as THREE from 'three';
import type { CertTier, DegreeLevel, LangLevel, Sex } from '../model/types';

export interface FigureParams {
  heightM: number;
  sex: Sex;
  /** Relative muscularity, about -0.7 to 1.4. */
  muscle: number;
  /** Relative body fat, about -0.45 to 1.3. */
  fat: number;
  skin: string;
  degree: DegreeLevel;
  certs: CertTier[];
  languages: Array<{ tag: string; level: LangLevel }>;
  aura: string;
}

export const KIT = { top: '#ff6b3d', shorts: '#1c2035', shoes: '#f4f1ea', ink: '#1c2035' };
const TIER_COLOR: Record<CertTier, string> = {
  foundational: '#c8895c',
  associate: '#d3d9e2',
  professional: '#f2c14e',
  expert: '#ff6b3d',
};
const TASSEL: Partial<Record<DegreeLevel, string>> = { bachelor: '#f4f1ea', master: '#c7cfdb', doctorate: '#f2c14e' };

/** Catmull-Rom through [t, value] knots (sorted by t). */
function spline(knots: Array<[number, number]>, t: number): number {
  const n = knots.length;
  if (t <= knots[0][0]) return knots[0][1];
  if (t >= knots[n - 1][0]) return knots[n - 1][1];
  let i = 0;
  while (i < n - 2 && t > knots[i + 1][0]) i++;
  const [t1, p1] = knots[i];
  const [t2, p2] = knots[i + 1];
  const p0 = i > 0 ? knots[i - 1][1] : p1;
  const p3 = i + 2 < n ? knots[i + 2][1] : p2;
  const u = (t - t1) / (t2 - t1);
  const u2 = u * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u2 * u);
}

/** A rounded, tapered limb hanging down from the origin, built as a lathe from radius knots. */
function limb(len: number, knots: Array<[number, number]>, from = 0, to = 1): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const r0 = spline(knots, from);
  const r1 = spline(knots, to);
  const cap = 7;
  for (let i = 0; i <= cap; i++) {
    const a = (Math.PI / 2) * (i / cap);
    pts.push(new THREE.Vector2(Math.sin(a) * r0, -from * len + Math.cos(a) * r0 * 0.85));
  }
  const steps = 22;
  for (let i = 1; i < steps; i++) {
    const t = from + ((to - from) * i) / steps;
    pts.push(new THREE.Vector2(Math.max(0.002, spline(knots, t)), -t * len));
  }
  for (let i = 0; i <= cap; i++) {
    const a = (Math.PI / 2) * (i / cap);
    pts.push(new THREE.Vector2(Math.cos(a) * r1, -to * len - Math.sin(a) * r1 * 0.85));
  }
  // Lathe normals face outwards when the profile runs bottom to top.
  return new THREE.LatheGeometry(pts.reverse(), 30);
}

interface Ring {
  y: number;
  w: number;
  f: number;
  b: number;
}

/** Torso: elliptical (slightly boxy) rings with separate front and back depth, smoothed vertically.
 *  `matAt(y)` picks a material group per band, so the kit can be coloured. */
function torso(rings: Ring[], matAt: (y: number) => number): THREE.BufferGeometry {
  const radial = 40;
  const samples = 44;
  const y0 = rings[0].y;
  const y1 = rings[rings.length - 1].y;
  const knots = (k: keyof Ring) => rings.map((r) => [r.y, r[k]] as [number, number]);
  const kw = knots('w');
  const kf = knots('f');
  const kb = knots('b');
  const pos: number[] = [];
  const ys: number[] = [];
  const n = 2.5;
  for (let s = 0; s <= samples; s++) {
    const y = y0 + ((y1 - y0) * s) / samples;
    ys.push(y);
    const w = spline(kw, y);
    const f = spline(kf, y);
    const b = spline(kb, y);
    for (let i = 0; i < radial; i++) {
      const th = (i / radial) * Math.PI * 2;
      const c = Math.cos(th);
      const sn = Math.sin(th);
      const x = w * Math.sign(c) * Math.abs(c) ** (2 / n);
      const z = (sn >= 0 ? f : b) * Math.sign(sn) * Math.abs(sn) ** (2 / n);
      pos.push(x, y, z);
    }
  }
  const bottom = pos.length / 3;
  pos.push(0, y0 - 0.004, 0);
  const top = bottom + 1;
  pos.push(0, y1 + 0.004, 0);

  const geo = new THREE.BufferGeometry();
  const index: number[] = [];
  let groupStart = 0;
  let groupMat = matAt(ys[0]);
  const flush = (mat: number) => {
    if (index.length > groupStart) geo.addGroup(groupStart, index.length - groupStart, groupMat);
    groupStart = index.length;
    groupMat = mat;
  };
  for (let i = 0; i < radial; i++) index.push(bottom, i, (i + 1) % radial);
  for (let s = 0; s < samples; s++) {
    const mat = matAt((ys[s] + ys[s + 1]) / 2);
    if (mat !== groupMat) flush(mat);
    for (let i = 0; i < radial; i++) {
      const a = s * radial + i;
      const b = s * radial + ((i + 1) % radial);
      const c = a + radial;
      const d = b + radial;
      index.push(a, c, b, b, c, d);
    }
  }
  const last = samples * radial;
  const topMat = matAt(y1);
  if (topMat !== groupMat) flush(topMat);
  for (let i = 0; i < radial; i++) index.push(top, last + ((i + 1) % radial), last + i);
  flush(groupMat);
  geo.setIndex(index);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

function tagTexture(tag: string, level: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.roundRect(4, 12, 248, 72, 36);
  g.fill();
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = KIT.ink;
  g.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif';
  const tagW = g.measureText(tag).width;
  g.font = '600 30px "Barlow Condensed", "Arial Narrow", sans-serif';
  const lvW = g.measureText(level).width;
  const x = 128 - (tagW + 12 + lvW) / 2;
  g.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif';
  g.fillText(tag, x, 50);
  g.fillStyle = '#e0522a';
  g.font = '600 30px "Barlow Condensed", "Arial Narrow", sans-serif';
  g.fillText(level, x + tagW + 12, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface Figure {
  root: THREE.Group;
  /** Parts the stage animates. */
  chest: THREE.Object3D;
  arms: Array<{ pivot: THREE.Object3D; base: number }>;
  certRing: THREE.Object3D;
  langRing: THREE.Object3D;
}

/** Builds the stylised figure, 1 unit = 1 m, standing on y = 0, facing +z. */
export function buildFigure(p: FigureParams): Figure {
  const m = p.muscle;
  const mp = Math.max(0, m);
  const f = p.fat;
  const fp = Math.max(0, f);
  const fem = p.sex === 'female';

  const skin = new THREE.MeshPhysicalMaterial({ color: p.skin, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.45, sheen: 0.3, sheenColor: new THREE.Color('#ffffff') });
  const top = new THREE.MeshPhysicalMaterial({ color: KIT.top, roughness: 0.62, sheen: 0.6, sheenColor: new THREE.Color('#ffd0bd') });
  const shorts = new THREE.MeshPhysicalMaterial({ color: KIT.shorts, roughness: 0.7, sheen: 0.5, sheenColor: new THREE.Color('#5b6494') });
  const shoes = new THREE.MeshPhysicalMaterial({ color: KIT.shoes, roughness: 0.45, clearcoat: 0.6 });
  const ink = new THREE.MeshStandardMaterial({ color: '#14172a', roughness: 0.35 });

  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(p.heightM);
  root.add(body);

  // Proportions are fractions of height; girths follow muscle and fat.
  const shoulderHalf = (fem ? 0.104 : 0.118) * (1 + 0.13 * m + 0.05 * f);
  const chestW = (fem ? 0.088 : 0.1) * (1 + 0.15 * m + 0.2 * f);
  const chestD = (fem ? 0.064 : 0.068) * (1 + 0.2 * m + 0.28 * f);
  const waistW = (fem ? 0.072 : 0.082) * (1 + 0.04 * m + 0.42 * f);
  const waistD = (fem ? 0.056 : 0.06) * (1 + 0.04 * m + 0.35 * f);
  const belly = fp * (fem ? 0.02 : 0.03);
  const hipW = (fem ? 0.104 : 0.094) * (1 + 0.05 * m + 0.24 * f);
  const hipD = (fem ? 0.074 : 0.07) * (1 + 0.1 * m + 0.25 * f);
  const bust = fem ? 0.014 * (1 + 0.6 * fp) : 0;
  const pec = fem ? 0 : 0.007 * mp;
  const neckR = (fem ? 0.024 : 0.027) * (1 + 0.4 * m + 0.2 * f);

  const rings: Ring[] = [
    { y: 0.47, w: hipW * 0.55, f: hipD * 0.55, b: hipD * 0.6 },
    { y: 0.505, w: hipW * 0.92, f: hipD * 0.85, b: hipD * 1.0 },
    { y: 0.54, w: hipW, f: hipD * 0.9, b: hipD * 1.02 },
    { y: 0.585, w: (hipW + waistW) / 2, f: waistD + belly * 0.8, b: ((hipD + waistD) / 2) * 0.95 },
    { y: 0.625, w: waistW, f: waistD + belly, b: waistD * 0.92 },
    { y: 0.675, w: waistW * 0.45 + chestW * 0.55, f: chestD * 0.88 + belly * 0.5 + bust * 0.3, b: chestD * 0.9 },
    { y: 0.725, w: chestW, f: chestD + bust + pec, b: chestD * 0.95 },
    { y: 0.77, w: chestW * 0.98 + 0.01 * mp, f: chestD * 0.92 + bust * 0.5 + pec, b: chestD * 0.95 },
    { y: 0.805, w: shoulderHalf * 0.78, f: chestD * 0.7, b: chestD * 0.78 },
    { y: 0.83, w: neckR * 1.9 + 0.012 * mp, f: neckR * 1.3, b: neckR * 1.5 },
    { y: 0.848, w: neckR * 1.15, f: neckR * 1.05, b: neckR * 1.1 },
  ];
  const chest = new THREE.Group();
  body.add(chest);
  const torsoMesh = new THREE.Mesh(torso(rings, (y) => (y < 0.598 ? 1 : y < 0.822 ? 2 : 0)), [skin, shorts, top]);
  chest.add(torsoMesh);

  const neck = new THREE.Mesh(limb(0.075, [[0, neckR], [0.5, neckR * 0.96], [1, neckR * 1.05]]), skin);
  neck.position.y = 0.9;
  chest.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.066, 40, 28), skin);
  head.scale.set(0.9, 1.1, 0.97);
  head.position.y = 0.928;
  chest.add(head);
  const sclera = new THREE.MeshStandardMaterial({ color: '#f7f4ee', roughness: 0.35 });
  for (const side of [-1, 1]) {
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.0098, 18, 12), sclera);
    white.position.set(side * 0.023, 0.932, 0.0565);
    white.scale.set(1, 1.2, 0.5);
    chest.add(white);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 16, 10), ink);
    eye.position.set(side * 0.0225, 0.9315, 0.0604);
    eye.scale.set(1, 1.2, 0.5);
    chest.add(eye);
  }

  // Arms: deltoid, upper arm, slight forward elbow bend, forearm and a mitten hand.
  const arms: Figure['arms'] = [];
  const rUA = (fem ? 0.026 : 0.03) * (1 + 0.42 * m + 0.42 * f);
  const rElbow = (fem ? 0.019 : 0.022) * (1 + 0.12 * m + 0.25 * f);
  const rFA = (fem ? 0.022 : 0.025) * (1 + 0.3 * m + 0.28 * f);
  const rWrist = (fem ? 0.015 : 0.017) * (1 + 0.08 * m + 0.12 * f);
  const rDelt = (fem ? 0.032 : 0.036) * (1 + 0.38 * m + 0.18 * f);
  for (const side of [-1, 1]) {
    const joint = new THREE.Vector3(side * (shoulderHalf - 0.012), 0.8, 0);
    const delt = new THREE.Mesh(new THREE.SphereGeometry(rDelt, 28, 20), top);
    delt.position.copy(joint).add(new THREE.Vector3(side * 0.006, -0.004, 0));
    delt.scale.set(1, 1.1, 0.95);
    chest.add(delt);
    const pivot = new THREE.Group();
    pivot.position.copy(joint);
    const base = side * (0.2 + 0.05 * fp + 0.07 * mp);
    pivot.rotation.z = base;
    chest.add(pivot);
    const upper = new THREE.Mesh(limb(0.186, [[0, rUA], [0.25, rUA * 1.04], [0.5, rUA * (1 + 0.14 * mp)], [0.8, rUA * 0.84], [1, rElbow]]), skin);
    pivot.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.186;
    elbow.rotation.x = -0.16;
    pivot.add(elbow);
    const fore = new THREE.Mesh(limb(0.146, [[0, rElbow], [0.22, rFA * (1 + 0.1 * mp)], [0.6, rFA * 0.85], [1, rWrist]]), skin);
    elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), skin);
    hand.scale.set(0.024 * (1 + 0.08 * m + 0.08 * f), 0.047, 0.017);
    hand.position.y = -0.146 - 0.04;
    hand.rotation.y = side * 0.4;
    elbow.add(hand);
    arms.push({ pivot, base });
  }

  // Legs: shorts sleeve over the top of the thigh, calf bulge, shoes.
  const rTh = (fem ? 0.056 : 0.054) * (1 + 0.28 * m + 0.45 * f);
  const rKnee = (fem ? 0.033 : 0.034) * (1 + 0.1 * m + 0.22 * f);
  const rCalf = (fem ? 0.036 : 0.038) * (1 + 0.25 * m + 0.3 * f);
  const rAnkle = (fem ? 0.02 : 0.022) * (1 + 0.06 * m + 0.12 * f);
  const thighKnots: Array<[number, number]> = [[0, rTh], [0.25, rTh * (1 + 0.06 * mp)], [0.7, rTh * 0.74], [1, rKnee]];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * hipW * 0.52, 0.53, 0);
    hip.rotation.z = side * 0.035;
    body.add(hip);
    hip.add(new THREE.Mesh(limb(0.245, thighKnots), skin));
    const sleeve = new THREE.Mesh(limb(0.245, thighKnots.map(([t, r]) => [t, r * 1.07] as [number, number]), 0, 0.42), shorts);
    hip.add(sleeve);
    const knee = new THREE.Group();
    knee.position.y = -0.245;
    hip.add(knee);
    knee.add(new THREE.Mesh(limb(0.246, [[0, rKnee], [0.25, rCalf * (1 + 0.1 * mp)], [0.65, rCalf * 0.72], [1, rAnkle]]), skin));
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), shoes);
    shoe.scale.set(0.036 * (1 + 0.05 * fp), 0.026, 0.08);
    shoe.position.set(0, -0.246 - 0.012, 0.03);
    knee.add(shoe);
  }

  // Mind gear: a graduation cap for degrees, certificate tokens, language tags.
  const tassel = TASSEL[p.degree];
  if (tassel) {
    const cap = new THREE.Group();
    cap.position.set(0, 0.99, -0.004);
    cap.rotation.set(-0.08, 0.3, 0.1);
    const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.061, 0.032, 32), ink);
    cap.add(skull);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.006, 0.15), ink);
    board.position.y = 0.018;
    board.rotation.y = Math.PI / 4;
    cap.add(board);
    const tasselMat = new THREE.MeshStandardMaterial({ color: tassel, roughness: 0.4, metalness: p.degree === 'doctorate' ? 0.6 : 0.1 });
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.007, 12, 8), tasselMat);
    button.position.y = 0.023;
    cap.add(button);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.07, 6), tasselMat);
    cord.position.set(0.075, -0.012, 0);
    cap.add(cord);
    const end = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.024, 8), tasselMat);
    end.position.set(0.075, -0.054, 0);
    cap.add(end);
    body.add(cap);
  }

  const certRing = new THREE.Group();
  const shown = p.certs.slice(0, 14);
  const hex = new THREE.CylinderGeometry(0.03, 0.03, 0.007, 6);
  hex.rotateX(Math.PI / 2); // flat face towards +z; the stage turns each token to the camera
  shown.forEach((tier, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: TIER_COLOR[tier], metalness: 0.65, roughness: 0.3, emissive: TIER_COLOR[tier], emissiveIntensity: 0.18 });
    const token = new THREE.Mesh(hex, mat);
    // Two columns of badges, one on each side of the body, filling from chest height down.
    const side = i % 2 === 0 ? 1 : -1;
    const a = side * 1.32;
    const k = Math.floor(i / 2);
    token.position.set(Math.sin(a) * 0.3, 0.7 - k * 0.07, Math.cos(a) * 0.3);
    certRing.add(token);
  });
  body.add(certRing);

  const langRing = new THREE.Group();
  // Tags float in an arc above the head, facing the front, in rows of three; past six, a "+n" tag.
  const extra = p.languages.length > 6 ? p.languages.length - 5 : 0;
  const tags = extra ? [...p.languages.slice(0, 5), { tag: `+${extra}`, level: '' }] : p.languages;
  tags.forEach((l, i) => {
    const size = l.level === 'native' || l.level === 'C2' ? 1 : l.level === 'C1' || l.level === 'B2' ? 0.9 : 0.8;
    const mat = new THREE.SpriteMaterial({ map: tagTexture(l.tag, l.level), transparent: true, depthWrite: false, toneMapped: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.16 * size, 0.06 * size, 1);
    const row = Math.floor(i / 3);
    const inRow = Math.min(3, tags.length - row * 3);
    const j = i - row * 3;
    // Rows of two sit between the tags of a row of three.
    const a = inRow === 1 ? 0 : inRow === 2 ? (j === 0 ? -0.55 : 0.55) : -1.05 + 1.05 * j;
    sprite.position.set(Math.sin(a) * 0.22, 1.07 + row * 0.068, Math.cos(a) * 0.22);
    langRing.add(sprite);
  });
  body.add(langRing);

  return { root, chest, arms, certRing, langRing };
}

/** Pedestal with an aura ring in the rank colour and a soft contact shadow. Fixed size, so real heights show. */
export function buildPedestal(aura: string): THREE.Group {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#f1eee8', roughness: 0.85 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.07, 72), stone);
  base.position.y = -0.035;
  g.add(base);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.472, 0.008, 10, 120),
    new THREE.MeshStandardMaterial({ color: aura, emissive: aura, emissiveIntensity: 1.2, roughness: 0.3 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.001;
  g.add(ring);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(10,12,30,0.55)');
  grad.addColorStop(1, 'rgba(10,12,30,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.75),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  g.add(shadow);
  return g;
}

export function disposeTree(o: THREE.Object3D) {
  o.traverse((n) => {
    const mesh = n as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const mat of mats) {
      const map = (mat as THREE.MeshBasicMaterial).map;
      if (map) map.dispose();
      mat.dispose();
    }
  });
}
