import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FOOD_TEX_DATA } from './foodTextures.js';

// All 10 real sculpted 3D GLB models (Hunyuan3D + Tripo + TRELLIS, compressed to ~3.8k tris + 512px WebP PBR!)
// Sized chunky & bold to match the original reference video's appetizing grill proportions!
const ASSET_VER = '8.0';

export const GLB_CONFIG = {
  goose:     { url: `./models/goose.glb?v=${ASSET_VER}`,     scale: 1.32, rot: [0, 0, 0], sheen: true },
  chicken:   { url: `./models/chicken.glb?v=${ASSET_VER}`,   scale: 1.62, rot: [0, 0, 0], clearcoat: 0.62 },
  corn:      { url: `./models/corn.glb?v=${ASSET_VER}`,      scale: 1.58, rot: [0, 0, 0], clearcoat: 0.48 },
  drumstick: { url: `./models/drumstick.glb?v=${ASSET_VER}`, scale: 1.50, rot: [0, 0, 0], clearcoat: 0.65 },
  lobster:   { url: `./models/lobster.glb?v=${ASSET_VER}`,   scale: 1.66, rot: [0, 0, 0], clearcoat: 0.72 },
  rib:       { url: `./models/rib.glb?v=${ASSET_VER}`,       scale: 1.54, rot: [0, 0, 0], clearcoat: 0.70 },
  mushroom:  { url: `./models/mushroom.glb?v=${ASSET_VER}`,  scale: 0.98, rot: [0, 0, 0], clearcoat: 0.62 },
  sausage:   { url: `./models/sausage.glb?v=${ASSET_VER}`,   scale: 1.22, rot: [Math.PI * 0.5, 0, 0], clearcoat: 0.72, tint: 0xffbfa0 },
  skewer:    { url: `./models/skewer.glb?v=${ASSET_VER}`,    scale: 1.70, rot: [0, 0, 0], clearcoat: 0.58 },
  meatball:  { url: `./models/meatball.glb?v=${ASSET_VER}`,  scale: 1.48, rot: [Math.PI * 0.5, 0, 0], clearcoat: 0.82, fallbackMat: 'meatball' },
};

export async function loadGLBModels(mats = null, onProgress = null) {
  const loader = new GLTFLoader();
  const models = {};
  const entries = Object.entries(GLB_CONFIG);
  let loaded = 0;
  const total = entries.length;
  if (onProgress) onProgress(0, total);

  await Promise.all(
    entries.map(
      ([id, cfg]) =>
        new Promise((resolve) => {
          loader.load(
            cfg.url,
            (gltf) => {
              const root = gltf.scene;
              root.traverse((child) => {
                if (!child.isMesh) return;
                // Untextured sculpt (meatball.glb): dress it in our rich golden-caramelized sesame glaze + bump map!
                if (cfg.fallbackMat && mats && mats[cfg.fallbackMat]) {
                  child.material = mats[cfg.fallbackMat];
                  child.castShadow = false;
                  child.receiveShadow = false;
                  return;
                }
                const oldMat = child.material;
                if (oldMat && oldMat.map) {
                  oldMat.map.colorSpace = THREE.SRGBColorSpace;
                  oldMat.map.anisotropy = 4;
                }
                // Upgrade AI PBR material so food NEVER looks dark/metallic and gleams warmly!
                const phys = new THREE.MeshPhysicalMaterial({
                  color: cfg.tint
                    ? new THREE.Color(cfg.tint)
                    : oldMat?.color
                      ? oldMat.color.clone()
                      : new THREE.Color(0xffffff),
                  map: oldMat?.map || null,
                  normalMap: oldMat?.normalMap || null,
                  normalScale: new THREE.Vector2(0.85, 0.85),
                  metalness: 0.0,
                  roughness: cfg.sheen ? 0.68 : 0.42,
                  clearcoat: cfg.clearcoat || 0.0,
                  clearcoatRoughness: 0.22,
                  sheen: cfg.sheen ? 0.4 : 0.0,
                  sheenRoughness: 0.75,
                  sheenColor: new THREE.Color(0xfff5e6),
                });
                child.material = phys;
                child.castShadow = false;
                child.receiveShadow = false;
              });
              models[id] = { scene: root, cfg };
              loaded++;
              if (onProgress) onProgress(loaded, total);
              resolve();
            },
            undefined,
            (err) => {
              console.warn(`[GLB] Fallback to procedural for ${id}:`, err?.message || err);
              loaded++;
              if (onProgress) onProgress(loaded, total);
              resolve();
            }
          );
        })
    )
  );
  return models;
}

// v5.0 Mouthwatering photographic-PBR 3D sculpted BBQ items (used for items without GLB yet)
// Combines smooth organic 3D geometry (Lathe + Tube + organic vertex ripple)
// with real macro food photography textures, auto-derived bump maps, and glossy oil clearcoat!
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

function loadTextureWithBump(dataUrl, { repeatX = 1, repeatY = 1, wrap = false } = {}) {
  if (!dataUrl) {
    return { colorTex: null, bumpTex: null, ready: Promise.resolve() };
  }
  const img = new Image();
  const colorTex = new THREE.Texture(img);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;
  if (wrap) {
    colorTex.wrapS = THREE.RepeatWrapping;
    colorTex.wrapT = THREE.RepeatWrapping;
  } else {
    colorTex.wrapS = THREE.ClampToEdgeWrapping;
    colorTex.wrapT = THREE.ClampToEdgeWrapping;
  }
  colorTex.repeat.set(repeatX, repeatY);

  // Build crisp grayscale bump map directly from the photo luminance for real 3D micro-relief!
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 160;
  bumpCanvas.height = 160;
  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = 4;
  if (wrap) {
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
  } else {
    bumpTex.wrapS = THREE.ClampToEdgeWrapping;
    bumpTex.wrapT = THREE.ClampToEdgeWrapping;
  }
  bumpTex.repeat.set(repeatX, repeatY);

  const ready = new Promise((resolve) => {
    const apply = () => {
      colorTex.needsUpdate = true;
      try {
        const bctx = bumpCanvas.getContext('2d');
        bctx.drawImage(img, 0, 0, 160, 160);
        const imData = bctx.getImageData(0, 0, 160, 160);
        const d = imData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
          const v = Math.max(0, Math.min(255, (lum - 128) * 1.35 + 128));
          d[i] = v;
          d[i + 1] = v;
          d[i + 2] = v;
        }
        bctx.putImageData(imData, 0, 0);
        bumpTex.needsUpdate = true;
      } catch {}
      resolve();
    };
    img.onload = apply;
    img.onerror = () => resolve();
    img.src = dataUrl;
    if (img.complete && img.naturalWidth > 0) apply();
  });

  return { colorTex, bumpTex, ready };
}

export function createSculptMaterials() {
  const chickenSet = loadTextureWithBump(FOOD_TEX_DATA.chicken, { wrap: true, repeatX: 1, repeatY: 1 });
  const cornSet = loadTextureWithBump(FOOD_TEX_DATA.corn, { wrap: true, repeatX: 1.5, repeatY: 1.1 });
  const ribSet = loadTextureWithBump(FOOD_TEX_DATA.rib, { wrap: true, repeatX: 1, repeatY: 1 });
  const sausageSet = loadTextureWithBump(FOOD_TEX_DATA.sausage, { wrap: true, repeatX: 1.4, repeatY: 1.0 });
  const skewerSet = loadTextureWithBump(FOOD_TEX_DATA.skewer, { wrap: true, repeatX: 1, repeatY: 1 });
  const lobsterSet = loadTextureWithBump(FOOD_TEX_DATA.lobster, { wrap: true, repeatX: 1, repeatY: 1 });
  const mushroomSet = loadTextureWithBump(FOOD_TEX_DATA.mushroom, { wrap: false });
  const meatballSet = loadTextureWithBump(FOOD_TEX_DATA.meatball, { wrap: true, repeatX: 1.25, repeatY: 1.25 });
  const gooseSet = loadTextureWithBump(FOOD_TEX_DATA.goose, { wrap: true, repeatX: 1.5, repeatY: 1.5 });

  const allReady = Promise.all([
    chickenSet.ready,
    cornSet.ready,
    ribSet.ready,
    sausageSet.ready,
    skewerSet.ready,
    lobsterSet.ready,
    mushroomSet.ready,
    meatballSet.ready,
    gooseSet.ready,
  ]);

  const mats = {
    allReady,
    gooseWhite: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: gooseSet.colorTex,
      bumpMap: gooseSet.bumpTex,
      bumpScale: 0.015,
      roughness: 0.56,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color(0xfff5e6),
    }),
    gooseBeak: new THREE.MeshPhysicalMaterial({
      color: 0xff7722,
      roughness: 0.32,
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
    }),
    gooseBlush: new THREE.MeshStandardMaterial({ color: 0xffa0a6, roughness: 0.65 }),
    gooseTongue: new THREE.MeshStandardMaterial({ color: 0xff5a6a, roughness: 0.42 }),
    eyeBlack: new THREE.MeshPhysicalMaterial({ color: 0x161110, roughness: 0.08, clearcoat: 1.0 }),
    eyeShine: new THREE.MeshBasicMaterial({ color: 0xffffff }),

    // Mouthwatering sizzling oil-glazed BBQ food materials!
    chicken: new THREE.MeshPhysicalMaterial({
      map: chickenSet.colorTex,
      bumpMap: chickenSet.bumpTex,
      bumpScale: 0.045,
      roughness: 0.36,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.18,
    }),
    bone: new THREE.MeshStandardMaterial({ color: 0xfff3de, roughness: 0.58 }),

    corn: new THREE.MeshPhysicalMaterial({
      map: cornSet.colorTex,
      bumpMap: cornSet.bumpTex,
      bumpScale: 0.06,
      roughness: 0.34,
      clearcoat: 0.72,
      clearcoatRoughness: 0.22,
    }),
    cornLeaf: new THREE.MeshStandardMaterial({ color: 0x6d8e3e, roughness: 0.74 }),

    lobster: new THREE.MeshPhysicalMaterial({
      map: lobsterSet.colorTex,
      bumpMap: lobsterSet.bumpTex,
      bumpScale: 0.032,
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 0.92,
      clearcoatRoughness: 0.14,
    }),
    lobsterLight: new THREE.MeshPhysicalMaterial({
      color: 0xe6361c,
      map: lobsterSet.colorTex,
      bumpMap: lobsterSet.bumpTex,
      bumpScale: 0.025,
      roughness: 0.3,
      clearcoat: 0.86,
      clearcoatRoughness: 0.16,
    }),

    sausage: new THREE.MeshPhysicalMaterial({
      map: sausageSet.colorTex,
      bumpMap: sausageSet.bumpTex,
      bumpScale: 0.045,
      roughness: 0.32,
      clearcoat: 0.82,
      clearcoatRoughness: 0.18,
    }),
    sausageEnd: new THREE.MeshPhysicalMaterial({
      color: 0xf4c4b4,
      map: sausageSet.colorTex,
      bumpMap: sausageSet.bumpTex,
      bumpScale: 0.03,
      roughness: 0.34,
      clearcoat: 0.78,
      clearcoatRoughness: 0.19,
    }),

    bamboo: new THREE.MeshStandardMaterial({ color: 0xdcb87e, roughness: 0.78 }),
    skewerMeat: new THREE.MeshPhysicalMaterial({
      map: skewerSet.colorTex,
      bumpMap: skewerSet.bumpTex,
      bumpScale: 0.055,
      roughness: 0.42,
      clearcoat: 0.65,
      clearcoatRoughness: 0.24,
    }),
    meatFat: new THREE.MeshPhysicalMaterial({
      color: 0xffd280,
      map: chickenSet.colorTex,
      bumpMap: chickenSet.bumpTex,
      bumpScale: 0.035,
      roughness: 0.3,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
    }),

    ribGlaze: new THREE.MeshPhysicalMaterial({
      map: ribSet.colorTex,
      bumpMap: ribSet.bumpTex,
      bumpScale: 0.055,
      roughness: 0.32,
      clearcoat: 0.88,
      clearcoatRoughness: 0.16,
    }),

    mushroomCap: new THREE.MeshPhysicalMaterial({
      map: mushroomSet.colorTex,
      bumpMap: mushroomSet.bumpTex,
      bumpScale: 0.048,
      roughness: 0.38,
      clearcoat: 0.78,
      clearcoatRoughness: 0.2,
    }),
    mushroomGill: new THREE.MeshStandardMaterial({ color: 0xe2c398, roughness: 0.78 }),
    mushroomStem: new THREE.MeshStandardMaterial({ color: 0xe8c99e, roughness: 0.72 }),

    meatball: new THREE.MeshPhysicalMaterial({
      color: 0xffe6cc,
      map: meatballSet.colorTex,
      bumpMap: meatballSet.bumpTex,
      bumpScale: 0.036,
      roughness: 0.33,
      clearcoat: 0.84,
      clearcoatRoughness: 0.19,
    }),
  };
  return mats;
}

function lathe(points, segments = 28) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(vecs, segments);
}

// Gentle deterministic organic vertex perturbation so meat chunks look handcrafted, not mathematical primitives
function organicWobble(geo, amount = 0.03, freq = 3.2) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const w = 1 + Math.sin(x * freq + y * 2.7) * Math.cos(z * freq - x * 1.9) * amount;
    pos.setXYZ(i, x * w, y * w, z * w);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildSculptedItem(typeId, mats, glbModels = null) {
  const g = new THREE.Group();
  g.name = `sculpt_${typeId}`;

  if (glbModels && glbModels[typeId]) {
    const { scene, cfg } = glbModels[typeId];
    const clone = scene.clone(true);
    clone.scale.setScalar(cfg.scale || 1.0);
    if (cfg.rot) clone.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    g.add(clone);
    return g;
  }

  switch (typeId) {
    case 'goose': {
      // Plush velvety white goose mascot with rosy cheeks, expressive beak & wings!
      const bodyGeo = lathe([
        [0.01, -0.34], [0.22, -0.32], [0.37, -0.18], [0.40, -0.02],
        [0.34, 0.14], [0.21, 0.24], [0.02, 0.26],
      ], 26);
      const body = new THREE.Mesh(bodyGeo, mats.gooseWhite);
      body.scale.set(1.22, 0.94, 0.98);
      body.position.set(0.06, -0.04, 0);
      g.add(body);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 14), mats.gooseWhite);
      tail.rotation.z = -Math.PI * 0.38;
      tail.position.set(0.46, 0.08, 0);
      g.add(tail);

      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), mats.gooseWhite);
        wing.scale.set(1.2, 0.52, 0.48);
        wing.position.set(0.08, 0.02, side * 0.31);
        wing.rotation.set(side * 0.14, side * -0.14, 0.18);
        g.add(wing);
      });

      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.20, 0.04, 0),
        new THREE.Vector3(-0.30, 0.22, 0),
        new THREE.Vector3(-0.22, 0.42, 0),
        new THREE.Vector3(-0.26, 0.54, 0),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 18, 0.14, 16, false), mats.gooseWhite));

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.195, 22, 18), mats.gooseWhite);
      head.scale.set(1.12, 1.0, 0.96);
      head.position.set(-0.27, 0.56, 0);
      g.add(head);

      const upper = new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 10), mats.gooseBeak);
      upper.scale.set(1.58, 0.46, 0.96);
      upper.position.set(-0.49, 0.57, 0);
      upper.rotation.z = 0.12;
      g.add(upper);

      const lower = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), mats.gooseBeak);
      lower.scale.set(1.38, 0.36, 0.85);
      lower.position.set(-0.46, 0.49, 0);
      lower.rotation.z = -0.28;
      g.add(lower);

      const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), mats.gooseTongue);
      tongue.scale.set(1.3, 0.42, 0.82);
      tongue.position.set(-0.44, 0.525, 0);
      g.add(tongue);

      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), mats.eyeBlack);
        eye.position.set(-0.34, 0.61, side * 0.135);
        g.add(eye);
        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), mats.eyeShine);
        shine.position.set(-0.365, 0.628, side * 0.155);
        g.add(shine);

        const blush = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), mats.gooseBlush);
        blush.scale.set(1.2, 0.62, 0.4);
        blush.position.set(-0.32, 0.535, side * 0.155);
        g.add(blush);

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
      // Mouthwatering glossy crispy golden-amber roast whole chicken!
      const bodyGeo = organicWobble(
        lathe([
          [0.01, -0.52], [0.25, -0.46], [0.42, -0.22], [0.45, 0.06],
          [0.37, 0.34], [0.19, 0.50], [0.01, 0.54],
        ], 26),
        0.04,
        4.2
      );
      const body = new THREE.Mesh(bodyGeo, mats.chicken);
      body.rotation.z = Math.PI / 2;
      body.scale.set(0.84, 1.12, 0.98);
      g.add(body);

      [-1, 1].forEach((side) => {
        const leg = new THREE.Mesh(organicWobble(new THREE.SphereGeometry(0.25, 18, 14), 0.05, 5), mats.chicken);
        leg.scale.set(1.42, 0.82, 0.8);
        leg.position.set(0.26, 0.02, side * 0.34);
        leg.rotation.y = side * -0.28;
        g.add(leg);

        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.24, 10), mats.bone);
        bone.rotation.z = Math.PI * 0.44;
        bone.position.set(0.58, 0.03, side * 0.40);
        g.add(bone);

        [-0.035, 0.035].forEach((zOff) => {
          const kn = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), mats.bone);
          kn.position.set(0.69, 0.04, side * 0.41 + zOff);
          g.add(kn);
        });

        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10), mats.chicken);
        wing.scale.set(1.4, 0.48, 0.54);
        wing.position.set(-0.18, -0.02, side * 0.39);
        wing.rotation.y = side * 0.25;
        g.add(wing);
      });
      break;
    }

    case 'corn': {
      // Real photographic charred golden corn kernels wrapping a plump Lathe cob!
      const cobGeo = lathe([
        [0.01, -0.56], [0.16, -0.52], [0.225, -0.32], [0.235, 0.0],
        [0.215, 0.34], [0.135, 0.52], [0.01, 0.56],
      ], 28);
      const cob = new THREE.Mesh(cobGeo, mats.corn);
      cob.rotation.z = Math.PI / 2;
      g.add(cob);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.35;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 8), mats.cornLeaf);
        leaf.rotation.z = -Math.PI * 0.65;
        leaf.position.set(-0.46, Math.sin(a) * 0.14, Math.cos(a) * 0.14);
        leaf.rotation.x = a;
        g.add(leaf);
      }
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.078, 0.18, 10), mats.cornLeaf);
      stem.rotation.z = Math.PI / 2;
      stem.position.set(-0.61, 0, 0);
      g.add(stem);
      break;
    }

    case 'drumstick': {
      // Juicy organic teardrop drumstick glistening with honey glaze
      const meatGeo = organicWobble(
        lathe([
          [0.01, -0.45], [0.21, -0.38], [0.31, -0.17], [0.28, 0.07],
          [0.16, 0.25], [0.068, 0.36], [0.01, 0.38],
        ], 26),
        0.045,
        5.5
      );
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
      // Sizzling split-cut red BBQ sausage curving naturally
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.48, 0, 0.08),
        new THREE.Vector3(-0.16, 0, -0.02),
        new THREE.Vector3(0.16, 0, -0.02),
        new THREE.Vector3(0.48, 0, 0.08),
      ]);
      const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 26, 0.178, 20, false), mats.sausage);
      g.add(body);

      [-1, 1].forEach((side) => {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.176, 16, 12), mats.sausageEnd);
        cap.position.set(side * 0.48, 0, 0.08);
        g.add(cap);
      });
      break;
    }

    case 'skewer': {
      // Real sizzling Xinjiang lamb skewer with cumin, sesame & chili specks!
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.016, 1.42, 10), mats.bamboo);
      stick.rotation.z = Math.PI / 2;
      g.add(stick);

      [-0.38, -0.13, 0.13, 0.38].forEach((x, idx) => {
        const mat = idx === 2 ? mats.meatFat : mats.skewerMeat;
        const geo = organicWobble(new THREE.BoxGeometry(0.24, 0.21, 0.26, 3, 3, 3), 0.14, 7.5);
        const chunk = new THREE.Mesh(geo, mat);
        chunk.position.set(x, 0, 0);
        chunk.rotation.set(idx * 0.22, idx * 0.38, idx * 0.12);
        g.add(chunk);
      });
      break;
    }

    case 'meatball': {
      // 3 glossy grilled golden meatballs with real grill marks, sesame & scallion
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 1.34, 10), mats.bamboo);
      stick.rotation.z = Math.PI / 2;
      g.add(stick);

      [-0.33, 0, 0.33].forEach((x, idx) => {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.19, 22, 18), mats.meatball);
        ball.position.set(x, 0, 0);
        ball.rotation.set(0.35 + idx * 0.25, idx * 1.15, Math.PI * 0.5 + idx * 0.15);
        g.add(ball);
      });
      break;
    }

    case 'lobster': {
      // Glistening spicy red Mala crayfish with rich shell photography texture!
      const head = new THREE.Mesh(organicWobble(new THREE.SphereGeometry(0.225, 20, 16), 0.04, 6), mats.lobster);
      head.scale.set(1.4, 0.84, 0.96);
      head.position.set(-0.18, 0, 0);
      g.add(head);

      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(
          new THREE.SphereGeometry(0.18 - i * 0.022, 16, 12),
          i % 2 === 0 ? mats.lobster : mats.lobsterLight
        );
        seg.scale.set(0.94, 0.72, 1.05 - i * 0.08);
        seg.position.set(0.08 + i * 0.13, -i * 0.012, 0);
        g.add(seg);
      }

      [-0.1, 0, 0.1].forEach((zOff) => {
        const fin = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), mats.lobsterLight);
        fin.scale.set(1.38, 0.26, 0.76);
        fin.position.set(0.60, -0.04, zOff);
        fin.rotation.y = zOff * 2.2;
        g.add(fin);
      });

      [-1, 1].forEach((side) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.044, 0.28, 10), mats.lobster);
        arm.rotation.z = Math.PI * 0.45;
        arm.rotation.y = side * -0.4;
        arm.position.set(-0.34, 0, side * 0.22);
        g.add(arm);

        const claw = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), mats.lobster);
        claw.scale.set(1.48, 0.66, 0.9);
        claw.position.set(-0.52, 0.02, side * 0.29);
        claw.rotation.y = side * 0.22;
        g.add(claw);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mats.eyeBlack);
        eye.position.set(-0.41, 0.09, side * 0.095);
        g.add(eye);
        const sh = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), mats.eyeShine);
        sh.position.set(-0.432, 0.105, side * 0.11);
        g.add(sh);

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
      // Mouthwatering glossy honey-teriyaki glazed BBQ rib rack with sesame & scallions!
      [-0.22, 0, 0.22].forEach((zOff) => {
        const geo = organicWobble(new THREE.CapsuleGeometry(0.13, 0.62, 10, 18), 0.06, 6.2);
        const ribMeat = new THREE.Mesh(geo, mats.ribGlaze);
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
      // Real garlic-butter charcoal-grilled shiitake mushroom dome (bottom-to-top winding!)
      const capGeo = lathe([
        [0.01, -0.06], [0.34, -0.06], [0.40, 0.02], [0.37, 0.17], [0.22, 0.29], [0.01, 0.31],
      ], 28);
      const pos = capGeo.attributes.position;
      const uv = capGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, pos.getX(i) / 0.78 + 0.5, pos.getZ(i) / 0.78 + 0.5);
      }
      uv.needsUpdate = true;
      capGeo.computeVertexNormals();
      const cap = new THREE.Mesh(capGeo, mats.mushroomCap);
      g.add(cap);

      const gill = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.30, 0.05, 22), mats.mushroomGill);
      gill.position.y = -0.065;
      g.add(gill);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.18, 16), mats.mushroomStem);
      stem.position.y = -0.155;
      g.add(stem);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), mats.mushroomStem);
      foot.scale.set(1, 0.5, 1);
      foot.position.y = -0.245;
      g.add(foot);
      break;
    }
  }

  return g;
}

export function generateSculptedIcons(mats, glbModels = null) {
  const icons = {};
  const size = 128;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);

  scene.add(new THREE.HemisphereLight(0xfff6e8, 0xe0b080, 1.35));
  const key = new THREE.DirectionalLight(0xfff0d4, 1.45);
  key.position.set(2.5, 5, 3.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc288, 0.55);
  rim.position.set(-2.5, 2.5, -2.5);
  scene.add(rim);

  for (const def of ITEM_DEFS) {
    const holder = new THREE.Group();
    const mesh = buildSculptedItem(def.id, mats, glbModels);

    let fill = 1.28;
    if (def.id === 'goose') {
      camera.position.set(0, 0.52, 2.35);
      camera.lookAt(-0.04, 0.08, 0);
      mesh.rotation.set(0.08, -0.58, 0);
    } else if (def.id === 'mushroom') {
      camera.position.set(0, 1.68, 1.62);
      camera.lookAt(0, 0.02, 0);
      mesh.rotation.set(0.22, 0.35, 0);
      fill = 1.26;
    } else if (def.id === 'drumstick') {
      camera.position.set(0, 0.95, 2.25);
      camera.lookAt(0, 0, 0);
      mesh.rotation.set(0.22, 0.16, -0.56);
      fill = 1.5;
    } else if (def.id === 'chicken' || def.id === 'rib') {
      camera.position.set(0, 1.95, 1.72);
      camera.lookAt(0, 0, 0);
      mesh.rotation.set(0.18, 0.42, -0.2);
      fill = 1.38;
    } else {
      camera.position.set(0, 1.58, 1.92);
      camera.lookAt(0, 0, 0);
      mesh.rotation.set(0.22, 0.2, -0.58);
      fill = 1.44;
    }

    holder.add(mesh);
    const box = new THREE.Box3().setFromObject(holder);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const ctr = new THREE.Vector3();
    box.getCenter(ctr);
    mesh.position.sub(ctr);
    const maxDim = Math.max(sz.x, sz.y, sz.z);
    holder.scale.setScalar(fill / (maxDim || 1));

    scene.add(holder);
    renderer.render(scene, camera);
    icons[def.id] = renderer.domElement.toDataURL('image/png');
    scene.remove(holder);
  }

  renderer.dispose();
  return icons;
}
