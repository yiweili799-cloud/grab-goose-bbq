import * as THREE from 'three';
import { SPRITE_DATA } from './sprites.js';

export const ITEM_DEFS = [
  { id: 'goose', label: '大白鹅', size: 1.08, depth: 0.11, bevel: 0.06, colRadius: 0.45, weight: 1.0, icon: SPRITE_DATA.goose },
  { id: 'chicken', label: '烤全鸡', size: 1.20, depth: 0.12, bevel: 0.065, colRadius: 0.50, weight: 1.35, icon: SPRITE_DATA.chicken },
  { id: 'corn', label: '烤玉米', size: 1.10, depth: 0.10, bevel: 0.055, colRadius: 0.44, weight: 0.95, icon: SPRITE_DATA.corn },
  { id: 'lobster', label: '小龙虾', size: 1.16, depth: 0.09, bevel: 0.05, colRadius: 0.46, weight: 0.85, icon: SPRITE_DATA.lobster },
  { id: 'sausage', label: '烤香肠', size: 1.02, depth: 0.10, bevel: 0.05, colRadius: 0.40, weight: 0.8, icon: SPRITE_DATA.sausage },
  { id: 'skewer', label: '羊肉串', size: 1.10, depth: 0.09, bevel: 0.045, colRadius: 0.41, weight: 0.75, icon: SPRITE_DATA.skewer },
  { id: 'drumstick', label: '大鸡腿', size: 1.06, depth: 0.10, bevel: 0.055, colRadius: 0.43, weight: 0.95, icon: SPRITE_DATA.drumstick },
  { id: 'rib', label: '烤排骨', size: 1.14, depth: 0.11, bevel: 0.055, colRadius: 0.47, weight: 1.15, icon: SPRITE_DATA.rib },
  { id: 'mushroom', label: '烤香菇', size: 0.98, depth: 0.11, bevel: 0.06, colRadius: 0.41, weight: 0.85, icon: SPRITE_DATA.mushroom },
  { id: 'potato', label: '烤红薯', size: 1.08, depth: 0.11, bevel: 0.06, colRadius: 0.45, weight: 1.1, icon: SPRITE_DATA.potato },
  { id: 'meatball', label: '烤丸串', size: 1.06, depth: 0.09, bevel: 0.05, colRadius: 0.41, weight: 0.8, icon: SPRITE_DATA.meatball },
];

export const ITEM_MAP = Object.fromEntries(ITEM_DEFS.map((d) => [d.id, d]));

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Compute warm representative edge color and a padded, edge-bled texture canvas so 3D bevels never show seams
function buildTexturedCanvas(img) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, S, S);
  const imgData = ctx.getImageData(0, 0, S, S);
  const d = imgData.data;

  // Average opaque pixel color for the lush rounded 3D side rim
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 180) {
      rSum += d[i];
      gSum += d[i + 1];
      bSum += d[i + 2];
      count++;
    }
  }
  const avgR = count ? Math.round(rSum / count) : 220;
  const avgG = count ? Math.round(gSum / count) : 165;
  const avgB = count ? Math.round(bSum / count) : 105;

  // Bleed warm average color underneath transparent margins so mipmaps / bevel edges never fringe dark or white
  const out = document.createElement('canvas');
  out.width = S;
  out.height = S;
  const octx = out.getContext('2d');
  octx.fillStyle = `rgb(${avgR}, ${avgG}, ${avgB})`;
  octx.fillRect(0, 0, S, S);
  octx.drawImage(img, 0, 0, S, S);

  const sideColor = new THREE.Color(`rgb(${avgR}, ${avgG}, ${avgB})`);
  // Keep side rim warm and rich (avoid pale washed-out tan blocks)
  sideColor.multiplyScalar(0.95);

  const texture = new THREE.CanvasTexture(out);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  return { texture, sideColor };
}

// Extract a smooth closed 2D silhouette shape from the sprite's alpha mask using radial contour rays
function extractSmoothShape(img, worldSize) {
  const M = 96;
  const c = document.createElement('canvas');
  c.width = M;
  c.height = M;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, M, M);
  const data = ctx.getImageData(0, 0, M, M).data;

  // Compute alpha centroid so concave items stay nicely centered
  let cx = 0;
  let cy = 0;
  let wSum = 0;
  for (let y = 0; y < M; y++) {
    for (let x = 0; x < M; x++) {
      const a = data[(y * M + x) * 4 + 3];
      if (a > 40) {
        cx += x * a;
        cy += y * a;
        wSum += a;
      }
    }
  }
  cx = wSum ? cx / wSum : M * 0.5;
  cy = wSum ? cy / wSum : M * 0.5;

  const rays = 40;
  const radii = new Array(rays).fill(0);
  const maxR = M * 0.48;

  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let best = M * 0.14;
    for (let r = maxR; r >= 2; r -= 1) {
      const x = Math.round(cx + dx * r);
      const y = Math.round(cy + dy * r);
      if (x < 0 || x >= M || y < 0 || y >= M) continue;
      if (data[(y * M + x) * 4 + 3] > 60) {
        best = r;
        break;
      }
    }
    radii[i] = best;
  }

  // Smooth contour twice so the 3D bevel wraps cleanly with zero jagged spikes
  for (let pass = 0; pass < 3; pass++) {
    const next = radii.slice();
    for (let i = 0; i < rays; i++) {
      const p = radii[(i - 1 + rays) % rays];
      const cur = radii[i];
      const n = radii[(i + 1) % rays];
      next[i] = p * 0.25 + cur * 0.5 + n * 0.25;
    }
    for (let i = 0; i < rays; i++) radii[i] = next[i];
  }

  const pts = [];
  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2;
    const px = cx + Math.cos(angle) * radii[i];
    const py = cy + Math.sin(angle) * radii[i];
    // Convert pixel space (y-down) to centered Three.js local space (y-up)
    const wx = (px / M - 0.5) * worldSize;
    const wy = (0.5 - py / M) * worldSize;
    pts.push(new THREE.Vector2(wx, wy));
  }

  // Ensure smooth slight expansion so bevel starts right around the art boundary
  const shape = new THREE.Shape(pts);
  shape.closePath();
  return shape;
}

function buildPillowyGeometry(def, img) {
  const shape = extractSmoothShape(img, def.size * 0.94);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: def.depth,
    bevelEnabled: true,
    bevelThickness: def.bevel,
    bevelSize: def.bevel * 0.62,
    bevelSegments: 4,
    curveSegments: 8,
  });

  // Center around local origin so rolling physics spins naturally around its center of mass!
  geo.translate(0, 0, -def.depth * 0.5);

  // Remap front & back faces (and rounded bevel caps) to exact planar UVs matching the HD sprite
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const invSize = 1 / def.size;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = THREE.MathUtils.clamp(x * invSize + 0.5, 0.01, 0.99);
    const v = THREE.MathUtils.clamp(y * invSize + 0.5, 0.01, 0.99);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export async function buildAllFoodPrototypes() {
  const prototypes = {};
  await Promise.all(
    ITEM_DEFS.map(async (def) => {
      const img = await loadImage(SPRITE_DATA[def.id]);
      const { texture, sideColor } = buildTexturedCanvas(img);
      const geometry = buildPillowyGeometry(def, img);

      // Clean bright studio-lit materials with NO harsh shadows and NO dark underside
      const faceMat = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.44,
        metalness: 0.02,
      });

      const sideMat = new THREE.MeshStandardMaterial({
        color: sideColor,
        roughness: 0.42,
        metalness: 0.03,
      });

      // Outline glow material used when holding/pressing/hinting an item
      const glowColor = new THREE.Color(0xffe042);

      prototypes[def.id] = {
        def,
        geometry,
        materials: [faceMat, sideMat],
        faceMat,
        sideMat,
        glowMat: new THREE.MeshBasicMaterial({
          color: glowColor,
          side: THREE.BackSide,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        }),
        iconUrl: SPRITE_DATA[def.id],
      };
    })
  );
  return prototypes;
}
