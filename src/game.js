// v4.0 Sculpted 3D BBQ Grab-the-Goose (Three.js + cannon-es)
// - 10 lively rounded sculpted 3D food models (Lathe + Tube + procedural crisp textures)
// - Completely still when idle; rolling/tumbling physics trigger ONLY when you pick an item or shuffle!
// - Long-press (260ms) turns the pressed upper item translucent to peek underneath without grabbing!
// - Zero cast shadows, zero occlusion dimming, tap ANY visible exposed 3D piece!

import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { sound } from './audio.js';
import {
  ITEM_DEFS,
  ITEM_MAP,
  createSculptMaterials,
  buildSculptedItem,
  generateSculptedIcons,
  loadGLBModels,
} from './sculpt3d.js';

export { ITEM_DEFS, ITEM_MAP };

export const LEVELS = [
  {
    id: 1,
    name: '热身开烤',
    timeSeconds: 210,
    // 30 groups * 3 = 90 items (all 10 types!)
    groups: {
      goose: 2, chicken: 3, corn: 3, lobster: 3, sausage: 3,
      skewer: 3, drumstick: 3, rib: 3, mushroom: 3, meatball: 4,
    },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
  {
    id: 2,
    name: '烧烤地狱',
    timeSeconds: 390,
    // 52 groups * 3 = 156 items
    groups: {
      goose: 4, chicken: 5, corn: 5, lobster: 5, sausage: 6,
      skewer: 6, drumstick: 5, rib: 5, mushroom: 5, meatball: 6,
    },
    powerups: { remove: 1, magnet: 0, shuffle: 1 },
  },
  {
    id: 3,
    name: '终极鹅王',
    timeSeconds: 480,
    // 70 groups * 3 = 210 items
    groups: {
      goose: 6, chicken: 7, corn: 7, lobster: 7, sausage: 8,
      skewer: 8, drumstick: 7, rib: 7, mushroom: 6, meatball: 7,
    },
    powerups: { remove: 0, magnet: 0, shuffle: 1 },
  },
];

const MAX_SLOTS = 7;
const GROUPS_PER_REWARD = 15; // Tougher reward pace!

// Inner grill bounds mapped tightly inside the massive XL steel wire grate
const GRILL_W = 4.30;
const GRILL_D = 3.28;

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
    this.timeLeft = 390;
    this.totalItems = 0;
    this.clearedItems = 0;
    this.triplesCleared = 0;
    this.rescueUsed = false;
    this.powerups = { remove: 1, magnet: 1, shuffle: 1 };

    this.items = [];
    this.slots = [];
    this.stagingItems = [];
    this.nextUid = 1;
    this.levelGeneration = 0;
    this.pressedItem = null;
    this.rollWakeTimer = 0; // Physics stays 100% frozen when 0!

    // Long-press peek state
    this.peekTimer = null;
    this.isPeeking = false;
    this.peekFadedItems = [];
    this.peekHintItems = [];

    this.flyers = [];
    this.particles = [];
    this.popTexts = [];
    this.iconImages = {};
    this.lastFrame = performance.now();
    this.secAccum = 0;
    this.physAccum = 0;

    this.initThree();
    this.initPhysics();
    this.glbModels = null;
    this.modelsReady = false;
    this.dirtyFrames = 6;
    this.mats = createSculptMaterials();
    this.icons = {};

    const refreshIcons = () => {
      this.icons = generateSculptedIcons(this.mats, this.glbModels);
      this.preloadIconImages();
      if (this.cb.onIconsReady) this.cb.onIconsReady(this.icons);
      this.cb.onSlotsChange(this.slots, null);
      this.dirtyFrames = 6;
    };

    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xffe042,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });

    this.bindEvents();
    this.resize();
    this.emitHud();
    this.cb.onSlotsChange(this.slots, null);

    // Load ALL 10 real sculpted GLB models + fallback textures BEFORE spawning the pile!
    // Eliminates the confusing "old version flashes first, then turns into new version" issue completely.
    Promise.all([
      this.mats.allReady,
      loadGLBModels(this.mats, (done, total) => {
        if (this.cb.onModelsProgress) this.cb.onModelsProgress(done, total);
      }),
    ]).then(([, models]) => {
      this.glbModels = models;
      this.modelsReady = true;
      refreshIcons();
      this.loadLevel(this.levelIndex, { stayMenu: this.state === 'menu' });
      if (this.cb.onModelsReady) this.cb.onModelsReady();
    });

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  preloadIconImages() {
    for (const [id, dataUrl] of Object.entries(this.icons)) {
      const img = new Image();
      img.src = dataUrl;
      this.iconImages[id] = img;
    }
  }

  initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.09;
    // Strictly NO cast shadows as requested!
    this.renderer.shadowMap.enabled = false;

    this.scene = new THREE.Scene();

    // Warm appetizing night-market BBQ studio lighting -> glistening oil highlights, ZERO cast shadows!
    const hemi = new THREE.HemisphereLight(0xfff6e8, 0xe0b080, 1.32);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.48);
    keyLight.position.set(2.8, 10, 4.4);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffc288, 0.6);
    rimLight.position.set(-3.0, 4.8, -4.0);
    this.scene.add(rimLight);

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
      gravity: new CANNON.Vec3(0, -22, 0),
    });
    this.world.allowSleep = true;
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.solver.iterations = 5;

    this.physMat = new CANNON.Material('food');
    const contact = new CANNON.ContactMaterial(this.physMat, this.physMat, {
      friction: 0.28,
      restitution: 0.2,
    });
    this.world.addContactMaterial(contact);
    this.world.defaultContactMaterial = contact;

    const floor = new CANNON.Body({ mass: 0, material: this.physMat });
    floor.addShape(new CANNON.Plane());
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(floor);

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
    // Matched to dead-centered 61%-height canvas over the massive XL steel grill grate
    const distY = 13.4 * Math.max(1, 0.92 / Math.max(0.68, this.camera.aspect));
    this.baseCamPos.set(0, Math.min(15.2, distY), 1.0);
    this.baseCamTarget.set(0, 0.25, -0.22);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamTarget);
    this.camera.updateProjectionMatrix();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.fxCanvas.width = Math.round(window.innerWidth * dpr);
    this.fxCanvas.height = Math.round(window.innerHeight * dpr);
    this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dirtyFrames = 4;
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    let activePointerId = null;
    let downX = 0;
    let downY = 0;
    let lastCollectAt = 0;

    const pickItem = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      this.ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(this.ndc, this.camera);

      const pickMeshes = [];
      for (const item of this.items) {
        if (!item.removed && !item.inStaging && item.mesh) {
          item.mesh.traverse((child) => {
            if (child.isMesh && !child.userData.isHalo) {
              child.userData.ownerItem = item;
              pickMeshes.push(child);
            }
          });
        }
      }
      const hits = this.raycaster.intersectObjects(pickMeshes, false);
      return hits.length > 0 ? hits[0].object.userData.ownerItem : null;
    };

    const setHighlight = (item) => {
      if (this.pressedItem && this.pressedItem !== item) {
        this.clearHalo(this.pressedItem);
        this.pressedItem.scaleTarget = 1.0;
      }
      this.pressedItem = item;
      if (item) {
        this.showHalo(item);
        item.scaleTarget = 1.12;
      }
    };

    const clearLongPress = () => {
      if (this.peekTimer) {
        clearTimeout(this.peekTimer);
        this.peekTimer = null;
      }
    };

    const resetTouch = () => {
      clearLongPress();
      if (this.isPeeking) {
        this.endPeek();
      }
      setHighlight(null);
      activePointerId = null;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      if (activePointerId !== null) return; // Anti-mistap single pointer lock
      e.preventDefault();
      sound.ensureContext();
      const hit = pickItem(e.clientX, e.clientY);
      if (!hit) return;

      activePointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      setHighlight(hit);

      // Hold >= 260ms to peek underneath!
      clearLongPress();
      this.peekTimer = setTimeout(() => {
        this.peekTimer = null;
        if (this.pressedItem === hit && this.state === 'playing') {
          this.startPeek(hit);
        }
      }, 260);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.state !== 'playing' || e.pointerId !== activePointerId) return;
      // Slide finger away slightly to cancel grab (reduces accidental taps!)
      if (!this.isPeeking && Math.hypot(e.clientX - downX, e.clientY - downY) > 18) {
        resetTouch();
      }
    });

    const release = (e) => {
      if (e.pointerId !== activePointerId) return;
      clearLongPress();

      if (this.isPeeking) {
        this.endPeek();
        setHighlight(null);
        activePointerId = null;
        return; // Long-press peek NEVER accidentally grabs the item!
      }

      const target = this.pressedItem;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      setHighlight(null);
      activePointerId = null;

      if (this.state !== 'playing' || dist > 18 || !target) return;

      const now = performance.now();
      if (now - lastCollectAt < 55) return;
      lastCollectAt = now;
      this.collectItem(target);
    };

    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', resetTouch);
    this.canvas.addEventListener('pointerleave', resetTouch);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Clone materials on demand when making an item translucent for X-ray peek
  setItemOpacity(item, alpha) {
    if (!item.mesh) return;
    if (alpha < 1) {
      if (!item.peekCloned) {
        item.origMaterials = [];
        item.mesh.traverse((child) => {
          if (child.isMesh && !child.userData.isHalo && child.material) {
            item.origMaterials.push([child, child.material]);
            const clone = child.material.clone();
            clone.transparent = true;
            clone.depthWrite = false;
            child.material = clone;
          }
        });
        item.peekCloned = true;
      }
      item.mesh.traverse((child) => {
        if (child.isMesh && !child.userData.isHalo && child.material) {
          child.material.opacity = alpha;
        }
      });
    } else if (item.peekCloned && item.origMaterials) {
      item.origMaterials.forEach(([child, orig]) => {
        child.material.dispose();
        child.material = orig;
      });
      item.origMaterials = null;
      item.peekCloned = false;
    }
  }

  startPeek(centerItem) {
    this.isPeeking = true;
    this.clearHalo(centerItem);
    centerItem.scaleTarget = 1.05;
    if (navigator.vibrate) {
      try { navigator.vibrate(12); } catch {}
    }
    sound.playPick(3);

    const cx = centerItem.body ? centerItem.body.position.x : centerItem.mesh.position.x;
    const cy = centerItem.body ? centerItem.body.position.y : centerItem.mesh.position.y;
    const cz = centerItem.body ? centerItem.body.position.z : centerItem.mesh.position.z;

    this.peekFadedItems = [centerItem];
    this.peekHintItems = [];

    for (const item of this.items) {
      if (item.removed || item.inStaging || item === centerItem || !item.body) continue;
      const distXZ = Math.hypot(item.body.position.x - cx, item.body.position.z - cz);
      if (distXZ < 1.15) {
        if (item.body.position.y >= cy - 0.18) {
          // Fade neighboring upper items blocking sightline too
          this.peekFadedItems.push(item);
        } else {
          // Highlight revealed lower-layer items underneath with warm gold halo!
          this.peekHintItems.push(item);
          this.showHalo(item);
        }
      }
    }

    this.peekFadedItems.forEach((it) => this.setItemOpacity(it, 0.2));
    this.cb.onToast('透视下层中 · 松手恢复');
  }

  endPeek() {
    this.isPeeking = false;
    this.peekFadedItems.forEach((it) => {
      this.setItemOpacity(it, 1);
      it.scaleTarget = 1.0;
    });
    this.peekHintItems.forEach((it) => this.clearHalo(it));
    this.peekFadedItems = [];
    this.peekHintItems = [];
  }

  showHalo(item) {
    if (!item.mesh) return;
    if (item.haloGroup) {
      item.haloGroup.visible = true;
      return;
    }
    const cloneHierarchy = (src) => {
      if (src.isMesh && !src.userData.isHalo && src.geometry) {
        const clone = new THREE.Mesh(src.geometry, this.haloMat);
        clone.position.copy(src.position);
        clone.rotation.copy(src.rotation);
        clone.scale.copy(src.scale).multiplyScalar(1.09);
        clone.userData.isHalo = true;
        return clone;
      }
      const grp = new THREE.Group();
      grp.position.copy(src.position);
      grp.rotation.copy(src.rotation);
      grp.scale.copy(src.scale);
      grp.userData.isHalo = true;
      for (const c of src.children) {
        if (!c.userData.isHalo) grp.add(cloneHierarchy(c));
      }
      return grp;
    };
    const group = new THREE.Group();
    group.userData.isHalo = true;
    for (const c of item.mesh.children) {
      if (!c.userData.isHalo) group.add(cloneHierarchy(c));
    }
    item.haloGroup = group;
    item.mesh.add(group);
  }

  swapToGLBMeshes() {
    if (!this.glbModels) return;
    for (const item of this.items) {
      if (item.removed || !this.glbModels[item.typeId]) continue;
      const oldMesh = item.mesh;
      const newMesh = buildSculptedItem(item.typeId, this.mats, this.glbModels);
      if (oldMesh) {
        newMesh.position.copy(oldMesh.position);
        newMesh.quaternion.copy(oldMesh.quaternion);
        newMesh.scale.copy(oldMesh.scale);
        this.scene.remove(oldMesh);
      }
      item.haloGroup = null;
      item.peekCloned = false;
      item.origMaterials = null;
      item.mesh = newMesh;
      this.scene.add(newMesh);
    }
  }

  clearHalo(item) {
    if (item && item.haloGroup) {
      item.haloGroup.visible = false;
    }
  }

  clearItems() {
    this.levelGeneration++;
    this.endPeek();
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
    this.rollWakeTimer = 0;
  }

  loadLevel(index, { stayMenu = false } = {}) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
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
      for (let i = 0; i < groupCount * 3; i++) pool.push(typeId);
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }

    this.totalItems = pool.length;
    this.clearedItems = 0;

    // Spawn in neat layered height bands inside the grill grate
    pool.forEach((typeId, idx) => {
      const layer = Math.floor(idx / 24);
      const x = (Math.random() - 0.5) * (GRILL_W - 0.85);
      const z = (Math.random() - 0.5) * (GRILL_D - 0.78);
      const y = 0.40 + layer * 0.35 + Math.random() * 0.14;
      this.spawn3DItem(typeId, x, y, z);
    });

    // Pre-settle pile BEFORE showing, then put ALL bodies to sleep -> 100% STILL until clicked!
    for (let s = 0; s < 75; s++) {
      this.world.step(1 / 60);
    }

    // Place 1 adorable white goose visibly on top so players greet the mascot immediately
    const geese = this.items.filter((i) => i.typeId === 'goose');
    if (geese.length > 0 && geese[0].body) {
      geese[0].body.position.set(0.25, 1.8, -0.05);
      geese[0].body.quaternion.setFromEuler(0.18, -0.55, 0.08);
      geese[0].body.velocity.set(0, 0, 0);
      geese[0].body.angularVelocity.set(0, 0, 0);
    }

    // Freeze everything cleanly at rest until player taps an item or shuffles!
    this.items.forEach((it) => {
      if (it.body) {
        it.body.velocity.set(0, 0, 0);
        it.body.angularVelocity.set(0, 0, 0);
        it.body.sleep();
        it.mesh.position.copy(it.body.position);
        it.mesh.quaternion.copy(it.body.quaternion);
      }
    });
    this.rollWakeTimer = 0;
    this.dirtyFrames = 6;

    this.state = stayMenu ? 'menu' : 'playing';
    this.emitHud();
    this.cb.onSlotsChange(this.slots, null);
  }

  spawn3DItem(typeId, x, y, z) {
    const def = ITEM_MAP[typeId];
    const mesh = buildSculptedItem(typeId, this.mats, this.glbModels);
    this.scene.add(mesh);

    const [hx, hy, hz] = def.colSize;
    const body = new CANNON.Body({
      mass: def.weight,
      material: this.physMat,
      linearDamping: 0.22,
      angularDamping: 0.28,
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(hx * 0.96, hy * 0.85, hz * 0.96)));
    body.position.set(x, y, z);
    body.quaternion.setFromEuler(
      (Math.random() - 0.5) * 0.45,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.4
    );
    body.sleepSpeedLimit = 0.25;
    body.sleepTimeLimit = 0.45;
    this.world.addBody(body);

    const item = {
      uid: this.nextUid++,
      typeId,
      mesh,
      body,
      haloGroup: null,
      removed: false,
      inStaging: false,
      scale: 1.0,
      scaleTarget: 1.0,
      glowTimer: 0,
      peekCloned: false,
      origMaterials: null,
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

      // CLICK-TRIGGERED ROLLING! Picking this item wakes neighbors & tumbles them smoothly into the gap!
      this.rollWakeTimer = 1.9;
      for (const other of this.items) {
        if (!other.removed && !other.inStaging && other.body) {
          const dx = holePos.x - other.body.position.x;
          const dz = holePos.z - other.body.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 2.6 && dist > 0.04) {
            other.body.wakeUp();
            const strength = (1 - dist / 2.6) * 2.1;
            other.body.velocity.x += (dx / dist) * strength;
            other.body.velocity.z += (dz / dist) * strength;
            other.body.velocity.y += strength * 0.45;
            other.body.angularVelocity.x += (dz / dist) * strength * 2.4;
            other.body.angularVelocity.z -= (dx / dist) * strength * 2.4;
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
      spin: (Math.random() > 0.5 ? 1 : -1) * Math.PI * 1.1,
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

      const generation = this.levelGeneration;
      setTimeout(() => {
        if (generation !== this.levelGeneration) return;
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
      img.src = this.icons[slotItem.typeId];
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
    picks.forEach((it) => this.collectItem(it, { fromMagnet: true }));

    this.emitHud();
    return true;
  }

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
    this.rollWakeTimer = 2.6;

    for (const item of this.items) {
      if (!item.removed && !item.inStaging && item.body) {
        item.body.wakeUp();
        item.body.velocity.set(
          (Math.random() - 0.5) * 9.5,
          6.8 + Math.random() * 5.0,
          (Math.random() - 0.5) * 7.2
        );
        item.body.angularVelocity.set(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12
        );
      }
    }

    if (this.slots.length > 0) {
      const needType = this.slots[this.slots.length - 1].typeId;
      const hint = this.items.find((i) => !i.removed && !i.inStaging && i.typeId === needType);
      if (hint) hint.glowTimer = 1.6;
    }

    this.emitHud();
    return true;
  }

  triggerShake() {
    this.stageEl.classList.remove('shake');
    void this.stageEl.offsetWidth;
    this.stageEl.classList.add('shake');
  }

  startGame(levelIdx = this.levelIndex) {
    sound.ensureContext();
    sound.startBgm();
    this.loadLevel(levelIdx, { stayMenu: false });
    this.state = 'playing';
    this.lastFrame = performance.now();
    this.cb.onStateChange('playing');
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.cb.onStateChange('paused');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.lastFrame = performance.now();
      this.cb.onStateChange('playing');
      this.checkWinOrLose();
    }
  }

  restartLevel() {
    sound.ensureContext();
    sound.startBgm();
    this.loadLevel(this.levelIndex, { stayMenu: false });
    this.state = 'playing';
    this.lastFrame = performance.now();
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
    const elapsedSeconds = Math.max(0, (now - this.lastFrame) / 1000);
    const dt = Math.min(0.05, elapsedSeconds);
    this.lastFrame = now;

    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && (Math.abs(rect.width - this.width) > 1 || Math.abs(rect.height - this.height) > 1)) {
      this.resize();
    }

    if (this.state === 'playing') {
      this.secAccum += elapsedSeconds;
      if (this.secAccum >= 1) {
        const elapsedWholeSeconds = Math.floor(this.secAccum);
        this.secAccum -= elapsedWholeSeconds;
        this.timeLeft = Math.max(0, this.timeLeft - elapsedWholeSeconds);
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

    // Only simulate rolling physics during the window triggered by a click or shuffle!
    // When idle (rollWakeTimer === 0), everything stays completely calm and still.
    if (this.state === 'playing' && this.rollWakeTimer > 0) {
      this.rollWakeTimer = Math.max(0, this.rollWakeTimer - dt);
      this.physAccum += dt;
      const fixed = 1 / 60;
      let steps = 0;
      while (this.physAccum >= fixed && steps < 3) {
        this.world.step(fixed);
        this.physAccum -= fixed;
        steps++;
      }
      if (this.rollWakeTimer === 0) {
        for (const it of this.items) {
          if (it.body) {
            it.body.velocity.set(0, 0, 0);
            it.body.angularVelocity.set(0, 0, 0);
            it.body.sleep();
          }
        }
      }
    }

    const halfW = GRILL_W * 0.5 - 0.34;
    const halfD = GRILL_D * 0.5 - 0.34;
    const elapsed = now * 0.001;

    let shouldRender = this.dirtyFrames > 0
      || (this.state === 'playing' && this.rollWakeTimer > 0)
      || this.isPeeking !== this._lastPeeking
      || this.pressedItem !== this._lastPressed;

    let liveCount = 0;
    for (const item of this.items) {
      if (item.removed || item.inStaging || !item.body) continue;
      liveCount++;

      if (Math.abs(item.body.position.x) > halfW) {
        item.body.position.x = Math.sign(item.body.position.x) * halfW;
        item.body.velocity.x *= -0.3;
      }
      if (Math.abs(item.body.position.z) > halfD) {
        item.body.position.z = Math.sign(item.body.position.z) * halfD;
        item.body.velocity.z *= -0.3;
      }
      if (item.body.position.y < -0.15) {
        item.body.position.y = 0.5;
        item.body.velocity.y = 0;
      }

      if (this.rollWakeTimer > 0 || this.dirtyFrames > 0) {
        item.mesh.position.copy(item.body.position);
        item.mesh.quaternion.copy(item.body.quaternion);
      }

      if (Math.abs(item.scaleTarget - item.scale) > 0.002) {
        item.scale += (item.scaleTarget - item.scale) * Math.min(1, dt * 18);
        item.mesh.scale.setScalar(item.scale);
        shouldRender = true;
      }

      if (item.glowTimer > 0) {
        item.glowTimer = Math.max(0, item.glowTimer - dt);
        if (Math.sin(elapsed * 18) > -0.15) this.showHalo(item);
        else this.clearHalo(item);
        shouldRender = true;
      } else if (item !== this.pressedItem && !this.peekHintItems.includes(item)) {
        this.clearHalo(item);
      }
    }

    if (liveCount !== this._lastLiveCount) {
      this._lastLiveCount = liveCount;
      shouldRender = true;
    }
    this._lastPeeking = this.isPeeking;
    this._lastPressed = this.pressedItem;

    if (shouldRender) {
      this.renderer.render(this.scene, this.camera);
      if (this.dirtyFrames > 0) this.dirtyFrames--;
    }

    const hasFx = this.flyers.length > 0 || this.particles.length > 0 || this.popTexts.length > 0;
    if (hasFx || this._hadFx) {
      this.renderFxCanvas(dt);
      this._hadFx = hasFx;
    }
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

      const img = this.iconImages[f.typeId];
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

