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
  maxStack: 3,
  plusChance: 0.55,
  minValue: 1,
  maxValue: 5,
};
const FIRE_COLOR = "#ff6a1a";
const MIN_CLEAR_COUNT = 2;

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
  x: (GAME_WIDTH - catchSettings.plateWidth) / 2,
  width: catchSettings.plateWidth,
};
let catchTotal = 0;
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

function drawBackground() {
  ctx.fillStyle = BACKGROUND_COLOR;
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

function drawCatchPlate() {
  const y = plateY();
  const center = catchPlate.x + catchPlate.width / 2;
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.moveTo(catchPlate.x - 28, y + 8);
  ctx.lineTo(catchPlate.x - 10, y + 2);
  ctx.lineTo(catchPlate.x - 10, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(catchPlate.x + catchPlate.width + 28, y + 8);
  ctx.lineTo(catchPlate.x + catchPlate.width + 10, y + 2);
  ctx.lineTo(catchPlate.x + catchPlate.width + 10, y + 14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#f7f1e4";
  ctx.beginPath();
  ctx.ellipse(center, y + PLATE_HEIGHT / 2, catchPlate.width / 2, PLATE_HEIGHT / 2 + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c2b496";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawCatchStack() {
  const size = catchSettings.blockSize;
  const x = catchPlate.x + (catchPlate.width - size) / 2;
  for (let i = 0; i < catchStack.length; i++) {
    const item = catchStack[i];
    drawCatchBlock({
      plus: item.plus,
      value: item.value,
      x,
      y: plateY() - (i + 1) * size,
      width: size,
      height: size,
    });
  }
}

function drawCatchTotal() {
  ctx.fillStyle = "#1e3a14";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("いまの数", GAME_WIDTH / 2, 148);
  ctx.font = "bold 40px sans-serif";
  ctx.fillText(String(catchTotal), GAME_WIDTH / 2, 164);
}

function drawGameOver() {
  ctx.fillStyle = "#5c5c5c";
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  if (isMathCatch) {
    drawMathFalling();
    drawCatchPlate();
    drawCatchStack();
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
    drawMathFalling();
    drawCatchPlate();
    drawCatchStack();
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
    drawCatchTotal();
  }
  drawStageClear();
  syncSpecialButton();
  retryButton.hidden = !gameOver;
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
    gameOver = true;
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

function damageFromClear() {
  enemyHp = Math.max(0, enemyHp - CLEAR_DAMAGE);
  enemyFlash = 0.4;
  enemyFloats.push({
    life: 0.7,
    max: 0.7,
    x: 262 + (enemyFloats.length % 3) * 18,
    y: 16,
  });
  if (enemyHp <= 0) {
    defeatEnemy();
  }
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
  ctx.fillStyle = "#1e3a14";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  if (enemyFlash > 0) {
    ctx.fillStyle = `rgba(255, 236, 160, ${Math.min(0.85, enemyFlash * 2)})`;
    ctx.beginPath();
    ctx.roundRect(8, 4, 248, 28, 8);
    ctx.fill();
  }
  ctx.fillStyle = "#1e3a14";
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

  const panelX = 36;
  const panelY = 40;
  const panelWidth = 288;
  const panelHeight = 100;
  ctx.fillStyle = "#1a3d66";
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelWidth, panelHeight, 14);
  ctx.fill();

  ctx.fillStyle = "#9fb4cc";
  ctx.font = "13px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("目標", GAME_WIDTH / 2, panelY + 8);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 42px sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(String(currentTarget()), GAME_WIDTH / 2, panelY + 48);

  ctx.fillStyle = "#d5e4f5";
  ctx.font = "bold 14px sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText(`次の目標値: ${nextTargetValue()}`, GAME_WIDTH / 2, panelY + 74);
}

function drawEnemyHearts(x, y) {
  for (let i = 0; i < enemyMaxHp; i++) {
    drawHeart(x + i * 16, y, i < enemyHp);
  }
  ctx.fillStyle = "#1e3a14";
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
    y: 208,
    plus: Math.random() < catchSettings.plusChance,
    value: randomInt(catchSettings.minValue, catchSettings.maxValue),
    width: size,
    height: size,
  };
}

function resetCatch() {
  catchPlate.width = catchSettings.plateWidth;
  catchPlate.x = (GAME_WIDTH - catchPlate.width) / 2;
  catchTotal = 0;
  catchStack.length = 0;
  plateDrag = null;
  stageAllClear = false;
  plateHold.left = false;
  plateHold.right = false;
  padHold.left = false;
  padHold.right = false;
}

function catchBlock(item) {
  catchStack.push({ plus: item.plus, value: item.value });
  catchTotal += item.plus ? item.value : -item.value;
  if (catchTotal === currentTarget()) {
    damageFromClear();
    catchTotal = 0;
    catchStack.length = 0;
    return;
  }
  if (catchStack.length >= catchSettings.maxStack) {
    catchStack.length = 0;
  }
}

function blockCrossesPlate(item, previousBottom) {
  const catchLine = plateY() - catchStack.length * catchSettings.blockSize;
  if (previousBottom > catchLine || item.y + item.height < catchLine) {
    return false;
  }
  return item.x < catchPlate.x + catchPlate.width && item.x + item.width > catchPlate.x;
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
    gameOver = true;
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
      fallings.splice(i, 1);
      catchBlock(item);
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
    gameOver = true;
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
  if (gameOver) {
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
  elapsed = 0;
  score = 0;
  player.x = (GAME_WIDTH - player.width) / 2;
  if (isMathCatch) {
    resetBattle();
    resetPlates();
    resetCatch();
  }
  resetFallings();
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
  return plateY() - catchStack.length * catchSettings.blockSize - 18;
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

retryButton.addEventListener("click", restartGame);

let lastTime = null;

function tick(time) {
  if (lastTime === null) {
    lastTime = time;
  }
  const dt = (time - lastTime) / 1000;
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(tick);
}

if (isMathCatch) {
  applyEnemyHp();
  resetCatch();
}
resetFallings();
requestAnimationFrame(tick);
