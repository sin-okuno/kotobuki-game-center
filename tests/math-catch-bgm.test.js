const assert = require("assert");
const bgm = require("../games/math-catch/bgm.js");

const info = bgm.inspectTrack(1);
assert.strictEqual(info.bpm, 110);
assert.ok(info.duration >= 30 && info.duration <= 60);
assert.strictEqual(info.steps, 192);
assert.strictEqual(info.hasMelody, true);
assert.strictEqual(info.hasBass, true);
assert.strictEqual(info.hasRhythm, true);
assert.strictEqual(info.defaultVolume, 0.2);
assert.strictEqual(bgm.trackForStage(1).id, bgm.trackForStage(8).id);
assert.strictEqual(bgm.getSettings().bgmVolume, 0.2);
assert.strictEqual(bgm.isPlaying(), false);

console.log("math-catch bgm ok");
