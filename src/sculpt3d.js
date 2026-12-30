import * as THREE from 'three';

// 10 lively, rounded, toy-like sculpted 3D BBQ items built with LatheGeometry, TubeGeometry, and crisp procedural textures
// Inspired by Nintendo / Pop Mart / Grab-the-Goose casual 3D polish — smooth, bright, appetizing, zero creepy detail!
export const ITEM_DEFS = [
  { id: 'goose', label: '大白鹅', colSize: [0.42, 0.36, 0.34], weight: 1.0 },
  { id: 'chicken', label: '烤全鸡', colSize: [0.54, 0.30, 0.42], weight: 1.35 },
  { id: 'corn', label: '烤玉米', colSize: [0.52, 0.24, 0.24], weight: 0.95 },
  { id: 'lobster', label: '小龙虾', colSize: [0.50, 0.22, 0.34], weight: 0.85 },
  { id: 'sausage', label: '烤香肠', colSize: [0.48, 0.20, 0.20], weight: 0.8 },
  { id: 'skewer', label: '羊肉串', colSize: [0.58, 0.16, 0.20], weight: 0.75 },
  { id: 'drumstick', label: '大鸡腿', colSize: [0.48, 0.24, 0.26], weight: 0.95 },
  { id: 'rib', label: '烤排骨', colSize: [0.52, 0.20, 0.34], weight: 1.15 },
  { id: 'mushroom', label: '烤香菇', colSize: [0.36, 0.28, 0.36], weight: 0.85 },
  { id: 'meatball', label: '烤丸串', colSize: [0.54, 0.18, 0.20], weight: 0.8 },
];

export const ITEM_MAP = Object.fromEntries(ITEM_DEFS.map((d) => [d.id, d]));

function makeCanvas(w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function texFrom(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Smooth bright appetizing textures (zero muddy dark colors!)
function createRoastTex(seed, base, warm, toasted) {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = seededRand(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 65; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 16 + rand() * 36;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.45 ? warm : toasted);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.28 + rand() * 0.22;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Delicate herb & sesame specks for liveliness
  for (let i = 0; i < 95; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(255, 240, 198, 0.72)' : 'rgba(92, 134, 48, 0.65)';
    ctx.beginPath();
    ctx.ellipse(x, y, 2.2, 1.3, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return texFrom(c);
}

function createCornTex() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = seededRand(31);
  ctx.fillStyle = '#e59a16';
  ctx.fillRect(0, 0, 256, 256);
  const cols = 14;
  const rows = 10;
  const kw = 256 / cols;
  const kh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * kw + kw * 0.5;
      const y = r * kh + kh * 0.5;
      const char = rand() > 0.82;
      const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, kw * 0.55);
      if (char) {
        g.addColorStop(0, '#f2b838');
        g.addColorStop(0.6, '#c26912');
        g.addColorStop(1, '#7a3709');
      } else {
        g.addColorStop(0, '#fff07c');
        g.addColorStop(0.62, '#ffc928');
        g.addColorStop(1, '#d98a0c');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(col * kw + 1.6, r * kh + 1.8, kw - 3.2, kh - 3.6, 5);
      ctx.fill();
    }
  }
  return texFrom(c);
}

function createSausageTex() {
  const { c, ctx } = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#f25b38');
  grad.addColorStop(0.5, '#ff6e42');
  grad.addColorStop(1, '#d94426');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Cute clean opened grill cuts revealing warm pink inside
  for (let y = 34; y < 236; y += 38) {
    ctx.fillStyle = '#ffa07a';
    ctx.beginPath();
    ctx.ellipse(128, y, 74, 6.5, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9e260e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(128, y, 74, 6.5, -0.06, 0, Math.PI * 2);
    ctx.stroke();
  }
  return texFrom(c);
}

function createMushroomCapTex() {
  const { c, ctx } = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 130);
  g.addColorStop(0, '#b56e35');
  g.addColorStop(0.65, '#8c4e22');
  g.addColorStop(1, '#5e3012');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Gentle soft baked bread-like cross cut in the very center (cute, NOT spiky!)
  ctx.save();
  ctx.translate(128, 128);
  ctx.rotate(Math.PI / 4);
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#fff0d1';
    ctx.beginPath();
    ctx.moveTo(-48, 0);
    ctx.quadraticCurveTo(0, -13, 48, 0);
    ctx.quadraticCurveTo(0, 13, -48, 0);
    ctx.fill();
    ctx.strokeStyle = '#c47b3b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-42, 0);
    ctx.lineTo(42, 0);
    ctx.stroke();
  }
  ctx.restore();
  return texFrom(c);
}

function createSkewerTex() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = seededRand(88);
  ctx.fillStyle = '#b95c26';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(235, 145, 62, 0.45)' : 'rgba(96, 36, 10, 0.42)';
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 8 + rand() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = rand() > 0.3 ? '#fff0c4' : '#d62e14';
    ctx.beginPath();
    ctx.ellipse(rand() * 256, rand() * 256, 3.2, 1.8, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return texFrom(c);
}

function createMeatballTex() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = seededRand(99);
  ctx.fillStyle = '#f2be78';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 228, 178, 0.45)' : 'rgba(182, 108, 38, 0.32)';
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 12 + rand() * 20, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grill stripe marks
  ctx.fillStyle = 'rgba(148, 68, 18, 0.65)';
  ctx.beginPath();
  ctx.roundRect(48, 104, 160, 12, 6);
  ctx.roundRect(56, 138, 144, 12, 6);
  ctx.fill();
  // Cute white sesame & green scallion specks
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rand() > 0.3 ? '#fff9e6' : '#4fa832';
    ctx.beginPath();
    ctx.ellipse(rand() * 256, rand() * 256, 3, 1.6, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return texFrom(c);
}

export function createSculptMaterials() {
  return {
    gooseWhite: new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.42, metalness: 0.01 }),
    gooseBeak: new THREE.MeshStandardMaterial({ color: 0xff7b24, roughness: 0.35 }),
    gooseBlush: new THREE.MeshStandardMaterial({ color: 0xffa6a6, roughness: 0.6 }),
    gooseTongue: new THREE.MeshStandardMaterial({ color: 0xff5f6d, roughness: 0.45 }),
    eyeBlack: new THREE.MeshStandardMaterial({ color: 0x1b1514, roughness: 0.12 }),
    eyeShine: new THREE.MeshBasicMaterial({ color: 0xffffff }),

    chicken: new THREE.MeshStandardMaterial({
      map: createRoastTex(11, '#e6832c', '#ffb64c', '#b54912'),
      roughness: 0.38,
      metalness: 0.02,
    }),
    bone: new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.55 }),

    corn: new THREE.MeshStandardMaterial({ map: createCornTex(), roughness: 0.42 }),
    cornLeaf: new THREE.MeshStandardMaterial({ color: 0x6abf3b, roughness: 0.58 }),

    lobster: new THREE.MeshStandardMaterial({ color: 0xf03d22, roughness: 0.28, metalness: 0.04 }),
    lobsterLight: new THREE.MeshStandardMaterial({ color: 0xff6f4a, roughness: 0.34 }),

    sausage: new THREE.MeshStandardMaterial({ map: createSausageTex(), roughness: 0.32 }),
    sausageEnd: new THREE.MeshStandardMaterial({ color: 0xe64e2c, roughness: 0.36 }),

    bamboo: new THREE.MeshStandardMaterial({ color: 0xe6c88e, roughness: 0.72 }),
    skewerMeat: new THREE.MeshStandardMaterial({ map: createSkewerTex(), roughness: 0.48 }),
    meatFat: new THREE.MeshStandardMaterial({ color: 0xffcf78, roughness: 0.4 }),

    ribGlaze: new THREE.MeshStandardMaterial({
      map: createRoastTex(55, '#cf4d1f', '#ff8c38', '#8c280c'),
      roughness: 0.3,
      metalness: 0.03,
    }),

    mushroomCap: new THREE.MeshStandardMaterial({ map: createMushroomCapTex(), roughness: 0.48 }),
    mushroomGill: new THREE.MeshStandardMaterial({ color: 0xfae6c8, roughness: 0.7 }),
    mushroomStem: new THREE.MeshStandardMaterial({ color: 0xfff2dc, roughness: 0.65 }),

    meatball: new THREE.MeshStandardMaterial({ map: createMeatballTex(), roughness: 0.38 }),
    meatballMid: new THREE.MeshStandardMaterial({
      map: createRoastTex(77, '#cf7d42', '#ebb06b', '#a85124'),
      roughness: 0.42,
    }),
  };
}

// Helper for smooth rounded Lathe profile
function lathe(points, segments = 24) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(vecs, segments);
}

export function buildSculptedItem(typeId, mats) {
  const g = new THREE.Group();
  g.name = `sculpt_${typeId}`;

  switch (typeId) {
    case 'goose': {
      // Adorable Pop-Mart style chubby white goose!
      const bodyGeo = lathe([
        [0.01, -0.34], [0.22, -0.32], [0.36, -0.18], [0.38, -0.02],
        [0.32, 0.14], [0.20, 0.24], [0.02, 0.26],
      ], 24);
      const body = new THREE.Mesh(bodyGeo, mats.gooseWhite);
      body.scale.set(1.22, 0.94, 0.98);
      body.position.set(0.06, -0.04, 0);
      g.add(body);

      // Cute fluffy upward tail tuft
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 14), mats.gooseWhite);
      tail.rotation.z = -Math.PI * 0.38;
      tail.position.set(0.45, 0.08, 0);
      g.add(tail);

      // Layered plump wings
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), mats.gooseWhite);
        wing.scale.set(1.18, 0.52, 0.46);
        wing.position.set(0.08, 0.02, side * 0.30);
        wing.rotation.set(side * 0.15, side * -0.14, 0.18);
        g.add(wing);
      });

      // Graceful curved S-neck
      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.20, 0.04, 0),
        new THREE.Vector3(-0.30, 0.22, 0),
        new THREE.Vector3(-0.22, 0.42, 0),
        new THREE.Vector3(-0.26, 0.54, 0),
      ]);
      const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 16, 0.135, 14, false), mats.gooseWhite);
      g.add(neck);

      // Chubby round head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), mats.gooseWhite);
      head.scale.set(1.12, 1.0, 0.96);
      head.position.set(-0.27, 0.56, 0);
      g.add(head);

      // Friendly open orange beak + tiny pink tongue
      const upper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), mats.gooseBeak);
      upper.scale.set(1.55, 0.46, 0.95);
      upper.position.set(-0.49, 0.57, 0);
      upper.rotation.z = 0.12;
      g.add(upper);

      const lower = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), mats.gooseBeak);
      lower.scale.set(1.38, 0.36, 0.85);
      lower.position.set(-0.46, 0.49, 0);
      lower.rotation.z = -0.28;
      g.add(lower);

      const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), mats.gooseTongue);
      tongue.scale.set(1.3, 0.4, 0.8);
      tongue.position.set(-0.44, 0.525, 0);
      g.add(tongue);

      // Sparkling glossy eyes + rosy blush cheeks
      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), mats.eyeBlack);
        eye.position.set(-0.34, 0.61, side * 0.135);
        g.add(eye);
        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), mats.eyeShine);
        shine.position.set(-0.365, 0.628, side * 0.155);
        g.add(shine);

        const blush = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), mats.gooseBlush);
        blush.scale.set(1.2, 0.62, 0.4);
        blush.position.set(-0.32, 0.535, side * 0.155);
        g.add(blush);
      });

      // Cute orange webbed feet
      [-1, 1].forEach((side) => {
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mats.gooseBeak);
        foot.scale.set(1.35, 0.35, 0.82);
        foot.position.set(-0.02, -0.35, side * 0.18);
        g.add(foot);
      });
      g.scale.setScalar(0.92);
      g.position.y -= 0.08;
      break;
    }

    case 'chicken': {
      // Smooth plump honey-roasted whole chicken
      const bodyGeo = lathe([
        [0.01, -0.52], [0.24, -0.46], [0.40, -0.22], [0.44, 0.06],
        [0.36, 0.34], [0.18, 0.50], [0.01, 0.54],
      ], 24);
      const body = new THREE.Mesh(bodyGeo, mats.chicken);
      body.rotation.z = Math.PI / 2;
      body.scale.set(0.84, 1.12, 0.96);
      g.add(body);

      [-1, 1].forEach((side) => {
        // Plump drumstick legs tucked symmetrically
        const leg = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), mats.chicken);
        leg.scale.set(1.42, 0.82, 0.78);
        leg.position.set(0.26, 0.02, side * 0.34);
        leg.rotation.y = side * -0.3;
        g.add(leg);

        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.24, 10), mats.bone);
        bone.rotation.z = Math.PI * 0.44;
        bone.position.set(0.58, 0.03, side * 0.40);
        g.add(bone);

        [-0.035, 0.035].forEach((zOff) => {
          const kn = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), mats.bone);
          kn.position.set(0.69, 0.04, side * 0.41 + zOff);
          g.add(kn);
        });

        // Cute tucked roasted wing
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), mats.chicken);
        wing.scale.set(1.38, 0.48, 0.54);
        wing.position.set(-0.18, -0.02, side * 0.38);
        wing.rotation.y = side * 0.25;
        g.add(wing);
      });
      break;
    }

    case 'corn': {
      // Smooth golden sweet corn cob with cute green leaf collar
      const cobGeo = lathe([
        [0.01, -0.56], [0.16, -0.52], [0.22, -0.32], [0.23, 0.0],
        [0.21, 0.34], [0.13, 0.52], [0.01, 0.56],
      ], 26);
      const cob = new THREE.Mesh(cobGeo, mats.corn);
      cob.rotation.z = Math.PI / 2;
      g.add(cob);

      // Cute green leaf collar at the stem end
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.3;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 8), mats.cornLeaf);
        leaf.rotation.z = -Math.PI * 0.65;
        leaf.position.set(-0.46, Math.sin(a) * 0.14, Math.cos(a) * 0.14);
        leaf.rotation.x = a;
        g.add(leaf);
      }
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.2, 10), mats.cornLeaf);
      stem.rotation.z = Math.PI / 2;
      stem.position.set(-0.62, 0, 0);
      g.add(stem);
      break;
    }

    case 'drumstick': {
      // Super smooth teardrop BBQ drumstick
      const meatGeo = lathe([
        [0.01, -0.44], [0.20, -0.38], [0.30, -0.18], [0.27, 0.06],
        [0.16, 0.24], [0.065, 0.36], [0.01, 0.38],
      ], 24);
      const meat = new THREE.Mesh(meatGeo, mats.chicken);
      meat.rotation.z = Math.PI / 2;
      meat.position.set(-0.1, 0, 0);
      g.add(meat);

      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.32, 12), mats.bone);
      bone.rotation.z = Math.PI / 2;
      bone.position.set(0.38, 0, 0);
      g.add(bone);

      [-0.045, 0.045].forEach((zOff) => {
        const kn = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), mats.bone);
        kn.position.set(0.54, 0, zOff);
        g.add(kn);
      });
      break;
    }

    case 'sausage': {
      // Cheerfully curved glossy hotdog with clean opened grill slits
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.48, 0, 0.08),
        new THREE.Vector3(-0.16, 0, -0.02),
        new THREE.Vector3(0.16, 0, -0.02),
        new THREE.Vector3(0.48, 0, 0.08),
      ]);
      const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.175, 18, false), mats.sausage);
      g.add(body);

      [-1, 1].forEach((side) => {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), mats.sausageEnd);
        cap.position.set(side * 0.48, 0, 0.08);
        g.add(cap);
      });
      break;
    }

    case 'skewer': {
      // Clean bamboo skewer with 4 juicy rounded meat cubes & golden fat bits
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.016, 1.38, 10), mats.bamboo);
      stick.rotation.z = Math.PI / 2;
      g.add(stick);

      [-0.36, -0.12, 0.12, 0.36].forEach((x, idx) => {
        const mat = idx === 2 ? mats.meatFat : mats.skewerMeat;
        const chunk = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), mat);
        chunk.scale.set(0.88, 0.85, 1.12);
        chunk.position.set(x, 0, 0);
        chunk.rotation.y = idx * 0.4;
        g.add(chunk);
      });
      break;
    }

    case 'meatball': {
      // 3 plump bouncy golden grilled meatballs on a clean stick
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 1.32, 10), mats.bamboo);
      stick.rotation.z = Math.PI / 2;
      g.add(stick);

      [-0.32, 0, 0.32].forEach((x, idx) => {
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.185, 20, 16),
          idx === 1 ? mats.meatballMid : mats.meatball
        );
        ball.position.set(x, 0, 0);
        ball.rotation.set(0.3, idx * 1.1, 0);
        g.add(ball);
      });
      break;
    }

    case 'lobster': {
      // Cute vibrant red crayfish with segmented curved tail & chubby pincer claws!
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), mats.lobster);
      head.scale.set(1.38, 0.84, 0.96);
      head.position.set(-0.18, 0, 0);
      g.add(head);

      // Segmented arched tail
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(
          new THREE.SphereGeometry(0.175 - i * 0.022, 14, 10),
          i % 2 === 0 ? mats.lobster : mats.lobsterLight
        );
        seg.scale.set(0.92, 0.72, 1.04 - i * 0.08);
        seg.position.set(0.08 + i * 0.13, -i * 0.012, 0);
        g.add(seg);
      }
      // Cute fan tail
      [-0.1, 0, 0.1].forEach((zOff) => {
        const fin = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), mats.lobsterLight);
        fin.scale.set(1.35, 0.25, 0.75);
        fin.position.set(0.60, -0.04, zOff);
        fin.rotation.y = zOff * 2.2;
        g.add(fin);
      });
      // Two big adorable claws
      [-1, 1].forEach((side) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 10), mats.lobster);
        arm.rotation.z = Math.PI * 0.45;
        arm.rotation.y = side * -0.4;
        arm.position.set(-0.34, 0, side * 0.22);
        g.add(arm);

        const claw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), mats.lobster);
        claw.scale.set(1.45, 0.65, 0.88);
        claw.position.set(-0.52, 0.02, side * 0.29);
        claw.rotation.y = side * 0.22;
        g.add(claw);

        // Glossy bead eyes with shine!
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mats.eyeBlack);
        eye.position.set(-0.41, 0.09, side * 0.095);
        g.add(eye);
        const sh = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), mats.eyeShine);
        sh.position.set(-0.432, 0.105, side * 0.11);
        g.add(sh);

        // Graceful smooth antennae
        const antCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.42, 0.05, side * 0.05),
          new THREE.Vector3(-0.62, 0.09, side * 0.16),
          new THREE.Vector3(-0.74, 0.03, side * 0.28),
        ]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(antCurve, 10, 0.016, 6, false), mats.lobsterLight));
      });
      break;
    }

    case 'rib': {
      // Mouthwatering 3-rib glazed BBQ rack!
      [-0.22, 0, 0.22].forEach((zOff) => {
        const ribMeat = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.62, 10, 16), mats.ribGlaze);
        ribMeat.rotation.z = Math.PI / 2;
        ribMeat.position.set(0.04, 0.02, zOff);
        g.add(ribMeat);

        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.046, 0.26, 10), mats.bone);
        bone.rotation.z = Math.PI / 2;
        bone.position.set(-0.38, -0.01, zOff);
        g.add(bone);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), mats.bone);
        tip.position.set(-0.51, -0.01, zOff);
        g.add(tip);
      });
      break;
    }

    case 'mushroom': {
      // Cute bread-soft roasted shiitake mushroom (bottom-to-top winding so dome faces outward!)
      const capGeo = lathe([
        [0.01, -0.06], [0.34, -0.06], [0.39, 0.02], [0.36, 0.16], [0.22, 0.28], [0.01, 0.30],
      ], 28);
      // Planar top-down UVs so the cute soft X-cut stays perfectly centered on top!
      const pos = capGeo.attributes.position;
      const uv = capGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, pos.getX(i) / 0.8 + 0.5, pos.getZ(i) / 0.8 + 0.5);
      }
      uv.needsUpdate = true;
      capGeo.computeVertexNormals();
      const cap = new THREE.Mesh(capGeo, mats.mushroomCap);
      g.add(cap);

      const gill = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.29, 0.05, 22), mats.mushroomGill);
      gill.position.y = -0.065;
      g.add(gill);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.26, 16), mats.mushroomStem);
      stem.position.y = -0.20;
      g.add(stem);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.132, 12, 8), mats.mushroomStem);
      foot.scale.set(1, 0.5, 1);
      foot.position.y = -0.32;
      g.add(foot);
      break;
    }
  }

  return g;
}

// Render crisp transparent 3D icons from the exact same sculpted models for the 7-slot tray & menu!
export function generateSculptedIcons(mats) {
  const icons = {};
  const size = 160;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);

  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xe8d5bf, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(2.5, 5, 3.5);
  scene.add(key);

  for (const def of ITEM_DEFS) {
    const holder = new THREE.Group();
    const mesh = buildSculptedItem(def.id, mats);

    if (def.id === 'goose') {
      camera.position.set(0, 0.55, 2.35);
      camera.lookAt(-0.04, 0.08, 0);
      mesh.rotation.set(0.08, -0.58, 0);
    } else if (def.id === 'mushroom') {
      camera.position.set(0, 1.6, 1.72);
      camera.lookAt(0, -0.02, 0);
      mesh.rotation.set(0.22, 0.4, 0);
    } else if (def.id === 'chicken' || def.id === 'rib') {
      camera.position.set(0, 2.1, 1.7);
      camera.lookAt(0, 0, 0);
      mesh.rotation.set(0.18, 0.45, -0.22);
    } else {
      camera.position.set(0, 2.0, 1.65);
      camera.lookAt(0, 0, 0);
      mesh.rotation.set(0.2, 0.25, -0.68);
    }

    holder.add(mesh);
    const box = new THREE.Box3().setFromObject(holder);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const ctr = new THREE.Vector3();
    box.getCenter(ctr);
    mesh.position.sub(ctr);
    const maxDim = Math.max(sz.x, sz.y, sz.z);
    holder.scale.setScalar(1.22 / (maxDim || 1));

    scene.add(holder);
    renderer.render(scene, camera);
    icons[def.id] = renderer.domElement.toDataURL('image/png');
    scene.remove(holder);
  }

  renderer.dispose();
  return icons;
}
