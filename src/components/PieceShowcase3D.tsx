import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildChessPieceModel } from '../three/pieceFactory';
import type { PieceType } from '../types/chess';

interface PieceShowcase3DProps {
  collectionId: string;
  side: 'w' | 'b' | 'both';
  className?: string;
}

export const PieceShowcase3D: React.FC<PieceShowcase3DProps> = ({ collectionId, side, className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const maxAnisoRef = useRef(4);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSw = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = container.clientWidth || 400;
    const h = container.clientHeight || 300;
    const renderer = new THREE.WebGLRenderer({ antialias: !isSw, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    maxAnisoRef.current = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#11141c');
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 80);
    camera.position.set(0, 2.5, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSw;
    controls.minDistance = 2.8;
    controls.maxDistance = 12;
    controls.target.set(0, 0.72, 0);
    controls.update();

    const key = new THREE.DirectionalLight(0xffe8c7, 2.6);
    key.position.set(5, 8, 6);
    const rim = new THREE.DirectionalLight(0xbdd5f5, 1.1);
    rim.position.set(-5, 5, -6);
    const hemi = new THREE.HemisphereLight(0xc2d1e8, 0x2e2822, 0.9);
    scene.add(key, rim, hemi);

    // Pedestal disc
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 0.24, 36),
      new THREE.MeshStandardMaterial({ color: '#1a1e28', roughness: 0.42, metalness: 0.35 })
    );
    ped.position.y = -0.12;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.38, 0.04, 10, 48),
      new THREE.MeshStandardMaterial({ color: '#c8a256', roughness: 0.24, metalness: 0.85 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ped, ring);

    const showcaseGroup = new THREE.Group();
    scene.add(showcaseGroup);
    groupRef.current = showcaseGroup;

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const cw = container.clientWidth || 1;
      const ch = container.clientHeight || 1;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    });
    ro.observe(container);

    let disposed = false;
    let fid = 0;
    const tick = () => {
      if (disposed) return;
      if (groupRef.current) groupRef.current.rotation.y += 0.004;
      controls.update();
      renderer.render(scene, camera);
      if (isSw) fid = window.setTimeout(tick, 90);
      else fid = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(fid);
      clearTimeout(fid);
      ro.disconnect();
      envTex.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    while (grp.children.length > 0) grp.remove(grp.children[0]);

    const roles: PieceType[] = ['p', 'r', 'n', 'b', 'q', 'k'];
    if (side === 'both') {
      roles.forEach((pt, idx) => {
        const x = (idx - 2.5) * 0.92;
        const wRig = buildChessPieceModel(pt, 'w', collectionId, maxAnisoRef.current);
        wRig.root.position.set(x, 0, 0.72);
        const bRig = buildChessPieceModel(pt, 'b', collectionId, maxAnisoRef.current);
        bRig.root.position.set(x, 0, -0.72);
        grp.add(wRig.root, bRig.root);
      });
    } else {
      roles.forEach((pt, idx) => {
        const x = (idx - 2.5) * 0.95;
        const rig = buildChessPieceModel(pt, side, collectionId, maxAnisoRef.current);
        rig.root.position.set(x, 0, 0);
        grp.add(rig.root);
      });
    }
  }, [collectionId, side]);

  return <div ref={containerRef} className={className || 'w-full h-full'} />;
};
