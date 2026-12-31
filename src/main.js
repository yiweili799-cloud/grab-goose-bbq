import './style.css';
import { GrabGooseGame, ITEM_MAP, LEVELS } from './game.js';
import { sound } from './audio.js';

const BEST_KEY = 'grab_goose_bbq_best_v4';
let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);

const ambientEl = document.getElementById('ambient-bg');
if (ambientEl) {
  ambientEl.style.backgroundImage =
    "radial-gradient(circle at 50% 45%, rgba(255, 245, 228, 0.28), rgba(145, 134, 118, 0.62)), url('./sprites/bg_bbq.webp?v=8.0')";
  ambientEl.style.backgroundSize = 'cover';
  ambientEl.style.backgroundPosition = 'center';
}

const stageEl = document.getElementById('stage-frame');
const gameCanvas = document.getElementById('game-canvas');
const fxCanvas = document.getElementById('fx-canvas');
const stagingEl = document.getElementById('staging-bar');
const emberGlow = document.getElementById('ember-glow');
const slotCells = Array.from(document.querySelectorAll('#slots-bar .slot-cell'));

const timerPill = document.getElementById('timer-pill');
const timerText = document.getElementById('timer-text');
const remainChip = document.getElementById('remain-chip');
const scoreChip = document.getElementById('score-chip');
const rewardChip = document.getElementById('reward-chip');
const toastEl = document.getElementById('toast');

const btnRemove = document.getElementById('btn-remove');
const btnMagnet = document.getElementById('btn-magnet');
const btnShuffle = document.getElementById('btn-shuffle');
const badgeRemove = document.getElementById('badge-remove');
const badgeMagnet = document.getElementById('badge-magnet');
const badgeShuffle = document.getElementById('badge-shuffle');

const overlayMenu = document.getElementById('overlay-menu');
const overlayPause = document.getElementById('overlay-pause');
const overlayWin = document.getElementById('overlay-win');
const overlayLose = document.getElementById('overlay-lose');
const menuBest = document.getElementById('menu-best');
menuBest.textContent = String(bestScore);

document.getElementById('fan-hotspot').addEventListener('click', () => {
  sound.playFanWhoosh();
  emberGlow.classList.add('boost');
  setTimeout(() => emberGlow.classList.remove('boost'), 800);
});

document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1500);
}

function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateBest(score) {
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(BEST_KEY, String(bestScore));
  }
  menuBest.textContent = String(bestScore);
}

function syncOverlays(state) {
  overlayMenu.classList.toggle('hidden', state !== 'menu');
  overlayPause.classList.toggle('hidden', state !== 'paused');
  overlayWin.classList.toggle('hidden', state !== 'win');
  overlayLose.classList.toggle('hidden', state !== 'lose');
}

function updatePowerBtn(btn, badge, count) {
  badge.textContent = String(count);
  badge.classList.toggle('zero', count <= 0);
  btn.classList.toggle('empty', count <= 0);
}

let modelsLoaded = false;

const game = new GrabGooseGame(gameCanvas, fxCanvas, stagingEl, stageEl, slotCells, {
  onStateChange: (state) => syncOverlays(state),
  onHudUpdate: ({ score, timeLeft, cleared, total, powerups, nextRewardIn }) => {
    timerText.textContent = formatTime(timeLeft);
    timerPill.classList.toggle('urgent', timeLeft <= 30 && timeLeft > 0);
    remainChip.textContent = `剩余 ${Math.max(0, total - cleared)}`;
    scoreChip.textContent = `${score} 分`;
    rewardChip.textContent = `再消 ${nextRewardIn} 组奖道具`;
    updatePowerBtn(btnRemove, badgeRemove, powerups.remove);
    updatePowerBtn(btnMagnet, badgeMagnet, powerups.magnet);
    updatePowerBtn(btnShuffle, badgeShuffle, powerups.shuffle);
  },
  onSlotsChange: (slots, highlightIdx) => {
    slotCells.forEach((cell, idx) => {
      const data = slots[idx];
      if (!data) {
        cell.innerHTML = '';
        return;
      }
      const img = document.createElement('img');
      img.src = game.icons[data.typeId];
      img.alt = ITEM_MAP[data.typeId].label;
      img.className = 'slot-item';
      if (data.state === 'flying') img.classList.add('entering');
      else if (data.state === 'matching') img.classList.add('matching');
      else if (idx === highlightIdx) img.classList.add('pop-in');
      cell.innerHTML = '';
      cell.appendChild(img);
    });
  },
  onToast: (m) => showToast(m),
  onWin: ({ score, timeBonus, hasNext }) => {
    updateBest(score);
    document.getElementById('win-score').textContent = String(score);
    document.getElementById('win-bonus').textContent = `+${timeBonus}`;
    document.getElementById('win-best').textContent = String(bestScore);
    document.getElementById('btn-next-level').style.display = hasNext ? 'block' : 'none';
    syncOverlays('win');
  },
  onIconsReady: (icons) => {
    document.querySelectorAll('[data-goose-icon]').forEach((img) => {
      img.src = icons.goose;
      img.parentElement?.classList.remove('loading');
    });
  },
  onModelsProgress: (done, total) => {
    const startBtn = document.getElementById('btn-start');
    if (startBtn && !modelsLoaded) {
      const pct = Math.round((done / Math.max(1, total)) * 100);
      startBtn.disabled = true;
      startBtn.textContent = `加载烤物 ${pct}% (${done}/${total})`;
    }
  },
  onModelsReady: () => {
    modelsLoaded = true;
    const startBtn = document.getElementById('btn-start');
    if (startBtn) {
      startBtn.disabled = false;
      const cfg = LEVELS[selectedLevel];
      startBtn.textContent = `开始第 ${cfg.id} 关 · ${cfg.name}`;
      selectLevel(selectedLevel);
    }
  },
  onLose: ({ score, remaining, timeout, canRescue }) => {
    updateBest(score);
    document.getElementById('lose-badge').textContent = timeout ? '时间到' : '槽位已满';
    document.getElementById('lose-title').textContent = timeout ? '烤糊啦，再来一局！' : '差点就抓到了！';
    document.getElementById('lose-desc').textContent = timeout
      ? '倒计时结束啦，长按透视下层提前规划试试！'
      : canRescue
        ? '本局仅限 1 次急救机会，要不要移出 3 个再搏一把？'
        : '本局急救机会已用完，调整顺序重新挑战吧！';
    document.getElementById('lose-score').textContent = String(score);
    document.getElementById('lose-remain').textContent = String(remaining);
    document.getElementById('btn-rescue').style.display = canRescue ? 'block' : 'none';
    syncOverlays('lose');
  },
});

// Pulse hero circle cleanly until the REAL sculpted goose.glb icon arrives (never flash old fallback goose!)
document.querySelectorAll('[data-goose-icon]').forEach((img) => {
  img.parentElement?.classList.add('loading');
});

let selectedLevel = 1;
const btnStart = document.getElementById('btn-start');
const levelBtns = Array.from(document.querySelectorAll('.level-btn'));
if (!modelsLoaded) {
  btnStart.disabled = true;
  btnStart.textContent = '正在装盘 3D 烤物 0/10...';
}

function getLevelTotal(cfg) {
  return Object.values(cfg.groups).reduce((sum, n) => sum + n * 3, 0);
}

function selectLevel(idx, { playSfx = false } = {}) {
  selectedLevel = Math.max(0, Math.min(LEVELS.length - 1, idx));
  const cfg = LEVELS[selectedLevel];
  levelBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.level) === selectedLevel));
  if (modelsLoaded) {
    btnStart.disabled = false;
    btnStart.textContent = `开始第 ${cfg.id} 关 · ${cfg.name}`;
  }
  remainChip.textContent = `剩余 ${getLevelTotal(cfg)}`;
  timerText.textContent = formatTime(cfg.timeSeconds);
  timerPill.classList.remove('urgent');
  if (playSfx) {
    try { sound.playPick(1); } catch {}
  }
}

selectLevel(selectedLevel);

let lastLevelTapAt = 0;
levelBtns.forEach((btn) => {
  const onChoose = (e) => {
    const now = performance.now();
    if (now - lastLevelTapAt < 120) return;
    lastLevelTapAt = now;
    if (e.type === 'touchend') e.preventDefault();
    selectLevel(Number(btn.dataset.level), { playSfx: true });
  };
  btn.addEventListener('click', onChoose);
  btn.addEventListener('touchend', onChoose, { passive: false });
});

btnStart.addEventListener('click', () => {
  if (!game.modelsReady) return;
  btnStart.textContent = '正在准备烤架...';
  // Yield one micro-frame so the button feedback paints immediately before 3D physics settle
  requestAnimationFrame(() => {
    game.startGame(selectedLevel);
    selectLevel(selectedLevel);
  });
});
document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
document.getElementById('btn-restart-top').addEventListener('click', () => {
  if (game.state === 'playing' || game.state === 'paused') {
    game.restartLevel();
    showToast('已重新开烤！');
  }
});
document.getElementById('btn-pause-restart').addEventListener('click', () => game.restartLevel());
document.getElementById('btn-pause-menu').addEventListener('click', () => {
  sound.stopBgm();
  game.state = 'menu';
  syncOverlays('menu');
  selectLevel(selectedLevel);
});
document.getElementById('btn-next-level').addEventListener('click', () => {
  selectedLevel = (selectedLevel + 1) % LEVELS.length;
  selectLevel(selectedLevel);
  game.startGame(selectedLevel);
});
document.getElementById('btn-win-restart').addEventListener('click', () => game.restartLevel());
document.getElementById('btn-lose-restart').addEventListener('click', () => game.restartLevel());
document.getElementById('btn-rescue').addEventListener('click', () => {
  if (game.useRemoveOut({ rescue: true })) {
    showToast('唯一急救已使用，移出 3 个继续冲！');
  }
});

btnRemove.addEventListener('click', () => game.useRemoveOut());
btnMagnet.addEventListener('click', () => game.useMagnet());
btnShuffle.addEventListener('click', () => game.useShuffle());

const iconOn = document.getElementById('icon-sound-on');
const iconOff = document.getElementById('icon-sound-off');
document.getElementById('btn-sound').addEventListener('click', () => {
  const muted = sound.toggleMute();
  iconOn.hidden = muted;
  iconOff.hidden = !muted;
  showToast(muted ? '音效已静音' : '音效已开启');
});

window.addEventListener('keydown', (e) => {
  if (game.state !== 'playing') return;
  if (e.key === '1') game.useRemoveOut();
  if (e.key === '2') game.useMagnet();
  if (e.key === '3') game.useShuffle();
  if (e.key === 'Escape' || e.key === 'p') game.togglePause();
});

