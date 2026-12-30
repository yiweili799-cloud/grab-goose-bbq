import * as THREE from 'three';

function createCanvas(size = 256, height = size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function makeSeededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function toTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createAllTextures() {
  return {
    floorTiles: makeFloorTileTexture(),
    tableSurface: makeTableSurfaceTexture(),
    palmFan: makePalmFanTexture(),
    palmFanBump: makePalmFanBump(),
    charcoal: makeCharcoalTexture(),
    chiliSauce: makeChiliSauceTexture(),
    roastChicken: makeRoastSkinTexture(11, '#d96e26', '#9e3b10', '#f4a24a'),
    roastChickenBump: makeRoastBump(11),
    corn: makeCornTexture(),
    cornBump: makeCornBump(),
    rib: makeRibTexture(),
    ribBump: makeRibBump(),
    lobster: makeLobsterTexture(),
    sausage: makeSausageTexture(),
    skewerMeat: makeSkewerMeatTexture(),
    garlic: makeGarlicTexture(),
    mushroomCap: makeMushroomCapTexture(),
    fish: makeFishTexture(),
    steel: makeBrushedSteelTexture(),
    wood: makeWoodTexture(),
  };
}

function makeFloorTileTexture() {
  const { canvas, ctx } = createCanvas(512, 512);
  const rand = makeSeededRandom(101);

  // Base outdoor sidewalk tile grey-beige matching the video
  ctx.fillStyle = '#9c9a92';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle noise speckles
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 0.8 + rand() * 2.2;
    const shade = Math.floor(132 + (rand() - 0.5) * 44);
    ctx.fillStyle = `rgba(${shade}, ${shade - 3}, ${shade - 9}, 0.25)`;
    ctx.fillRect(x, y, r, r);
  }

  // Tile blocks (2x4 running bond like street pavers)
  const rows = 4;
  const cols = 2;
  const th = 512 / rows;
  const tw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : tw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * tw + offset;
      const y = r * th;
      const tint = (rand() - 0.5) * 18;
      ctx.fillStyle = `rgba(${158 + tint}, ${152 + tint}, ${142 + tint}, 0.42)`;
      ctx.fillRect(x + 3, y + 3, tw - 6, th - 6);

      // Grout lines
      ctx.strokeStyle = 'rgba(72, 68, 62, 0.55)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, tw, th);

      // Slight highlight edge
      ctx.strokeStyle = 'rgba(220, 214, 204, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + th - 3);
      ctx.lineTo(x + 3, y + 3);
      ctx.lineTo(x + tw - 3, y + 3);
      ctx.stroke();
    }
  }

  return toTexture(canvas, { repeatX: 2.8, repeatY: 4.5 });
}

function makeTableSurfaceTexture() {
  const { canvas, ctx } = createCanvas(512, 512);
  const rand = makeSeededRandom(202);
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#dbd8cf');
  grad.addColorStop(0.5, '#e8e4da');
  grad.addColorStop(1, '#cfc9bc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed / weathered streaks
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 15 + rand() * 80;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(95,86,74,0.05)';
    ctx.fillRect(x, y, w, 1 + rand() * 2);
  }
  return toTexture(canvas);
}

function makePalmFanTexture() {
  const { canvas, ctx } = createCanvas(512, 512);
  const rand = makeSeededRandom(303);

  ctx.fillStyle = '#c2a666';
  ctx.fillRect(0, 0, 512, 512);

  // Radiating ribs from bottom center (256, 470)
  const cx = 256;
  const cy = 480;
  for (let a = -72; a <= 72; a += 2.2) {
    const rad = (a * Math.PI) / 180;
    const ex = cx + Math.sin(rad) * 520;
    const ey = cy - Math.cos(rad) * 520;

    // Alternating light/dark leaf strands
    const shade = (Math.floor(a * 3) % 2 === 0 ? 12 : -10) + (rand() - 0.5) * 14;
    ctx.strokeStyle = `rgb(${194 + shade}, ${166 + shade}, ${99 + shade})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Rib seam line
    ctx.strokeStyle = `rgba(96, 74, 34, 0.45)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  // Subtle cross woven ring shading
  for (let r = 80; r < 490; r += 26) {
    ctx.strokeStyle = 'rgba(110, 86, 42, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI * 0.9, -Math.PI * 0.1);
    ctx.stroke();
  }

  // Natural toasted edges
  const vignette = ctx.createRadialGradient(256, 250, 90, 256, 256, 260);
  vignette.addColorStop(0, 'rgba(255,245,210,0.08)');
  vignette.addColorStop(0.85, 'rgba(120,86,35,0.08)');
  vignette.addColorStop(1, 'rgba(84,56,22,0.52)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 512, 512);

  return toTexture(canvas);
}

function makePalmFanBump() {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 240;
  for (let a = -72; a <= 72; a += 3.2) {
    const rad = (a * Math.PI) / 180;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(rad) * 260, cy - Math.cos(rad) * 260);
    ctx.stroke();
    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + 1, cy);
    ctx.lineTo(cx + 1 + Math.sin(rad) * 260, cy - Math.cos(rad) * 260);
    ctx.stroke();
  }
  return toTexture(canvas, { srgb: false });
}

function makeCharcoalTexture() {
  const { canvas, ctx } = createCanvas(512, 512);
  const rand = makeSeededRandom(404);

  // Dark ash bed
  ctx.fillStyle = '#1f1614';
  ctx.fillRect(0, 0, 512, 512);

  // Glowing ember patches
  for (let i = 0; i < 65; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 18 + rand() * 62;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const hot = rand();
    if (hot > 0.4) {
      g.addColorStop(0, 'rgba(255, 118, 28, 0.92)');
      g.addColorStop(0.42, 'rgba(188, 38, 12, 0.65)');
      g.addColorStop(1, 'rgba(30, 14, 12, 0)');
    } else {
      g.addColorStop(0, 'rgba(255, 198, 72, 0.95)');
      g.addColorStop(0.35, 'rgba(225, 68, 16, 0.72)');
      g.addColorStop(1, 'rgba(32, 16, 12, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Charcoal chunks on top
  for (let i = 0; i < 160; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rx = 8 + rand() * 20;
    const ry = 6 + rand() * 14;
    const angle = rand() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = rand() > 0.25 ? `rgba(${34 + rand() * 28}, ${28 + rand() * 20}, ${26 + rand() * 18}, 0.95)` : 'rgba(92,86,82,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return toTexture(canvas);
}

function makeChiliSauceTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(505);
  const grad = ctx.createRadialGradient(120, 120, 10, 128, 128, 130);
  grad.addColorStop(0, '#c83a14');
  grad.addColorStop(0.65, '#9d220a');
  grad.addColorStop(1, '#5d1205');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Chili flakes and oil shine
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rand() > 0.4 ? '#ff7d2e' : '#3a0902';
    ctx.beginPath();
    ctx.ellipse(rand() * 256, rand() * 256, 2 + rand() * 4, 1 + rand() * 2.5, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas);
}

function makeRoastSkinTexture(seed, baseHex, darkHex, highlightHex) {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Rich caramelized mottling
  for (let i = 0; i < 120; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 10 + rand() * 34;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const col = rand() > 0.48 ? darkHex : highlightHex;
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.25 + rand() * 0.25;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Tiny roasted blister & spice specks
  for (let i = 0; i < 380; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(65, 22, 6, 0.55)' : 'rgba(255, 224, 175, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rand() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas);
}

function makeRoastBump(seed) {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(seed + 50);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 450; i++) {
    const v = 90 + Math.floor(rand() * 140);
    ctx.fillStyle = `rgba(${v},${v},${v},0.4)`;
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 2 + rand() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas, { srgb: false });
}

function makeCornTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(606);

  // Dark gap between kernels
  ctx.fillStyle = '#9c5a0e';
  ctx.fillRect(0, 0, 256, 256);

  const cols = 14;
  const rows = 12;
  const kw = 256 / cols;
  const kh = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * kw + kw * 0.5;
      const y = r * kh + kh * 0.5;
      const isCharred = rand() > 0.78;
      const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, kw * 0.58);
      if (isCharred) {
        g.addColorStop(0, '#c87216');
        g.addColorStop(0.55, '#7c3709');
        g.addColorStop(1, '#321203');
      } else {
        g.addColorStop(0, '#ffe45e');
        g.addColorStop(0.6, '#f4b321');
        g.addColorStop(1, '#b5670b');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(c * kw + 1.4, r * kh + 1.5, kw - 2.8, kh - 3.0, 4);
      ctx.fill();
    }
  }
  return toTexture(canvas);
}

function makeCornBump() {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.fillStyle = '#202020';
  ctx.fillRect(0, 0, 256, 256);
  const cols = 14;
  const rows = 12;
  const kw = 256 / cols;
  const kh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const g = ctx.createRadialGradient(c * kw + kw * 0.5, r * kh + kh * 0.5, 1, c * kw + kw * 0.5, r * kh + kh * 0.5, kw * 0.55);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#303030');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(c * kw + 1.4, r * kh + 1.5, kw - 2.8, kh - 3, 4);
      ctx.fill();
    }
  }
  return toTexture(canvas, { srgb: false });
}

function makeRibTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(707);

  ctx.fillStyle = '#ad491d';
  ctx.fillRect(0, 0, 256, 256);

  // Smoky caramelized blotches
  for (let i = 0; i < 110; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 10 + rand() * 34;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.42 ? 'rgba(228, 122, 42, 0.62)' : 'rgba(92, 26, 8, 0.52)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Signature diagonal grill score marks matching the video's big BBQ slabs
  ctx.strokeStyle = 'rgba(58, 18, 6, 0.78)';
  ctx.lineWidth = 4.5;
  for (let i = -256; i < 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 150, 256);
    ctx.stroke();

    // Glazed amber rim beside score mark
    ctx.strokeStyle = 'rgba(248, 166, 72, 0.52)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(i + 5, 0);
    ctx.lineTo(i + 155, 256);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(58, 18, 6, 0.78)';
    ctx.lineWidth = 4.5;
  }

  // Sesame / cumin sprinkles
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rand() > 0.35 ? 'rgba(252, 224, 158, 0.85)' : 'rgba(52, 20, 6, 0.85)';
    ctx.fillRect(rand() * 256, rand() * 256, 2.5, 1.5);
  }
  return toTexture(canvas);
}

function makeRibBump() {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#252525';
  ctx.lineWidth = 7;
  for (let i = -256; i < 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 150, 256);
    ctx.stroke();
  }
  return toTexture(canvas, { srgb: false });
}

function makeLobsterTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(808);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#c81c10');
  grad.addColorStop(0.5, '#e83416');
  grad.addColorStop(1, '#9e130b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle shell segmentation bands
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = 'rgba(72, 6, 4, 0.35)';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(255, 148, 92, 0.25)';
    ctx.fillRect(0, y + 4, 256, 4);
  }
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = 'rgba(255, 192, 120, 0.28)';
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 1 + rand() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas);
}

function makeSausageTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(909);
  ctx.fillStyle = '#e4522f';
  ctx.fillRect(0, 0, 256, 256);

  // Slight glossy variation
  for (let i = 0; i < 60; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 22);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(255, 130, 88, 0.25)' : 'rgba(130, 28, 12, 0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cross-hatch sausage grill slits
  ctx.strokeStyle = 'rgba(84, 18, 8, 0.72)';
  ctx.lineWidth = 4;
  for (let y = 24; y < 256; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + 18);
    ctx.stroke();
  }
  return toTexture(canvas);
}

function makeSkewerMeatTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(1111);
  ctx.fillStyle = '#743618';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const col = rand() > 0.35 ? 'rgba(42, 16, 6, 0.55)' : 'rgba(186, 86, 36, 0.5)';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 5 + rand() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  // White sesame seeds and red chili powder
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = rand() > 0.4 ? '#f5dca8' : '#c92e14';
    ctx.beginPath();
    ctx.ellipse(rand() * 256, rand() * 256, 2.8, 1.5, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas);
}

function makeGarlicTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#c89138');
  grad.addColorStop(0.35, '#eed289');
  grad.addColorStop(0.82, '#d8aa54');
  grad.addColorStop(1, '#8c5319');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Garlic clove vertical ribs
  for (let x = 0; x < 256; x += 26) {
    ctx.strokeStyle = 'rgba(128, 72, 22, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 8, 90, x - 6, 180, x, 256);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 246, 210, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 5, 0);
    ctx.bezierCurveTo(x + 13, 90, x - 1, 180, x + 5, 256);
    ctx.stroke();
  }
  return toTexture(canvas);
}

function makeMushroomCapTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(1212);
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 132);
  grad.addColorStop(0, '#5a311a');
  grad.addColorStop(0.7, '#422010');
  grad.addColorStop(1, '#261108');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle toasted texture
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(120,66,34,0.22)' : 'rgba(20,8,4,0.3)';
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 3 + rand() * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Iconic cross-cut star score on shiitake mushroom cap!
  ctx.save();
  ctx.translate(128, 128);
  for (let a = 0; a < 3; a++) {
    ctx.rotate(Math.PI / 3);
    ctx.fillStyle = '#e7caa0';
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(0, -18, 86, 0);
    ctx.quadraticCurveTo(0, 18, -12, 0);
    ctx.fill();

    ctx.fillStyle = '#f8e6c6';
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(0, -10, 74, 0);
    ctx.quadraticCurveTo(0, 10, -6, 0);
    ctx.fill();

    ctx.strokeStyle = '#9c5f2c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(74, 0);
    ctx.stroke();
  }
  ctx.restore();

  return toTexture(canvas);
}

function makeFishTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3a3430');
  grad.addColorStop(0.45, '#7e7d78');
  grad.addColorStop(0.7, '#b5a88d');
  grad.addColorStop(1, '#584836');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Grill sear bars
  for (let x = 20; x < 256; x += 36) {
    ctx.fillStyle = 'rgba(28, 18, 12, 0.55)';
    ctx.fillRect(x, 0, 10, 256);
  }
  // Golden crisp highlights
  for (let x = 10; x < 256; x += 28) {
    ctx.fillStyle = 'rgba(195, 138, 62, 0.25)';
    ctx.fillRect(x, 60, 12, 130);
  }
  return toTexture(canvas);
}

function makeBrushedSteelTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  const rand = makeSeededRandom(1313);
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#8d9298');
  grad.addColorStop(0.5, '#cbd0d6');
  grad.addColorStop(1, '#787d84');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(30,35,40,0.12)';
    ctx.fillRect(0, y, 256, 1 + rand() * 1.5);
  }
  return toTexture(canvas);
}

function makeWoodTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.fillStyle = '#9e6b3b';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(68, 38, 16, 0.22)' : 'rgba(218, 174, 118, 0.14)';
    ctx.fillRect(0, y, 256, 3);
  }
  return toTexture(canvas);
}
