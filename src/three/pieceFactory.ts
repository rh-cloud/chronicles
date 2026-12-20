import * as THREE from 'three';
import type { PieceColor, PieceType } from '../types/chess';
import { getPieceCollection, type CrownStyle, type PieceArchetype, type SideMaterialSpec } from './catalog';
import { getProceduralBumpTexture, getProceduralTexture } from './textures';

// Shared geometry cache to keep draw/RAM footprint tiny even with 32 pieces + swaps
const geoCache = new Map<string, THREE.BufferGeometry>();

function cachedGeo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

function getLathe(key: string, pts: Array<[number, number]>, segments = 24): THREE.BufferGeometry {
  return cachedGeo(key, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segments));
}

function createMaterialPair(spec: SideMaterialSpec, maxAnisotropy: number) {
  const tex = getProceduralTexture(spec.textureType, spec.primary, spec.secondary, maxAnisotropy);
  const bump = getProceduralBumpTexture(spec.textureType, maxAnisotropy);
  const metalBump = getProceduralBumpTexture('brushedMetal', maxAnisotropy);
  const bumpScale =
    spec.textureType === 'stone'
      ? 0.022
      : spec.textureType === 'wood'
        ? 0.018
        : spec.textureType === 'crystal'
          ? 0.028
          : 0.012;

  const body = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.primary),
    map: tex,
    bumpMap: bump,
    bumpScale,
    roughness: spec.roughness,
    metalness: spec.metalness,
    clearcoat: spec.clearcoat ?? 0.42,
    clearcoatRoughness: Math.max(0.06, spec.roughness * 0.55),
    emissive: spec.emissive ? new THREE.Color(spec.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: spec.emissiveIntensity ?? 0,
  });

  // Deliberately distinct roughness & metalness contrast (>= 0.25) between body and accent trim
  const accent = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.accent),
    bumpMap: metalBump,
    bumpScale: 0.008,
    roughness: spec.accentRoughness,
    metalness: spec.accentMetalness,
    clearcoat: 0.62,
    clearcoatRoughness: 0.1,
    emissive: spec.emissive ? new THREE.Color(spec.accent) : new THREE.Color(0x000000),
    emissiveIntensity: (spec.emissiveIntensity ?? 0) * 0.72,
  });

  const baseRing = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.secondary),
    bumpMap: bump,
    bumpScale: 0.014,
    roughness: Math.min(0.88, spec.roughness + 0.28),
    metalness: spec.metalness > 0.5 ? 0.3 : 0.72,
  });

  return { body, accent, baseRing };
}

function addBasePlinth(
  group: THREE.Group,
  radius: number,
  height: number,
  archetype: PieceArchetype,
  mats: { body: THREE.Material; accent: THREE.Material; baseRing: THREE.Material }
): number {
  const sides =
    archetype === 'crystalline' || archetype === 'scifi'
      ? 6
      : archetype === 'egyptian' || archetype === 'imperial'
        ? 8
        : archetype === 'gothic'
          ? 10
          : 24;

  const plinth = new THREE.Mesh(
    cachedGeo(`plinth:${radius}:${height}:${sides}`, () => new THREE.CylinderGeometry(radius * 0.90, radius, height, sides)),
    mats.body
  );
  plinth.position.y = height / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Decorative collar ring sitting cleanly above plinth
  const collar = new THREE.Mesh(
    cachedGeo(`collar:${radius}`, () => new THREE.TorusGeometry(radius * 0.84, radius * 0.08, 10, sides)),
    mats.accent
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = height + radius * 0.04;
  collar.castShadow = true;
  group.add(collar);

  return height + radius * 0.08;
}

function addCrownFinial(
  group: THREE.Group,
  y: number,
  style: CrownStyle,
  scale: number,
  mats: { body: THREE.Material; accent: THREE.Material }
) {
  const crown = new THREE.Group();
  crown.position.y = y;

  if (style === 'cross') {
    const v = new THREE.Mesh(cachedGeo('fin:cv', () => new THREE.BoxGeometry(0.055, 0.24, 0.055)), mats.accent);
    v.position.y = 0.12;
    const h = new THREE.Mesh(cachedGeo('fin:ch', () => new THREE.BoxGeometry(0.18, 0.052, 0.052)), mats.accent);
    h.position.y = 0.15;
    crown.add(v, h);
  } else if (style === 'solar') {
    const disk = new THREE.Mesh(cachedGeo('fin:disk', () => new THREE.CylinderGeometry(0.11, 0.11, 0.04, 18)), mats.accent);
    disk.rotation.x = Math.PI / 2;
    disk.position.y = 0.12;
    const lHorn = new THREE.Mesh(cachedGeo('fin:shorn', () => new THREE.TorusGeometry(0.13, 0.022, 8, 16, Math.PI)), mats.accent);
    lHorn.rotation.z = Math.PI;
    lHorn.position.y = 0.12;
    crown.add(disk, lHorn);
  } else if (style === 'horns') {
    const hornGeo = cachedGeo('fin:horn', () => new THREE.ConeGeometry(0.045, 0.24, 8));
    const left = new THREE.Mesh(hornGeo, mats.accent);
    left.position.set(-0.11, 0.1, 0);
    left.rotation.z = 0.48;
    const right = new THREE.Mesh(hornGeo, mats.accent);
    right.position.set(0.11, 0.1, 0);
    right.rotation.z = -0.48;
    crown.add(left, right);
  } else if (style === 'crescent') {
    const cres = new THREE.Mesh(cachedGeo('fin:cres', () => new THREE.TorusGeometry(0.11, 0.028, 8, 16, Math.PI * 1.35)), mats.accent);
    cres.rotation.z = Math.PI * 0.82;
    cres.position.y = 0.13;
    crown.add(cres);
  } else if (style === 'halo') {
    const halo = new THREE.Mesh(cachedGeo('fin:halo', () => new THREE.TorusGeometry(0.16, 0.022, 10, 24)), mats.accent);
    halo.position.y = 0.12;
    const core = new THREE.Mesh(cachedGeo('fin:hcore', () => new THREE.OctahedronGeometry(0.07, 0)), mats.body);
    core.position.y = 0.12;
    crown.add(halo, core);
  } else if (style === 'crystal') {
    const shard = new THREE.Mesh(cachedGeo('fin:shard', () => new THREE.OctahedronGeometry(0.12, 0)), mats.accent);
    shard.scale.set(0.65, 1.5, 0.65);
    shard.position.y = 0.14;
    crown.add(shard);
  } else if (style === 'pagoda') {
    const eave = new THREE.Mesh(cachedGeo('fin:pag', () => new THREE.ConeGeometry(0.22, 0.14, 6)), mats.accent);
    eave.position.y = 0.07;
    const orb = new THREE.Mesh(cachedGeo('fin:orb', () => new THREE.SphereGeometry(0.055, 12, 12)), mats.accent);
    orb.position.y = 0.18;
    crown.add(eave, orb);
  } else if (style === 'gear') {
    const ring = new THREE.Mesh(cachedGeo('fin:gear', () => new THREE.TorusGeometry(0.11, 0.032, 8, 8)), mats.accent);
    ring.position.y = 0.12;
    const pin = new THREE.Mesh(cachedGeo('fin:gpin', () => new THREE.CylinderGeometry(0.028, 0.028, 0.22, 8)), mats.accent);
    pin.position.y = 0.12;
    crown.add(ring, pin);
  } else if (style === 'laurel') {
    const wreath = new THREE.Mesh(cachedGeo('fin:wreath', () => new THREE.TorusGeometry(0.13, 0.028, 8, 18, Math.PI * 1.6)), mats.accent);
    wreath.rotation.x = Math.PI * 0.12;
    wreath.rotation.z = Math.PI * 0.7;
    wreath.position.y = 0.1;
    crown.add(wreath);
  } else if (style === 'spire') {
    const sp = new THREE.Mesh(cachedGeo('fin:spire', () => new THREE.ConeGeometry(0.085, 0.30, 8)), mats.accent);
    sp.position.y = 0.15;
    crown.add(sp);
  } else if (style === 'crest') {
    const fan = new THREE.Mesh(cachedGeo('fin:crest', () => new THREE.BoxGeometry(0.045, 0.16, 0.24)), mats.accent);
    fan.position.y = 0.11;
    crown.add(fan);
  } else {
    const orb = new THREE.Mesh(cachedGeo('fin:orb', () => new THREE.SphereGeometry(0.075, 16, 16)), mats.accent);
    orb.position.y = 0.08;
    crown.add(orb);
  }

  crown.scale.setScalar(scale);
  crown.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) c.castShadow = true;
  });
  group.add(crown);
}

function buildKnightGeometry(group: THREE.Group, archetype: PieceArchetype, mats: { body: THREE.Material; accent: THREE.Material; baseRing: THREE.Material }, y0: number) {
  // Distinctive horse/steed silhouette extruded cleanly with bevels + neck + mane + ears + shield collar
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, 0);
  shape.lineTo(0.20, 0);
  shape.quadraticCurveTo(0.24, 0.28, 0.14, 0.48);
  shape.quadraticCurveTo(0.30, 0.56, 0.32, 0.68);
  shape.lineTo(0.14, 0.78);
  shape.lineTo(0.06, 0.90);
  shape.lineTo(-0.02, 0.78);
  shape.quadraticCurveTo(-0.20, 0.70, -0.24, 0.44);
  shape.quadraticCurveTo(-0.26, 0.22, -0.22, 0);

  const depth = archetype === 'scifi' || archetype === 'gothic' ? 0.16 : 0.20;
  const headGeo = cachedGeo(`knight:${depth}`, () => {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.032,
      bevelSegments: 3,
    });
    g.center();
    return g;
  });

  const head = new THREE.Mesh(headGeo, mats.body);
  head.position.set(0, y0 + 0.42, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  // Slightly orient muzzle forward
  head.rotation.y = Math.PI / 2;
  group.add(head);

  // Armored crest / mane accent along the back of the horse neck
  const crest = new THREE.Mesh(
    cachedGeo('kn:crest', () => new THREE.BoxGeometry(0.065, 0.46, 0.11)),
    mats.accent
  );
  crest.position.set(0, y0 + 0.56, -0.21);
  crest.rotation.x = -0.28;
  crest.castShadow = true;
  group.add(crest);

  // Twin sculpted ears peeking proudly from top of knight helm
  const earGeo = cachedGeo('kn:ear', () => new THREE.ConeGeometry(0.042, 0.15, 6));
  const earL = new THREE.Mesh(earGeo, mats.accent);
  earL.position.set(-0.075, y0 + 0.89, -0.05);
  earL.rotation.x = 0.2;
  const earR = new THREE.Mesh(earGeo, mats.accent);
  earR.position.set(0.075, y0 + 0.89, -0.05);
  earR.rotation.x = 0.2;
  group.add(earL, earR);

  // Visor / bridle band
  const bridle = new THREE.Mesh(
    cachedGeo('kn:bridle', () => new THREE.TorusGeometry(0.115, 0.025, 10, 18)),
    mats.accent
  );
  bridle.position.set(0, y0 + 0.62, 0.20);
  bridle.rotation.x = 0.55;
  group.add(bridle);

  // Chest medallion shield
  const shield = new THREE.Mesh(
    cachedGeo('kn:shield', () => new THREE.OctahedronGeometry(0.07, 0)),
    mats.accent
  );
  shield.scale.set(0.95, 1.25, 0.45);
  shield.position.set(0, y0 + 0.28, 0.20);
  group.add(shield);
}

export interface BuiltPieceRig {
  root: THREE.Group;
  bodyGroup: THREE.Group; // Animated sub-group (bobbing, leaning, jump squash)
  headAccent: THREE.Object3D | null; // Rotating halo / crest / turret
  pieceType: PieceType;
  color: PieceColor;
}

export function buildChessPieceModel(
  pieceType: PieceType,
  color: PieceColor,
  collectionId: string,
  maxAnisotropy = 4
): BuiltPieceRig {
  const collection = getPieceCollection(collectionId);
  const spec = color === 'w' ? collection.white : collection.black;
  const mats = createMaterialPair(spec, maxAnisotropy);
  const arch = collection.archetype;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  let headAccent: THREE.Object3D | null = null;

  const segs = arch === 'crystalline' ? 6 : arch === 'egyptian' ? 8 : 22;

  if (pieceType === 'p') {
    const y0 = addBasePlinth(bodyGroup, 0.28, 0.11, arch, mats);
    const stem = new THREE.Mesh(
      getLathe(`p:stem:${segs}`, [
        [0.21, 0],
        [0.14, 0.16],
        [0.10, 0.36],
        [0.13, 0.44],
        [0.08, 0.48],
      ], segs),
      mats.body
    );
    stem.position.y = y0;
    stem.castShadow = true;
    stem.receiveShadow = true;
    bodyGroup.add(stem);

    // Distinct archetype head for Pawn
    const headGeo =
      arch === 'crystalline'
        ? cachedGeo('p:oct', () => new THREE.OctahedronGeometry(0.145, 0))
        : arch === 'samurai' || arch === 'crusader'
          ? cachedGeo('p:helm', () => new THREE.CylinderGeometry(0.11, 0.14, 0.22, 8))
          : cachedGeo('p:sphere', () => new THREE.SphereGeometry(0.135, 16, 16));
    const head = new THREE.Mesh(headGeo, arch === 'scifi' ? mats.accent : mats.body);
    head.position.y = y0 + 0.56;
    head.castShadow = true;
    bodyGroup.add(head);

    if (arch === 'samurai' || arch === 'crusader' || arch === 'viking') {
      const brim = new THREE.Mesh(cachedGeo('p:brim', () => new THREE.ConeGeometry(0.19, 0.08, 8)), mats.accent);
      brim.position.y = y0 + 0.65;
      bodyGroup.add(brim);
    }
    const collar = new THREE.Mesh(cachedGeo('p:col', () => new THREE.TorusGeometry(0.11, 0.022, 8, 16)), mats.accent);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = y0 + 0.42;
    bodyGroup.add(collar);
  } else if (pieceType === 'r') {
    const y0 = addBasePlinth(bodyGroup, 0.33, 0.13, arch, mats);
    const towerSides = arch === 'egyptian' || arch === 'imperial' ? 4 : arch === 'crystalline' ? 6 : 16;
    const tower = new THREE.Mesh(
      cachedGeo(`r:tower:${towerSides}`, () => new THREE.CylinderGeometry(0.20, 0.25, 0.62, towerSides)),
      mats.body
    );
    tower.position.y = y0 + 0.31;
    tower.castShadow = true;
    tower.receiveShadow = true;
    bodyGroup.add(tower);

    // Turret platform
    const turret = new THREE.Group();
    turret.position.y = y0 + 0.64;
    const rim = new THREE.Mesh(
      cachedGeo(`r:rim:${towerSides}`, () => new THREE.CylinderGeometry(0.25, 0.21, 0.12, towerSides)),
      mats.accent
    );
    rim.castShadow = true;
    turret.add(rim);

    // Battlement merlons (6 distinct ramparts)
    const merlonGeo = cachedGeo('r:merlon', () => new THREE.BoxGeometry(0.085, 0.13, 0.085));
    const count = arch === 'imperial' || arch === 'egyptian' ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const m = new THREE.Mesh(merlonGeo, mats.body);
      m.position.set(Math.cos(ang) * 0.19, 0.10, Math.sin(ang) * 0.19);
      m.rotation.y = -ang;
      m.castShadow = true;
      turret.add(m);
    }
    bodyGroup.add(turret);
    headAccent = turret;

    const band = new THREE.Mesh(cachedGeo('r:band', () => new THREE.TorusGeometry(0.22, 0.025, 8, 16)), mats.accent);
    band.rotation.x = Math.PI / 2;
    band.position.y = y0 + 0.28;
    bodyGroup.add(band);
  } else if (pieceType === 'n') {
    const y0 = addBasePlinth(bodyGroup, 0.33, 0.13, arch, mats);
    buildKnightGeometry(bodyGroup, arch, mats, y0);
    // Orient knight so White faces -Z (toward Black) and Black faces +Z (toward White)
    bodyGroup.rotation.y = color === 'w' ? Math.PI : 0;
  } else if (pieceType === 'b') {
    const y0 = addBasePlinth(bodyGroup, 0.32, 0.13, arch, mats);
    const body = new THREE.Mesh(
      getLathe(`b:body:${segs}`, [
        [0.24, 0],
        [0.18, 0.24],
        [0.12, 0.56],
        [0.17, 0.64],
        [0.11, 0.70],
      ], segs),
      mats.body
    );
    body.position.y = y0;
    body.castShadow = true;
    body.receiveShadow = true;
    bodyGroup.add(body);

    const mitre = new THREE.Mesh(
      cachedGeo(`b:mitre:${segs}`, () => new THREE.ConeGeometry(0.16, 0.38, segs)),
      mats.body
    );
    mitre.position.y = y0 + 0.88;
    mitre.castShadow = true;
    bodyGroup.add(mitre);

    const sash = new THREE.Mesh(cachedGeo('b:sash', () => new THREE.TorusGeometry(0.16, 0.026, 8, 18)), mats.accent);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = y0 + 0.65;
    bodyGroup.add(sash);

    // Distinct diagonal mitre slice accent
    const slice = new THREE.Mesh(cachedGeo('b:slice', () => new THREE.BoxGeometry(0.035, 0.24, 0.22)), mats.accent);
    slice.position.set(0, y0 + 0.88, 0.06);
    slice.rotation.x = 0.42;
    bodyGroup.add(slice);

    const finial = new THREE.Mesh(cachedGeo('b:fin', () => new THREE.SphereGeometry(0.055, 12, 12)), mats.accent);
    finial.position.y = y0 + 1.09;
    bodyGroup.add(finial);
    headAccent = finial;
  } else if (pieceType === 'q') {
    const y0 = addBasePlinth(bodyGroup, 0.36, 0.15, arch, mats);
    const body = new THREE.Mesh(
      getLathe(`q:body:${segs}`, [
        [0.27, 0],
        [0.21, 0.22],
        [0.14, 0.66],
        [0.21, 0.78],
        [0.15, 0.88],
        [0.22, 1.02],
      ], segs),
      mats.body
    );
    body.position.y = y0;
    body.castShadow = true;
    body.receiveShadow = true;
    bodyGroup.add(body);

    const band1 = new THREE.Mesh(cachedGeo('q:b1', () => new THREE.TorusGeometry(0.20, 0.028, 10, 22)), mats.accent);
    band1.rotation.x = Math.PI / 2;
    band1.position.y = y0 + 0.76;
    bodyGroup.add(band1);

    // Coronet spikes
    const coronet = new THREE.Group();
    coronet.position.y = y0 + 1.04;
    const spikeGeo = cachedGeo('q:spike', () => new THREE.ConeGeometry(0.04, 0.18, 8));
    const beadGeo = cachedGeo('q:bead', () => new THREE.SphereGeometry(0.032, 8, 8));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = new THREE.Mesh(spikeGeo, mats.accent);
      sp.position.set(Math.cos(a) * 0.19, 0.07, Math.sin(a) * 0.19);
      sp.rotation.z = -Math.cos(a) * 0.28;
      sp.rotation.x = Math.sin(a) * 0.28;
      sp.castShadow = true;
      coronet.add(sp);
      const bd = new THREE.Mesh(beadGeo, mats.accent);
      bd.position.set(Math.cos(a) * 0.21, 0.16, Math.sin(a) * 0.21);
      coronet.add(bd);
    }
    const jewel = new THREE.Mesh(cachedGeo('q:jewel', () => new THREE.OctahedronGeometry(0.085, 0)), mats.accent);
    jewel.position.y = 0.10;
    coronet.add(jewel);
    bodyGroup.add(coronet);
    headAccent = coronet;
  } else {
    // King — tallest, broadest royal silhouette + bespoke collection crown finial
    const y0 = addBasePlinth(bodyGroup, 0.38, 0.16, arch, mats);
    const body = new THREE.Mesh(
      getLathe(`k:body:${segs}`, [
        [0.29, 0],
        [0.23, 0.26],
        [0.15, 0.74],
        [0.23, 0.88],
        [0.16, 0.98],
        [0.24, 1.15],
        [0.19, 1.22],
      ], segs),
      mats.body
    );
    body.position.y = y0;
    body.castShadow = true;
    body.receiveShadow = true;
    bodyGroup.add(body);

    const royalBelt = new THREE.Mesh(cachedGeo('k:belt', () => new THREE.TorusGeometry(0.22, 0.032, 10, 24)), mats.accent);
    royalBelt.rotation.x = Math.PI / 2;
    royalBelt.position.y = y0 + 0.86;
    bodyGroup.add(royalBelt);

    const crownCollar = new THREE.Mesh(cachedGeo('k:ccol', () => new THREE.TorusGeometry(0.23, 0.03, 10, 24)), mats.accent);
    crownCollar.rotation.x = Math.PI / 2;
    crownCollar.position.y = y0 + 1.16;
    bodyGroup.add(crownCollar);

    // Mantled shoulders / royal halo ring for certain archetypes
    if (arch === 'celestial' || arch === 'imperial' || arch === 'draconic' || arch === 'gothic') {
      const auraRing = new THREE.Mesh(cachedGeo('k:aura', () => new THREE.TorusGeometry(0.32, 0.02, 8, 28)), mats.accent);
      auraRing.position.y = y0 + 1.05;
      bodyGroup.add(auraRing);
      headAccent = auraRing;
    }

    addCrownFinial(bodyGroup, y0 + 1.22, collection.crownStyle, 1.0, mats);
  }

  // Soft contact grounding disc beneath each piece (subtle occlusion so nothing looks floating)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getProceduralTexture('contactShadow', '#000', '#000', maxAnisotropy),
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(
    cachedGeo('piece:shadow', () => new THREE.PlaneGeometry(0.95, 0.95)),
    shadowMat
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.008;
  root.add(shadowDisc);

  return { root, bodyGroup, headAccent, pieceType, color };
}
