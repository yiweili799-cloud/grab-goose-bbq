import './style.css';
import { GrabGooseGame, ITEM_MAP, LEVELS } from './game.js';
import { sound } from './audio.js';

const BEST_KEY = 'grab_goose_bbq_best_v2';
let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);

const stageEl = document.getElementById('stage-frame');
const ambientEl = document.querySelector('.ambient-bg');
if (ambientEl) {
  ambientEl.style.backgroundImage = "radial-gradient(circle at 50% 45%, rgba(255, 245, 228, 0.28), rgba(145, 134, 118, 0.62)), url('./sprites/bg_bbq.jpg')";
  ambientEl.style.backgroundSize = 'cover';
  ambientEl.style.backgroundPosition = 'center';
}
const pileEl = document.getElementById('grill-pile');
const stagingEl = document.getElementById('staging-bar');
const steamLayer = document.getElementById('steam-layer');
const emberGlow = document.getElementById('ember-glow');
const fxLayer = document.getElementById('fx-layer');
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

// Spawn subtle ambient steam wisps rising from the grill
for (let i = 0; i < 6; i++) {
  const wisp = document.createElement('div');
  wisp.className = 'steam-wisp';
  wisp.style.left = `${10 + i * 15}%`;
  wisp.style.animationDelay = `${i * 0.72}s`;
  steamLayer.appendChild(wisp);
}

// Interactive palm-leaf fan waves charcoal embers brighter!
document.getElementById('fan-hotspot').addEventListener('click', () => {
  sound.playFanWhoosh();
  emberGlow.classList.add('boost');
  setTimeout(() => emberGlow.classList.remove('boost'), 800);
});

// Prevent accidental iOS zoom on rapid tapping
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1600);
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

function spawnFlyingTrail({ icon, fromX, fromY, slotIndex, onComplete }) {
  const cell = slotCells[Math.max(0, Math.min(slotCells.length - 1, slotIndex))];
  const rect = cell.getBoundingClientRect();
  const toX = rect.left + rect.width * 0.5;
  const toY = rect.top + rect.height * 0.5;

  const el = document.createElement('img');
  el.src = icon;
  el.className = 'flying-item';
  el.style.left = `${fromX}px`;
  el.style.top = `${fromY}px`;
  fxLayer.appendChild(el);

  const duration = 240;
  const start = performance.now();
  let lastGhost = 0;
  const ctrlX = (fromX + toX) * 0.5;
  const ctrlY = Math.min(fromY, toY) - 62;

  function step(now) {
    const t = Math.min(1, (now - start) / duration);
    const ease = 1 - Math.pow(1 - t, 2.3);
    const inv = 1 - ease;
    const x = inv * inv * fromX + 2 * inv * ease * ctrlX + ease * ease * toX;
    const y = inv * inv * fromY + 2 * inv * ease * ctrlY + ease * ease * toY;
    const scale = 1.12 - ease * 0.34;
    const rot = ease * (toX > fromX ? 16 : -16);

    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.transform = `scale(${scale}) rotate(${rot}deg)`;

    if (now - lastGhost > 36 && t < 0.85) {
      lastGhost = now;
      const ghost = document.createElement('img');
      ghost.src = icon;
      ghost.className = 'trail-ghost';
      ghost.style.left = `${x}px`;
      ghost.style.top = `${y}px`;
      fxLayer.appendChild(ghost);
      setTimeout(() => ghost.remove(), 290);
    }

    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      el.remove();
      onComplete();
    }
  }
  requestAnimationFrame(step);
}

function spawnMatchBurst({ indices, points, combo, isGoose }) {
  const midIdx = indices[Math.floor(indices.length / 2)] ?? 1;
  const r = slotCells[midIdx].getBoundingClientRect();
  const cx = r.left + r.width * 0.5;
  const cy = r.top + r.height * 0.35;

  const puffs = isGoose ? 14 : 9;
  for (let i = 0; i < puffs; i++) {
    const puff = document.createElement('div');
    puff.className = 'smoke-puff';
    const angle = (i / puffs) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 26 + Math.random() * (isGoose ? 52 : 34);
    puff.style.left = `${cx + (Math.random() - 0.5) * 44}px`;
    puff.style.top = `${cy + (Math.random() - 0.5) * 14}px`;
    puff.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    puff.style.setProperty('--dy', `${Math.sin(angle) * dist - 14}px`);
    fxLayer.appendChild(puff);
    setTimeout(() => puff.remove(), 500);
  }

  for (let i = 0; i < (isGoose ? 12 : 7); i++) {
    const spark = document.createElement('div');
    spark.className = 'spark-dot';
    const angle = Math.random() * Math.PI * 2;
    const dist = 34 + Math.random() * 48;
    spark.style.left = `${cx}px`;
    spark.style.top = `${cy}px`;
    spark.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * dist - 18}px`);
    fxLayer.appendChild(spark);
    setTimeout(() => spark.remove(), 460);
  }

  const pop = document.createElement('div');
  pop.className = isGoose ? 'score-pop goose' : 'score-pop';
  pop.textContent = isGoose
    ? `抓到大鹅啦! +${points}`
    : combo >= 2
      ? `连击 ×${combo}! +${points}`
      : `+${points}`;
  pop.style.left = `${cx}px`;
  pop.style.top = `${cy - 20}px`;
  fxLayer.appendChild(pop);
  setTimeout(() => pop.remove(), 880);
}

const game = new GrabGooseGame(pileEl, stagingEl, stageEl, {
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
      img.src = ITEM_MAP[data.typeId].icon;
      img.alt = ITEM_MAP[data.typeId].label;
      img.className = 'slot-item';
      if (data.entering) img.classList.add('entering');
      else if (data.matching) img.classList.add('matching');
      else if (idx === highlightIdx) img.classList.add('pop-in');
      cell.innerHTML = '';
      cell.appendChild(img);
    });
  },
  onItemFly: (p) => spawnFlyingTrail(p),
  onMatchBurst: (p) => spawnMatchBurst(p),
  onToast: (m) => showToast(m),
  onWin: ({ score, timeBonus, hasNext }) => {
    updateBest(score);
    document.getElementById('win-score').textContent = String(score);
    document.getElementById('win-bonus').textContent = `+${timeBonus}`;
    document.getElementById('win-best').textContent = String(bestScore);
    document.getElementById('btn-next-level').style.display = hasNext ? 'block' : 'none';
    syncOverlays('win');
  },
  onLose: ({ score, remaining, timeout, canRescue }) => {
    updateBest(score);
    document.getElementById('lose-badge').textContent = timeout ? '时间到' : '槽位已满';
    document.getElementById('lose-title').textContent = timeout ? '烤糊啦，再来一局！' : '差点就抓到了！';
    document.getElementById('lose-desc').textContent = timeout
      ? '倒计时结束啦，手速再快一点就能抓到所有大白鹅！'
      : canRescue
        ? '本局仅限 1 次急救机会，要不要移出 3 个再搏一把？'
        : '本局急救机会已用完，调整顺序重新挑战吧！';
    document.getElementById('lose-score').textContent = String(score);
    document.getElementById('lose-remain').textContent = String(remaining);
    document.getElementById('btn-rescue').style.display = canRescue ? 'block' : 'none';
    syncOverlays('lose');
  },
});

let selectedLevel = 1;
const levelBtns = Array.from(document.querySelectorAll('.level-btn'));
levelBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedLevel = Number(btn.dataset.level);
    levelBtns.forEach((b) => b.classList.toggle('active', b === btn));
    game.loadLevel(selectedLevel, { stayMenu: true });
    sound.playPick(1);
  });
});

document.getElementById('btn-start').addEventListener('click', () => game.startGame(selectedLevel));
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
  game.loadLevel(selectedLevel, { stayMenu: true });
  syncOverlays('menu');
});
document.getElementById('btn-next-level').addEventListener('click', () => {
  selectedLevel = (selectedLevel + 1) % LEVELS.length;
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
