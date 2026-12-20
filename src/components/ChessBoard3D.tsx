import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Chess } from 'chess.js';
import type {
  AnimationIntensity,
  CameraPreset,
  GraphicsQuality,
  PieceColor,
  PieceType,
} from '../types/chess';
import { getEnvironment } from '../three/environments';
import { buildChessPieceModel, type BuiltPieceRig } from '../three/pieceFactory';
import { buildEnvironmentWorld, type BuiltEnvironment } from '../three/environmentBuilder';
import { createCoordLabelTexture, getProceduralBumpTexture, getProceduralTexture } from '../three/textures';
import { squareToCoords, getCheckKingSquare } from '../chess/rules';

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
}

export interface ChessBoard3DProps {
  fen: string;
  orientation: PieceColor;
  selectedSquare: string | null;
  legalTargets: Array<{ to: string; isCapture: boolean }>;
  lastMove: { from: string; to: string } | null;
  onSquareClick: (square: string) => void;
  whitePieceSetId: string;
  blackPieceSetId: string;
  environmentId: string;
  cameraPreset: CameraPreset;
  animationIntensity: AnimationIntensity;
  graphicsQuality: GraphicsQuality;
  showLegalMoves: boolean;
  showLastMove: boolean;
  showCoordinates: boolean;
  ambientEffects: boolean;
  brightness: number;
  pieceScale: number;
  reducedMotion: boolean;
  blindfold?: boolean;
  arrows?: BoardArrow[];
  highlightSquares?: string[];
  autoOrbitPreview?: boolean;
  interactive?: boolean;
  className?: string;
}

const SQ_SIZE = 1.0;
const BOARD_OFFSET = 3.5;

function sqToWorld(sq: string): { x: number; z: number } {
  const { file, rank } = squareToCoords(sq);
  return {
    x: (file - BOARD_OFFSET) * SQ_SIZE,
    z: (BOARD_OFFSET - rank) * SQ_SIZE,
  };
}

function getCameraGoal(preset: CameraPreset, orientation: PieceColor): { pos: [number, number, number]; target: [number, number, number] } {
  const sign = orientation === 'w' ? 1 : -1;
  switch (preset) {
    case 'top':
      return { pos: [0, 12.2, 0.35 * sign], target: [0, 0, 0] };
    case 'isometric':
      return { pos: [7.6 * sign, 7.6, 7.6 * sign], target: [0, 0.1, 0] };
    case 'classic':
      return { pos: [0, 8.6, 7.6 * sign], target: [0, 0, 0] };
    case 'white_low':
      return { pos: [0, 3.6, 8.4], target: [0, 0.5, -0.5] };
    case 'black_low':
      return { pos: [0, 3.6, -8.4], target: [0, 0.5, 0.5] };
    case 'cinematic':
    default:
      return { pos: [2.2 * sign, 6.9, 8.5 * sign], target: [0, 0.25, 0] };
  }
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _tmpVec = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetCamLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface ActivePieceAnim {
  rig: BuiltPieceRig;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  elapsed: number;
  duration: number;
  isJump: boolean;
  isHeavy: boolean;
}

export const ChessBoard3D: React.FC<ChessBoard3DProps> = (props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  // Refs for imperative scene sync without recreating WebGLRenderer
  const sceneApiRef = useRef<{
    syncBoard: () => void;
    syncEnvironment: () => void;
    syncCameraPreset: () => void;
    syncHighlights: () => void;
    syncArrows: () => void;
    syncCoords: () => void;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08 * propsRef.current.brightness;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, propsRef.current.graphicsQuality === 'low' ? 1 : 2));
    renderer.shadowMap.enabled = !isSoftwareGl && propsRef.current.graphicsQuality !== 'low';
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();

    // Studio IBL reflections via RoomEnvironment so metallic gold, obsidian, and crystal shine!
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 180);
    const initialGoal = getCameraGoal(propsRef.current.cameraPreset, propsRef.current.orientation);
    camera.position.set(...initialGoal.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.2;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minPolarAngle = 0.08;
    controls.target.set(...initialGoal.target);
    controls.update();

    let camAnimating = false;
    controls.addEventListener('start', () => {
      camAnimating = false;
    });

    // Balanced 3-point warm/cool lighting rig
    const keyLight = new THREE.DirectionalLight(0xffe6c2, 2.4);
    keyLight.position.set(8, 15, 10);
    keyLight.castShadow = !isSoftwareGl && propsRef.current.graphicsQuality !== 'low';
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    const d = 6.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xa4b8d6, 0x4a3d31, 0.95);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xc4d8f2, 0.85);
    rimLight.position.set(-10, 9, -12);
    scene.add(rimLight);

    // Physical Board Group
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const squareMeshes = new Map<string, THREE.Mesh>();
    const squareHitboxes: THREE.Mesh[] = [];
    const lightSqGeo = new THREE.BoxGeometry(SQ_SIZE, 0.24, SQ_SIZE);
    const hitboxGeo = new THREE.PlaneGeometry(SQ_SIZE, SQ_SIZE);
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });

    const tileBump = getProceduralBumpTexture('boardSquare', maxAnisotropy);
    const lightSqMat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.1, bumpMap: tileBump, bumpScale: 0.014 });
    const darkSqMat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.1, bumpMap: tileBump, bumpScale: 0.014 });
    const frameMat = new THREE.MeshStandardMaterial({ roughness: 0.56, metalness: 0.18, bumpMap: getProceduralBumpTexture('wood', maxAnisotropy), bumpScale: 0.012 });
    const trimMat = new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.86, bumpMap: getProceduralBumpTexture('brushedMetal', maxAnisotropy), bumpScale: 0.008 });

    // Build outer beveled frame + inner brass bezel
    const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.56, 9.2), frameMat);
    outerFrame.position.y = -0.34;
    outerFrame.receiveShadow = true;
    outerFrame.castShadow = true;
    boardGroup.add(outerFrame);

    const brassBorder = new THREE.Mesh(new THREE.BoxGeometry(8.24, 0.26, 8.24), trimMat);
    brassBorder.position.y = -0.14;
    brassBorder.receiveShadow = true;
    boardGroup.add(brassBorder);

    // Build 64 physical tiles + invisible raycast planes
    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        const sq = `${String.fromCharCode(97 + file)}${rank + 1}`;
        const isLight = (file + rank) % 2 === 1;
        const tile = new THREE.Mesh(lightSqGeo, isLight ? lightSqMat : darkSqMat);
        const x = (file - BOARD_OFFSET) * SQ_SIZE;
        const z = (BOARD_OFFSET - rank) * SQ_SIZE;
        tile.position.set(x, -0.12, z);
        tile.receiveShadow = true;
        tile.userData.square = sq;
        boardGroup.add(tile);
        squareMeshes.set(sq, tile);

        const hb = new THREE.Mesh(hitboxGeo, hitboxMat);
        hb.rotation.x = -Math.PI / 2;
        hb.position.set(x, 0.015, z);
        hb.userData.square = sq;
        boardGroup.add(hb);
        squareHitboxes.push(hb);
      }
    }

    // Highlight overlays, legal move discs, coordinate decals, arrows
    const highlightGroup = new THREE.Group();
    const arrowGroup = new THREE.Group();
    const coordGroup = new THREE.Group();
    const piecesGroup = new THREE.Group();
    boardGroup.add(highlightGroup, arrowGroup, coordGroup, piecesGroup);

    const hlGeo = new THREE.PlaneGeometry(0.96, 0.96);
    const dotGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20);
    const ringGeo = new THREE.TorusGeometry(0.38, 0.055, 8, 28);

    // Active piece rigs mapped by square + 3D capture burst sparks
    let pieceRigs = new Map<string, BuiltPieceRig>();
    let activeAnims: ActivePieceAnim[] = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.065, 0);
    const sparks: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number }> = [];
    let shakeTimer = 0;
    let shakeStrength = 0;

    const spawnCaptureBurst = (x: number, z: number, colorHex: number, count = 16) => {
      if (propsRef.current.reducedMotion || propsRef.current.animationIntensity === 'competitive') return;
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
        const m = new THREE.Mesh(sparkGeo, mat);
        m.position.set(x, 0.35, z);
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 1.6 + Math.random() * 2.4;
        const vel = new THREE.Vector3(Math.cos(angle) * speed, 2.2 + Math.random() * 2.5, Math.sin(angle) * speed);
        boardGroup.add(m);
        sparks.push({ mesh: m, vel, life: 0, maxLife: 0.48 + Math.random() * 0.22 });
      }
      shakeTimer = 0.28;
      shakeStrength = 0.085;
    };

    let currentEnvWorld: BuiltEnvironment | null = null;
    let lastWhiteSet = '';
    let lastBlackSet = '';
    let lastFen = '';
    let disposed = false;

    const clearGroup = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        const child = grp.children[0];
        grp.remove(child);
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material;
          if (mat && !Array.isArray(mat) && mat !== lightSqMat && mat !== darkSqMat) {
            mat.dispose();
          }
        }
      }
    };

    const syncCoords = () => {
      clearGroup(coordGroup);
      if (!propsRef.current.showCoordinates) return;
      const env = getEnvironment(propsRef.current.environmentId);
      const orient = propsRef.current.orientation;
      const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      const labelGeo = new THREE.PlaneGeometry(0.42, 0.42);
      for (let i = 0; i < 8; i++) {
        const fileChar = files[i];
        const fTex = createCoordLabelTexture(fileChar, env.trimColor);
        const fMat = new THREE.MeshBasicMaterial({ map: fTex, transparent: true, opacity: 0.85, depthWrite: false });
        const fMesh = new THREE.Mesh(labelGeo, fMat);
        fMesh.rotation.x = -Math.PI / 2;
        const fx = (i - BOARD_OFFSET) * SQ_SIZE;
        fMesh.position.set(fx, -0.05, orient === 'w' ? 4.35 : -4.35);
        coordGroup.add(fMesh);

        const rankChar = String(i + 1);
        const rTex = createCoordLabelTexture(rankChar, env.trimColor);
        const rMat = new THREE.MeshBasicMaterial({ map: rTex, transparent: true, opacity: 0.85, depthWrite: false });
        const rMesh = new THREE.Mesh(labelGeo, rMat);
        rMesh.rotation.x = -Math.PI / 2;
        const rz = (BOARD_OFFSET - i) * SQ_SIZE;
        rMesh.position.set(orient === 'w' ? -4.35 : 4.35, -0.05, rz);
        coordGroup.add(rMesh);
      }
    };

    const syncEnvironment = () => {
      if (currentEnvWorld) {
        currentEnvWorld.dispose();
        currentEnvWorld = null;
      }
      const env = getEnvironment(propsRef.current.environmentId);
      keyLight.color.set(env.keyColor);
      keyLight.intensity = env.keyIntensity * propsRef.current.brightness;
      hemiLight.color.set(env.hemiSky);
      hemiLight.groundColor.set(env.hemiGround);
      rimLight.color.set(env.rimColor);
      renderer.toneMappingExposure = 1.06 * propsRef.current.brightness;

      lightSqMat.color.set(env.lightSq);
      lightSqMat.map = getProceduralTexture('boardSquare', env.lightSq, env.darkSq, maxAnisotropy);
      lightSqMat.roughness = env.boardRoughness;
      lightSqMat.metalness = env.boardMetalness;
      lightSqMat.needsUpdate = true;

      darkSqMat.color.set(env.darkSq);
      darkSqMat.map = getProceduralTexture('boardSquare', env.darkSq, env.lightSq, maxAnisotropy);
      darkSqMat.roughness = Math.max(0.18, env.boardRoughness - 0.04);
      darkSqMat.metalness = env.boardMetalness;
      darkSqMat.needsUpdate = true;

      frameMat.color.set(env.frameColor);
      frameMat.map = getProceduralTexture('wood', env.frameColor, env.trimColor, maxAnisotropy);
      frameMat.needsUpdate = true;

      trimMat.color.set(env.trimColor);
      trimMat.needsUpdate = true;

      currentEnvWorld = buildEnvironmentWorld(
        env,
        scene,
        maxAnisotropy,
        propsRef.current.ambientEffects && !propsRef.current.reducedMotion
      );
      syncCoords();
    };

    const syncHighlights = () => {
      clearGroup(highlightGroup);
      const { selectedSquare, legalTargets, lastMove, showLastMove, showLegalMoves, fen, highlightSquares } = propsRef.current;

      if (showLastMove && lastMove) {
        for (const sq of [lastMove.from, lastMove.to]) {
          const { x, z } = sqToWorld(sq);
          const m = new THREE.Mesh(
            hlGeo,
            new THREE.MeshBasicMaterial({ color: 0xd9a845, transparent: true, opacity: 0.34, depthWrite: false })
          );
          m.rotation.x = -Math.PI / 2;
          m.position.set(x, 0.012, z);
          highlightGroup.add(m);
        }
      }

      if (highlightSquares && highlightSquares.length) {
        for (const sq of highlightSquares) {
          const { x, z } = sqToWorld(sq);
          const m = new THREE.Mesh(
            hlGeo,
            new THREE.MeshBasicMaterial({ color: 0x5ea3bf, transparent: true, opacity: 0.32, depthWrite: false })
          );
          m.rotation.x = -Math.PI / 2;
          m.position.set(x, 0.014, z);
          highlightGroup.add(m);
        }
      }

      if (selectedSquare) {
        const { x, z } = sqToWorld(selectedSquare);
        const m = new THREE.Mesh(
          hlGeo,
          new THREE.MeshBasicMaterial({ color: 0xe6bf5e, transparent: true, opacity: 0.55, depthWrite: false })
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.016, z);
        highlightGroup.add(m);
      }

      try {
        const chess = new Chess(fen);
        const checkSq = getCheckKingSquare(chess);
        if (checkSq) {
          const { x, z } = sqToWorld(checkSq);
          const m = new THREE.Mesh(
            hlGeo,
            new THREE.MeshBasicMaterial({ color: 0xd9453b, transparent: true, opacity: 0.58, depthWrite: false })
          );
          m.rotation.x = -Math.PI / 2;
          m.position.set(x, 0.018, z);
          highlightGroup.add(m);
        }
      } catch {
        // ignore bad FEN
      }

      if (showLegalMoves && legalTargets.length > 0) {
        for (const t of legalTargets) {
          const { x, z } = sqToWorld(t.to);
          if (t.isCapture) {
            const ring = new THREE.Mesh(
              ringGeo,
              new THREE.MeshBasicMaterial({ color: 0xe05d4e, transparent: true, opacity: 0.85, depthWrite: false })
            );
            ring.rotation.x = Math.PI / 2;
            ring.position.set(x, 0.045, z);
            highlightGroup.add(ring);
          } else {
            const disc = new THREE.Mesh(
              dotGeo,
              new THREE.MeshBasicMaterial({ color: 0xe6c367, transparent: true, opacity: 0.78, depthWrite: false })
            );
            disc.position.set(x, 0.03, z);
            highlightGroup.add(disc);
          }
        }
      }
    };

    const syncArrows = () => {
      clearGroup(arrowGroup);
      const arrows = propsRef.current.arrows;
      if (!arrows || arrows.length === 0) return;

      for (const a of arrows) {
        const s = sqToWorld(a.from);
        const e = sqToWorld(a.to);
        const dx = e.x - s.x;
        const dz = e.z - s.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.1) continue;
        const ang = Math.atan2(dx, dz);
        const color = new THREE.Color(a.color || '#c8a256');
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false });

        const shaftLen = Math.max(0.1, len - 0.36);
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, shaftLen), mat);
        shaft.position.set(s.x + (dx / len) * (shaftLen / 2), 0.18, s.z + (dz / len) * (shaftLen / 2));
        shaft.rotation.y = ang;
        arrowGroup.add(shaft);

        const head = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 4), mat);
        head.rotation.x = Math.PI / 2;
        head.rotation.z = -ang;
        head.position.set(e.x - (dx / len) * 0.2, 0.18, e.z - (dz / len) * 0.2);
        arrowGroup.add(head);
      }
    };

    const syncBoard = () => {
      const { fen, whitePieceSetId, blackPieceSetId, pieceScale, blindfold, lastMove, animationIntensity, reducedMotion } = propsRef.current;
      let chess: Chess;
      try {
        chess = new Chess(fen);
      } catch {
        return;
      }

      const skinsChanged = whitePieceSetId !== lastWhiteSet || blackPieceSetId !== lastBlackSet;
      if (skinsChanged) {
        for (const rig of pieceRigs.values()) piecesGroup.remove(rig.root);
        pieceRigs.clear();
        activeAnims = [];
        lastWhiteSet = whitePieceSetId;
        lastBlackSet = blackPieceSetId;
      }

      const animDuration =
        reducedMotion || animationIntensity === 'competitive'
          ? 0.08
          : animationIntensity === 'classic'
            ? 0.24
            : 0.40;

      const board = chess.board();
      const targetSquares = new Map<string, { type: PieceType; color: PieceColor }>();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sqObj = board[r][c];
          if (sqObj) targetSquares.set(sqObj.square, { type: sqObj.type, color: sqObj.color });
        }
      }

      // Check if we can smoothly animate lastMove piece from -> to!
      let movedRig: BuiltPieceRig | null = null;
      if (!skinsChanged && lastMove && fen !== lastFen) {
        const prev = pieceRigs.get(lastMove.from);
        const targetInfo = targetSquares.get(lastMove.to);
        if (prev && targetInfo && prev.color === targetInfo.color && prev.pieceType === targetInfo.type) {
          // Remove captured piece at destination if any + spawn dramatic 3D spark burst
          const victim = pieceRigs.get(lastMove.to);
          const t = sqToWorld(lastMove.to);
          if (victim) {
            piecesGroup.remove(victim.root);
            pieceRigs.delete(lastMove.to);
            spawnCaptureBurst(t.x, t.z, 0xe8bc5b, 18);
          } else if (chess.inCheck()) {
            spawnCaptureBurst(t.x, t.z, 0xe8584e, 14);
          }
          pieceRigs.delete(lastMove.from);
          pieceRigs.set(lastMove.to, prev);
          const f = sqToWorld(lastMove.from);
          activeAnims = activeAnims.filter((a) => a.rig !== prev);
          activeAnims.push({
            rig: prev,
            fromX: f.x,
            fromZ: f.z,
            toX: t.x,
            toZ: t.z,
            elapsed: 0,
            duration: animDuration,
            isJump: prev.pieceType === 'n',
            isHeavy: prev.pieceType === 'r',
          });
          movedRig = prev;
        }
      }

      // Remove pieces no longer matching
      for (const [sq, rig] of [...pieceRigs.entries()]) {
        const want = targetSquares.get(sq);
        if (!want || want.type !== rig.pieceType || want.color !== rig.color) {
          piecesGroup.remove(rig.root);
          pieceRigs.delete(sq);
        }
      }

      // Add missing pieces
      for (const [sq, info] of targetSquares.entries()) {
        const existing = pieceRigs.get(sq);
        const { x, z } = sqToWorld(sq);
        if (existing) {
          existing.root.visible = !blindfold;
          existing.root.scale.setScalar(pieceScale);
          if (existing !== movedRig && !activeAnims.some((a) => a.rig === existing)) {
            existing.root.position.set(x, 0, z);
          }
          continue;
        }
        const setId = info.color === 'w' ? whitePieceSetId : blackPieceSetId;
        const rig = buildChessPieceModel(info.type, info.color, setId, maxAnisotropy);
        rig.root.position.set(x, 0, z);
        rig.root.scale.setScalar(pieceScale);
        rig.root.visible = !blindfold;
        piecesGroup.add(rig.root);
        pieceRigs.set(sq, rig);
      }

      lastFen = fen;
      syncHighlights();
    };

    const syncCameraPreset = () => {
      if (propsRef.current.cameraPreset === 'free') return;
      const g = getCameraGoal(propsRef.current.cameraPreset, propsRef.current.orientation);
      _targetCamPos.set(...g.pos);
      _targetCamLook.set(...g.target);
      camAnimating = true;
    };

    sceneApiRef.current = {
      syncBoard,
      syncEnvironment,
      syncCameraPreset,
      syncHighlights,
      syncArrows,
      syncCoords,
    };

    syncEnvironment();
    syncBoard();
    syncArrows();

    // Pointer interaction (click vs drag distinguish)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!propsRef.current.interactive) return;
      const threshold = e.pointerType === 'touch' ? 16 : 8;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > threshold) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(squareHitboxes, false);
      if (hits.length > 0) {
        const sq = hits[0].object.userData.square as string | undefined;
        if (sq) propsRef.current.onSquareClick(sq);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive viewport
    const ro = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // WebGL context loss safety
    const onContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Main 60fps loop with software-WebGL afterDraw pacing
    let frameId = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsedTotal += dt;

      // Auto-orbit for atmospheric title screen preview
      if (propsRef.current.autoOrbitPreview && !camAnimating) {
        const ang = elapsedTotal * 0.14;
        camera.position.x = Math.sin(ang) * 10.6;
        camera.position.z = Math.cos(ang) * 10.6;
        camera.position.y = 6.2 + Math.sin(elapsedTotal * 0.25) * 0.45;
        controls.target.set(0, 0.25, 0);
      }

      // Smooth exponentially damped camera transition
      if (camAnimating) {
        const alpha = 1 - Math.exp(-7 * dt);
        camera.position.lerp(_targetCamPos, alpha);
        controls.target.lerp(_targetCamLook, alpha);
        if (camera.position.distanceTo(_targetCamPos) < 0.04) {
          camAnimating = false;
        }
      }

      controls.update();

      // Animate moving pieces with distinct per-role physics
      for (let i = activeAnims.length - 1; i >= 0; i--) {
        const a = activeAnims[i];
        a.elapsed += dt;
        const t = Math.min(1, a.elapsed / a.duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const x = THREE.MathUtils.lerp(a.fromX, a.toX, eased);
        const z = THREE.MathUtils.lerp(a.fromZ, a.toZ, eased);
        const arcHeight = a.isJump ? 1.45 : a.isHeavy ? 0.12 : 0.42;
        const y = Math.sin(t * Math.PI) * arcHeight;
        a.rig.root.position.set(x, y, z);

        if (a.isJump) {
          a.rig.bodyGroup.rotation.x = Math.sin(t * Math.PI * 2) * 0.18;
        } else if (a.isHeavy && t > 0.85) {
          a.rig.bodyGroup.scale.y = 1 - Math.sin((t - 0.85) / 0.15 * Math.PI) * 0.06;
        }

        if (t >= 1) {
          a.rig.root.position.set(a.toX, 0, a.toZ);
          a.rig.bodyGroup.rotation.x = 0;
          a.rig.bodyGroup.scale.set(1, 1, 1);
          activeAnims.splice(i, 1);
        }
      }

      // Subtle distinct idle animations per piece role
      const animateIdle = !propsRef.current.reducedMotion && propsRef.current.animationIntensity !== 'competitive';
      const selectedSq = propsRef.current.selectedSquare;
      for (const [sq, rig] of pieceRigs.entries()) {
        const isSel = sq === selectedSq;
        const targetLift = isSel ? 0.28 + Math.sin(elapsedTotal * 5) * 0.04 : 0;
        const isMoving = activeAnims.some((a) => a.rig === rig);
        if (!isMoving) {
          _tmpVec.set(rig.root.position.x, targetLift, rig.root.position.z);
          rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, targetLift, 12, dt);
        }

        if (animateIdle) {
          if (rig.pieceType === 'k' || rig.pieceType === 'q') {
            if (rig.headAccent) rig.headAccent.rotation.y += dt * (rig.pieceType === 'q' ? 0.65 : 0.4);
          } else if (rig.pieceType === 'r' && rig.headAccent) {
            rig.headAccent.rotation.y = Math.sin(elapsedTotal * 0.45 + rig.root.position.x) * 0.22;
          } else if (rig.pieceType === 'n') {
            rig.bodyGroup.position.y = Math.max(0, Math.sin(elapsedTotal * 1.9 + rig.root.position.x * 2) * 0.018);
          } else if (rig.pieceType === 'b' && rig.headAccent) {
            rig.headAccent.position.y = 1.22 + Math.sin(elapsedTotal * 2.2 + rig.root.position.z) * 0.02;
          }
        }
      }

      // Ambient world motion (particles & celestial rings/braziers)
      if (currentEnvWorld && !propsRef.current.reducedMotion && propsRef.current.ambientEffects) {
        for (let i = 0; i < currentEnvWorld.orbiters.length; i++) {
          const obj = currentEnvWorld.orbiters[i];
          obj.rotation.z += dt * (i % 2 === 0 ? 0.08 : -0.05);
          obj.rotation.y += dt * 0.12;
        }
        if (currentEnvWorld.particles && currentEnvWorld.particleVelY !== 0) {
          const attr = currentEnvWorld.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          const vy = currentEnvWorld.particleVelY;
          for (let i = 0; i < arr.length; i += 3) {
            arr[i + 1] += vy * dt;
            if (vy < 0 && arr[i + 1] < -1.2) arr[i + 1] = 15;
            if (vy > 0 && arr[i + 1] > 15) arr[i + 1] = -1.0;
          }
          attr.needsUpdate = true;
        }
      }

      // Update 3D capture sparks & impact shake
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        const p = s.life / s.maxLife;
        if (p >= 1) {
          boardGroup.remove(s.mesh);
          (s.mesh.material as THREE.Material).dispose();
          sparks.splice(i, 1);
          continue;
        }
        s.vel.y -= 9.5 * dt;
        s.mesh.position.addScaledVector(s.vel, dt);
        s.mesh.rotation.x += dt * 7;
        s.mesh.rotation.y += dt * 5;
        s.mesh.scale.setScalar(1 - p * 0.78);
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - p;
      }

      if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - dt);
        const decay = shakeTimer / 0.28;
        boardGroup.position.set(
          Math.sin(elapsedTotal * 62) * shakeStrength * decay,
          0,
          Math.cos(elapsedTotal * 53) * shakeStrength * decay
        );
      } else {
        boardGroup.position.set(0, 0, 0);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      currentEnvWorld?.dispose();
      envRT.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // Reactive syncs without recreating WebGL context
  useEffect(() => {
    sceneApiRef.current?.syncBoard();
  }, [props.fen, props.whitePieceSetId, props.blackPieceSetId, props.pieceScale, props.blindfold]);

  useEffect(() => {
    sceneApiRef.current?.syncEnvironment();
  }, [props.environmentId, props.ambientEffects, props.brightness, props.reducedMotion]);

  useEffect(() => {
    sceneApiRef.current?.syncCameraPreset();
    sceneApiRef.current?.syncCoords();
  }, [props.cameraPreset, props.orientation, props.showCoordinates]);

  useEffect(() => {
    sceneApiRef.current?.syncHighlights();
  }, [props.selectedSquare, props.legalTargets, props.lastMove, props.showLegalMoves, props.showLastMove, props.highlightSquares, props.fen]);

  useEffect(() => {
    sceneApiRef.current?.syncArrows();
  }, [props.arrows]);

  return <div ref={containerRef} className={`${props.className || 'w-full h-full'} touch-none select-none`} />;
};
