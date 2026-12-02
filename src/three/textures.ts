import * as THREE from 'three';

const textureCache = new Map<string, THREE.Texture>();

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function getTigerFurTexture(baseColor: string, stripeColor: string): THREE.CanvasTexture {
  const key = `tiger-${baseColor}-${stripeColor}`;
  if (textureCache.has(key)) {
    return textureCache.get(key) as THREE.CanvasTexture;
  }

  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm fur shading bands
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Tapered cartoon tiger stripes
  ctx.fillStyle = stripeColor;
  const stripeRows = [28, 72, 118, 166, 214];
  for (let i = 0; i < stripeRows.length; i++) {
    const y = stripeRows[i];
    const offset = (i % 2) * 32;
    for (let x = -20 + offset; x < 280; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.quadraticCurveTo(x + 22, y - 2, x + 44, y - 5);
      ctx.quadraticCurveTo(x + 26, y + 7, x, y + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

export function getFabricPatternTexture(
  primaryColor: string,
  accentColor: string,
  pattern: 'saree_border' | 'floral' | 'woven'
): THREE.CanvasTexture {
  const key = `fabric-${pattern}-${primaryColor}-${accentColor}`;
  if (textureCache.has(key)) {
    return textureCache.get(key) as THREE.CanvasTexture;
  }

  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 0, 256, 256);

  if (pattern === 'saree_border') {
    // Rich woven sheen + ornate gold/accent border at bottom edge
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < 256; y += 8) {
      ctx.fillRect(0, y, 256, 2);
    }
    // Decorative border band
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 206, 256, 50);
    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, 214, 256, 4);
    // Little diamond motifs
    ctx.fillStyle = '#FFF7D6';
    for (let x = 16; x < 256; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 224);
      ctx.lineTo(x + 8, 234);
      ctx.lineTo(x, 244);
      ctx.lineTo(x - 8, 234);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'floral') {
    ctx.fillStyle = accentColor;
    for (let y = 24; y < 256; y += 48) {
      for (let x = 24 + ((y / 48) % 2) * 24; x < 256; x += 48) {
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = accentColor;
      }
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 256; i += 6) {
      ctx.fillRect(i, 0, 2, 256);
      ctx.fillRect(0, i, 256, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

export function getGroundTexture(
  kind: 'grass' | 'cobble' | 'road' | 'courtyard'
): THREE.CanvasTexture {
  const key = `ground-${kind}`;
  if (textureCache.has(key)) {
    return textureCache.get(key) as THREE.CanvasTexture;
  }

  const [canvas, ctx] = createCanvas(512, 512);

  if (kind === 'grass') {
    ctx.fillStyle = '#4B9B48';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
      const px = Math.abs(x) * 512;
      const py = Math.abs(y) * 512;
      ctx.fillStyle = i % 3 === 0 ? '#5CB356' : i % 3 === 1 ? '#3D843B' : '#6CC262';
      ctx.fillRect(px, py, 5, 10);
    }
  } else if (kind === 'cobble') {
    ctx.fillStyle = '#9E9689';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 12; col++) {
        const offset = (row % 2) * 20;
        const x = (col * 44 + offset) % 512;
        const y = row * 44;
        const shade = 148 + ((row * 7 + col * 13) % 36);
        ctx.fillStyle = `rgb(${shade}, ${shade - 6}, ${shade - 14})`;
        ctx.beginPath();
        ctx.roundRect(x + 3, y + 3, 38, 38, 9);
        ctx.fill();
      }
    }
  } else if (kind === 'road') {
    ctx.fillStyle = '#4A515C';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle asphalt grain
    for (let i = 0; i < 600; i++) {
      const px = Math.abs((Math.sin(i * 31.7) * 9182.1) % 1) * 512;
      const py = Math.abs((Math.sin(i * 63.3) * 4123.7) % 1) * 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(px, py, 3, 3);
    }
    // Road side curbs and dashed yellow center line
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, 0, 22, 512);
    ctx.fillRect(490, 0, 22, 512);
    ctx.fillStyle = '#FACC15';
    for (let y = 16; y < 512; y += 96) {
      ctx.fillRect(246, y, 20, 54);
    }
  } else {
    ctx.fillStyle = '#D9B98B';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const shade = (row + col) % 2 === 0 ? '#E2C59B' : '#CEAC7D';
        ctx.fillStyle = shade;
        ctx.fillRect(col * 64 + 2, row * 64 + 2, 60, 60);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact-shadow';
  if (textureCache.has(key)) {
    return textureCache.get(key) as THREE.CanvasTexture;
  }
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 14, 24, 0.55)');
  grad.addColorStop(0.55, 'rgba(10, 14, 24, 0.24)');
  grad.addColorStop(1, 'rgba(10, 14, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}
