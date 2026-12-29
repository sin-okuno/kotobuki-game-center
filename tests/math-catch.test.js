const assert = require("assert");
const rules = require("../games/math-catch/rules.js");

assert.strictEqual(rules.applyCatch(0, true, 3), 3);
assert.strictEqual(rules.applyCatch(3, true, 5), 8);
assert.strictEqual(rules.applyCatch(8, false, 2), 6);
assert.strictEqual(rules.applyCatch(6, true, 4), 10);
assert.strictEqual(rules.applyCatch(2, false, 5), 0);

assert.strictEqual(rules.hitsTarget(10, 10), true);
assert.strictEqual(rules.hitsTarget(13, 10), false);
assert.strictEqual(rules.hitsTarget(8, 10), false);

assert.strictEqual(rules.barWidth(72, 0.5), 36);
assert.strictEqual(rules.targetLineBaseY(640, 0.4), 256);

const plateY = 602;
const lineY = 256;
const unit = rules.unitPixels(plateY, lineY, 10);
assert.strictEqual(unit, (plateY - lineY) / 10);
assert.strictEqual(rules.unitPixels(plateY, lineY, 10), unit);
assert.ok(8 * unit < 10 * unit);
assert.ok(plateY - 10 * unit === lineY);

const gameOverY = 640 * 0.15;
assert.strictEqual(rules.reachesGameOver(gameOverY, gameOverY), true);
assert.strictEqual(rules.reachesGameOver(gameOverY + 1, gameOverY), false);
assert.ok(plateY - 15 * unit <= gameOverY);
assert.ok(plateY - 13 * unit > gameOverY);

console.log("math-catch rules ok");
