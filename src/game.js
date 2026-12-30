// True 3D rolling physics engine (Three.js + cannon-es) for 抓大鹅 · 烧烤摊
// Thick rounded pillowy 3D meshes built directly from HD food sprites:
// - Real 3D rolling, tumbling, bouncing, and swipe-to-stir!
// - Zero drop shadows & zero occlusion dimming!
// - Tap ANY visible exposed 3D item directly with anti-mistap drag protection!

import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { sound } from './audio.js';
import { ITEM_DEFS, ITEM_MAP, buildAllFoodPrototypes } from './mesh3d.js';
import { SPRITE_DATA } from './sprites.js';

export const ITEMS = ITEM_DEFS.map((d) => ({
  ...d,
  icon: SPRITE_DATA[d.id],
}));

export const ITEM_ICON_MAP = Object.fromEntries(ITEMS.map((i) => [i.id, i.icon]));
export { ITEM_MAP };

export const LEVELS = [
  {
    id: 1,
    name: '热身开烤',
    timeSeconds: 240,
    // 16 groups * 3 = 48 items
    groups: { goose: 2, chicken: 2, corn: 2, lobster: 2, sausage: 2, skewer: 2, mushroom: 2, potato: 2 },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
  {
    id: 2,
    name: '烧烤地狱',
    timeSeconds: 480,
    // 33 groups * 3 = 99 items
    groups: {
      goose: 3, chicken: 3, corn: 3, lobster: 3, sausage: 3,
      skewer: 3, drumstick: 3, rib: 3, mushroom: 3, potato: 3, meatball: 3,
    },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
  {
    id: 3,
    name: '终极鹅王',
    timeSeconds: 600,
    // 44 groups * 3 = 132 items
    groups: {
      goose: 4, chicken: 4, corn: 4, lobster: 4, sausage: 4,
      skewer: 4, drumstick: 4, rib: 4, mushroom: 4, potato: 4, meatball: 4,
    },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
];

const MAX_SLOTS = 7;
const GROUPS_PER_REWARD = 10;

// Inner grill bounds mapped in 3D world space (calibrated to bg_bbq.webp's stainless steel grate)
const GRILL_W = 5.45;
const GRILL_D = 3.15;

export class GrabGooseGame {
  constructor(canvas, fxCanvas, stagingEl, stageEl, slotCells, callbacks) {
    this.canvas = canvas;
    this.fxCanvas = fxCanvas;
    this.fxCtx = fxCanvas.getContext('2d');
    this.stagingEl = stagingEl;
    this.stageEl = stageEl;
    this.slotCells = slotCells;
    this.cb = callbacks;

    this.state = 'menu';
    this.levelIndex = 1;
    this.score = 0;
    this.combo = 0;
    this.lastMatchTime = 0;
    this.timeLeft = 480;
    this.totalItems = 0;
    this.clearedItems = 0;
    this.triplesCleared = 0;
    this.rescueUsed = false;
    this.powerups = { remove: 1, magnet: 1, shuffle: 1 };

    this.items = [];
    this.slots = []; // { uid, typeId, state: 'flying' | 'ready' | 'matching' }
    this.stagingItems = [];
    this.nextUid = 1;
    this.pressedItem = null;
    this.prototypes = null;
    this.pendingStart = null;

    this.flyers = [];
    this.particles = [];
    this.popTexts = [];
    this.images = {};
    this.lastFrame = performance.now();
    this.secAccum = 0;
    this.physAccum = 0;
    this.shakeTimer = 0;
    this.stirCooldown = 0;

    this.initThree();
    this.initPhysics();
    this.bindEvents();
    this.resize();
    this.preloadImages();

    buildAllFoodPrototypes().then((protos) => {
      this.prototypes = protos;
      if (this.pendingStart !== null) {
        const idx = this.pendingStart;
        this.pendingStart = null;
        this.startGame(idx);
      } else {
        this.loadLevel(this.levelIndex, { stayMenu: this.state === 'menu' });
      }
    });

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  preloadImages() {
    ITEMS.forEach((item) => {
      const img = new Image();
      img.onload = () => {
        this.images[item.id] = img;
      };
      img.src = item.icon;
      if (img.complete && img.naturalWidth > 0) {
        this.images[item.id] = img;
      }
    });
  }

  initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true, // Transparent WebGL overlays seamlessly onto bg_bbq.webp!
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    // Explicitly NO shadows as requested!
    this.renderer.shadowMap.enabled = false;

    this.scene = new THREE.Scene();

    // Bright, even studio lighting so EVERY side of a rolling 3D piece stays vivid and appetizing
    const hemi = new THREE.HemisphereLight(0xffffff, 0xfff0dc, 1.95);
    this.scene.add(hemi);

    const frontKey = new THREE.DirectionalLight(0xfffaf2, 0.92);
    frontKey.position.set(2.5, 10, 4.5);
    this.scene.add(frontKey);

    const backFill = new THREE.DirectionalLight(0xffe8cc, 0.55);
    backFill.position.set(-3, 5, -4);
    this.scene.add(backFill);

    // Subtle near-top-down perspective matching bg_bbq.webp grill angle
    this.camera = new THREE.PerspectiveCamera(32, 1.35, 0.5, 40);
    this.baseCamPos = new THREE.Vector3(0, 9.6, 1.35);
    this.baseCamTarget = new THREE.Vector3(0, 0.25, 0);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamTarget);

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
  }

  initPhysics() {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -20, 0),
    });
    this.world.allowSleep = true;
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.solver.iterations = 7;

    // Low-friction bouncy rounded physics -> items love to roll, slide, and tumble!
    this.physMat = new CANNON.Material('food');
    const foodContact = new CANNON.ContactMaterial(this.physMat, this.physMat, {
      friction: 0.24,
      restitution: 0.22,
    });
    this.world.addContactMaterial(foodContact);
    this.world.defaultContactMaterial = foodContact;

    // Floor at y = 0 (invisible steel wire grate plane)
    const floor = new CANNON.Body({ mass: 0, material: this.physMat });
    floor.addShape(new CANNON.Plane());
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(floor);

    // Four high invisible walls holding rolling 3D items snugly inside the silver grill rim
    const wallT = 0.5;
    const wallH = 6.0;
    const addWall = (x, z, sx, sz) => {
      const b = new CANNON.Body({ mass: 0, material: this.physMat });
      b.addShape(new CANNON.Box(new CANNON.Vec3(sx, wallH, sz)));
      b.position.set(x, wallH - 0.1, z);
      this.world.addBody(b);
    };
    addWall(-GRILL_W * 0.5 - wallT, 0, wallT, GRILL_D + 1);
    addWall(GRILL_W * 0.5 + wallT, 0, wallT, GRILL_D + 1);
    addWall(0, -GRILL_D * 0.5 - wallT, GRILL_W + 1, wallT);
    addWall(0, GRILL_D * 0.5 + wallT, GRILL_W + 1, wallT);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    // Scale camera distance slightly so the 5.45 x 3.15 grill always fits cleanly inside the transparent box
    const distY = 9.45 * Math.max(1, 1.48 / Math.max(0.9, this.camera.aspect));
    this.baseCamPos.set(0, Math.min(11.4, distY), 1.32);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamTarget);
    this.camera.updateProjectionMatrix();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.fxCanvas.width = Math.round(window.innerWidth * dpr);
    this.fxCanvas.height = Math.round(window.innerHeight * dpr);
    this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    let activePointerId = null;
    let downX = 0;
    let downY = 0;
    let lastMoveX = 0;
    let lastMoveY = 0;
    let isStirring = false;
    let lastCollectAt = 0;

    const pickItem = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      this.ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(this.ndc, this.camera);

      const meshes = [];
      for (const item of this.items) {
        if (!item.removed && !item.inStaging && item.mesh) {
          item.mesh.userData.ownerItem = item;
          meshes.push(item.mesh);
        }
      }
      const hits = this.raycaster.intersectObjects(meshes, false);
      return hits.length > 0 ? hits[0].object.userData.ownerItem : null;
    };

    const setHighlight = (item) => {
      if (this.pressedItem && this.pressedItem !== item) {
        if (this.pressedItem.haloMesh) this.pressedItem.haloMesh.visible = false;
        this.pressedItem.scaleTarget = 1.0;
      }
      this.pressedItem = item;
      if (item && item.haloMesh) {
        item.haloMesh.visible = true;
        item.scaleTarget = 1.13;
      }
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      if (activePointerId !== null) return; // Anti-mistap single-finger lock for iPad
      e.preventDefault();
      sound.ensureContext();
      activePointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      lastMoveX = e.clientX;
      lastMoveY = e.clientY;
      isStirring = false;

      const hit = pickItem(e.clientX, e.clientY);
      setHighlight(hit);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.state !== 'playing' || e.pointerId !== activePointerId) return;
      const totalDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (totalDist > 16) {
        if (!isStirring) {
          isStirring = true;
          setHighlight(null); // Cancel grab -> switch seamlessly to rolling stir!
        }
        const dx = e.clientX - lastMoveX;
        const dy = e.clientY - lastMoveY;
        lastMoveX = e.clientX;
        lastMoveY = e.clientY;
        this.applyStirRoll(e.clientX, e.clientY, dx, dy);
      }
    });

    const release = (e) => {
      if (e.pointerId !== activePointerId) return;
      const target = this.pressedItem;
      const didStir = isStirring;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      setHighlight(null);
      activePointerId = null;
      isStirring = false;

      if (this.state !== 'playing' || didStir || dist > 16 || !target) return;

      const now = performance.now();
      if (now - lastCollectAt < 55) return;
      lastCollectAt = now;
      this.collectItem(target);
    };

    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', () => {
      setHighlight(null);
      activePointerId = null;
      isStirring = false;
    });
    this.canvas.addEventListener('pointerleave', () => {
      setHighlight(null);
      activePointerId = null;
      isStirring = false;
    });
  }

  // Real interactive 3D rolling push when swiping across the grill!
  applyStirRoll(clientX, clientY, dx, dy) {
    const rect = this.canvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / rect.width - 0.5;
    const nz = (clientY - rect.top) / rect.height - 0.5;
    const wx = nx * GRILL_W;
    const wz = nz * GRILL_D;

    const ix = THREE.MathUtils.clamp(dx * 0.16, -3.5, 3.5);
    const iz = THREE.MathUtils.clamp(dy * 0.16, -3.5, 3.5);

    if (Math.hypot(dx, dy) > 10 && this.stirCooldown <= 0) {
      sound.playLand();
      this.stirCooldown = 0.22;
    }

    for (const item of this.items) {
      if (item.removed || item.inStaging || !item.body) continue;
      const d = Math.hypot(item.body.position.x - wx, item.body.position.z - wz);
      if (d < 2.1) {
        const falloff = 1 - d / 2.1;
        item.body.wakeUp();
        item.body.velocity.x += ix * falloff * 1.45;
        item.body.velocity.z += iz * falloff * 1.45;
        item.body.velocity.y += Math.min(2.2, Math.hypot(ix, iz) * falloff * 0.65);
        item.body.angularVelocity.x += iz * falloff * 2.1;
        item.body.angularVelocity.z -= ix * falloff * 2.1;
      }
    }
  }

  clearItems() {
    for (const item of this.items) {
      if (item.mesh) this.scene.remove(item.mesh);
      if (item.body) this.world.removeBody(item.body);
      if (item.domEl) item.domEl.remove();
    }
    this.items = [];
    this.slots = [];
    this.stagingItems = [];
    this.flyers = [];
    this.particles = [];
    this.popTexts = [];
    this.stagingEl.innerHTML = '';
    this.stagingEl.classList.remove('has-items');
    this.pressedItem = null;
  }

  loadLevel(index, { stayMenu = false } = {}) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    if (!this.prototypes) return;

    this.clearItems();
    const cfg = LEVELS[this.levelIndex];
    this.score = 0;
    this.combo = 0;
    this.triplesCleared = 0;
    this.rescueUsed = false;
    this.timeLeft = cfg.timeSeconds;
    this.secAccum = 0;
    this.powerups = { ...cfg.powerups };

    const pool = [];
    for (const [typeId, groupCount] of Object.entries(cfg.groups)) {
      for (let i = 0; i < groupCount * 3; i++) {
        pool.push(typeId);
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }

    this.totalItems = pool.length;
    this.clearedItems = 0;

    // Spawn 3D items in tumbling layers so they roll naturally into a full vibrant grill pile!
    pool.forEach((typeId, idx) => {
      const layer = Math.floor(idx / 15);
      const x = (Math.random() - 0.5) * (GRILL_W - 1.15);
      const z = (Math.random() - 0.5) * (GRILL_D - 1.0);
      const y = 0.55 + layer * 0.62 + Math.random() * 0.25;
      this.spawn3DItem(typeId, x, y, z);
    });

    // Pre-step physics so the pile starts settled yet lively & ready to roll!
    for (let s = 0; s < 85; s++) {
      this.world.step(1 / 60);
    }

    // Place 1 cute white goose prominently near top center so players see it right away
    const geese = this.items.filter((i) => i.typeId === 'goose');
    if (geese.length > 0 && geese[0].body) {
      geese[0].body.position.set(0.3, 1.55, -0.1);
      geese[0].body.quaternion.setFromEuler(-Math.PI / 2, 0.2, 0);
      geese[0].body.velocity.set(0, 0, 0);
      geese[0].body.wakeUp();
    }

    this.items.forEach((it) => {
      if (it.mesh && it.body) {
        it.mesh.position.copy(it.body.position);
        it.mesh.quaternion.copy(it.body.quaternion);
      }
    });

    this.state = stayMenu ? 'menu' : 'playing';
    this.emitHud();
    this.cb.onSlotsChange(this.slots, null);
  }

  spawn3DItem(typeId, x, y, z) {
    const proto = this.prototypes[typeId];
    const def = proto.def;

    const mesh = new THREE.Mesh(proto.geometry, proto.materials);
    const haloMesh = new THREE.Mesh(proto.geometry, proto.glowMat);
    haloMesh.scale.setScalar(1.09);
    haloMesh.visible = false;
    mesh.add(haloMesh);
    this.scene.add(mesh);

    // Flattened solid collider matching each 3D piece's true thickness:
    // Items tumble and roll wildly during tosses/swipes, then naturally settle face-up or tilted showing the HD food art!
    const body = new CANNON.Body({
      mass: def.weight,
      material: this.physMat,
      linearDamping: 0.18,
      angularDamping: 0.24,
    });
    const r = def.colRadius * 0.82;
    const halfThick = Math.max(0.11, (def.depth + def.bevel * 1.6) * 0.55);
    body.addShape(new CANNON.Box(new CANNON.Vec3(r, r * 0.9, halfThick)));

    body.position.set(x, y, z);
    // Start gently angled face-up so the initial pile immediately bursts with appetizing detail!
    body.quaternion.setFromEuler(
      -Math.PI / 2 + (Math.random() - 0.5) * 0.42,
      (Math.random() - 0.5) * 0.35,
      Math.random() * Math.PI * 2
    );
    body.sleepSpeedLimit = 0.22;
    body.sleepTimeLimit = 0.55;
    this.world.addBody(body);

    const item = {
      uid: this.nextUid++,
      typeId,
      mesh,
      haloMesh,
      body,
      removed: false,
      inStaging: false,
      scale: 1.0,
      scaleTarget: 1.0,
      glowTimer: 0,
    };
    this.items.push(item);
    return item;
  }

  getActiveSlotCount() {
    return this.slots.filter((s) => s.state !== 'matching').length;
  }

  projectToScreen(worldPos) {
    const v = worldPos.clone().project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
    };
  }

  collectItem(item, { fromMagnet = false } = {}) {
    if (this.state !== 'playing' || item.removed) return false;
    if (this.getActiveSlotCount() >= MAX_SLOTS) return false;

    let fromX = 0;
    let fromY = 0;
    if (item.inStaging) {
      const r = item.domEl.getBoundingClientRect();
      fromX = r.left + r.width / 2;
      fromY = r.top + r.height / 2;
      item.domEl.remove();
      this.stagingItems = this.stagingItems.filter((s) => s.uid !== item.uid);
      this.syncStagingVisual();
    } else {
      const sp = this.projectToScreen(item.mesh.position);
      fromX = sp.x;
      fromY = sp.y;

      const holePos = item.body ? item.body.position.clone() : item.mesh.position.clone();
      if (item.body) {
        this.world.removeBody(item.body);
        item.body = null;
      }
      this.scene.remove(item.mesh);

      // Gentle avalanche roll impulse: neighbors happily roll toward the newly opened gap!
      for (const other of this.items) {
        if (!other.removed && !other.inStaging && other.body) {
          const dx = holePos.x - other.body.position.x;
          const dz = holePos.z - other.body.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 2.2 && dist > 0.05) {
            other.body.wakeUp();
            const pull = (1 - dist / 2.2) * 1.65;
            other.body.velocity.x += (dx / dist) * pull;
            other.body.velocity.z += (dz / dist) * pull;
            other.body.angularVelocity.x += (dz / dist) * pull * 1.6;
            other.body.angularVelocity.z -= (dx / dist) * pull * 1.6;
          }
        }
      }
    }

    item.removed = true;

    let insertIdx = this.slots.length;
    for (let i = this.slots.length - 1; i >= 0; i--) {
      if (this.slots[i].typeId === item.typeId && this.slots[i].state !== 'matching') {
        insertIdx = i + 1;
        break;
      }
    }

    const entry = { uid: item.uid, typeId: item.typeId, state: 'flying' };
    this.slots.splice(insertIdx, 0, entry);

    if (!fromMagnet) sound.playPick(this.combo);

    const cell = this.slotCells[Math.min(insertIdx, this.slotCells.length - 1)];
    const cr = cell.getBoundingClientRect();

    this.flyers.push({
      typeId: item.typeId,
      fromX,
      fromY,
      toX: cr.left + cr.width / 2,
      toY: cr.top + cr.height / 2,
      t: 0,
      duration: 0.2,
      entry,
      ghosts: [],
      ghostAccum: 0,
      spin: (Math.random() > 0.5 ? 1 : -1) * Math.PI * 1.2,
    });

    this.cb.onSlotsChange(this.slots, insertIdx);
    this.emitHud();
    return true;
  }

  onFlyerArrived(entry) {
    const idx = this.slots.indexOf(entry);
    if (idx === -1 || entry.state === 'matching') return;
    entry.state = 'ready';
    sound.playLand();
    this.cb.onSlotsChange(this.slots, idx);
    this.checkMatches(entry.typeId);
  }

  checkMatches(typeId) {
    const same = this.slots.filter((s) => s.typeId === typeId && s.state !== 'matching');
    if (same.length >= 3 && same.every((s) => s.state === 'ready')) {
      const triple = same.slice(0, 3);
      const indices = triple.map((t) => this.slots.indexOf(t)).sort((a, b) => a - b);
      triple.forEach((t) => (t.state = 'matching'));

      const now = performance.now();
      this.combo = now - this.lastMatchTime < 4500 ? this.combo + 1 : 1;
      this.lastMatchTime = now;

      const isGoose = typeId === 'goose';
      const points = (isGoose ? 300 : 100) + Math.min(this.combo - 1, 8) * 35;
      this.score += points;
      this.clearedItems += 3;
      this.triplesCleared++;

      if (this.triplesCleared % GROUPS_PER_REWARD === 0) {
        const keys = ['remove', 'magnet', 'shuffle'];
        const names = { remove: '移出', magnet: '凑齐', shuffle: '打乱' };
        const gift = keys[Math.floor(Math.random() * keys.length)];
        this.powerups[gift]++;
        sound.playReward();
        this.cb.onToast(`连消奖励！获得「${names[gift]}」+1`);
      }

      sound.playMatch(this.combo, isGoose);
      this.triggerShake();
      this.spawnMatchVfx(indices, points, isGoose);
      this.cb.onSlotsChange(this.slots, null);

      setTimeout(() => {
        this.slots = this.slots.filter((s) => !triple.includes(s));
        this.cb.onSlotsChange(this.slots, null);
        this.emitHud();
        this.checkWinOrLose();
      }, 210);
      return;
    }

    this.checkWinOrLose();
  }

  checkWinOrLose() {
    if (this.state !== 'playing') return;
    const remainingBoard = this.items.filter((i) => !i.removed).length;
    if (remainingBoard === 0 && this.slots.length === 0) {
      this.state = 'win';
      const timeBonus = Math.floor(this.timeLeft * 3);
      this.score += timeBonus;
      sound.playWin();
      this.cb.onWin({
        score: this.score,
        timeBonus,
        hasNext: this.levelIndex < LEVELS.length - 1,
      });
      return;
    }

    if (this.slots.some((s) => s.state === 'flying' || s.state === 'matching')) return;

    const readyCounts = {};
    this.slots.forEach((s) => {
      if (s.state === 'ready') readyCounts[s.typeId] = (readyCounts[s.typeId] || 0) + 1;
    });
    const pending = Object.entries(readyCounts).find(([, c]) => c >= 3);
    if (pending) {
      this.checkMatches(pending[0]);
      return;
    }

    if (this.slots.length >= MAX_SLOTS) {
      this.state = 'lose';
      sound.playLose();
      this.cb.onLose({
        score: this.score,
        remaining: remainingBoard + this.slots.length,
        timeout: false,
        canRescue: !this.rescueUsed,
      });
    }
  }

  spawnMatchVfx(indices, points, isGoose) {
    const midIdx = indices[Math.floor(indices.length / 2)] ?? 1;
    const r = this.slotCells[midIdx].getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height * 0.35;

    for (let i = 0; i < (isGoose ? 14 : 9); i++) {
      const a = (i / (isGoose ? 14 : 9)) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 75 + Math.random() * (isGoose ? 120 : 80);
      this.particles.push({
        kind: 'smoke',
        x: cx + (Math.random() - 0.5) * 44,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        r: 12 + Math.random() * 10,
        life: 0,
        maxLife: 0.46,
      });
    }
    for (let i = 0; i < (isGoose ? 12 : 7); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 120;
      this.particles.push({
        kind: 'spark',
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        r: 4.5 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.44,
      });
    }
    this.popTexts.push({
      x: cx,
      y: cy - 16,
      text: isGoose
        ? `抓到大鹅啦! +${points}`
        : this.combo >= 2
          ? `连击 ×${this.combo}! +${points}`
          : `+${points}`,
      isGoose,
      life: 0,
      maxLife: 0.85,
    });
  }

  useRemoveOut({ rescue = false } = {}) {
    if (this.state !== 'playing' && !(rescue && this.state === 'lose')) return false;
    if (this.getActiveSlotCount() === 0) {
      this.cb.onToast('槽位里还没有烤物哦～');
      return false;
    }
    if (rescue) {
      if (this.rescueUsed) return false;
      this.rescueUsed = true;
      this.state = 'playing';
      this.cb.onStateChange('playing');
    } else {
      if (this.powerups.remove <= 0) {
        this.cb.onToast('「移出」已用完，再消几组即可赢得奖励！');
        sound.playBlocked();
        return false;
      }
      this.powerups.remove--;
    }

    sound.playRemoveOut();
    const toRemove = [];
    for (const s of this.slots) {
      if (s.state !== 'matching' && toRemove.length < 3) toRemove.push(s);
    }
    this.slots = this.slots.filter((s) => !toRemove.includes(s));
    this.flyers = this.flyers.filter((f) => !toRemove.includes(f.entry));

    toRemove.forEach((slotItem) => {
      const def = ITEM_MAP[slotItem.typeId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'staging-item';
      btn.setAttribute('aria-label', `暂存的${def.label}`);
      const img = document.createElement('img');
      img.src = ITEM_ICON_MAP[slotItem.typeId];
      img.alt = def.label;
      btn.appendChild(img);

      const staged = {
        uid: this.nextUid++,
        typeId: slotItem.typeId,
        domEl: btn,
        removed: false,
        inStaging: true,
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.ensureContext();
        this.collectItem(staged);
      });
      this.stagingEl.appendChild(btn);
      this.stagingItems.push(staged);
      this.items.push(staged);
    });

    this.syncStagingVisual();
    this.cb.onSlotsChange(this.slots, null);
    this.emitHud();
    return true;
  }

  syncStagingVisual() {
    this.stagingEl.classList.toggle('has-items', this.stagingItems.length > 0);
  }

  useMagnet() {
    if (this.state !== 'playing') return false;
    if (this.powerups.magnet <= 0) {
      this.cb.onToast('「凑齐」已用完，再消几组即可赢得奖励！');
      sound.playBlocked();
      return false;
    }

    const available = this.items.filter((i) => !i.removed);
    if (available.length === 0) return false;

    const counts = {};
    this.slots.forEach((s) => {
      if (s.state !== 'matching') counts[s.typeId] = (counts[s.typeId] || 0) + 1;
    });

    let targetType = null;
    let needed = 0;
    const occupied = this.getActiveSlotCount();

    for (const [t, c] of Object.entries(counts)) {
      if (c === 2 && available.some((i) => i.typeId === t)) {
        targetType = t;
        needed = 1;
        break;
      }
    }
    if (!targetType && occupied <= MAX_SLOTS - 2) {
      for (const [t, c] of Object.entries(counts)) {
        if (c === 1 && available.filter((i) => i.typeId === t).length >= 2) {
          targetType = t;
          needed = 2;
          break;
        }
      }
    }
    if (!targetType && occupied <= MAX_SLOTS - 3) {
      const boardCounts = {};
      available.forEach((i) => (boardCounts[i.typeId] = (boardCounts[i.typeId] || 0) + 1));
      const found = Object.entries(boardCounts).find(([, c]) => c >= 3);
      if (found) {
        targetType = found[0];
        needed = 3;
      }
    }

    if (!targetType) {
      this.cb.onToast('槽位空间不足，先用「移出」腾出位置！');
      return false;
    }

    this.powerups.magnet--;
    sound.playMagnet();

    const picks = available.filter((i) => i.typeId === targetType).slice(0, needed);
    picks.forEach((it, idx) => {
      setTimeout(() => this.collectItem(it, { fromMagnet: true }), idx * 75);
    });

    this.emitHud();
    return true;
  }

  // True 3D wok-toss shuffle: launches every item upward with wild rolling spin!
  useShuffle() {
    if (this.state !== 'playing') return false;
    if (this.powerups.shuffle <= 0) {
      this.cb.onToast('「打乱」已用完，再消几组即可赢得奖励！');
      sound.playBlocked();
      return false;
    }

    this.powerups.shuffle--;
    sound.playShuffle();
    this.triggerShake();

    for (const item of this.items) {
      if (!item.removed && !item.inStaging && item.body) {
        item.body.wakeUp();
        item.body.velocity.set(
          (Math.random() - 0.5) * 9.5,
          6.8 + Math.random() * 5.2,
          (Math.random() - 0.5) * 7.5
        );
        item.body.angularVelocity.set(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        );
      }
    }

    // Highlight one matching item briefly to help spot it after the roll!
    if (this.slots.length > 0) {
      const needType = this.slots[this.slots.length - 1].typeId;
      const hint = this.items.find((i) => !i.removed && !i.inStaging && i.typeId === needType);
      if (hint) hint.glowTimer = 1.6;
    }

    this.emitHud();
    return true;
  }

  triggerShake() {
    this.shakeTimer = 0.28;
    this.stageEl.classList.remove('shake');
    void this.stageEl.offsetWidth;
    this.stageEl.classList.add('shake');
  }

  startGame(levelIdx = this.levelIndex) {
    sound.ensureContext();
    sound.startBgm();
    if (!this.prototypes) {
      this.pendingStart = levelIdx;
      return;
    }
    this.loadLevel(levelIdx, { stayMenu: false });
    this.state = 'playing';
    this.cb.onStateChange('playing');
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.cb.onStateChange('paused');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.cb.onStateChange('playing');
    }
  }

  restartLevel() {
    sound.ensureContext();
    sound.startBgm();
    this.loadLevel(this.levelIndex, { stayMenu: false });
    this.state = 'playing';
    this.cb.onStateChange('playing');
  }

  emitHud() {
    const nextRewardIn = GROUPS_PER_REWARD - (this.triplesCleared % GROUPS_PER_REWARD);
    this.cb.onHudUpdate({
      score: this.score,
      timeLeft: this.timeLeft,
      cleared: this.clearedItems,
      total: this.totalItems,
      powerups: { ...this.powerups },
      nextRewardIn,
    });
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    if (this.stirCooldown > 0) this.stirCooldown -= dt;

    // Auto-resize if viewport changed
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && (Math.abs(rect.width - this.width) > 1 || Math.abs(rect.height - this.height) > 1)) {
      this.resize();
    }

    // Countdown timer
    if (this.state === 'playing') {
      this.secAccum += dt;
      if (this.secAccum >= 1) {
        this.secAccum -= 1;
        this.timeLeft = Math.max(0, this.timeLeft - 1);
        this.emitHud();
        if (this.timeLeft <= 0) {
          this.state = 'lose';
          sound.playLose();
          this.cb.onLose({
            score: this.score,
            remaining: this.items.filter((i) => !i.removed).length + this.slots.length,
            timeout: true,
            canRescue: false,
          });
        }
      }
    }

    // Step 3D rolling physics
    if (this.state === 'playing' || this.state === 'menu') {
      this.physAccum += dt;
      const fixed = 1 / 60;
      let steps = 0;
      while (this.physAccum >= fixed && steps < 3) {
        this.world.step(fixed);
        this.physAccum -= fixed;
        steps++;
      }
    }

    // Sync 3D meshes to rolling rigid bodies + gentle containment clamp
    const halfW = GRILL_W * 0.5 - 0.34;
    const halfD = GRILL_D * 0.5 - 0.34;
    const elapsed = now * 0.001;

    for (const item of this.items) {
      if (item.removed || item.inStaging || !item.body) continue;

      if (Math.abs(item.body.position.x) > halfW) {
        item.body.position.x = Math.sign(item.body.position.x) * halfW;
        item.body.velocity.x *= -0.35;
      }
      if (Math.abs(item.body.position.z) > halfD) {
        item.body.position.z = Math.sign(item.body.position.z) * halfD;
        item.body.velocity.z *= -0.35;
      }
      if (item.body.position.y < -0.2) {
        item.body.position.y = 0.6;
        item.body.velocity.y = 0;
      }

      item.mesh.position.copy(item.body.position);
      item.mesh.quaternion.copy(item.body.quaternion);

      item.scale += (item.scaleTarget - item.scale) * Math.min(1, dt * 18);
      item.mesh.scale.setScalar(item.scale);

      if (item.glowTimer > 0) {
        item.glowTimer = Math.max(0, item.glowTimer - dt);
        if (item.haloMesh) item.haloMesh.visible = Math.sin(elapsed * 18) > -0.15;
      } else if (item !== this.pressedItem && item.haloMesh) {
        item.haloMesh.visible = false;
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.renderFxCanvas(dt);
  }

  renderFxCanvas(dt) {
    const ctx = this.fxCtx;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    ctx.clearRect(0, 0, vw, vh);

    const arrived = [];
    for (const f of this.flyers) {
      f.t = Math.min(1, f.t + dt / f.duration);
      const ease = 1 - Math.pow(1 - f.t, 2.3);
      const inv = 1 - ease;
      const ctrlX = (f.fromX + f.toX) * 0.5;
      const ctrlY = Math.min(f.fromY, f.toY) - 62;
      const x = inv * inv * f.fromX + 2 * inv * ease * ctrlX + ease * ease * f.toX;
      const y = inv * inv * f.fromY + 2 * inv * ease * ctrlY + ease * ease * f.toY;
      const size = 66 * (1.12 - ease * 0.34);

      f.ghostAccum += dt;
      if (f.ghostAccum >= 0.032 && f.t < 0.85) {
        f.ghostAccum = 0;
        f.ghosts.push({ x, y, size: size * 0.9, alpha: 0.4 });
      }

      const img = this.images[f.typeId];
      if (img) {
        for (const g of f.ghosts) {
          g.alpha -= dt * 1.9;
          if (g.alpha > 0) {
            ctx.globalAlpha = g.alpha;
            ctx.drawImage(img, g.x - g.size / 2, g.y - g.size / 2, g.size, g.size);
          }
        }
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ease * f.spin);
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
        ctx.restore();
      }

      if (f.t >= 1) arrived.push(f);
    }

    if (arrived.length > 0) {
      this.flyers = this.flyers.filter((f) => !arrived.includes(f));
      arrived.forEach((f) => this.onFlyerArrived(f.entry));
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const k = p.life / p.maxLife;
      p.x += p.vx * dt * (1 - k * 0.65);
      p.y += p.vy * dt * (1 - k * 0.65);

      if (p.kind === 'smoke') {
        const rad = p.r * (0.65 + k * 1.35);
        const alpha = (1 - k) * 0.92;
        const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rad);
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        grad.addColorStop(0.7, `rgba(241, 236, 228, ${alpha * 0.85})`);
        grad.addColorStop(1, 'rgba(235, 228, 215, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255, 225, 77, ${1 - k})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 - k * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = this.popTexts.length - 1; i >= 0; i--) {
      const pt = this.popTexts[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.popTexts.splice(i, 1);
        continue;
      }
      const k = pt.life / pt.maxLife;
      const y = pt.y - k * 66;
      const alpha = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
      const scale = k < 0.2 ? 0.7 + (k / 0.2) * 0.45 : 1.05 - k * 0.1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(pt.x, y);
      ctx.scale(scale, scale);
      ctx.font = `900 ${pt.isGoose ? 24 : 19}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = pt.isGoose ? '#d9460f' : '#7a3408';
      ctx.strokeText(pt.text, 0, 0);
      ctx.fillStyle = pt.isGoose ? '#ffffff' : '#fff6b8';
      ctx.fillText(pt.text, 0, 0);
      ctx.restore();
    }
  }
}
