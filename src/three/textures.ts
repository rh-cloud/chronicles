import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();
const bumpCache = new Map<string, THREE.CanvasTexture>();

function makeNoiseCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  return canvas;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export type ProceduralTexKind =
  | 'marble'
  | 'wood'
  | 'brushedMetal'
  | 'stone'
  | 'crystal'
  | 'obsidian'
  | 'jade'
  | 'boardSquare'
  | 'contactShadow';

export function getProceduralTexture(
  kind: ProceduralTexKind,
  baseHex: string,
  veinHex: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `${kind}:${baseHex}:${veinHex}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const size = kind === 'contactShadow' ? 128 : 512;
  const canvas = makeNoiseCanvas(size, (ctx, s) => {
    if (kind === 'contactShadow') {
      const grad = ctx.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s * 0.49);
      grad.addColorStop(0, 'rgba(0,0,0,0.65)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.24)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
      return;
    }

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);

    if (kind === 'marble' || kind === 'obsidian' || kind === 'jade' || kind === 'boardSquare') {
      // Multi-layered soft mineral clouds
      for (let i = 0; i < 140; i++) {
        ctx.globalAlpha = kind === 'obsidian' ? 0.04 : 0.065;
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : veinHex;
        const cx = hash(i * 17.7) * s;
        const cy = hash(i * 23.3) * s;
        const r = 10 + hash(i * 4.1) * 44;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, i % 3 === 0 ? '#ffffff' : veinHex);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Fine forked marble veins
      ctx.strokeStyle = veinHex;
      for (let i = 0; i < 20; i++) {
        ctx.globalAlpha = (kind === 'obsidian' ? 0.14 : 0.24) * (0.45 + hash(i * 5.2) * 0.55);
        ctx.beginPath();
        ctx.lineWidth = 0.7 + hash(i * 3.1) * 3.2;
        let x = hash(i * 7.3) * s;
        let y = 0;
        ctx.moveTo(x, y);
        while (y < s) {
          y += 12;
          x += (Math.sin(y * 0.022 + i * 0.9) + (hash(y + i * 11) - 0.5) * 1.4) * 13;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Delicate specular gold/light hairlines for luxury polish
      if (kind === 'obsidian' || kind === 'jade' || kind === 'marble') {
        ctx.strokeStyle = '#ffffff';
        for (let i = 0; i < 6; i++) {
          ctx.globalAlpha = kind === 'obsidian' ? 0.07 : 0.11;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          let x = hash(i * 41.2) * s;
          let y = 0;
          ctx.moveTo(x, y);
          while (y < s) {
            y += 18;
            x += (Math.cos(y * 0.025 + i) + (hash(y * 3 + i) - 0.5)) * 16;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      // Subtle inlaid bevel vignette for board tiles
      if (kind === 'boardSquare') {
        ctx.globalAlpha = 0.12;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.strokeRect(4, 4, s - 8, s - 8);
        ctx.strokeStyle = '#000000';
        ctx.globalAlpha = 0.16;
        ctx.lineWidth = 6;
        ctx.strokeRect(1, 1, s - 2, s - 2);
      }
    } else if (kind === 'wood') {
      // Rich cathedral walnut wood rings & fine pores
      for (let i = 0; i < 72; i++) {
        ctx.strokeStyle = i % 5 === 0 ? '#000000' : veinHex;
        ctx.globalAlpha = i % 5 === 0 ? 0.12 : 0.24 + hash(i * 2.1) * 0.14;
        ctx.beginPath();
        ctx.lineWidth = 1 + hash(i * 4.7) * 3.4;
        const y0 = (i / 72) * s;
        ctx.moveTo(0, y0);
        for (let x = 0; x <= s; x += 14) {
          const wave = Math.sin(x * 0.018 + i * 0.35) * 9 + Math.cos(x * 0.008 - i * 0.12) * 5;
          ctx.lineTo(x, y0 + wave);
        }
        ctx.stroke();
      }
      // Fine warm highlight streaks
      ctx.strokeStyle = '#ffffff';
      for (let i = 0; i < 18; i++) {
        ctx.globalAlpha = 0.05;
        ctx.lineWidth = 1.1;
        const y0 = hash(i * 19.3) * s;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.lineTo(s, y0 + (hash(i) - 0.5) * 18);
        ctx.stroke();
      }
    } else if (kind === 'brushedMetal') {
      // Fine anisotropic satin streaks + subtle hammered variation
      for (let y = 0; y < s; y += 2) {
        ctx.strokeStyle = y % 6 === 0 ? '#ffffff' : veinHex;
        ctx.globalAlpha = y % 6 === 0 ? 0.08 : 0.16 * (0.4 + hash(y * 1.3) * 0.6);
        ctx.beginPath();
        ctx.lineWidth = 0.9;
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      for (let i = 0; i < 48; i++) {
        ctx.globalAlpha = 0.04;
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
        ctx.beginPath();
        ctx.ellipse(hash(i * 7) * s, hash(i * 13) * s, 32 + hash(i) * 44, 6 + hash(i * 2) * 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'stone') {
      // Layered carved stone grain + hairline mineral fissures
      for (let i = 0; i < 950; i++) {
        ctx.globalAlpha = 0.05 + hash(i * 1.9) * 0.11;
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : veinHex;
        const x = hash(i * 13.7) * s;
        const y = hash(i * 29.1) * s;
        const w = 2 + hash(i * 5.3) * 6;
        const h = 2 + hash(i * 7.1) * 5;
        ctx.fillRect(x, y, w, h);
      }
      ctx.strokeStyle = '#000000';
      ctx.globalAlpha = 0.12;
      for (let i = 0; i < 10; i++) {
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        let x = hash(i * 15) * s;
        let y = hash(i * 21) * s;
        ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) {
          x += (hash(i * 10 + k) - 0.5) * 45;
          y += (hash(i * 20 + k) - 0.5) * 45;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (kind === 'crystal') {
      // Sharp multi-faceted crystalline planes with crisp specular ridges
      for (let i = 0; i < 36; i++) {
        ctx.globalAlpha = i % 3 === 0 ? 0.22 : 0.12;
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : veinHex;
        ctx.beginPath();
        const cx = hash(i * 9.1) * s;
        const cy = hash(i * 14.3) * s;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (hash(i + 2) - 0.5) * 140, cy + (hash(i + 5) - 0.5) * 140);
        ctx.lineTo(cx + (hash(i + 8) - 0.5) * 140, cy + (hash(i + 11) - 0.5) * 140);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.18;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

// Matching grayscale procedural bump map so light catches grain, veins, and chisel facets
export function getProceduralBumpTexture(kind: ProceduralTexKind, maxAnisotropy = 4): THREE.CanvasTexture {
  const existing = bumpCache.get(kind);
  if (existing) return existing;

  const size = 256;
  const canvas = makeNoiseCanvas(size, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);

    if (kind === 'wood') {
      for (let i = 0; i < 64; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#a8a8a8' : '#565656';
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1 + hash(i * 2.7) * 2.2;
        const y0 = (i / 64) * s;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        for (let x = 0; x <= s; x += 12) {
          ctx.lineTo(x, y0 + Math.sin(x * 0.03 + i * 0.4) * 5);
        }
        ctx.stroke();
      }
    } else if (kind === 'brushedMetal') {
      for (let y = 0; y < s; y += 2) {
        ctx.strokeStyle = hash(y * 1.9) > 0.5 ? '#9c9c9c' : '#636363';
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
    } else if (kind === 'stone') {
      for (let i = 0; i < 900; i++) {
        const bright = hash(i * 4.3) > 0.5 ? '#bcbcbc' : '#4a4a4a';
        ctx.fillStyle = bright;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(hash(i * 11) * s, hash(i * 17) * s, 2 + hash(i) * 4, 2 + hash(i * 2) * 4);
      }
    } else if (kind === 'crystal') {
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#d8d8d8' : '#484848';
        ctx.globalAlpha = 0.35;
        const cx = hash(i * 8.1) * s;
        const cy = hash(i * 12.7) * s;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (hash(i + 2) - 0.5) * 95, cy + (hash(i + 5) - 0.5) * 95);
        ctx.lineTo(cx + (hash(i + 7) - 0.5) * 95, cy + (hash(i + 11) - 0.5) * 95);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Subtle mineral veining bump for marble / obsidian / jade / boardSquare
      for (let i = 0; i < 16; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#b2b2b2' : '#585858';
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 1.2 + hash(i) * 2.1;
        let x = hash(i * 9.3) * s;
        let y = 0;
        ctx.beginPath();
        ctx.moveTo(x, y);
        while (y < s) {
          y += 12;
          x += (Math.sin(y * 0.04 + i) + (hash(y + i * 7) - 0.5)) * 9;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      if (kind === 'boardSquare') {
        ctx.strokeStyle = '#383838';
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 6;
        ctx.strokeRect(1, 1, s - 2, s - 2);
      }
    }
    ctx.globalAlpha = 1;
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(maxAnisotropy, 4);
  tex.needsUpdate = true;
  bumpCache.set(kind, tex);
  return tex;
}

export function createCoordLabelTexture(text: string, colorHex: string): THREE.CanvasTexture {
  const key = `coord:${text}:${colorHex}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = makeNoiseCanvas(64, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = colorHex;
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, s / 2, s / 2 + 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createSkyGradientTexture(topHex: string, horizonHex: string, bottomHex: string): THREE.CanvasTexture {
  const key = `sky:${topHex}:${horizonHex}:${bottomHex}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = makeNoiseCanvas(256, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0.0, topHex);
    grad.addColorStop(0.52, horizonHex);
    grad.addColorStop(1.0, bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}
