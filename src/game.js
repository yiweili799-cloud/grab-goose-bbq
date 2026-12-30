// High-performance Retina 2D Canvas engine for 抓大鹅 · 烧烤摊
// Eliminates ALL iOS Safari / WebKit overlapping DOM/filter layer corruption glitches!

import { sound } from './audio.js';
import { SPRITE_DATA } from './sprites.js';

export const ITEMS = [
  { id: 'goose', label: '大白鹅', size: 0.215, radius: 0.098, icon: SPRITE_DATA.goose },
  { id: 'chicken', label: '烤全鸡', size: 0.235, radius: 0.105, icon: SPRITE_DATA.chicken },
  { id: 'corn', label: '烤玉米', size: 0.215, radius: 0.095, icon: SPRITE_DATA.corn },
  { id: 'lobster', label: '小龙虾', size: 0.230, radius: 0.102, icon: SPRITE_DATA.lobster },
  { id: 'sausage', label: '烤香肠', size: 0.198, radius: 0.088, icon: SPRITE_DATA.sausage },
  { id: 'skewer', label: '羊肉串', size: 0.220, radius: 0.090, icon: SPRITE_DATA.skewer },
  { id: 'drumstick', label: '大鸡腿', size: 0.205, radius: 0.092, icon: SPRITE_DATA.drumstick },
  { id: 'rib', label: '烤排骨', size: 0.225, radius: 0.100, icon: SPRITE_DATA.rib },
  { id: 'mushroom', label: '烤香菇', size: 0.188, radius: 0.088, icon: SPRITE_DATA.mushroom },
  { id: 'potato', label: '烤红薯', size: 0.212, radius: 0.094, icon: SPRITE_DATA.potato },
  { id: 'meatball', label: '烤丸串', size: 0.212, radius: 0.089, icon: SPRITE_DATA.meatball },
];

export const ITEM_MAP = Object.fromEntries(ITEMS.map((t) => [t.id, t]));

export const LEVELS = [
  {
    id: 1,
    name: '热身开烤',
    timeSeconds: 240,
    layers: 5,
    groups: { goose: 2, chicken: 3, corn: 3, lobster: 3, sausage: 3, skewer: 3, mushroom: 3, potato: 2 },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
  {
    id: 2,
    name: '烧烤地狱',
    timeSeconds: 480,
    layers: 6,
    groups: {
      goose: 3, chicken: 5, corn: 5, lobster: 5, sausage: 5,
      skewer: 6, drumstick: 6, rib: 5, mushroom: 5, potato: 5, meatball: 5,
    },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
  {
    id: 3,
    name: '终极鹅王',
    timeSeconds: 600,
    layers: 8,
    groups: {
      goose: 4, chicken: 7, corn: 7, lobster: 7, sausage: 7,
      skewer: 8, drumstick: 8, rib: 7, mushroom: 7, potato: 7, meatball: 8,
    },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
];

const MAX_SLOTS = 7;
const GROUPS_PER_REWARD = 10;

// Pre-bake clean shadowless sprite, subtle golden selection glow, and 64x64 alpha hit-test mask
// Zero drop shadows & zero dimmed occluded overlays -> every exposed piece is crisp and bright!
const MASK_SIZE = 64;

function bakeSpriteVariants(img) {
  const S = 180;
  const pad = 18;
  const full = S + pad * 2;

  let alphaMask = null;
  try {
    const mc = document.createElement('canvas');
    mc.width = MASK_SIZE;
    mc.height = MASK_SIZE;
    const mctx = mc.getContext('2d');
    if (mctx) {
      mctx.drawImage(img, 0, 0, MASK_SIZE, MASK_SIZE);
      const data = mctx.getImageData(0, 0, MASK_SIZE, MASK_SIZE).data;
      alphaMask = new Uint8Array(MASK_SIZE * MASK_SIZE);
      for (let i = 0; i < MASK_SIZE * MASK_SIZE; i++) {
        alphaMask[i] = data[i * 4 + 3];
      }
    }
  } catch {
    alphaMask = null;
  }

  try {
    const makeClean = () => {
      const c = document.createElement('canvas');
      c.width = full;
      c.height = full;
      const ctx = c.getContext('2d');
      if (!ctx) return img;
      ctx.drawImage(img, pad, pad, S, S);
      return c;
    };

    const makeGlow = () => {
      const c = document.createElement('canvas');
      c.width = full;
      c.height = full;
      const ctx = c.getContext('2d');
      if (!ctx) return img;

      const glow = document.createElement('canvas');
      glow.width = full;
      glow.height = full;
      const gctx = glow.getContext('2d');
      gctx.drawImage(img, pad, pad, S, S);
      gctx.globalCompositeOperation = 'source-in';
      gctx.fillStyle = '#ffe038';
      gctx.fillRect(0, 0, full, full);

      for (const [ox, oy] of [[-5, 0], [5, 0], [0, -5], [0, 5], [-3.5, -3.5], [3.5, 3.5], [-3.5, 3.5], [3.5, -3.5]]) {
        ctx.drawImage(glow, ox, oy);
      }
      ctx.drawImage(img, pad, pad, S, S);
      return c;
    };

    return {
      raw: img,
      free: makeClean(),
      glow: makeGlow(),
      alphaMask,
      innerRatio: S / full,
      fallback: false,
    };
  } catch {
    return {
      raw: img,
      free: img,
      glow: img,
      alphaMask,
      innerRatio: 1,
      fallback: true,
    };
  }
}

function generateLayerPositions(count, layerIdx) {
  const positions = [];
  const cols = layerIdx % 2 === 0 ? 5 : 4;
  const rows = layerIdx % 2 === 0 ? 4 : 3;
  const padX = layerIdx % 2 === 0 ? 0.14 : 0.19;
  const padY = layerIdx % 2 === 0 ? 0.21 : 0.26;
  const stepX = cols > 1 ? (1 - padX * 2) / (cols - 1) : 0;
  const stepY = rows > 1 ? (1 - padY * 2) / (rows - 1) : 0;

  const grid = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      grid.push({
        x: padX + c * stepX + (Math.random() - 0.5) * 0.08,
        y: padY + r * stepY + (Math.random() - 0.5) * 0.09,
      });
    }
  }
  for (let i = grid.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [grid[i], grid[j]] = [grid[j], grid[i]];
  }
  for (let i = 0; i < count; i++) {
    if (i < grid.length) {
      positions.push(grid[i]);
    } else {
      positions.push({
        x: 0.14 + Math.random() * 0.72,
        y: 0.20 + Math.random() * 0.60,
      });
    }
  }
  return positions;
}

export class GrabGooseGame {
  constructor(canvas, fxCanvas, stagingEl, stageEl, slotCells, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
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
    this.slots = []; // { uid, typeId, state: 'flying' | 'ready' | 'matching', enterScale, matchTimer }
    this.stagingItems = [];
    this.nextUid = 1;
    this.pressedItem = null;
    this.assetsReady = false;
    this.sprites = {};

    // FX particles rendered on fxCanvas (zero DOM churn!)
    this.flyers = [];
    this.particles = [];
    this.popTexts = [];
    this.steamWisps = Array.from({ length: 6 }, (_, i) => ({
      x: 0.14 + i * 0.14,
      phase: i * 0.75,
      speed: 0.24 + (i % 3) * 0.05,
    }));

    this.shakeTimer = 0;
    this.lastFrame = performance.now();
    this.secAccum = 0;
    this.width = 300;
    this.height = 200;

    this.bindEvents();
    this.resize();
    this.loadLevel(this.levelIndex, { stayMenu: true });
    this.preloadSprites();

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  preloadSprites() {
    ITEMS.forEach((item) => {
      const img = new Image();
      img.onload = () => {
        this.sprites[item.id] = bakeSpriteVariants(img);
      };
      img.onerror = () => {};
      img.src = item.icon;
      if (img.complete && img.naturalWidth > 0) {
        this.sprites[item.id] = bakeSpriteVariants(img);
      }
    });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.fxCanvas.width = Math.round(vw * dpr);
    this.fxCanvas.height = Math.round(vh * dpr);
    this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    let activePointerId = null;
    let downX = 0;
    let downY = 0;
    let lastCollectAt = 0;

    const hitTest = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;

      // Test topmost layer first using pixel-accurate alpha mask so transparent corners never steal taps!
      const active = this.items
        .filter((i) => !i.removed && !i.inStaging)
        .sort((a, b) => b.z - a.z);

      for (const item of active) {
        const cx = item.x * this.width;
        const cy = item.y * this.height + item.tossY;
        const drawSize = item.baseSize * this.width * item.scale;
        const half = drawSize * 0.5;

        // Fast bounding-circle reject before inverse rotation
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy > half * half * 1.15) continue;

        // Transform screen point into item's local unrotated sprite space [0..1]
        const cos = Math.cos(-item.rot);
        const sin = Math.sin(-item.rot);
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        const u = (lx + half) / drawSize;
        const v = (ly + half) / drawSize;
        if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;

        const sp = this.sprites[item.typeId];
        if (sp && sp.alphaMask) {
          const mx = Math.floor(u * MASK_SIZE);
          const my = Math.floor(v * MASK_SIZE);
          // Only match visible opaque pixels (alpha > 36) so whatever is exposed underneath is clickable!
          if (sp.alphaMask[my * MASK_SIZE + mx] > 36) {
            return item;
          }
        } else if (Math.hypot(dx, dy) <= drawSize * 0.4) {
          return item;
        }
      }
      return null;
    };

    const clearPressed = () => {
      if (this.pressedItem) {
        this.pressedItem.scaleTarget = this.pressedItem.baseScale;
        this.pressedItem = null;
      }
      activePointerId = null;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      if (activePointerId !== null) return; // Ignore accidental second palm/finger touch on iPad!
      e.preventDefault();
      sound.ensureContext();
      const hit = hitTest(e.clientX, e.clientY);
      if (hit) {
        activePointerId = e.pointerId;
        downX = e.clientX;
        downY = e.clientY;
        this.pressedItem = hit;
        hit.scaleTarget = hit.baseScale * 1.12;
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.state !== 'playing' || e.pointerId !== activePointerId || !this.pressedItem) return;
      // Allow sliding finger slightly away to cancel selection (reduces accidental taps!)
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 18) {
        clearPressed();
      }
    });

    const release = (e) => {
      if (this.state !== 'playing') {
        clearPressed();
        return;
      }
      if (e.pointerId !== activePointerId) return;
      const target = this.pressedItem;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      clearPressed();
      if (!target || moved > 18) return;

      const now = performance.now();
      if (now - lastCollectAt < 55) return; // Brief debounce against touch bounce double-taps
      lastCollectAt = now;
      this.handleItemTap(target);
    };

    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', clearPressed);
    this.canvas.addEventListener('pointerleave', clearPressed);
  }

  loadLevel(index, { stayMenu = false } = {}) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const cfg = LEVELS[this.levelIndex];

    this.items = [];
    this.slots = [];
    this.stagingItems = [];
    this.flyers = [];
    this.particles = [];
    this.popTexts = [];
    this.stagingEl.innerHTML = '';
    this.stagingEl.classList.remove('has-items');

    this.score = 0;
    this.combo = 0;
    this.triplesCleared = 0;
    this.rescueUsed = false;
    this.timeLeft = cfg.timeSeconds;
    this.secAccum = 0;
    this.powerups = { ...cfg.powerups };

    // Build exact pool (every type is an exact multiple of 3)
    const pool = [];
    for (const [typeId, groupCount] of Object.entries(cfg.groups)) {
      for (let i = 0; i < groupCount * 3; i++) {
        pool.push(typeId);
      }
    }
    // Double Fisher-Yates shuffle guarantees rich colorful mix on EVERY layer!
    for (let pass = 0; pass < 2; pass++) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }

    this.totalItems = pool.length;
    this.clearedItems = 0;

    const perLayer = Math.ceil(pool.length / cfg.layers);
    for (let l = 0; l < cfg.layers; l++) {
      const slice = pool.slice(l * perLayer, (l + 1) * perLayer);
      if (slice.length === 0) continue;
      const positions = generateLayerPositions(slice.length, l);
      slice.forEach((typeId, idx) => {
        const def = ITEM_MAP[typeId];
        const pos = positions[idx];
        const baseScale = 0.92 + Math.random() * 0.14;
        this.items.push({
          uid: this.nextUid++,
          typeId,
          x: pos.x,
          y: Math.max(0.16, Math.min(0.84, pos.y - l * 0.008)),
          rot: (Math.random() - 0.5) * 0.85,
          layer: l,
          z: l * 100 + idx,
          baseSize: def.size,
          baseScale,
          scale: baseScale,
          scaleTarget: baseScale,
          removed: false,
          inStaging: false,
          blocked: false,
          blockers: [],
          shakeX: 0,
          shakeTimer: 0,
          glowTimer: 0,
          tossTimer: 0,
          tossY: 0,
          tossSpin: 0,
        });
      });
    }

    // Ensure 1 cute goose sits visible near the top so players spot the mascot immediately
    const freeGeese = this.items.filter((i) => i.typeId === 'goose');
    if (freeGeese.length > 0 && cfg.layers >= 2) {
      const topItem = this.items[this.items.length - 1];
      const g = freeGeese[0];
      if (g !== topItem) {
        const tmp = g.typeId;
        g.typeId = topItem.typeId;
        g.baseSize = ITEM_MAP[g.typeId].size;
        topItem.typeId = tmp;
        topItem.baseSize = ITEM_MAP[tmp].size;
      }
    }

    this.recomputeOcclusion();
    this.state = stayMenu ? 'menu' : 'playing';
    this.emitHud();
    this.cb.onSlotsChange(this.slots, null);
  }

  recomputeOcclusion() {
    // All exposed items are freely clickable and brightly rendered with no dimming shadow!
    for (const item of this.items) {
      item.blocked = false;
      item.blockers = [];
    }
  }

  handleItemTap(item) {
    if (this.state !== 'playing' || item.removed) return;
    this.collectItem(item);
  }

  // Count occupied slots excluding those already locked into a match-3 vanish animation!
  getActiveSlotCount() {
    return this.slots.filter((s) => s.state !== 'matching').length;
  }

  collectItem(item, { fromMagnet = false } = {}) {
    if (this.state !== 'playing' || item.removed) return false;
    // Allow picking only if non-matching slots < MAX_SLOTS (prevents unfair race-condition loss!)
    if (this.getActiveSlotCount() >= MAX_SLOTS) return false;

    const rect = this.canvas.getBoundingClientRect();
    const fromX = item.inStaging
      ? item.domEl.getBoundingClientRect().left + item.domEl.getBoundingClientRect().width / 2
      : rect.left + item.x * rect.width;
    const fromY = item.inStaging
      ? item.domEl.getBoundingClientRect().top + item.domEl.getBoundingClientRect().height / 2
      : rect.top + item.y * rect.height;

    item.removed = true;
    if (item.inStaging) {
      item.domEl?.remove();
      this.stagingItems = this.stagingItems.filter((s) => s.uid !== item.uid);
      this.syncStagingVisual();
    } else {
      this.recomputeOcclusion();
    }

    // Group identical items side by side in the 7-slot tray
    let insertIdx = this.slots.length;
    for (let i = this.slots.length - 1; i >= 0; i--) {
      if (this.slots[i].typeId === item.typeId && this.slots[i].state !== 'matching') {
        insertIdx = i + 1;
        break;
      }
    }

    const entry = {
      uid: item.uid,
      typeId: item.typeId,
      state: 'flying',
    };
    this.slots.splice(insertIdx, 0, entry);

    if (!fromMagnet) {
      sound.playPick(this.combo);
    }

    const targetCell = this.slotCells[Math.min(insertIdx, this.slotCells.length - 1)];
    const cr = targetCell.getBoundingClientRect();
    const toX = cr.left + cr.width / 2;
    const toY = cr.top + cr.height / 2;

    this.flyers.push({
      typeId: item.typeId,
      fromX,
      fromY,
      toX,
      toY,
      t: 0,
      duration: 0.19,
      entry,
      ghosts: [],
      ghostAccum: 0,
    });

    // Immediately resolve matches eagerly if all 3 non-matching items of this type are now committed!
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
    // Wait until no entries of this type are still flying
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

    // Never lose while ANY item is still flying in OR any matching vanish is active!
    const anyFlying = this.slots.some((s) => s.state === 'flying');
    const anyMatching = this.slots.some((s) => s.state === 'matching');
    if (anyFlying || anyMatching) return;

    // Also verify there isn't an un-triggered triple sitting in ready state
    const readyCounts = {};
    this.slots.forEach((s) => {
      if (s.state === 'ready') readyCounts[s.typeId] = (readyCounts[s.typeId] || 0) + 1;
    });
    const pendingTriple = Object.entries(readyCounts).find(([, c]) => c >= 3);
    if (pendingTriple) {
      this.checkMatches(pendingTriple[0]);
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

    // Fluffy white cartoon smoke clouds
    const puffCount = isGoose ? 14 : 9;
    for (let i = 0; i < puffCount; i++) {
      const a = (i / puffCount) * Math.PI * 2 + Math.random() * 0.4;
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
    // Golden spark stars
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
    const readySlots = this.slots.filter((s) => s.state !== 'matching');
    if (readySlots.length === 0) {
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
      if (s.state !== 'matching' && toRemove.length < 3) {
        toRemove.push(s);
      }
    }
    this.slots = this.slots.filter((s) => !toRemove.includes(s));

    // Also cancel any flyers belonging to moved-out items
    this.flyers = this.flyers.filter((f) => !toRemove.includes(f.entry));

    toRemove.forEach((slotItem) => {
      const def = ITEM_MAP[slotItem.typeId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'staging-item';
      btn.setAttribute('aria-label', `暂存的${def.label}`);
      const img = document.createElement('img');
      img.src = def.icon;
      img.alt = def.label;
      btn.appendChild(img);

      const staged = {
        uid: this.nextUid++,
        typeId: slotItem.typeId,
        domEl: btn,
        removed: false,
        inStaging: true,
        blocked: false,
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.ensureContext();
        this.handleItemTap(staged);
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

    const picks = available
      .filter((i) => i.typeId === targetType)
      .sort((a, b) => (a.inStaging ? -1 : 1) - (b.inStaging ? -1 : 1) || (a.layer || 0) - (b.layer || 0))
      .slice(0, needed);

    picks.forEach((it, idx) => {
      setTimeout(() => this.collectItem(it, { fromMagnet: true }), idx * 75);
    });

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

    const active = this.items.filter((i) => !i.removed && !i.inStaging);
    if (active.length === 0) return false;

    this.powerups.shuffle--;
    sound.playShuffle();
    this.triggerShake();

    const types = active.map((i) => i.typeId);
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [types[i], types[j]] = [types[j], types[i]];
    }

    active.forEach((item, idx) => {
      item.typeId = types[idx];
      item.baseSize = ITEM_MAP[item.typeId].size;
      item.rot = (Math.random() - 0.5) * 0.88;
      item.tossTimer = 0.45;
      item.tossSpin = (Math.random() > 0.5 ? 1 : -1) * Math.PI * 1.4;
    });

    this.recomputeOcclusion();

    if (this.slots.length > 0) {
      const needType = this.slots[this.slots.length - 1].typeId;
      const freeMatch = active.find((i) => !i.blocked && i.typeId === needType);
      if (freeMatch) freeMatch.glowTimer = 1.6;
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

    // Timer tick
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

    this.renderGrillCanvas(dt, now * 0.001);
    this.renderFxCanvas(dt);
  }

  renderGrillCanvas(dt, elapsed) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && (Math.abs(rect.width - this.width) > 1 || Math.abs(rect.height - this.height) > 1)) {
      this.resize();
    }
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const active = this.items
      .filter((i) => !i.removed && !i.inStaging)
      .sort((a, b) => a.z - b.z);

    for (const item of active) {
      // Smooth animations
      item.scale += (item.scaleTarget - item.scale) * Math.min(1, dt * 18);

      if (item.shakeTimer > 0) {
        item.shakeTimer = Math.max(0, item.shakeTimer - dt);
        item.shakeX = Math.sin(item.shakeTimer * 48) * 5;
      } else {
        item.shakeX = 0;
      }

      if (item.glowTimer > 0) {
        item.glowTimer = Math.max(0, item.glowTimer - dt);
      }

      let extraRot = 0;
      if (item.tossTimer > 0) {
        item.tossTimer = Math.max(0, item.tossTimer - dt);
        const p = 1 - item.tossTimer / 0.45;
        item.tossY = -Math.sin(p * Math.PI) * 34;
        extraRot = (1 - p) * item.tossSpin;
      } else {
        item.tossY = 0;
      }

      const cx = item.x * this.width + item.shakeX;
      const cy = item.y * this.height + item.tossY;
      const sp = this.sprites[item.typeId];
      if (!sp) {
        // Tiny warm placeholder circle only during the few ms a sprite is still decoding
        const r = item.baseSize * this.width * 0.34;
        ctx.fillStyle = 'rgba(255, 198, 92, 0.85)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      const drawW = (item.baseSize * this.width * item.scale) / sp.innerRatio;

      let imgToDraw = sp.free;
      if (item === this.pressedItem || (item.glowTimer > 0 && Math.sin(elapsed * 22) > -0.15)) {
        imgToDraw = sp.glow;
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(item.rot + extraRot);
      ctx.drawImage(imgToDraw, -drawW / 2, -drawW / 2, drawW, drawW);
      ctx.restore();
    }

    // Subtle rising warm grill steam wisps on the same single canvas!
    for (const w of this.steamWisps) {
      const p = (elapsed * w.speed + w.phase) % 1;
      const alpha = Math.sin(p * Math.PI) * 0.24;
      const wx = w.x * this.width + Math.sin(elapsed * 1.4 + w.phase) * 10;
      const wy = this.height * (0.95 - p * 1.05);
      const wr = 24 + p * 34;
      const g = ctx.createRadialGradient(wx, wy, 2, wx, wy, wr);
      g.addColorStop(0, `rgba(255, 250, 240, ${alpha.toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 250, 240, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  renderFxCanvas(dt) {
    const ctx = this.fxCtx;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    ctx.clearRect(0, 0, vw, vh);

    // 1. Flying items with ghost trail
    const arrived = [];
    for (const f of this.flyers) {
      f.t = Math.min(1, f.t + dt / f.duration);
      const ease = 1 - Math.pow(1 - f.t, 2.3);
      const inv = 1 - ease;
      const ctrlX = (f.fromX + f.toX) * 0.5;
      const ctrlY = Math.min(f.fromY, f.toY) - 60;
      const x = inv * inv * f.fromX + 2 * inv * ease * ctrlX + ease * ease * f.toX;
      const y = inv * inv * f.fromY + 2 * inv * ease * ctrlY + ease * ease * f.toY;
      const size = 66 * (1.12 - ease * 0.34);

      f.ghostAccum += dt;
      if (f.ghostAccum >= 0.032 && f.t < 0.85) {
        f.ghostAccum = 0;
        f.ghosts.push({ x, y, size: size * 0.9, alpha: 0.4 });
      }

      const sp = this.sprites[f.typeId];
      if (sp) {
        for (const g of f.ghosts) {
          g.alpha -= dt * 1.9;
          if (g.alpha > 0) {
            ctx.globalAlpha = g.alpha;
            ctx.drawImage(sp.raw, g.x - g.size / 2, g.y - g.size / 2, g.size, g.size);
          }
        }
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ease * (f.toX > f.fromX ? 0.28 : -0.28));
        ctx.drawImage(sp.free, -size / 2, -size / 2, size, size);
        ctx.restore();
      }

      if (f.t >= 1) {
        arrived.push(f);
      }
    }
    if (arrived.length > 0) {
      this.flyers = this.flyers.filter((f) => !arrived.includes(f));
      arrived.forEach((f) => this.onFlyerArrived(f.entry));
    }

    // 2. Match smoke puff & spark particles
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

    // 3. Floating score / goose celebration pops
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
