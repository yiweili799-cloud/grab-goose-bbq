import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createAllTextures } from './textures.js';
import { ITEM_MAP, ITEM_TYPES, createMaterials, buildItemMesh, generateItemIcons } from './models.js';
import { GRILL_BOUNDS, buildBbqScene } from './scene.js';
import { sound } from './audio.js';

export const LEVELS = [
  {
    id: 1,
    name: '新手开烤',
    timeSeconds: 300,
    groups: {
      goose: 2,
      chicken: 2,
      corn: 3,
      rib: 2,
      lobster: 2,
      sausage: 3,
      skewer: 2,
      garlic: 2,
    },
  },
  {
    id: 2,
    name: '原味夜市',
    timeSeconds: 600, // 10:00 matching reference video (9:45)
    groups: {
      goose: 2,
      chicken: 3,
      corn: 4,
      rib: 4,
      lobster: 3,
      sausage: 4,
      skewer: 4,
      garlic: 3,
      mushroom: 3,
      drumstick: 3,
      fish: 2,
      pepper: 3,
    },
  },
  {
    id: 3,
    name: '爆满狂欢',
    timeSeconds: 600,
    groups: {
      goose: 3,
      chicken: 4,
      corn: 5,
      rib: 5,
      lobster: 4,
      sausage: 5,
      skewer: 5,
      garlic: 4,
      mushroom: 4,
      drumstick: 4,
      fish: 3,
      pepper: 4,
    },
  },
];

const MAX_SLOTS = 7;

export class GrabGooseGame {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.cb = callbacks;

    this.state = 'menu'; // menu | playing | paused | win | lose
    this.levelIndex = 1; // Default to level 2 ("原味夜市") or switchable from menu
    this.score = 0;
    this.combo = 0;
    this.lastMatchTime = 0;
    this.timeLeft = 600;
    this.totalItems = 0;
    this.clearedItems = 0;

    this.powerups = {
      remove: 2,
      magnet: 2,
      shuffle: 2,
    };

    this.items = []; // Active 3D items in grill or staging area
    this.slots = []; // Items currently in bottom tray: [{ uid, typeId, matching }]
    this.stagingSlots = []; // Up to 3~6 temporarily removed items resting above the grill
    this.nextUid = 1;

    this.hoveredItem = null;
    this.highlightedItem = null;
    this.highlightTimer = 0;
    this.fanAnim = 0;
    this.emberBoost = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.pointerDownPos = { x: 0, y: 0 };
    this.pointerIsDown = false;
    this.lastSecondTick = 0;
    this.isResolvingLose = false;
    this.hintTimer = 0;
    this.hintTypeId = null;

    this.initThree();
    this.initPhysics();
    this.bindPointerEvents();
    this.resize();
    this.loadLevel(this.levelIndex, { stayMenu: true });

    this.clock = new THREE.Clock();
    this.accumulator = 0;
    this.rafId = null;
    this.loop = this.loop.bind(this);
    this.rafId = requestAnimationFrame(this.loop);
  }

  initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.textures = createAllTextures();
    this.materials = createMaterials(this.textures);
    this.icons = generateItemIcons(this.materials);

    // Subtle steep top-down perspective matching the video's exact camera angle
    this.camera = new THREE.PerspectiveCamera(34, 9 / 16, 0.5, 45);
    this.baseCameraPos = new THREE.Vector3(0, 14.2, 4.9);
    this.baseCameraTarget = new THREE.Vector3(0, -0.1, -0.25);
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(this.baseCameraTarget);

    this.animRefs = buildBbqScene(this.scene, this.textures);
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();

    // Shared warm golden highlight halo ring for hovered/selected item (inspired by video 00:26!)
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xffe44d,
      transparent: true,
      opacity: 0.9,
      side: THREE.BackSide,
      depthWrite: false,
    });
  }

  initPhysics() {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -24, 0),
    });
    this.world.allowSleep = true;
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.solver.iterations = 8;

    const defaultMat = new CANNON.Material('default');
    const contactMat = new CANNON.ContactMaterial(defaultMat, defaultMat, {
      friction: 0.52,
      restitution: 0.14,
      contactEquationStiffness: 1e7,
      contactEquationRelaxation: 4,
    });
    this.world.addContactMaterial(contactMat);
    this.world.defaultContactMaterial = contactMat;
    this.physMaterial = defaultMat;

    // Static grill floor at y = 0
    const floorBody = new CANNON.Body({ mass: 0, material: defaultMat });
    floorBody.addShape(new CANNON.Plane());
    floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    floorBody.position.set(0, GRILL_BOUNDS.floorY, 0);
    this.world.addBody(floorBody);

    // Four invisible bounding walls tightly matching the inner grill wire frame
    const halfW = GRILL_BOUNDS.width * 0.5 - 0.32;
    const halfD = GRILL_BOUNDS.depth * 0.5 - 0.34;
    const cz = GRILL_BOUNDS.centerZ;
    const wallThickness = 0.5;
    const wallH = 6.0;

    const addWall = (x, z, sx, sz) => {
      const b = new CANNON.Body({ mass: 0, material: defaultMat });
      b.addShape(new CANNON.Box(new CANNON.Vec3(sx, wallH, sz)));
      b.position.set(x, wallH - 0.2, z);
      this.world.addBody(b);
    };

    addWall(-halfW - wallThickness, cz, wallThickness, halfD + 1);
    addWall(halfW + wallThickness, cz, wallThickness, halfD + 1);
    addWall(0, cz - halfD - wallThickness, halfW + 1, wallThickness);
    addWall(0, cz + halfD + wallThickness, halfW + 1, wallThickness);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;

    // Adjust camera distance fluidly for narrow phones, tall phones, iPads & landscape desktop
    if (aspect < 0.6) {
      // Tall modern iPhone / Android portrait: show both grill handles & full table above
      this.baseCameraPos.set(0, 19.8, 5.2);
      this.baseCameraTarget.set(0, -0.1, 0.15);
      this.camera.fov = 34;
    } else if (aspect < 0.85) {
      // Standard phone / iPad portrait
      this.baseCameraPos.set(0, 15.2, 4.8);
      this.baseCameraTarget.set(0, -0.1, 0.05);
      this.camera.fov = 34;
    } else {
      // iPad landscape / desktop widescreen: keep full vertical scene visible with generous room
      this.baseCameraPos.set(0, 14.4, 4.8);
      this.baseCameraTarget.set(0, -0.1, 0.05);
      this.camera.fov = 36;
    }
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(this.baseCameraTarget);
    this.camera.updateProjectionMatrix();
  }

  bindPointerEvents() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: e.clientX,
        y: e.clientY,
        nx: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        ny: -((e.clientY - rect.top) / rect.height) * 2 + 1,
      };
    };

    const pickAt = (nx, ny) => {
      this.ndc.set(nx, ny);
      this.raycaster.setFromCamera(this.ndc, this.camera);

      // Check active food items first (both grill and staging)
      const pickMeshes = [];
      for (const item of this.items) {
        if (!item.removed) {
          item.mesh.traverse((child) => {
            if (child.isMesh && !child.userData.isHalo) {
              child.userData.ownerItem = item;
              pickMeshes.push(child);
            }
          });
        }
      }
      const hits = this.raycaster.intersectObjects(pickMeshes, false);
      if (hits.length > 0) {
        return { kind: 'item', item: hits[0].object.userData.ownerItem, point: hits[0].point };
      }

      // Check interactive palm-leaf fan easter egg!
      if (this.animRefs.fanHitMesh) {
        const fanHits = this.raycaster.intersectObject(this.animRefs.fanHitMesh, true);
        if (fanHits.length > 0) {
          return { kind: 'fan' };
        }
      }
      return null;
    };

    this.onPointerMove = (e) => {
      if (this.state !== 'playing') return;
      const p = getPos(e);
      const hit = pickAt(p.nx, p.ny);
      const next = hit && hit.kind === 'item' ? hit.item : null;
      if (this.hoveredItem !== next) {
        this.hoveredItem = next;
        this.canvas.style.cursor = next || (hit && hit.kind === 'fan') ? 'pointer' : 'default';
      }
    };

    this.onPointerDown = (e) => {
      if (this.state !== 'playing') return;
      sound.ensureContext();
      const p = getPos(e);
      this.pointerDownPos = { x: p.x, y: p.y };
      this.pointerIsDown = true;

      const hit = pickAt(p.nx, p.ny);
      if (hit && hit.kind === 'item') {
        this.hoveredItem = hit.item;
        this.setHighlighted(hit.item);
      } else if (hit && hit.kind === 'fan') {
        this.triggerFanWave();
      }
    };

    this.onPointerUp = (e) => {
      if (this.state !== 'playing' || !this.pointerIsDown) return;
      this.pointerIsDown = false;
      const p = getPos(e);
      const dist = Math.hypot(p.x - this.pointerDownPos.x, p.y - this.pointerDownPos.y);
      if (dist > 36) return; // Ignore accidental scroll/swipe drags

      const hit = pickAt(p.nx, p.ny);
      if (hit && hit.kind === 'item') {
        this.collectItem(hit.item);
      } else if (this.highlightedItem && !this.highlightedItem.removed) {
        // Forgiving touch tap if finger slipped slightly off item while holding
        this.collectItem(this.highlightedItem);
      }
      this.setHighlighted(null);
    };

    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', () => this.resize());
  }

  setHighlighted(item) {
    if (this.highlightedItem && this.highlightedItem !== item) {
      this.clearHalo(this.highlightedItem);
    }
    this.highlightedItem = item;
    if (item && !item.removed) {
      this.attachHalo(item);
      this.highlightTimer = 0.25;
    }
  }

  attachHalo(item) {
    if (item.haloGroup) {
      item.haloGroup.visible = true;
      return;
    }
    const haloGroup = new THREE.Group();
    haloGroup.userData.isHalo = true;
    item.mesh.traverse((child) => {
      if (child.isMesh && !child.userData.isHalo && child.geometry) {
        const clone = new THREE.Mesh(child.geometry, this.haloMat);
        clone.position.copy(child.position);
        clone.rotation.copy(child.rotation);
        clone.scale.copy(child.scale).multiplyScalar(1.13);
        clone.userData.isHalo = true;
        haloGroup.add(clone);
      }
    });
    item.haloGroup = haloGroup;
    item.mesh.add(haloGroup);
  }

  clearHalo(item) {
    if (item && item.haloGroup) {
      item.haloGroup.visible = false;
    }
  }

  triggerFanWave() {
    this.fanAnim = 1.0;
    this.emberBoost = 1.0;
    sound.playFanWhoosh();
  }

  clearAllItems() {
    for (const item of this.items) {
      this.scene.remove(item.mesh);
      if (item.body) {
        this.world.removeBody(item.body);
      }
    }
    this.items = [];
    this.slots = [];
    this.stagingSlots = [];
    this.hoveredItem = null;
    this.highlightedItem = null;
    this.isResolvingLose = false;
  }

  loadLevel(index, { stayMenu = false } = {}) {
    this.clearAllItems();
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const cfg = LEVELS[this.levelIndex];

    this.score = 0;
    this.combo = 0;
    this.timeLeft = cfg.timeSeconds;
    this.powerups = { remove: 2, magnet: 2, shuffle: 2 };
    this.hintTimer = 0;
    this.hintTypeId = null;

    // Build exact pool (every type is a multiple of 3!)
    const pool = [];
    for (const [typeId, groupCount] of Object.entries(cfg.groups)) {
      for (let i = 0; i < groupCount * 3; i++) {
        pool.push(typeId);
      }
    }

    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    this.totalItems = pool.length;
    this.clearedItems = 0;

    // Spawn in neat layered height bands so grill piles up naturally like the video
    const innerW = GRILL_BOUNDS.width - 1.15;
    const innerD = GRILL_BOUNDS.depth - 1.15;
    pool.forEach((typeId, idx) => {
      const layer = Math.floor(idx / 11);
      const col = idx % 11;
      const spreadX = (Math.random() - 0.5) * innerW * 0.96;
      const spreadZ = GRILL_BOUNDS.centerZ + (Math.random() - 0.5) * innerD * 0.96;
      const jitterY = 0.5 + layer * 0.68 + (col % 3) * 0.14 + Math.random() * 0.25;
      this.spawnItem(typeId, spreadX, jitterY, spreadZ);
    });

    // Pre-step physics so the pile is already settled and rich right at frame 1!
    for (let s = 0; s < 110; s++) {
      this.world.step(1 / 60);
    }
    for (const item of this.items) {
      item.mesh.position.copy(item.body.position);
      item.mesh.quaternion.copy(item.body.quaternion);
      // Put initial goose items slightly higher & easier to spot after first few grabs!
      item.body.sleepSpeedLimit = 0.18;
      item.body.sleepTimeLimit = 0.45;
    }

    // Ensure at least one goose sits visibly near the top so players get the "抓大鹅" thrill early
    const geese = this.items.filter((it) => it.typeId === 'goose');
    if (geese.length >= 2) {
      geese[0].body.position.set(0.95, 1.85, GRILL_BOUNDS.centerZ + 0.15);
      geese[0].body.velocity.set(0, 0, 0);
      geese[0].body.wakeUp();
      geese[1].body.position.set(-1.1, 1.7, GRILL_BOUNDS.centerZ + 0.55);
      geese[1].body.velocity.set(0, 0, 0);
      geese[1].body.wakeUp();
    }

    this.state = stayMenu ? 'menu' : 'playing';
    this.emitHud();
    this.cb.onSlotsChange(this.slots, null);
  }

  spawnItem(typeId, x, y, z) {
    const def = ITEM_MAP[typeId];
    const mesh = buildItemMesh(typeId, this.materials);
    mesh.scale.setScalar(def.scale);
    this.scene.add(mesh);

    const hx = def.halfExtents[0];
    const hy = def.halfExtents[1];
    const hz = def.halfExtents[2];

    const body = new CANNON.Body({
      mass: def.weight,
      material: this.physMaterial,
      linearDamping: 0.25,
      angularDamping: 0.35,
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(hx * 0.78, hy * 0.78, hz * 0.78)));
    body.position.set(x, y, z);
    body.quaternion.setFromEuler(
      (Math.random() - 0.5) * 0.55,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.45
    );
    this.world.addBody(body);

    const item = {
      uid: this.nextUid++,
      typeId,
      mesh,
      body,
      removed: false,
      inStaging: false,
      stagingIndex: -1,
      haloGroup: null,
      scaleBase: def.scale,
      scalePulse: 1,
    };
    this.items.push(item);
    return item;
  }

  startGame(levelIdx = this.levelIndex) {
    sound.ensureContext();
    sound.startBgm();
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

  nextLevel() {
    const next = (this.levelIndex + 1) % LEVELS.length;
    this.startGame(next);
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
    if (this.state !== 'playing' || item.removed || this.isResolvingLose) return false;
    if (this.slots.length >= MAX_SLOTS) return false;

    const screenPos = this.projectToScreen(item.mesh.position);
    item.removed = true;
    this.clearHalo(item);

    // Free from staging area or physics world
    if (item.inStaging) {
      this.stagingSlots = this.stagingSlots.filter((s) => s.uid !== item.uid);
      this.repositionStaging();
    } else if (item.body) {
      this.world.removeBody(item.body);
      item.body = null;
      // Wake neighbors so the pile shifts satisfyingly downward!
      for (const other of this.items) {
        if (!other.removed && other.body) {
          other.body.wakeUp();
        }
      }
    }
    this.scene.remove(item.mesh);

    // Insert grouped with identical items (exact match-3 tray behavior from the video!)
    let insertIdx = this.slots.length;
    for (let i = this.slots.length - 1; i >= 0; i--) {
      if (this.slots[i].typeId === item.typeId) {
        insertIdx = i + 1;
        break;
      }
    }
    const entry = {
      uid: item.uid,
      typeId: item.typeId,
      matching: false,
      entering: true,
    };
    this.slots.splice(insertIdx, 0, entry);

    if (!fromMagnet) {
      sound.playPick(this.combo);
    }

    // Trigger flying icon trail animation from grill position to the target slot
    this.cb.onItemFly({
      typeId: item.typeId,
      icon: this.icons[item.typeId],
      fromX: screenPos.x,
      fromY: screenPos.y,
      slotIndex: insertIdx,
      onComplete: () => {
        entry.entering = false;
        sound.playLand();
        this.checkMatches(item.typeId);
      },
    });

    this.cb.onSlotsChange(this.slots, insertIdx);
    this.emitHud();
    return true;
  }

  checkMatches(latestTypeId) {
    // Wait until no entries of this type are still flying
    const matching = this.slots.filter((s) => s.typeId === latestTypeId && !s.matching);
    if (matching.length >= 3 && matching.every((m) => !m.entering)) {
      const triple = matching.slice(0, 3);
      const tripleIndices = triple.map((t) => this.slots.indexOf(t)).sort((a, b) => a - b);
      triple.forEach((t) => (t.matching = true));

      const now = performance.now();
      if (now - this.lastMatchTime < 4500) {
        this.combo++;
      } else {
        this.combo = 1;
      }
      this.lastMatchTime = now;

      const isGoose = latestTypeId === 'goose';
      const points = (isGoose ? 300 : 100) + Math.min(this.combo - 1, 8) * 30;
      this.score += points;
      this.clearedItems += 3;

      // Juice: sound, puff clouds, combo pop, screen shake!
      sound.playMatch(this.combo, isGoose);
      this.triggerShake(isGoose ? 0.24 : 0.12, isGoose ? 0.34 : 0.18);
      this.cb.onMatchBurst({
        indices: tripleIndices,
        typeId: latestTypeId,
        points,
        combo: this.combo,
        isGoose,
      });

      this.cb.onSlotsChange(this.slots, null);

      setTimeout(() => {
        this.slots = this.slots.filter((s) => !triple.includes(s));
        this.cb.onSlotsChange(this.slots, null);
        this.emitHud();
        this.checkWinOrLose();
      }, 240);
    } else {
      this.checkWinOrLose();
    }
  }

  checkWinOrLose() {
    if (this.state !== 'playing') return;

    const remainingBoard = this.items.filter((it) => !it.removed).length;
    if (remainingBoard === 0 && this.slots.length === 0) {
      this.state = 'win';
      const timeBonus = Math.floor(this.timeLeft * 2);
      this.score += timeBonus;
      sound.playWin();
      this.cb.onWin({
        score: this.score,
        timeBonus,
        timeLeft: this.timeLeft,
        levelName: LEVELS[this.levelIndex].name,
        hasNext: this.levelIndex < LEVELS.length - 1,
      });
      return;
    }

    // Lose check only when tray is completely full and nothing is flying/matching
    const busy = this.slots.some((s) => s.entering || s.matching);
    if (this.slots.length >= MAX_SLOTS && !busy && !this.isResolvingLose) {
      this.isResolvingLose = true;
      setTimeout(() => {
        if (this.state === 'playing' && this.slots.length >= MAX_SLOTS && !this.slots.some((s) => s.matching)) {
          this.state = 'lose';
          sound.playLose();
          this.cb.onLose({
            score: this.score,
            remaining: this.items.filter((it) => !it.removed).length + this.slots.length,
            canRescue: true,
          });
        }
        this.isResolvingLose = false;
      }, 420);
    }
  }

  // Power-up 1: 移出 (Move up to 3 items out of tray to staging shelf above grill)
  useRemoveOut({ freeRescue = false } = {}) {
    if (this.state !== 'playing' && !(freeRescue && this.state === 'lose')) return false;
    if (this.slots.length === 0) {
      this.cb.onToast('槽位是空的哦~');
      return false;
    }
    if (!freeRescue && this.powerups.remove <= 0) {
      // Friendly free refill for web players!
      this.powerups.remove = 1;
      this.cb.onToast('已为你补满 +1 移出道具！');
      this.emitHud();
      return false;
    }

    if (freeRescue) {
      this.state = 'playing';
      this.isResolvingLose = false;
      this.cb.onStateChange('playing');
    } else {
      this.powerups.remove--;
    }

    sound.playRemoveOut();
    const count = Math.min(3, this.slots.length);
    const removed = this.slots.splice(0, count);

    removed.forEach((slotItem) => {
      const def = ITEM_MAP[slotItem.typeId];
      const mesh = buildItemMesh(slotItem.typeId, this.materials);
      mesh.scale.setScalar(def.scale * 0.88);
      this.scene.add(mesh);

      const newItem = {
        uid: this.nextUid++,
        typeId: slotItem.typeId,
        mesh,
        body: null,
        removed: false,
        inStaging: true,
        haloGroup: null,
        scaleBase: def.scale * 0.88,
        scalePulse: 1.25,
      };
      this.items.push(newItem);
      this.stagingSlots.push(newItem);
    });

    this.repositionStaging();
    this.cb.onSlotsChange(this.slots, null);
    this.emitHud();
    return true;
  }

  repositionStaging() {
    const n = this.stagingSlots.length;
    const spacing = 1.05;
    const startX = -((n - 1) * spacing) / 2;
    this.stagingSlots.forEach((it, idx) => {
      const row = Math.floor(idx / 6);
      const col = idx % 6;
      const x = Math.max(-2.6, Math.min(2.6, startX + col * spacing));
      const z = -1.95 - row * 0.85;
      it.mesh.position.set(x, 0.72, z);
      it.mesh.rotation.set(0.32, 0.2, 0);
    });
  }

  // Power-up 2: 凑齐 (Magnet pulls matching items from grill directly to complete a triple!)
  useMagnet() {
    if (this.state !== 'playing') return false;
    if (this.powerups.magnet <= 0) {
      this.powerups.magnet = 1;
      this.cb.onToast('已为你补满 +1 凑齐道具！');
      this.emitHud();
      return false;
    }

    const available = this.items.filter((it) => !it.removed);
    if (available.length === 0) return false;

    // Pick best typeId: prefer one with 2 in slots, then 1 in slots, then most abundant on board
    const slotCounts = {};
    this.slots.forEach((s) => {
      if (!s.matching) slotCounts[s.typeId] = (slotCounts[s.typeId] || 0) + 1;
    });

    let targetType = null;
    let needed = 0;

    // Priority 1: count == 2
    for (const [t, c] of Object.entries(slotCounts)) {
      if (c === 2 && available.some((it) => it.typeId === t)) {
        targetType = t;
        needed = 1;
        break;
      }
    }
    // Priority 2: count == 1 (only if enough room in slots)
    if (!targetType && this.slots.length <= MAX_SLOTS - 2) {
      for (const [t, c] of Object.entries(slotCounts)) {
        if (c === 1 && available.filter((it) => it.typeId === t).length >= 2) {
          targetType = t;
          needed = 2;
          break;
        }
      }
    }
    // Priority 3: empty/loose triple directly from board
    if (!targetType && this.slots.length <= MAX_SLOTS - 3) {
      const boardCounts = {};
      available.forEach((it) => {
        boardCounts[it.typeId] = (boardCounts[it.typeId] || 0) + 1;
      });
      const candidate = Object.entries(boardCounts).find(([, c]) => c >= 3);
      if (candidate) {
        targetType = candidate[0];
        needed = 3;
      }
    }

    if (!targetType) {
      this.cb.onToast('先点「移出」腾出空间再凑齐！');
      return false;
    }

    this.powerups.magnet--;
    sound.playMagnet();

    const targets = available.filter((it) => it.typeId === targetType).slice(0, needed);
    targets.forEach((it, idx) => {
      setTimeout(() => {
        this.collectItem(it, { fromMagnet: true });
      }, idx * 80);
    });

    this.emitHud();
    return true;
  }

  // Power-up 3: 打乱 (Shake / toss the grill so buried items bounce to the top!)
  useShuffle() {
    if (this.state !== 'playing') return false;
    if (this.powerups.shuffle <= 0) {
      this.powerups.shuffle = 1;
      this.cb.onToast('已为你补满 +1 打乱道具！');
      this.emitHud();
      return false;
    }

    this.powerups.shuffle--;
    sound.playShuffle();
    this.triggerShake(0.28, 0.36);

    for (const item of this.items) {
      if (!item.removed && item.body) {
        item.body.wakeUp();
        const vx = (Math.random() - 0.5) * 9.5;
        const vy = 6.2 + Math.random() * 5.2;
        const vz = (Math.random() - 0.5) * 9.5;
        item.body.velocity.set(vx, vy, vz);
        item.body.angularVelocity.set(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10
        );
      }
    }

    // Also briefly highlight a matching pair suggestion on the grill!
    this.hintTypeId = this.slots.length > 0 ? this.slots[this.slots.length - 1].typeId : 'goose';
    this.hintTimer = 2.4;

    this.emitHud();
    return true;
  }

  triggerShake(intensity, duration) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  emitHud() {
    this.cb.onHudUpdate({
      score: this.score,
      timeLeft: this.timeLeft,
      cleared: this.clearedItems,
      total: this.totalItems,
      powerups: { ...this.powerups },
      levelId: LEVELS[this.levelIndex].id,
      levelName: LEVELS[this.levelIndex].name,
      combo: this.combo,
    });
  }

  loop() {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // 1. Physics step
    if (this.state === 'playing' || this.state === 'menu') {
      this.accumulator += dt;
      const fixed = 1 / 60;
      let steps = 0;
      while (this.accumulator >= fixed && steps < 3) {
        this.world.step(fixed);
        this.accumulator -= fixed;
        steps++;
      }
    }

    // 2. Sync 3D meshes to physics bodies + hover / goose glint / hint glow
    for (const item of this.items) {
      if (item.removed) continue;
      if (item.body) {
        item.mesh.position.copy(item.body.position);
        item.mesh.quaternion.copy(item.body.quaternion);

        // Safety clamp so nothing ever spills outside the visible grill frame
        const halfW = GRILL_BOUNDS.width * 0.5 - 0.36;
        const halfD = GRILL_BOUNDS.depth * 0.5 - 0.38;
        if (Math.abs(item.body.position.x) > halfW) {
          item.body.position.x = Math.sign(item.body.position.x) * halfW;
          item.body.velocity.x *= -0.25;
        }
        if (Math.abs(item.body.position.z - GRILL_BOUNDS.centerZ) > halfD) {
          item.body.position.z = GRILL_BOUNDS.centerZ + Math.sign(item.body.position.z - GRILL_BOUNDS.centerZ) * halfD;
          item.body.velocity.z *= -0.25;
        }
        if (item.body.position.y < -0.5) {
          item.body.position.y = 0.8;
          item.body.velocity.y = 0;
        }
      }

      // Smooth scale pulse for hovered/selected/staged item
      const isActive = item === this.hoveredItem || item === this.highlightedItem;
      const targetScale = item.scaleBase * (isActive ? 1.12 : 1.0);
      item.scalePulse += (targetScale - item.scalePulse) * Math.min(1, dt * 16);
      item.mesh.scale.setScalar(item.scalePulse);

      if (item.inStaging) {
        item.mesh.position.y = 0.72 + Math.sin(elapsed * 3.5 + item.uid) * 0.04;
      }

      // Hint glow after shuffle (mimics golden outline in reference video 00:26!)
      if (this.hintTimer > 0 && item.typeId === this.hintTypeId && !isActive) {
        this.attachHalo(item);
        item.haloGroup.visible = Math.sin(elapsed * 14) > -0.2;
      } else if (item !== this.highlightedItem && item.haloGroup) {
        item.haloGroup.visible = false;
      }
    }

    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hintTypeId = null;
    }

    // 3. Countdown timer
    if (this.state === 'playing') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      const sec = Math.ceil(this.timeLeft);
      if (sec !== this.lastSecondTick) {
        this.lastSecondTick = sec;
        this.emitHud();
      }
      if (this.timeLeft <= 0) {
        this.state = 'lose';
        sound.playLose();
        this.cb.onLose({
          score: this.score,
          remaining: this.items.filter((it) => !it.removed).length + this.slots.length,
          timeout: true,
          canRescue: false,
        });
      }
    }

    // 4. Ambient charcoal breathing & floating ember sparks
    if (this.emberBoost > 0) {
      this.emberBoost = Math.max(0, this.emberBoost - dt * 0.65);
    }
    const pulse = 1.05 + Math.sin(elapsed * 2.8) * 0.18 + this.emberBoost * 1.1;
    if (this.animRefs.emberMaterial) {
      this.animRefs.emberMaterial.emissiveIntensity = pulse;
    }
    if (this.animRefs.emberLight) {
      this.animRefs.emberLight.intensity = 1.9 + pulse * 0.7;
    }
    for (const s of this.animRefs.sparks) {
      s.position.y += dt * s.userData.speed * (1 + this.emberBoost * 2);
      s.position.x += Math.sin(elapsed * 2.5 + s.userData.drift) * dt * 0.16;
      const life = Math.max(0, Math.min(1, 1 - (s.position.y - s.userData.baseY) / 2.2));
      s.material.opacity = life * 0.75;
      if (s.position.y > s.userData.baseY + 2.2) {
        s.position.y = s.userData.baseY;
        s.position.x = (Math.random() - 0.5) * (GRILL_BOUNDS.width - 0.6);
        s.position.z = (Math.random() - 0.5) * (GRILL_BOUNDS.depth - 0.6);
      }
    }

    // 5. Interactive palm-leaf fan wave animation
    if (this.fanAnim > 0 && this.animRefs.fanGroup) {
      this.fanAnim = Math.max(0, this.fanAnim - dt * 1.8);
      const wave = Math.sin(this.fanAnim * Math.PI * 4) * this.fanAnim * 0.28;
      this.animRefs.fanGroup.rotation.y = 0.24 + wave;
      this.animRefs.fanGroup.position.y = -0.34 + Math.abs(wave) * 0.55;
    }

    // 6. Camera shake (juice!)
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const mag = this.shakeIntensity * (this.shakeTime * 3.2);
      this.camera.position.set(
        this.baseCameraPos.x + (Math.random() - 0.5) * mag,
        this.baseCameraPos.y + (Math.random() - 0.5) * mag * 0.4,
        this.baseCameraPos.z + (Math.random() - 0.5) * mag
      );
      this.camera.lookAt(this.baseCameraTarget);
      if (this.shakeTime === 0) {
        this.shakeIntensity = 0;
        this.camera.position.copy(this.baseCameraPos);
        this.camera.lookAt(this.baseCameraTarget);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
