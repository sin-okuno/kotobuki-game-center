function applyCatch(total, plus, value) {
  const next = plus ? total + value : total - value;
  return Math.max(0, next);
}

function hitsTarget(total, target) {
  return total === target;
}

function chartMax(target, value) {
  return Math.max(1, target, value);
}

function barWidth(previousWidth, widthRatio) {
  return previousWidth * widthRatio;
}

function targetLineBaseY(gameHeight, targetLineRatio) {
  return gameHeight * targetLineRatio;
}

function unitPixels(plateY, targetLineY, target) {
  const safeTarget = Math.max(1, target);
  return (plateY - targetLineY) / safeTarget;
}

function reachesGameOver(barTop, gameOverLineY) {
  return barTop <= gameOverLineY;
}

const mathCatchRules = {
  applyCatch,
  hitsTarget,
  chartMax,
  barWidth,
  targetLineBaseY,
  unitPixels,
  reachesGameOver,
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = mathCatchRules;
}
