import * as THREE from 'three';
import type { EnvironmentSpec } from './environments';
import { getProceduralTexture, createSkyGradientTexture } from './textures';

export interface BuiltEnvironment {
  group: THREE.Group;
  particles: THREE.Points | null;
  particleVelY: number;
  orbiters: THREE.Object3D[];
  dispose: () => void;
}

export function buildEnvironmentWorld(
  spec: EnvironmentSpec,
  scene: THREE.Scene,
  maxAnisotropy: number,
  enableParticles: boolean
): BuiltEnvironment {
  const group = new THREE.Group();
  const orbiters: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Sky gradient dome + horizon-matched FogExp2
  const skyTex = createSkyGradientTexture(spec.skyTop, spec.skyHorizon, spec.fogColor);
  const skyGeo = new THREE.SphereGeometry(95, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  scene.background = new THREE.Color(spec.fogColor);
  scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity);

  // Extended natural terrain plane fading into horizon fog (never a floating wall box!)
  const groundTex = getProceduralTexture('stone', spec.groundColor, spec.skyHorizon, maxAnisotropy);
  groundTex.repeat.set(16, 16);
  const groundGeo = new THREE.CircleGeometry(90, 48);
  const groundMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.groundColor),
    map: groundTex,
    roughness: 0.92,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.15;
  ground.receiveShadow = true;
  group.add(ground);
  disposables.push(groundGeo, groundMat);

  // Shared biome materials
  const pillarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.accentPropColor),
    roughness: 0.68,
    metalness: spec.biome === 'cyber' || spec.biome === 'cosmic' ? 0.55 : 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.trimColor),
    roughness: 0.28,
    metalness: 0.80,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.frameColor),
    roughness: 0.78,
    metalness: 0.08,
  });
  disposables.push(pillarMat, trimMat, stoneMat);

  const ringRadius = 11.5;

  if (spec.biome === 'cosmic' || spec.biome === 'cyber' || spec.biome === 'sky') {
    // Rotating celestial orrery / orbital rings around the arena
    for (let i = 0; i < 2; i++) {
      const rGeo = new THREE.TorusGeometry(10.5 + i * 2.8, 0.09 + i * 0.03, 12, 72);
      const ring = new THREE.Mesh(rGeo, trimMat);
      ring.rotation.x = Math.PI / 2 + (i === 0 ? 0.28 : -0.22);
      ring.position.y = 1.6 + i * 0.9;
      group.add(ring);
      orbiters.push(ring);
      disposables.push(rGeo);
    }

    // Floating monolith pylons
    const pylonGeo = new THREE.OctahedronGeometry(1.1, 0);
    disposables.push(pylonGeo);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const m = new THREE.Mesh(pylonGeo, pillarMat);
      m.scale.set(0.7, 2.8, 0.7);
      m.position.set(Math.cos(ang) * (ringRadius + 2.5), 1.8 + Math.sin(i * 1.4) * 1.6, Math.sin(ang) * (ringRadius + 2.5));
      m.castShadow = true;
      group.add(m);
    }
  } else if (spec.biome === 'castle' || spec.biome === 'gothic' || spec.biome === 'colosseum' || spec.biome === 'temple' || spec.biome === 'museum' || spec.biome === 'library') {
    // Monumental colonnade ring with capitals & lintels
    const colGeo = new THREE.CylinderGeometry(0.46, 0.54, 7.2, 12);
    const capGeo = new THREE.BoxGeometry(1.5, 0.45, 1.5);
    const bannerGeo = new THREE.PlaneGeometry(1.1, 3.2);
    const bannerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.accentPropColor),
      roughness: 0.75,
      side: THREE.DoubleSide,
    });
    disposables.push(colGeo, capGeo, bannerGeo, bannerMat);

    const count = spec.biome === 'colosseum' ? 12 : 8;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const colGroup = new THREE.Group();
      colGroup.position.set(Math.cos(ang) * (ringRadius + 1.5), -1.15, Math.sin(ang) * (ringRadius + 1.5));

      const shaft = new THREE.Mesh(colGeo, stoneMat);
      shaft.position.y = 3.6;
      shaft.castShadow = true;
      colGroup.add(shaft);

      const cap = new THREE.Mesh(capGeo, trimMat);
      cap.position.y = 7.3;
      colGroup.add(cap);

      // Banners for castle/gothic/colosseum
      if (i % 2 === 0 && (spec.biome === 'castle' || spec.biome === 'gothic')) {
        const b = new THREE.Mesh(bannerGeo, bannerMat);
        b.position.set(0, 4.4, 0.75);
        b.lookAt(0, 4.4, 0);
        colGroup.add(b);
        orbiters.push(b);
      }

      group.add(colGroup);
    }

    // Surrounding elevated pedestal ring
    const deckGeo = new THREE.CylinderGeometry(8.8, 9.6, 0.6, 24);
    const deck = new THREE.Mesh(deckGeo, stoneMat);
    deck.position.y = -0.9;
    deck.receiveShadow = true;
    group.add(deck);
    disposables.push(deckGeo);
  } else if (spec.biome === 'desert' || spec.biome === 'volcanic' || spec.biome === 'crystal' || spec.biome === 'nordic') {
    // Faceted spires, pyramids, glaciers, or crystal formations ringed via InstancedMesh
    const spireGeo =
      spec.biome === 'desert'
        ? new THREE.ConeGeometry(3.8, 9.5, 4)
        : new THREE.ConeGeometry(1.8, 8.5, spec.biome === 'crystal' ? 6 : 7);
    const count = 14;
    const inst = new THREE.InstancedMesh(spireGeo, spec.biome === 'nordic' ? pillarMat : stoneMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.15;
      const dist = 14 + (i % 3) * 5.5;
      const scale = 0.7 + ((i * 37) % 10) * 0.08;
      dummy.position.set(Math.cos(ang) * dist, -1.15 + scale * 3.0, Math.sin(ang) * dist);
      dummy.rotation.y = ang * 1.5;
      dummy.scale.set(scale, scale * (0.9 + (i % 2) * 0.35), scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
    disposables.push(spireGeo);

    // Warm glowing braziers on board corners for desert/volcanic
    const brazierGeo = new THREE.CylinderGeometry(0.42, 0.28, 1.3, 8);
    const emberGeo = new THREE.OctahedronGeometry(0.32, 0);
    const emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(spec.particleColor) });
    disposables.push(brazierGeo, emberGeo, emberMat);
    const corners = [
      [-6.2, -6.2],
      [6.2, -6.2],
      [-6.2, 6.2],
      [6.2, 6.2],
    ];
    for (const [cx, cz] of corners) {
      const bg = new THREE.Group();
      bg.position.set(cx, -0.5, cz);
      const ped = new THREE.Mesh(brazierGeo, trimMat);
      const flame = new THREE.Mesh(emberGeo, emberMat);
      flame.position.y = 0.9;
      bg.add(ped, flame);
      group.add(bg);
      orbiters.push(flame);
    }
  } else {
    // Organic groves: cherry blossom, jungle, eastern, world tree, atlantis, prehistoric
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.52, 5.2, 8);
    const crownGeo = new THREE.DodecahedronGeometry(2.4, 1);
    const count = 12;
    const trunks = new THREE.InstancedMesh(trunkGeo, stoneMat, count);
    const crowns = new THREE.InstancedMesh(crownGeo, pillarMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = 12.5 + (i % 2) * 3.5;
      const s = 0.8 + ((i * 19) % 7) * 0.08;
      dummy.position.set(Math.cos(ang) * dist, 1.4, Math.sin(ang) * dist);
      dummy.rotation.y = ang;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.y = 4.6 + s * 0.6;
      dummy.scale.set(s * 1.15, s * 0.78, s * 1.15);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks, crowns);
    disposables.push(trunkGeo, crownGeo);
  }

  // Subtle ambient particle system (dust motes, snow, rain, embers, cherry petals, stars, bubbles)
  let particles: THREE.Points | null = null;
  let particleVelY = 0;
  if (enableParticles && spec.particle !== 'none') {
    const pCount = spec.particle === 'stars' ? 420 : spec.particle === 'rain' ? 280 : 180;
    const pos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const spread = spec.particle === 'stars' ? 75 : 26;
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = spec.particle === 'stars' ? Math.random() * 45 - 4 : Math.random() * 16 - 1;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({
      color: new THREE.Color(spec.particleColor),
      size: spec.particle === 'rain' ? 0.08 : spec.particle === 'stars' ? 0.24 : spec.particle === 'petals' ? 0.16 : 0.11,
      transparent: true,
      opacity: spec.particle === 'stars' ? 0.85 : 0.65,
      depthWrite: false,
    });
    particles = new THREE.Points(pGeo, pMat);
    group.add(particles);
    disposables.push(pGeo, pMat);

    particleVelY =
      spec.particle === 'rain'
        ? -9.5
        : spec.particle === 'snow'
          ? -1.2
          : spec.particle === 'petals' || spec.particle === 'leaves'
            ? -0.8
            : spec.particle === 'embers' || spec.particle === 'bubbles'
              ? 1.15
              : spec.particle === 'stars'
                ? 0
                : 0.18;
  }

  scene.add(group);

  return {
    group,
    particles,
    particleVelY,
    orbiters,
    dispose: () => {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}
