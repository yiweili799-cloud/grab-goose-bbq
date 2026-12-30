// High-res layered BBQ Grab-the-Goose engine with real occlusion rules & challenging difficulty

import { sound } from './audio.js';

export const ITEMS = [
  { id: 'goose', label: '大白鹅', size: 22.5, radius: 10.6, icon: './sprites/goose.png' },
  { id: 'chicken', label: '烤全鸡', size: 24.5, radius: 11.4, icon: './sprites/chicken.png' },
  { id: 'corn', label: '烤玉米', size: 22.5, radius: 10.2, icon: './sprites/corn.png' },
  { id: 'lobster', label: '小龙虾', size: 24.0, radius: 11.0, icon: './sprites/lobster.png' },
  { id: 'sausage', label: '烤香肠', size: 20.5, radius: 9.2, icon: './sprites/sausage.png' },
  { id: 'skewer', label: '羊肉串', size: 23.0, radius: 9.6, icon: './sprites/skewer.png' },
  { id: 'drumstick', label: '大鸡腿', size: 21.5, radius: 9.8, icon: './sprites/drumstick.png' },
  { id: 'rib', label: '烤排骨', size: 23.5, radius: 10.8, icon: './sprites/rib.png' },
  { id: 'mushroom', label: '烤香菇', size: 19.5, radius: 9.2, icon: './sprites/mushroom.png' },
  { id: 'potato', label: '烤红薯', size: 22.0, radius: 10.0, icon: './sprites/potato.png' },
  { id: 'meatball', label: '烤丸串', size: 22.0, radius: 9.4, icon: './sprites/meatball.png' },
];

export const ITEM_MAP = Object.fromEntries(ITEMS.map((t) => [t.id, t]));

export const LEVELS = [
  {
    id: 1,
    name: '热身开烤',
    timeSeconds: 240, // 4:00
    layers: 5,
    // 22 groups * 3 = 66 items
    groups: {
      goose: 2,
      chicken: 3,
      corn: 3,
      lobster: 3,
      sausage: 3,
      skewer: 3,
      mushroom: 3,
      potato: 2,
    },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
  {
    id: 2,
    name: '烧烤地狱',
    timeSeconds: 480, // 8:00
    layers: 6,
    // 55 groups * 3 = 165 items
    groups: {
      goose: 3,
      chicken: 5,
      corn: 5,
      lobster: 5,
      sausage: 5,
      skewer: 6,
      drumstick: 6,
      rib: 5,
      mushroom: 5,
      potato: 5,
      meatball: 5,
    },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
  {
    id: 3,
    name: '终极鹅王',
    timeSeconds: 600, // 10:00
    layers: 8,
    // 77 groups * 3 = 231 items
    groups: {
      goose: 4,
      chicken: 7,
      corn: 7,
      lobster: 7,
      sausage: 7,
      skewer: 8,
      drumstick: 8,
      rib: 7,
      mushroom: 7,
      potato: 7,
      meatball: 8,
    },
    powerups: { remove: 1, magnet: 1, shuffle: 1 },
  },
];

const MAX_SLOTS = 7;
const GROUPS_PER_REWARD = 10; // Earn +1 random power-up every 10 matched triples!

// Curated slot positions per layer inside the grill grate (% of .grill-pile box)
function generateLayerPositions(count, totalLayers, layerIdx) {
  const positions = [];
  // Alternate slightly denser grid with slight jitter so items overlap strategically (creating real occlusion puzzles!)
  const cols = layerIdx % 2 === 0 ? 5 : 4;
  const rows = layerIdx % 2 === 0 ? 4 : 3;
  const padX = layerIdx % 2 === 0 ? 11 : 17;
  const padY = layerIdx % 2 === 0 ? 16 : 23;
  const stepX = cols > 1 ? (100 - padX * 2) / (cols - 1) : 0;
  const stepY = rows > 1 ? (100 - padY * 2) / (rows - 1) : 0;

  const grid = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      grid.push({
        x: padX + c * stepX + (Math.random() - 0.5) * 9,
        y: padY + r * stepY + (Math.random() - 0.5) * 11,
      });
    }
  }
  // Shuffle grid spots
  for (let i = grid.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [grid[i], grid[j]] = [grid[j], grid[i]];
  }

  for (let i = 0; i < count; i++) {
    if (i < grid.length) {
      positions.push(grid[i]);
    } else {
      // Extra overflow scattered cleanly inside grate bounds
      const x = 12 + Math.random() * 76;
      const y = 16 + Math.random() * 68;
      positions.push({ x, y });
    }
  }
  return positions;
}

export class GrabGooseGame {
  constructor(pileEl, stagingEl, stageEl, callbacks) {
    this.pileEl = pileEl;
    this.stagingEl = stagingEl;
    this.stageEl = stageEl;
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
    this.items = []; // { uid, typeId, x, y, rot, layer, scale, el, removed, inStaging, blocked, blockers }
    this.slots = []; // { uid, typeId, entering, matching }
    this.stagingItems = [];
    this.nextUid = 1;
    this.isResolvingLose = false;
    this.timerInterval = null;

    this.loadLevel(this.levelIndex, { stayMenu: true });
    this.startTimerLoop();
  }

  startTimerLoop() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      if (this.state !== 'playing') return;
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
    }, 1000);
  }

  loadLevel(index, { stayMenu = false } = {}) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const cfg = LEVELS[this.levelIndex];

    this.pileEl.innerHTML = '';
    this.stagingEl.innerHTML = '';
    this.stagingEl.classList.remove('has-items');
    this.items = [];
    this.slots = [];
    this.stagingItems = [];
    this.score = 0;
    this.combo = 0;
    this.triplesCleared = 0;
    this.rescueUsed = false;
    this.isResolvingLose = false;
    this.timeLeft = cfg.timeSeconds;
    this.powerups = { ...cfg.powerups };

    // Build exact pool (multiple of 3 per type)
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

    // Keep most geese buried in deeper/middle layers so catching them feels genuinely rewarding!
    const geese = pool.filter((t) => t === 'goose');
    const others = pool.filter((t) => t !== 'goose');
    // Put 1 goose near top-middle layer, rest deeper inside!
    const ordered = [];
    const total = pool.length;
    const perLayer = Math.ceil(total / cfg.layers);
    ordered.push(...others);
    // Insert geese across bottom-to-top, with one tempting goose visible in top 2 layers
    geese.forEach((g, idx) => {
      if (idx === geese.length - 1) {
        ordered.splice(Math.floor(ordered.length * 0.88), 0, g);
      } else {
        const pos = Math.floor(ordered.length * (0.12 + idx * 0.22));
        ordered.splice(pos, 0, g);
      }
    });

    this.totalItems = ordered.length;
    this.clearedItems = 0;

    // Distribute items across layered depth tiers
    for (let l = 0; l < cfg.layers; l++) {
      const slice = ordered.slice(l * perLayer, (l + 1) * perLayer);
      if (slice.length === 0) continue;
      const positions = generateLayerPositions(slice.length, cfg.layers, l);
      slice.forEach((typeId, idx) => {
        const pos = positions[idx];
        // Slight vertical lift for higher layers creates natural 2.5D BBQ mound illusion!
        const liftY = Math.max(12, Math.min(88, pos.y - l * 0.45));
        this.createFoodItem(typeId, pos.x, liftY, l);
      });
    }

    this.recomputeOcclusion();
    this.state = stayMenu ? 'menu' : 'playing';
    this.emitHud();
    this.cb.onSlotsChange(this.slots, null);
  }

  createFoodItem(typeId, xPct, yPct, layer) {
    const def = ITEM_MAP[typeId];
    const rot = Math.round((Math.random() - 0.5) * 48);
    // Slight organic scale jitter makes the grill pile look natural and appetizing
    const scale = 0.94 + Math.random() * 0.14;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'food-tile free';
    btn.dataset.type = typeId;
    btn.setAttribute('aria-label', def.label);
    btn.style.width = `${def.size}%`;
    btn.style.height = `${def.size * 1.15}%`;
    btn.style.left = `${xPct}%`;
    btn.style.top = `${yPct}%`;
    btn.style.zIndex = String(10 + layer * 100 + (this.nextUid % 95));
    btn.style.setProperty('--rot', `${rot}deg`);
    btn.style.setProperty('--scale', String(scale));

    const img = document.createElement('img');
    img.src = def.icon;
    img.alt = def.label;
    img.draggable = false;
    btn.appendChild(img);

    const item = {
      uid: this.nextUid++,
      typeId,
      x: xPct,
      y: yPct,
      rot,
      layer,
      scale,
      el: btn,
      removed: false,
      inStaging: false,
      blocked: false,
      blockers: [],
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.ensureContext();
      this.handleItemTap(item);
    });

    this.pileEl.appendChild(btn);
    this.items.push(item);
    return item;
  }

  // Real Grab-the-Goose occlusion logic: higher layer overlapping items lock lower items!
  recomputeOcclusion() {
    const active = this.items.filter((i) => !i.removed && !i.inStaging);
    for (const item of active) {
      const defA = ITEM_MAP[item.typeId];
      const blockers = [];
      for (const other of active) {
        if (other === item || other.layer <= item.layer) continue;
        const defB = ITEM_MAP[other.typeId];
        // Distance in normalized coordinates (account slightly for 78:27.2 aspect box ~ 1.62)
        const dx = (item.x - other.x) * 1.15;
        const dy = (item.y - other.y) * 0.72;
        const dist = Math.hypot(dx, dy);
        // Overlapping threshold: requires uncovering the item clearly before grabbing
        if (dist < (defA.radius + defB.radius) * 0.56) {
          blockers.push(other);
        }
      }
      item.blockers = blockers;
      item.blocked = blockers.length > 0;
      item.el.classList.toggle('blocked', item.blocked);
      item.el.classList.toggle('free', !item.blocked);
    }
  }

  handleItemTap(item) {
    if (this.state !== 'playing' || item.removed || this.isResolvingLose) return;

    if (!item.inStaging && item.blocked) {
      sound.playBlocked();
      item.el.classList.remove('shake-no');
      void item.el.offsetWidth;
      item.el.classList.add('shake-no');
      // Flash the items blocking it so the rule feels fair and crystal clear
      item.blockers.slice(0, 2).forEach((b) => {
        b.el.classList.remove('hint-glow');
        void b.el.offsetWidth;
        b.el.classList.add('hint-glow');
      });
      return;
    }

    this.collectItem(item);
  }

  collectItem(item, { fromMagnet = false } = {}) {
    if (this.state !== 'playing' || item.removed || this.isResolvingLose) return false;
    if (this.slots.length >= MAX_SLOTS) return false;

    const rect = item.el.getBoundingClientRect();
    const fromX = rect.left + rect.width * 0.5;
    const fromY = rect.top + rect.height * 0.5;

    item.removed = true;
    item.el.remove();

    if (item.inStaging) {
      this.stagingItems = this.stagingItems.filter((s) => s.uid !== item.uid);
      this.syncStagingVisual();
    } else {
      this.recomputeOcclusion();
    }

    // Group matching types together in the 7-slot tray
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
      entering: true,
      matching: false,
    };
    this.slots.splice(insertIdx, 0, entry);

    if (!fromMagnet) {
      sound.playPick(this.combo);
    }

    this.cb.onItemFly({
      typeId: item.typeId,
      icon: ITEM_MAP[item.typeId].icon,
      fromX,
      fromY,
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

  checkMatches(typeId) {
    const group = this.slots.filter((s) => s.typeId === typeId && !s.matching);
    if (group.length >= 3 && group.every((m) => !m.entering)) {
      const triple = group.slice(0, 3);
      const indices = triple.map((t) => this.slots.indexOf(t)).sort((a, b) => a - b);
      triple.forEach((t) => (t.matching = true));

      const now = performance.now();
      this.combo = now - this.lastMatchTime < 4500 ? this.combo + 1 : 1;
      this.lastMatchTime = now;

      const isGoose = typeId === 'goose';
      const points = (isGoose ? 300 : 100) + Math.min(this.combo - 1, 8) * 35;
      this.score += points;
      this.clearedItems += 3;
      this.triplesCleared++;

      // Reward +1 random power-up every 10 matched triples (skill-based!)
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
      this.cb.onMatchBurst({ indices, typeId, points, combo: this.combo, isGoose });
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
    const remaining = this.items.filter((i) => !i.removed).length;
    if (remaining === 0 && this.slots.length === 0) {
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

    const busy = this.slots.some((s) => s.entering || s.matching);
    if (this.slots.length >= MAX_SLOTS && !busy && !this.isResolvingLose) {
      this.isResolvingLose = true;
      setTimeout(() => {
        if (this.state === 'playing' && this.slots.length >= MAX_SLOTS && !this.slots.some((s) => s.matching)) {
          this.state = 'lose';
          sound.playLose();
          this.cb.onLose({
            score: this.score,
            remaining: this.items.filter((i) => !i.removed).length + this.slots.length,
            timeout: false,
            canRescue: !this.rescueUsed,
          });
        }
        this.isResolvingLose = false;
      }, 400);
    }
  }

  // Power-up 1: 移出 (Strictly limited!)
  useRemoveOut({ rescue = false } = {}) {
    if (this.state !== 'playing' && !(rescue && this.state === 'lose')) return false;
    if (this.slots.length === 0) {
      this.cb.onToast('槽位里还没有烤物哦～');
      return false;
    }
    if (rescue) {
      if (this.rescueUsed) return false;
      this.rescueUsed = true;
      this.state = 'playing';
      this.isResolvingLose = false;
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
    const moved = this.slots.splice(0, Math.min(3, this.slots.length));
    moved.forEach((slotItem) => {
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
        el: btn,
        removed: false,
        inStaging: true,
        blocked: false,
        blockers: [],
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

  // Power-up 2: 凑齐 (Strictly limited!)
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
      if (!s.matching) counts[s.typeId] = (counts[s.typeId] || 0) + 1;
    });

    let targetType = null;
    let needed = 0;
    for (const [t, c] of Object.entries(counts)) {
      if (c === 2 && available.some((i) => i.typeId === t)) {
        targetType = t;
        needed = 1;
        break;
      }
    }
    if (!targetType && this.slots.length <= MAX_SLOTS - 2) {
      for (const [t, c] of Object.entries(counts)) {
        if (c === 1 && available.filter((i) => i.typeId === t).length >= 2) {
          targetType = t;
          needed = 2;
          break;
        }
      }
    }
    if (!targetType && this.slots.length <= MAX_SLOTS - 3) {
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

    // Prefer pulling deeper occluded ones so magnet feels super clutch!
    const picks = available
      .filter((i) => i.typeId === targetType)
      .sort((a, b) => (a.inStaging ? -1 : 1) - (b.inStaging ? -1 : 1) || (a.layer || 0) - (b.layer || 0))
      .slice(0, needed);

    picks.forEach((it, idx) => {
      setTimeout(() => this.collectItem(it, { fromMagnet: true }), idx * 90);
    });

    this.emitHud();
    return true;
  }

  // Power-up 3: 打乱 (Tosses & reshuffles the entire grill pile with real animation!)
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

    // Shuffle types & assign fresh positions within existing layers
    const types = active.map((i) => i.typeId);
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [types[i], types[j]] = [types[j], types[i]];
    }

    active.forEach((item, idx) => {
      const nextType = types[idx];
      const def = ITEM_MAP[nextType];
      item.typeId = nextType;
      item.el.dataset.type = nextType;
      item.el.setAttribute('aria-label', def.label);
      item.el.style.width = `${def.size}%`;
      item.el.style.height = `${def.size * 1.15}%`;
      const img = item.el.querySelector('img');
      if (img) {
        img.src = def.icon;
        img.alt = def.label;
      }
      item.rot = Math.round((Math.random() - 0.5) * 52);
      item.el.style.setProperty('--rot', `${item.rot}deg`);
      item.el.classList.remove('tossing');
      void item.el.offsetWidth;
      item.el.classList.add('tossing');
    });

    this.recomputeOcclusion();

    // Briefly highlight one free item matching the tray to help strategy
    if (this.slots.length > 0) {
      const needType = this.slots[this.slots.length - 1].typeId;
      const freeMatch = active.find((i) => !i.blocked && i.typeId === needType);
      if (freeMatch) {
        freeMatch.el.classList.add('hint-glow');
      }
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
}
