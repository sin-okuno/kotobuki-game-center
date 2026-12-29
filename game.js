const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const retryButton = document.getElementById("retry");
const isMathCatch = document.body.dataset.mode === "math";

const GAME_WIDTH = 360;
const GAME_HEIGHT = 640;
const BACKGROUND_COLOR = "#c6e6a3";

const PLAYER_SIZE = 40;
const PLAYER_COLOR = "#5ec8f5";
const PLAYER_BOTTOM_MARGIN = 24;
const MOVE_DISTANCE = 40;

const FALLING_SIZE = 30;
const FALLING_COLOR = "#e53935";
const FALL_SPEED_START = 150;
const FALL_SPEED_PER_SECOND = 6;
const FALL_SPEED_MAX = 340;
const FALLING_SECOND_AT = 10;
const FALLING_ADD_INTERVAL = 15;
const FALLING_MAX_COUNT = 4;

const PLATE_COUNT = 4;
const LANE_WIDTH = GAME_WIDTH / PLATE_COUNT;
const PLATE_WIDTH = 78;
const PLATE_HEIGHT = 20;
const PLATE_BOTTOM = 18;
const BLOCK_SIZE = 46;
const GREEN_LINE_Y = 156;
const CLEAR_POINTS = 5;
const CLEAR_DAMAGE = 1;
const specialEnabled = false;
const plateSwapEnabled = false;
const catchSettings = {
  fallSpeed: 72,
  plateSpeed: 240,
  spawnInterval: 1.6,
  maxBlocks: 4,
  blockSize: 52,
  plateWidth: 80,
  plateScale: 0.8,
  maxStack: 3,
  plusChance: 0.55,
  minValue: 1,
  maxValue: 5,
};
const FIRE_COLOR = "#ff6a1a";
const MIN_CLEAR_COUNT = 2;
const barSettings = {
  widthRatio: 0.5,
  previousWidth: 72,
  targetLineRatio: 0.4,
  numberSize: 32,
  maxBarHeight: 500,
  topLimit: 88,
  gameOverLineRatio: 0.15,
};
const effectSettings = {
  attackSeconds: 0.5,
  shotSeconds: 0.28,
  defeatSeconds: 1,
  soundOn: true,
  sfxVolume: 1,
};

// 仮の数値。あとからここだけ変えられる。
const battleDesign = {
  stageCount: 30,
  baseHp: { minion: 1, midBoss: 3, boss: 5 },
  hpGrowthPerStage: 1,
  attackPower: 1,
  specialCost: 10,
  fallSpeedStart: 120,
  fallSpeedGrowthPerStage: 12,
  fallSpeedMax: 200,
};
// 1が従来。速度を半分にし、数字と数字の間隔を2倍にする。
const fallTuning = {
  speedScale: 0.5,
  intervalScale: 2,
};
const TARGETS = [10, 12, 8, 15, 9, 14, 11, 16, 7, 13, 18, 6];
const blockSpawn = {
  minValue: 1,
  maxValue: 9,
  helpfulChance: 0.65,
};
const WAVE_KEYS = ["minion", "midBoss", "boss"];
const WAVE_LABELS = { minion: "雑魚", midBoss: "中ボス", boss: "大ボス" };
const plates = Array.from({ length: PLATE_COUNT }, (_, lane) => ({
  lane,
  stack: [],
}));
let selectedLane = null;
let drag = null;
let swapCursor = 0;
const catchPlate = {
  x: (GAME_WIDTH - catchSettings.plateWidth * catchSettings.plateScale) / 2,
  width: catchSettings.plateWidth * catchSettings.plateScale,
};
let catchTotal = 0;
let barShown = 0;
let plateDrag = null;
const catchStack = [];
let stageAllClear = false;
const plateHold = { left: false, right: false };
const padHold = { left: false, right: false };

const player = {
  width: PLAYER_SIZE,
  height: PLAYER_SIZE,
  x: (GAME_WIDTH - PLAYER_SIZE) / 2,
  y: GAME_HEIGHT - PLAYER_SIZE - PLAYER_BOTTOM_MARGIN,
};

const fallings = [];

let gameOver = false;
let gameState = "READY";
let elapsed = 0;
let score = 0;
let stage = 1;
let waveIndex = 0;
let targetIndex = 0;
let enemyHp = 1;
let enemyMaxHp = 1;
let enemyFlash = 0;
let stageClearLife = 0;
let stageClearText = "";
let specialFlash = 0;
const enemyFloats = [];
let upcomingValue = null;
let mathSpawnWait = 0;
const clearGlows = [];
const swapFlashes = [];
let attack = null;
let enemyKnock = 0;
let enemySpin = 0;
const sparks = [];
let audioCtx = null;

function drawBackground() {
  ctx.fillStyle = isMathCatch ? "#0b1a33" : BACKGROUND_COLOR;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
}

function drawPlayer() {
  ctx.fillStyle = PLAYER_COLOR;
  ctx.fillRect(player.x, player.y, player.width, player.height);
}

function drawDodgeFalling() {
  for (const item of fallings) {
    ctx.fillStyle = FALLING_COLOR;
    ctx.fillRect(item.x, item.y, item.width, item.height);
  }
}

function drawFireBlock(x, y, value) {
  ctx.fillStyle = FIRE_COLOR;
  ctx.beginPath();
  ctx.roundRect(x, y, BLOCK_SIZE, BLOCK_SIZE, 8);
  ctx.fill();
  ctx.fillStyle = "#ffd15a";
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 18);
  ctx.quadraticCurveTo(x + 16, y + 4, x + 23, y + 16);
  ctx.quadraticCurveTo(x + 30, y + 3, x + 34, y + 18);
  ctx.lineTo(x + 12, y + 18);
  ctx.fill();
  ctx.fillStyle = "#fff8ea";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), x + BLOCK_SIZE / 2, y + BLOCK_SIZE / 2 + 6);
}

function plateY() {
  return GAME_HEIGHT - PLATE_BOTTOM - PLATE_HEIGHT;
}

function plateLeft(lane) {
  return lane * LANE_WIDTH + (LANE_WIDTH - PLATE_WIDTH) / 2;
}

function blockLeft(lane) {
  return lane * LANE_WIDTH + (LANE_WIDTH - BLOCK_SIZE) / 2;
}

function blockTop(indexFromBottom) {
  return plateY() - (indexFromBottom + 1) * BLOCK_SIZE;
}

function plateInLane(lane) {
  return plates.find((plate) => plate.lane === lane);
}

function drawPlates() {
  for (const plate of plates) {
    for (let i = 0; i < plate.stack.length; i++) {
      drawFireBlock(blockLeft(plate.lane), blockTop(i), plate.stack[i]);
    }
    const x = plateLeft(plate.lane);
    const y = plateY();
    const selected = isPlateEmphasized(plate.lane);
    const flash = swapFlashAlpha(plate.lane);
    ctx.save();
    if (selected) {
      ctx.shadowColor = "#ffb000";
      ctx.shadowBlur = 22;
    }
    ctx.fillStyle = selected ? "#ffd000" : "#f3efe6";
    ctx.beginPath();
    ctx.ellipse(
      x + PLATE_WIDTH / 2,
      y + PLATE_HEIGHT / 2,
      PLATE_WIDTH / 2,
      PLATE_HEIGHT / 2 + 2,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = selected ? "#e09400" : "#c2b496";
    ctx.lineWidth = selected ? 4 : 2;
    ctx.stroke();
    if (flash > 0) {
      ctx.globalAlpha = flash;
      ctx.fillStyle = "#fffef6";
      ctx.fill();
      ctx.strokeStyle = "#fffef6";
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDangerLine() {
  ctx.strokeStyle = "#14d65a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(8, GREEN_LINE_Y);
  ctx.lineTo(GAME_WIDTH - 8, GREEN_LINE_Y);
  ctx.stroke();
}

function drawMathFalling() {
  for (const item of fallings) {
    drawCatchBlock(item);
  }
}

function drawCatchBlock(item) {
  ctx.fillStyle = item.plus ? "#3b82f6" : "#e23b3b";
  ctx.beginPath();
  ctx.roundRect(item.x, item.y, item.width, item.height, 10);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${item.plus ? "+" : "−"}${item.value}`, item.x + item.width / 2, item.y + item.height / 2 + 1);
}

function chartTop() {
  return Math.max(barSettings.topLimit, plateY() - maxBarHeight());
}

function chartBottom() {
  return plateY();
}

function chartScaleMax() {
  return chartMax(currentTarget(), Math.max(catchTotal, barShown));
}

function maxBarHeight() {
  return Math.min(barSettings.maxBarHeight, plateY() - barSettings.topLimit);
}

function unitPx() {
  return unitPixels(
    plateY(),
    targetLineBaseY(GAME_HEIGHT, barSettings.targetLineRatio),
    currentTarget(),
  );
}

function gameOverLineY() {
  return GAME_HEIGHT * barSettings.gameOverLineRatio;
}

function gameOverValue() {
  return Math.ceil((plateY() - gameOverLineY()) / unitPx());
}

function barTopY() {
  return plateY() - Math.max(barHeight(), catchTotal * unitPx());
}

function dangerLevel() {
  if (catchTotal <= currentTarget()) {
    return 0;
  }
  const gap = targetLineY() - gameOverLineY();
  const tip = barTopY();
  if (tip <= gameOverLineY() + gap * 0.35) {
    return 2;
  }
  return 1;
}

function targetLineY() {
  return plateY() - currentTarget() * unitPx();
}

function barHeight() {
  return Math.max(0, barShown) * unitPx();
}

function fittedNumberSize(text, width, height) {
  let size = barSettings.numberSize;
  ctx.font = `bold ${size}px sans-serif`;
  while (size > 10 && (ctx.measureText(text).width > width - 6 || size > height - 4)) {
    size -= 1;
    ctx.font = `bold ${size}px sans-serif`;
  }
  return size;
}

function drawCatchChart() {
  const max = chartScaleMax();
  const step = max <= 12 ? 2 : Math.ceil(max / 6);
  ctx.strokeStyle = "rgba(170, 196, 230, 0.28)";
  ctx.fillStyle = "#9eb4d4";
  ctx.lineWidth = 1;
  ctx.font = "12px sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let value = 0; value <= max; value += step) {
    const y = chartBottom() - value * unitPx();
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(GAME_WIDTH - 12, y);
    ctx.stroke();
    ctx.fillText(String(value), 24, y);
  }

  const overY = gameOverLineY();
  ctx.strokeStyle = "#ff5a5a";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(28, overY);
  ctx.lineTo(GAME_WIDTH - 12, overY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#ff8a8a";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText(`ゲームオーバーライン：${gameOverValue()}`, GAME_WIDTH - 14, overY - 4);

  const targetY = targetLineY();
  ctx.strokeStyle = "#f5c542";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(28, targetY);
  ctx.lineTo(GAME_WIDTH - 12, targetY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#f5c542";
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "right";
  const labelBelow = targetY < chartTop() + 24;
  ctx.textBaseline = labelBelow ? "top" : "bottom";
  ctx.fillText(`目標：${currentTarget()}`, GAME_WIDTH - 14, labelBelow ? targetY + 6 : targetY - 4);
}

function drawCatchPlate() {
  const y = plateY();
  const center = catchPlate.x + catchPlate.width / 2;
  ctx.fillStyle = "#d5deea";
  ctx.beginPath();
  ctx.ellipse(center, y + PLATE_HEIGHT / 2, catchPlate.width / 2 + 8, PLATE_HEIGHT / 2 + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c5d0de";
  ctx.font = "12px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("お皿", center, Math.min(GAME_HEIGHT - 14, y + PLATE_HEIGHT + 2));
}

function drawCatchBar() {
  const height = barHeight();
  const center = catchPlate.x + catchPlate.width / 2;
  if (height < 1) {
    ctx.fillStyle = "#f4f7fb";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("0", center, plateY() - 4);
    return;
  }

  const width = barWidth(barSettings.previousWidth, barSettings.widthRatio);
  const x = center - width / 2;
  const y = plateY() - height;
  const glowing = attack && attack.phase === "shot";
  const danger = dangerLevel();
  ctx.fillStyle = glowing ? "#f5c542" : danger === 2 ? "#ef4444" : danger === 1 ? "#f59e0b" : "#3b82f6";
  if (glowing) {
    ctx.shadowColor = "#ffe08a";
    ctx.shadowBlur = 18;
  }
  ctx.beginPath();
  ctx.roundRect(x, y, width, Math.max(height, 2), Math.min(10, width / 2));
  ctx.fill();
  ctx.shadowBlur = 0;
  const label = String(catchTotal);
  const size = fittedNumberSize(label, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, center, y + height / 2);
  if (!glowing && danger > 0) {
    ctx.fillStyle = danger === 2 ? "#fecaca" : "#fde68a";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("きけん！", GAME_WIDTH / 2, Math.max(gameOverLineY() + 36, y - 8));
  }
}

function drawGameOver() {
  ctx.fillStyle = "#5c5c5c";
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  if (isMathCatch) {
    drawCatchChart();
    drawMathFalling();
    drawCatchBar();
    drawCatchPlate();
  } else {
    drawDodgeFalling();
    drawPlayer();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(stageAllClear ? "全ステージクリア" : "GAME OVER", GAME_WIDTH / 2, GAME_HEIGHT / 2);
}

function drawScore() {
  if (isMathCatch) {
    return;
  }
  const shown = Math.floor(elapsed);
  ctx.fillStyle = "#1e3a14";
  ctx.font = "bold 28px sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(String(shown), GAME_WIDTH - 16, 16);
}

function draw() {
  drawBackground();
  if (isMathCatch) {
    drawCatchChart();
    drawMathFalling();
    drawCatchBar();
    drawCatchPlate();
  } else {
    drawDodgeFalling();
    drawPlayer();
  }
  if (gameOver) {
    drawGameOver();
  }
  drawClearGlows();
  drawSpecialFlash();
  drawScore();
  drawTarget();
  if (isMathCatch) {
    drawBattleEffects();
  }
  drawStageClear();
  syncSpecialButton();
  retryButton.hidden = gameState !== "GAME_OVER";
  const startButton = document.getElementById("start");
  if (startButton) {
    startButton.hidden = gameState !== "READY";
  }
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function waveKey() {
  return WAVE_KEYS[waveIndex];
}

function currentTarget() {
  return TARGETS[targetIndex % TARGETS.length];
}

function nextTargetValue() {
  return TARGETS[(targetIndex + 1) % TARGETS.length];
}

function applyEnemyHp() {
  const base = battleDesign.baseHp[waveKey()];
  enemyMaxHp = base + (stage - 1) * battleDesign.hpGrowthPerStage;
  enemyHp = enemyMaxHp;
}

function resetBattle() {
  stage = 1;
  waveIndex = 0;
  targetIndex = 0;
  specialFlash = 0;
  enemyFlash = 0;
  stageClearLife = 0;
  stageClearText = "";
  enemyFloats.length = 0;
  upcomingValue = null;
  clearGlows.length = 0;
  swapFlashes.length = 0;
  mathSpawnWait = 0;
  attack = null;
  enemyKnock = 0;
  enemySpin = 0;
  sparks.length = 0;
  applyEnemyHp();
}

function advanceTarget() {
  const previous = currentTarget();
  let steps = 0;
  do {
    targetIndex += 1;
    steps += 1;
  } while (currentTarget() === previous && steps < TARGETS.length);
}

function defeatEnemy() {
  const clearedStage = stage;
  const defeatedBoss = waveKey() === "boss";
  if (defeatedBoss && clearedStage >= battleDesign.stageCount) {
    stageAllClear = true;
    stageClearText = "全ステージクリア";
    stageClearLife = 999;
    enterGameOver();
    return;
  }
  advanceTarget();
  if (waveIndex < WAVE_KEYS.length - 1) {
    waveIndex += 1;
  } else {
    stage += 1;
    waveIndex = 0;
  }
  if (defeatedBoss) {
    stageClearText = `ステージ${clearedStage}クリア`;
    stageClearLife = 1.6;
  }
  applyEnemyHp();
  if (!isMathCatch) {
    for (const plate of plates) {
      resolveClears(plate);
    }
  }
}

function enemyAnchor() {
  return { x: 318, y: 64 };
}

function loadAudioSettings() {
  if (!window.MathCatchBgm) {
    return;
  }
  const saved = window.MathCatchBgm.getSettings();
  effectSettings.soundOn = saved.sfxOn;
  effectSettings.sfxVolume = saved.sfxVolume;
}

function isPlaying() {
  return gameState === "PLAYING";
}

function enterGameOver() {
  gameOver = true;
  gameState = "GAME_OVER";
}

function syncBgm() {
  if (!isMathCatch || !window.MathCatchBgm) {
    return;
  }
  window.MathCatchBgm.setGameActive(isPlaying() && !document.hidden, stage);
}

function hideStartOverlay() {
  const startButton = document.getElementById("start");
  if (startButton) {
    startButton.hidden = true;
  }
}

function unlockAudio() {
  if (window.MathCatchBgm) {
    return Promise.resolve(window.MathCatchBgm.unlock()).then((ctx) => {
      audioCtx = ctx || audioCtx;
      if (isPlaying()) {
        syncBgm();
      }
      return audioCtx;
    }).catch(() => audioCtx);
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return Promise.resolve(null);
  }
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  const resumeResult = audioCtx.state === "suspended" ? audioCtx.resume() : Promise.resolve();
  try {
    const buffer = audioCtx.createBuffer(1, 1, 22050);
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(audioCtx.destination);
    source.start(0);
  } catch (error) {
    // 停止中でもゲーム開始は続ける。
  }
  return Promise.resolve(resumeResult).then(() => audioCtx).catch(() => audioCtx);
}

function beginGame() {
  if (gameState !== "READY") {
    return;
  }
  let audioReady = Promise.resolve(null);
  try {
    audioReady = unlockAudio();
  } catch (error) {
    audioReady = Promise.resolve(null);
  }
  hideStartOverlay();
  gameState = "PLAYING";
  gameOver = false;
  resetFallings();
  syncBgm();
  Promise.resolve(audioReady).catch(() => {}).then(() => {
    syncBgm();
  });
}

function playToneNow(frequency, duration, type, gainValue) {
  if (!audioCtx || audioCtx.state !== "running") {
    return;
  }
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.value = gainValue * effectSettings.sfxVolume;
  oscillator.connect(gain);
  gain.connect(audioCtx.destination);
  oscillator.start();
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  oscillator.stop(audioCtx.currentTime + duration);
}

function playTone(frequency, duration, type, gainValue) {
  if (!effectSettings.soundOn || !isPlaying()) {
    return;
  }
  if (audioCtx && audioCtx.state === "running") {
    playToneNow(frequency, duration, type, gainValue);
    return;
  }
  unlockAudio().then(() => {
    playToneNow(frequency, duration, type, gainValue);
  });
}

function spawnSparks(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * (40 + (i % 3) * 18),
      vy: Math.sin(angle) * (40 + (i % 3) * 18),
      life: 0.45,
      max: 0.45,
      color,
    });
  }
}

function startAttack() {
  if (attack) {
    catchTotal = 0;
    return;
  }
  attack = {
    phase: "shot",
    life: effectSettings.attackSeconds,
    shot: 0,
    fromX: catchPlate.x + catchPlate.width / 2,
    fromY: Math.max(40, plateY() - Math.max(barHeight(), 24)),
  };
  spawnSparks(attack.fromX, attack.fromY, 10, "#ffe08a");
  playTone(880, 0.18, "triangle", 0.05);
}

function applyShotHit() {
  catchTotal = 0;
  catchStack.length = 0;
  const lethal = enemyHp <= CLEAR_DAMAGE;
  enemyHp = Math.max(0, enemyHp - CLEAR_DAMAGE);
  enemyFlash = 0.35;
  enemyKnock = 0.28;
  const enemy = enemyAnchor();
  spawnSparks(enemy.x, enemy.y, lethal ? 16 : 8, lethal ? "#ffe08a" : "#ff8a8a");
  enemyFloats.push({
    life: 0.7,
    max: 0.7,
    x: enemy.x - 18,
    y: enemy.y - 8,
  });
  playTone(lethal ? 220 : 160, 0.16, "square", 0.04);
  if (lethal) {
    attack.phase = "defeat";
    attack.life = effectSettings.defeatSeconds;
    enemySpin = effectSettings.defeatSeconds;
    playTone(523, 0.28, "triangle", 0.05);
    playTone(784, 0.36, "triangle", 0.04);
    return;
  }
  attack.phase = "hit";
  attack.life = Math.max(0.12, effectSettings.attackSeconds - effectSettings.shotSeconds);
}

function updateAttack(dt) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    spark.life -= dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    if (spark.life <= 0) {
      sparks.splice(i, 1);
    }
  }
  if (enemyKnock > 0) {
    enemyKnock = Math.max(0, enemyKnock - dt);
  }
  if (enemySpin > 0) {
    enemySpin = Math.max(0, enemySpin - dt);
  }
  if (!attack) {
    return;
  }
  if (attack.phase === "shot") {
    attack.shot += dt / effectSettings.shotSeconds;
    if (attack.shot >= 1) {
      applyShotHit();
    }
    return;
  }
  attack.life -= dt;
  if (attack.life > 0) {
    return;
  }
  const defeated = attack.phase === "defeat";
  attack = null;
  if (defeated) {
    defeatEnemy();
  }
}

function damageFromClear() {
  startAttack();
}

function drawSpecialFlash() {
  if (!isMathCatch || specialFlash <= 0) {
    return;
  }
  ctx.fillStyle = `rgba(255, 214, 80, ${Math.min(0.45, specialFlash * 2)})`;
  ctx.fillRect(0, 0, GAME_WIDTH, GREEN_LINE_Y);
}

function drawTarget() {
  if (!isMathCatch) {
    return;
  }
  ctx.fillStyle = "#e7eef8";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  if (enemyFlash > 0) {
    ctx.fillStyle = `rgba(255, 236, 160, ${Math.min(0.85, enemyFlash * 2)})`;
    ctx.beginPath();
    ctx.roundRect(8, 4, 248, 28, 8);
    ctx.fill();
  }
  ctx.fillStyle = "#e7eef8";
  ctx.fillText(`ステージ${stage}  ${WAVE_LABELS[waveKey()]}`, 16, 10);
  drawEnemyHearts(168, 12);
  for (const floater of enemyFloats) {
    const rise = (1 - floater.life / floater.max) * 14;
    ctx.globalAlpha = Math.max(0.2, floater.life / floater.max);
    ctx.fillStyle = "#d21f1f";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("−1", floater.x, floater.y - rise);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = "#9eb4d4";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(`次の目標値: ${nextTargetValue()}`, GAME_WIDTH - 14, 32);
}

function drawEnemyHearts(x, y) {
  for (let i = 0; i < enemyMaxHp; i++) {
    drawHeart(x + i * 16, y, i < enemyHp);
  }
  ctx.fillStyle = "#e7eef8";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`${enemyHp}/${enemyMaxHp}`, x + enemyMaxHp * 16 + 2, y);
}

function drawHeart(x, y, filled) {
  ctx.save();
  ctx.translate(x + 6, y + 4);
  ctx.fillStyle = filled ? "#e23b3b" : "#c5c8ce";
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.bezierCurveTo(-7, -5, -8, 3, 0, 8);
  ctx.bezierCurveTo(8, 3, 7, -5, 0, 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy() {
  const enemy = enemyAnchor();
  const knock = enemyKnock > 0 ? 10 : 0;
  const spin = enemySpin > 0 ? (1 - enemySpin / effectSettings.defeatSeconds) * Math.PI * 4 : 0;
  const fade = enemySpin > 0 ? Math.max(0, enemySpin / effectSettings.defeatSeconds) : 1;
  ctx.save();
  ctx.translate(enemy.x + knock, enemy.y);
  ctx.rotate(spin);
  ctx.globalAlpha = fade;
  ctx.fillStyle = enemyFlash > 0 ? "#ff5a5a" : "#e23b3b";
  ctx.beginPath();
  ctx.roundRect(-16, -16, 32, 32, 8);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-6, -3, 3, 0, Math.PI * 2);
  ctx.arc(6, -3, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 6, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawBattleEffects() {
  drawEnemy();
  for (const spark of sparks) {
    ctx.globalAlpha = Math.max(0, spark.life / spark.max);
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (!attack) {
    return;
  }
  if (attack.phase === "shot") {
    const enemy = enemyAnchor();
    const t = Math.min(1, attack.shot);
    const x = attack.fromX + (enemy.x - attack.fromX) * t;
    const y = attack.fromY + (enemy.y - attack.fromY) * t;
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff6c8";
    ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ぴったり！", GAME_WIDTH / 2, 210);
  }
  if (attack.phase === "defeat") {
    ctx.fillStyle = "#ffe08a";
    ctx.font = "bold 42px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("たおした！", GAME_WIDTH / 2, GAME_HEIGHT / 2);
  }
}

function syncSoundButton() {
  const button = document.getElementById("sound");
  if (!button) {
    return;
  }
  button.textContent = effectSettings.soundOn ? "効果音 ON" : "効果音 OFF";
}

function syncBgmButton() {
  const button = document.getElementById("bgm");
  if (!button || !window.MathCatchBgm) {
    return;
  }
  button.textContent = window.MathCatchBgm.getSettings().bgmOn ? "BGM ON" : "BGM OFF";
}

function drawStageClear() {
  if (!isMathCatch || stageClearLife <= 0) {
    return;
  }
  ctx.save();
  ctx.globalAlpha = Math.min(1, stageClearLife);
  ctx.fillStyle = "#146b32";
  ctx.font = "bold 28px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(stageClearText, GAME_WIDTH / 2, 230);
  ctx.restore();
}

function syncSpecialButton() {
  const button = document.getElementById("special");
  if (!button) {
    return;
  }
  button.disabled = !specialEnabled;
  button.classList.toggle("ready", specialEnabled && isMathCatch && !gameOver && score >= battleDesign.specialCost);
}

function helpfulValue() {
  const target = currentTarget();
  const options = [];
  for (const plate of plates) {
    let sum = 0;
    for (let k = 1; k <= plate.stack.length; k++) {
      sum += plate.stack[plate.stack.length - k];
      const need = target - sum;
      if (need >= blockSpawn.minValue && need <= blockSpawn.maxValue) {
        options.push(need);
      }
      if (sum >= target) {
        break;
      }
    }
  }
  if (options.length === 0) {
    return null;
  }
  return options[randomInt(0, options.length - 1)];
}

function rollBlockValue() {
  if (Math.random() < blockSpawn.helpfulChance) {
    const helpful = helpfulValue();
    if (helpful != null) {
      return helpful;
    }
  }
  return randomInt(blockSpawn.minValue, blockSpawn.maxValue);
}

function createDodgeFalling() {
  return {
    width: FALLING_SIZE,
    height: FALLING_SIZE,
    x: Math.random() * (GAME_WIDTH - FALLING_SIZE),
    y: 0,
  };
}

function createMathFalling() {
  const size = catchSettings.blockSize;
  return {
    x: Math.random() * (GAME_WIDTH - size),
    y: 52,
    plus: Math.random() < catchSettings.plusChance,
    value: randomInt(catchSettings.minValue, catchSettings.maxValue),
    width: size,
    height: size,
  };
}

function resetCatch() {
  catchPlate.width = catchSettings.plateWidth * catchSettings.plateScale;
  catchPlate.x = (GAME_WIDTH - catchPlate.width) / 2;
  attack = null;
  enemyKnock = 0;
  enemySpin = 0;
  sparks.length = 0;
  catchTotal = 0;
  barShown = 0;
  catchStack.length = 0;
  plateDrag = null;
  stageAllClear = false;
  plateHold.left = false;
  plateHold.right = false;
  padHold.left = false;
  padHold.right = false;
}

function updateBar(dt) {
  const diff = catchTotal - barShown;
  if (Math.abs(diff) < 0.02) {
    barShown = catchTotal;
    return;
  }
  const step = Math.max(Math.abs(diff) * Math.min(1, dt * 10), dt * 8);
  if (Math.abs(diff) <= step) {
    barShown = catchTotal;
    return;
  }
  barShown += Math.sign(diff) * step;
}

function catchBlock(item) {
  if (attack) {
    return;
  }
  catchTotal = applyCatch(catchTotal, item.plus, item.value);
  if (hitsTarget(catchTotal, currentTarget())) {
    startAttack();
  }
}

function catchWidth() {
  return catchTotal > 0 ? barWidth(barSettings.previousWidth, barSettings.widthRatio) : catchPlate.width;
}

function catchLeft() {
  return catchPlate.x + (catchPlate.width - catchWidth()) / 2;
}

function catchLine() {
  if (catchTotal <= 0) {
    return plateY();
  }
  return plateY() - Math.max(barHeight(), catchTotal * unitPx());
}

function blockCrossesPlate(item, previousBottom) {
  if (item.caught) {
    return false;
  }
  const line = catchLine();
  const bottom = item.y + item.height;
  const straddles = item.y <= line && bottom >= line;
  const crossed = previousBottom <= line && bottom >= line;
  const passedThrough = previousBottom < line && bottom > line;
  if (!straddles && !crossed && !passedThrough) {
    return false;
  }
  const left = catchLeft();
  return item.x < left + catchWidth() && item.x + item.width > left;
}

function checkBarGameOver() {
  if (catchTotal <= 0 || attack) {
    return;
  }
  if (reachesGameOver(plateY() - catchTotal * unitPx(), gameOverLineY())) {
    enterGameOver();
  }
}

function resetPlates() {
  for (let i = 0; i < plates.length; i++) {
    plates[i].lane = i;
    plates[i].stack.length = 0;
  }
  selectedLane = null;
  drag = null;
  swapCursor = 0;
}

function resetFallings() {
  fallings.length = 0;
  if (isMathCatch) {
    fallings.push(createMathFalling());
    mathSpawnWait = catchSettings.spawnInterval;
    return;
  }
  fallings.push(createDodgeFalling());
}

function targetFallingCount() {
  if (elapsed < FALLING_SECOND_AT) {
    return 1;
  }
  const added = 1 + Math.floor((elapsed - FALLING_SECOND_AT) / FALLING_ADD_INTERVAL);
  return Math.min(FALLING_MAX_COUNT, 1 + added);
}

function ensureFallingCount() {
  if (fallings.length < targetFallingCount()) {
    fallings.push(createDodgeFalling());
  }
}

function fallSpeed() {
  return Math.min(FALL_SPEED_MAX, FALL_SPEED_START + elapsed * FALL_SPEED_PER_SECOND);
}

function unscaledMathSpeed() {
  const start = battleDesign.fallSpeedStart + (stage - 1) * battleDesign.fallSpeedGrowthPerStage;
  return Math.min(battleDesign.fallSpeedMax, start + elapsed * 3);
}

function mathFallSpeed() {
  return unscaledMathSpeed() * fallTuning.speedScale;
}

function stackCrossesLine() {
  return plates.some((plate) => plate.stack.some((_, index) => blockTop(index) < GREEN_LINE_Y));
}

function findLowestClear(stack, target, minCount) {
  for (let start = 0; start < stack.length; start++) {
    let sum = 0;
    for (let end = start; end < stack.length; end++) {
      sum += stack[end];
      if (sum > target) {
        break;
      }
      const count = end - start + 1;
      if (count >= minCount && sum === target) {
        return { start, count };
      }
    }
  }
  return null;
}

function spawnClearGlow(lane, start, values) {
  const topIndex = start + values.length - 1;
  clearGlows.push({
    x: blockLeft(lane),
    y: blockTop(topIndex),
    w: BLOCK_SIZE,
    h: values.length * BLOCK_SIZE,
    text: `${values.slice().reverse().join("+")}=${currentTarget()}`,
    life: 0.6,
    max: 0.6,
  });
}

function drawClearGlows() {
  if (!isMathCatch) {
    return;
  }
  for (const glow of clearGlows) {
    const alpha = Math.max(0, glow.life / glow.max);
    ctx.save();
    ctx.globalAlpha = 0.45 + alpha * 0.55;
    ctx.strokeStyle = "#128a3e";
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(glow.x - 4, glow.y - 4, glow.w + 8, glow.h + 8);
    ctx.setLineDash([]);
    ctx.fillStyle = "#146b32";
    ctx.font = "bold 14px sans-serif";
    ctx.textBaseline = "middle";
    const onRight = glow.x < GAME_WIDTH / 2;
    ctx.textAlign = onRight ? "left" : "right";
    ctx.fillText(`${glow.text}  消滅！ +5`, onRight ? glow.x + glow.w + 10 : glow.x - 10, glow.y + glow.h / 2);
    ctx.restore();
  }
}

function resolveClears(plate) {
  if (plate.clearing) {
    return;
  }
  plate.clearing = true;
  const target = currentTarget();
  let hits = 0;
  let guard = 0;
  while (guard < 12) {
    const found = findLowestClear(plate.stack, target, MIN_CLEAR_COUNT);
    if (!found) {
      break;
    }
    const values = plate.stack.slice(found.start, found.start + found.count);
    spawnClearGlow(plate.lane, found.start, values);
    plate.stack.splice(found.start, found.count);
    score += CLEAR_POINTS;
    hits += 1;
    guard += 1;
  }
  plate.clearing = false;
  for (let i = 0; i < hits; i++) {
    damageFromClear();
  }
}

function landOnPlate(item) {
  const plate = plateInLane(item.lane);
  plate.stack.push(item.value);
  resolveClears(plate);
  if (stackCrossesLine()) {
    enterGameOver();
  }
}

function updateCatchMath(dt) {
  if (enemyFlash > 0) {
    enemyFlash = Math.max(0, enemyFlash - dt);
  }
  if (stageClearLife > 0) {
    stageClearLife = Math.max(0, stageClearLife - dt);
  }
  for (let i = enemyFloats.length - 1; i >= 0; i--) {
    enemyFloats[i].life -= dt;
    if (enemyFloats[i].life <= 0) {
      enemyFloats.splice(i, 1);
    }
  }

  updateBar(dt);
  updateAttack(dt);
  checkBarGameOver();

  const direction = (plateHold.left || padHold.left ? -1 : 0) + (plateHold.right || padHold.right ? 1 : 0);
  catchPlate.x = Math.max(0, Math.min(GAME_WIDTH - catchPlate.width, catchPlate.x + direction * catchSettings.plateSpeed * dt));

  mathSpawnWait -= dt;
  if (mathSpawnWait <= 0 && fallings.length < catchSettings.maxBlocks) {
    fallings.push(createMathFalling());
    mathSpawnWait = catchSettings.spawnInterval;
  }

  const speed = catchSettings.fallSpeed;
  for (let i = fallings.length - 1; i >= 0; i--) {
    const item = fallings[i];
    const previousBottom = item.y + item.height;
    item.y += speed * dt;
    if (blockCrossesPlate(item, previousBottom)) {
      item.caught = true;
      fallings.splice(i, 1);
      catchBlock(item);
      checkBarGameOver();
      continue;
    }
    if (item.y > GAME_HEIGHT) {
      fallings.splice(i, 1);
    }
  }
}

function updateMath(dt) {
  if (specialFlash > 0) {
    specialFlash = Math.max(0, specialFlash - dt);
  }
  if (enemyFlash > 0) {
    enemyFlash = Math.max(0, enemyFlash - dt);
  }
  if (stageClearLife > 0) {
    stageClearLife = Math.max(0, stageClearLife - dt);
  }
  for (let i = enemyFloats.length - 1; i >= 0; i--) {
    enemyFloats[i].life -= dt;
    if (enemyFloats[i].life <= 0) {
      enemyFloats.splice(i, 1);
    }
  }
  for (let i = clearGlows.length - 1; i >= 0; i--) {
    clearGlows[i].life -= dt;
    if (clearGlows[i].life <= 0) {
      clearGlows.splice(i, 1);
    }
  }
  for (let i = swapFlashes.length - 1; i >= 0; i--) {
    swapFlashes[i].life -= dt;
    if (swapFlashes[i].life <= 0) {
      swapFlashes.splice(i, 1);
    }
  }
  if (mathSpawnWait > 0) {
    mathSpawnWait = Math.max(0, mathSpawnWait - dt);
  }
  if (fallings.length === 0 && mathSpawnWait <= 0) {
    fallings.push(createMathFalling());
  }
  const speed = mathFallSpeed();
  for (let i = fallings.length - 1; i >= 0; i--) {
    const item = fallings[i];
    item.age += dt;
    item.y += speed * dt;
    const plate = plateInLane(item.lane);
    const surface = plateY() - plate.stack.length * BLOCK_SIZE;
    if (item.y + item.height < surface) {
      continue;
    }
    fallings.splice(i, 1);
    const desiredGap = item.age * fallTuning.speedScale * fallTuning.intervalScale;
    mathSpawnWait = Math.max(mathSpawnWait, desiredGap - item.age);
    landOnPlate(item);
    if (gameOver) {
      return;
    }
  }
}

function updateDodge(dt) {
  ensureFallingCount();
  const speed = fallSpeed();
  for (const item of fallings) {
    item.y += speed * dt;
  }
  if (fallings.some((item) => aabbOverlap(player, item))) {
    enterGameOver();
    return;
  }
  for (const item of fallings) {
    if (item.y >= GAME_HEIGHT) {
      item.x = Math.random() * (GAME_WIDTH - FALLING_SIZE);
      item.y = 0;
    }
  }
}

function update(dt) {
  if (!isPlaying()) {
    return;
  }
  elapsed += dt;
  if (isMathCatch) {
    pollGamepad();
    updateCatchMath(dt);
    return;
  }
  updateDodge(dt);
}

function aabbOverlap(a, b) {
  return a.x < b.x + b.width
    && a.x + a.width > b.x
    && a.y < b.y + b.height
    && a.y + a.height > b.y;
}

function restartGame() {
  gameOver = false;
  gameState = "PLAYING";
  elapsed = 0;
  score = 0;
  player.x = (GAME_WIDTH - player.width) / 2;
  if (isMathCatch) {
    resetBattle();
    resetPlates();
    resetCatch();
  }
  resetFallings();
  if (window.MathCatchBgm) {
    window.MathCatchBgm.stop();
  }
  syncBgm();
  draw();
}

function clampPlayerX(x) {
  const minX = 0;
  const maxX = GAME_WIDTH - player.width;
  return Math.min(maxX, Math.max(minX, x));
}

function movePlayer(direction) {
  const delta = direction === "left" ? -MOVE_DISTANCE : MOVE_DISTANCE;
  player.x = clampPlayerX(player.x + delta);
}

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

function laneAt(x) {
  return Math.max(0, Math.min(PLATE_COUNT - 1, Math.floor(x / LANE_WIDTH)));
}

function swapFlashAlpha(lane) {
  let alpha = 0;
  for (const flash of swapFlashes) {
    if (flash.lane === lane) {
      alpha = Math.max(alpha, flash.life / flash.max);
    }
  }
  return alpha;
}

function flashSwappedPlates() {
  const life = 0.16;
  swapFlashes.push({ lane: swapCursor, life, max: life });
  swapFlashes.push({ lane: swapCursor + 1, life, max: life });
}

function swapLanes(laneA, laneB) {
  const a = plateInLane(laneA);
  const b = plateInLane(laneB);
  const tmp = a.lane;
  a.lane = b.lane;
  b.lane = tmp;
}

function isPlateEmphasized(lane) {
  if (drag) {
    return drag.plate.lane === lane;
  }
  return lane === swapCursor || lane === swapCursor + 1;
}

function moveSwapCursor(direction) {
  if (!plateSwapEnabled || gameOver) {
    return;
  }
  const next = swapCursor + direction;
  if (next < 0 || next > PLATE_COUNT - 2) {
    return;
  }
  swapCursor = next;
  draw();
}

function swapSelectedPlates() {
  if (!plateSwapEnabled || gameOver) {
    return;
  }
  swapLanes(swapCursor, swapCursor + 1);
  flashSwappedPlates();
  draw();
}

function trySpecial() {
  if (!specialEnabled || !isMathCatch || gameOver || score < battleDesign.specialCost) {
    return;
  }
  score -= battleDesign.specialCost;
  enemyHp -= battleDesign.attackPower;
  specialFlash = 0.22;
  if (enemyHp <= 0) {
    defeatEnemy();
  }
  draw();
}

const gamepadWasDown = {
  left: false,
  right: false,
  swap: false,
  special: false,
};

function pollGamepad() {
  if (!navigator.getGamepads) {
    return;
  }
  let left = false;
  let right = false;
  let swap = false;
  let special = false;
  for (const pad of navigator.getGamepads()) {
    if (!pad) {
      continue;
    }
    const axis = pad.axes[0] || 0;
    left = left || Boolean(pad.buttons[14] && pad.buttons[14].pressed) || axis < -0.6;
    right = right || Boolean(pad.buttons[15] && pad.buttons[15].pressed) || axis > 0.6;
    swap = swap || Boolean(pad.buttons[1] && pad.buttons[1].pressed);
    special = special || Boolean(pad.buttons[5] && pad.buttons[5].pressed) || Boolean(pad.buttons[7] && pad.buttons[7].pressed);
  }
  padHold.left = left;
  padHold.right = right;
  if (plateSwapEnabled && swap && !gamepadWasDown.swap) {
    swapSelectedPlates();
  }
  if (special && !gamepadWasDown.special) {
    trySpecial();
  }
  gamepadWasDown.left = left;
  gamepadWasDown.right = right;
  gamepadWasDown.swap = swap;
  gamepadWasDown.special = special;
}

function onPlateTap(lane) {
  if (selectedLane === null || selectedLane === lane) {
    selectedLane = selectedLane === lane ? null : lane;
    return;
  }
  if (Math.abs(selectedLane - lane) !== 1) {
    selectedLane = lane;
    return;
  }
  swapLanes(selectedLane, lane);
  selectedLane = null;
}

function clampCatchPlate(x) {
  return Math.max(0, Math.min(GAME_WIDTH - catchPlate.width, x));
}

function plateGrabTop() {
  return plateY() - barHeight() - 18;
}

function onPointerDown(event) {
  if (gameOver) {
    return;
  }
  const point = getCanvasPoint(event);
  if (!isMathCatch) {
    movePlayer(point.x < GAME_WIDTH / 2 ? "left" : "right");
    return;
  }
  event.preventDefault();
  const pad = 16;
  const onPlate = point.y >= plateGrabTop()
    && point.x >= catchPlate.x - pad
    && point.x <= catchPlate.x + catchPlate.width + pad;
  if (!onPlate) {
    return;
  }
  plateDrag = {
    pointerId: event.pointerId,
    grabOffset: point.x - catchPlate.x,
  };
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch (error) {
    // 指を離すまで移動イベントが届けば、お皿は追従する。
  }
}

function onPointerMove(event) {
  if (isMathCatch && plateDrag && event.pointerId === plateDrag.pointerId && !gameOver) {
    event.preventDefault();
    const point = getCanvasPoint(event);
    catchPlate.x = clampCatchPlate(point.x - plateDrag.grabOffset);
    return;
  }
  if (!isMathCatch || gameOver || !drag || event.pointerId !== drag.pointerId) {
    return;
  }
  const point = getCanvasPoint(event);
  const lane = laneAt(point.x);
  while (drag.plate.lane !== lane) {
    const heldLane = drag.plate.lane;
    swapLanes(heldLane, heldLane + Math.sign(lane - heldLane));
    drag.moved = true;
  }
  selectedLane = drag.plate.lane;
}

function onPointerUp(event) {
  if (plateDrag && event.pointerId === plateDrag.pointerId) {
    plateDrag = null;
    return;
  }
  if (!drag || event.pointerId !== drag.pointerId) {
    return;
  }
  const finished = drag;
  drag = null;
  if (finished.moved || gameOver) {
    selectedLane = null;
    return;
  }
  selectedLane = finished.previousSelection;
  onPlateTap(finished.originLane);
}

canvas.style.touchAction = "none";
canvas.addEventListener("pointerdown", onPointerDown);
canvas.addEventListener("pointermove", onPointerMove);
canvas.addEventListener("pointerup", onPointerUp);
canvas.addEventListener("pointercancel", onPointerUp);

const controls = document.getElementById("controls");
if (controls) {
  controls.addEventListener("pointerdown", (event) => {
    const button = event.target.closest("button");
    if (!button) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (button.dataset.action === "left") {
      plateHold.left = true;
    } else if (button.dataset.action === "right") {
      plateHold.right = true;
    } else if (button.dataset.action === "swap") {
      swapSelectedPlates();
    } else if (button.dataset.action === "special") {
      trySpecial();
    }
  });
}

function releasePlateHold() {
  plateHold.left = false;
  plateHold.right = false;
}

if (controls) {
  controls.addEventListener("pointerup", releasePlateHold);
  controls.addEventListener("pointercancel", releasePlateHold);
}
window.addEventListener("pointerup", releasePlateHold);

window.addEventListener("keydown", (event) => {
  if (!isMathCatch) {
    return;
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    plateHold.left = true;
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    plateHold.right = true;
  } else if (event.key === "b" || event.key === "B") {
    event.preventDefault();
    swapSelectedPlates();
  } else if (event.key === "z" || event.key === "Z") {
    event.preventDefault();
    trySpecial();
  }
});

window.addEventListener("keyup", (event) => {
  if (event.key === "ArrowLeft") {
    plateHold.left = false;
  } else if (event.key === "ArrowRight") {
    plateHold.right = false;
  }
});

retryButton.addEventListener("click", () => {
  unlockAudio();
  restartGame();
});

function unlockAudioIfPlaying() {
  if (isPlaying()) {
    unlockAudio();
  }
}

window.addEventListener("pointerdown", unlockAudioIfPlaying, { passive: true });
window.addEventListener("touchstart", unlockAudioIfPlaying, { passive: true });
window.addEventListener("touchend", unlockAudioIfPlaying, { passive: true });
window.addEventListener("keydown", unlockAudioIfPlaying);

const startButton = document.getElementById("start");
if (startButton) {
  const onStartPress = (event) => {
    event.preventDefault();
    beginGame();
  };
  startButton.addEventListener("pointerup", onStartPress);
  startButton.addEventListener("touchend", onStartPress, { passive: false });
  startButton.addEventListener("click", onStartPress);
}

loadAudioSettings();

const soundButton = document.getElementById("sound");
if (soundButton) {
  soundButton.addEventListener("click", () => {
    unlockAudio();
    effectSettings.soundOn = !effectSettings.soundOn;
    if (window.MathCatchBgm) {
      window.MathCatchBgm.applySettings({ sfxOn: effectSettings.soundOn });
    }
    syncSoundButton();
  });
  syncSoundButton();
}

const bgmButton = document.getElementById("bgm");
if (bgmButton) {
  bgmButton.addEventListener("click", () => {
    unlockAudio();
    if (window.MathCatchBgm) {
      const nextOn = !window.MathCatchBgm.getSettings().bgmOn;
      window.MathCatchBgm.applySettings({ bgmOn: nextOn });
      syncBgm();
    }
    syncBgmButton();
  });
  syncBgmButton();
}

window.addEventListener("pagehide", () => {
  if (window.MathCatchBgm) {
    window.MathCatchBgm.stop();
  }
});

let lastTime = null;

function tick(time) {
  if (lastTime === null) {
    lastTime = time;
  }
  const dt = Math.min(0.05, (time - lastTime) / 1000);
  lastTime = time;
  update(dt);
  draw();
  syncBgm();
  requestAnimationFrame(tick);
}

if (isMathCatch) {
  applyEnemyHp();
  resetCatch();
}
if (!isMathCatch) {
  gameState = "PLAYING";
  resetFallings();
}
syncBgm();
requestAnimationFrame(tick);
