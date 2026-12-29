(function (root) {
  const STORAGE_KEY = "kotobuki.mathCatch.audio";
  const LOOKAHEAD_SECONDS = 0.12;
  const SCHEDULER_MS = 25;
  const DEFAULT_SETTINGS = {
    bgmOn: true,
    bgmVolume: 0.2,
    sfxOn: true,
    sfxVolume: 1,
  };

  const NOTE_INDEX = {
    C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11,
  };

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function noteToMidi(name) {
    if (!name || name === "R") {
      return 0;
    }
    const match = /^([A-G]#?)(-?\d)$/.exec(name);
    if (!match) {
      return 0;
    }
    return (Number(match[2]) + 1) * 12 + NOTE_INDEX[match[1]];
  }

  function stepsFromPairs(pairs) {
    const steps = [];
    for (const pair of pairs) {
      const midi = noteToMidi(pair[0]);
      const length = pair[1];
      steps.push({ midi, length });
      for (let i = 1; i < length; i++) {
        steps.push({ midi: -1, length: 0 });
      }
    }
    return steps;
  }

  // 8分音符単位。24小節・BPM110で約52秒。既存曲の旋律は使っていない。
  const adventureMelody = stepsFromPairs([
    ["D5", 2], ["A4", 1], ["F#4", 1], ["A4", 2], ["D5", 2],
    ["E5", 2], ["D5", 1], ["B4", 1], ["A4", 4],
    ["F#4", 1], ["A4", 1], ["B4", 1], ["D5", 1], ["C#5", 2], ["B4", 2],
    ["A4", 2], ["F#4", 2], ["E4", 2], ["D4", 2],
    ["D5", 1], ["E5", 1], ["F#5", 2], ["E5", 2], ["D5", 2],
    ["B4", 2], ["D5", 2], ["A4", 4],
    ["G4", 1], ["A4", 1], ["B4", 1], ["C#5", 1], ["D5", 2], ["E5", 2],
    ["F#5", 2], ["E5", 2], ["D5", 3], ["A4", 1],
    ["A4", 2], ["B4", 2], ["C#5", 2], ["D5", 2],
    ["E5", 3], ["D5", 1], ["C#5", 2], ["A4", 2],
    ["B4", 2], ["C#5", 2], ["D5", 2], ["F#5", 2],
    ["E5", 2], ["D5", 2], ["C#5", 3], ["A4", 1],
    ["F#5", 1], ["E5", 1], ["D5", 1], ["C#5", 1], ["B4", 2], ["A4", 2],
    ["G4", 2], ["A4", 2], ["B4", 2], ["D5", 2],
    ["C#5", 2], ["B4", 2], ["A4", 2], ["G4", 2],
    ["F#4", 2], ["A4", 2], ["D5", 3], ["E5", 1],
    ["D5", 2], ["A4", 1], ["F#4", 1], ["A4", 2], ["D5", 2],
    ["E5", 2], ["D5", 1], ["B4", 1], ["A4", 4],
    ["F#4", 1], ["A4", 1], ["B4", 1], ["D5", 1], ["C#5", 2], ["B4", 2],
    ["A4", 2], ["F#4", 2], ["E4", 2], ["F#4", 2],
    ["D5", 1], ["E5", 1], ["F#5", 2], ["A5", 2], ["F#5", 2],
    ["G5", 2], ["F#5", 2], ["E5", 2], ["D5", 2],
    ["B4", 2], ["C#5", 2], ["D5", 2], ["E5", 2],
    ["A4", 2], ["C#5", 2], ["A4", 4],
  ]);

  const adventureBass = stepsFromPairs([
    ["D2", 4], ["A2", 4],
    ["D2", 4], ["A2", 4],
    ["B2", 4], ["F#2", 4],
    ["G2", 4], ["D2", 4],
    ["D2", 4], ["A2", 4],
    ["G2", 4], ["D2", 4],
    ["E2", 4], ["A2", 4],
    ["D2", 4], ["A2", 4],
    ["A2", 4], ["E2", 4],
    ["A2", 4], ["E2", 4],
    ["B2", 4], ["F#2", 4],
    ["A2", 4], ["E2", 4],
    ["D2", 4], ["A2", 4],
    ["G2", 4], ["D2", 4],
    ["E2", 4], ["A2", 4],
    ["D2", 4], ["A2", 4],
    ["D2", 4], ["A2", 4],
    ["D2", 4], ["A2", 4],
    ["B2", 4], ["F#2", 4],
    ["G2", 4], ["A2", 4],
    ["D2", 4], ["A2", 4],
    ["G2", 4], ["D2", 4],
    ["E2", 4], ["A2", 4],
    ["A2", 4], ["D2", 4],
  ]);

  const adventureRhythm = [];
  for (let i = 0; i < 192; i++) {
    const beat = i % 8;
    adventureRhythm.push({
      kick: beat === 0 || beat === 4,
      snare: beat === 2 || beat === 6,
      hat: beat % 2 === 1,
    });
  }

  const TRACKS = {
    default: {
      id: "adventure-path",
      bpm: 110,
      stepsPerBeat: 2,
      melodyType: "square",
      bassType: "triangle",
      melodyGain: 0.07,
      bassGain: 0.09,
      kickGain: 0.08,
      snareGain: 0.035,
      hatGain: 0.018,
      melody: adventureMelody,
      bass: adventureBass,
      rhythm: adventureRhythm,
    },
  };

  const STAGE_TRACKS = {
    1: "default",
  };

  let settings = loadSettings();
  let audioCtx = null;
  let masterGain = null;
  let schedulerId = 0;
  let playing = false;
  let gameActive = false;
  let currentTrack = TRACKS.default;
  let currentStep = 0;
  let nextStepTime = 0;
  const voices = [];

  function clampVolume(value, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) {
      return fallback;
    }
    return Math.min(1, Math.max(0, number));
  }

  function loadSettings() {
    const next = { ...DEFAULT_SETTINGS };
    try {
      const raw = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return next;
      }
      const saved = JSON.parse(raw);
      next.bgmOn = saved.bgmOn !== false;
      next.sfxOn = saved.sfxOn !== false;
      next.bgmVolume = clampVolume(saved.bgmVolume, DEFAULT_SETTINGS.bgmVolume);
      next.sfxVolume = clampVolume(saved.sfxVolume, DEFAULT_SETTINGS.sfxVolume);
    } catch (error) {
      return { ...DEFAULT_SETTINGS };
    }
    return next;
  }

  function saveSettings() {
    try {
      if (root.localStorage) {
        root.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      }
    } catch (error) {
      // 保存できない環境でも再生は続ける。
    }
  }

  function getSettings() {
    return { ...settings };
  }

  function applySettings(partial) {
    settings = {
      bgmOn: partial.bgmOn !== undefined ? Boolean(partial.bgmOn) : settings.bgmOn,
      sfxOn: partial.sfxOn !== undefined ? Boolean(partial.sfxOn) : settings.sfxOn,
      bgmVolume: partial.bgmVolume !== undefined ? clampVolume(partial.bgmVolume, settings.bgmVolume) : settings.bgmVolume,
      sfxVolume: partial.sfxVolume !== undefined ? clampVolume(partial.sfxVolume, settings.sfxVolume) : settings.sfxVolume,
    };
    saveSettings();
    applyMasterGain();
    if (!settings.bgmOn) {
      stopPlayback();
    } else if (gameActive) {
      play();
    }
    return getSettings();
  }

  function setPlaybackSession() {
    try {
      if (root.navigator && root.navigator.audioSession) {
        root.navigator.audioSession.type = "playback";
      }
    } catch (error) {
      // 対応していないブラウザでは無視する。
    }
  }

  function ensureContext() {
    const AudioContextClass = root.AudioContext || root.webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.connect(audioCtx.destination);
      applyMasterGain();
    }
    return audioCtx;
  }

  function startWhenRunning() {
    if (!audioCtx || audioCtx.state !== "running") {
      return false;
    }
    if (playing && nextStepTime < audioCtx.currentTime) {
      nextStepTime = audioCtx.currentTime + 0.02;
    }
    if (gameActive && settings.bgmOn) {
      play();
    }
    return true;
  }

  function playSilentBuffer() {
    try {
      const buffer = audioCtx.createBuffer(1, 1, 22050);
      const source = audioCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(audioCtx.destination);
      source.start(0);
    } catch (error) {
      // iPhone では停止中の AudioContext で start() が失敗することがある。
    }
  }

  function unlock() {
    try {
      if (!ensureContext()) {
        return Promise.resolve(null);
      }
      setPlaybackSession();
      const resumeResult = audioCtx.state === "running" ? Promise.resolve() : audioCtx.resume();
      playSilentBuffer();
      return Promise.resolve(resumeResult).then(function () {
        playSilentBuffer();
        startWhenRunning();
        return audioCtx;
      }).catch(function () {
        return audioCtx;
      });
    } catch (error) {
      return Promise.resolve(audioCtx);
    }
  }

  function isRunning() {
    return Boolean(audioCtx && audioCtx.state === "running");
  }

  function getContext() {
    return audioCtx;
  }

  function applyMasterGain() {
    if (!masterGain || !audioCtx) {
      return;
    }
    const volume = settings.bgmOn ? settings.bgmVolume : 0;
    masterGain.gain.setTargetAtTime(volume, audioCtx.currentTime, 0.02);
  }

  function trackDuration(track) {
    return (track.melody.length / track.stepsPerBeat) * (60 / track.bpm);
  }

  function trackForStage(stage) {
    const key = STAGE_TRACKS[stage] || "default";
    return TRACKS[key] || TRACKS.default;
  }

  function remember(node) {
    voices.push(node);
    node.onended = function () {
      const index = voices.indexOf(node);
      if (index >= 0) {
        voices.splice(index, 1);
      }
    };
  }

  function playTone(time, freq, duration, type, gainValue) {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainValue), time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.04, duration));
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.03);
    remember(oscillator);
  }

  function playKick(time, gainValue) {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(140, time);
    oscillator.frequency.exponentialRampToValueAtTime(48, time + 0.12);
    gain.gain.setValueAtTime(gainValue, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start(time);
    oscillator.stop(time + 0.16);
    remember(oscillator);
  }

  function playNoiseBurst(time, duration, freq, gainValue) {
    playTone(time, freq, duration, "square", gainValue);
  }

  function scheduleStep(step, time, stepSeconds) {
    const melody = currentTrack.melody[step];
    if (melody && melody.midi > 0) {
      playTone(
        time,
        midiToFreq(melody.midi),
        melody.length * stepSeconds * 0.92,
        currentTrack.melodyType,
        currentTrack.melodyGain
      );
    }
    const bass = currentTrack.bass[step];
    if (bass && bass.midi > 0) {
      playTone(
        time,
        midiToFreq(bass.midi),
        bass.length * stepSeconds * 0.9,
        currentTrack.bassType,
        currentTrack.bassGain
      );
    }
    const rhythm = currentTrack.rhythm[step];
    if (!rhythm) {
      return;
    }
    if (rhythm.kick) {
      playKick(time, currentTrack.kickGain);
    }
    if (rhythm.snare) {
      playNoiseBurst(time, 0.08, 190, currentTrack.snareGain);
    }
    if (rhythm.hat) {
      playNoiseBurst(time, 0.03, 2400, currentTrack.hatGain);
    }
  }

  function scheduler() {
    if (!playing || !audioCtx || audioCtx.state !== "running") {
      return;
    }
    if (nextStepTime < audioCtx.currentTime) {
      nextStepTime = audioCtx.currentTime + 0.02;
    }
    const stepSeconds = (60 / currentTrack.bpm) / currentTrack.stepsPerBeat;
    while (nextStepTime < audioCtx.currentTime + LOOKAHEAD_SECONDS) {
      scheduleStep(currentStep, nextStepTime, stepSeconds);
      nextStepTime += stepSeconds;
      currentStep = (currentStep + 1) % currentTrack.melody.length;
    }
  }

  function stopVoices() {
    while (voices.length) {
      const node = voices.pop();
      try {
        node.stop();
      } catch (error) {
        // すでに止まっている音は無視する。
      }
    }
  }

  function stopPlayback() {
    playing = false;
    if (schedulerId) {
      root.clearInterval(schedulerId);
      schedulerId = 0;
    }
    stopVoices();
    currentStep = 0;
  }

  function play(stage) {
    if (!audioCtx || audioCtx.state !== "running" || !settings.bgmOn || !gameActive) {
      return false;
    }
    currentTrack = trackForStage(stage || 1);
    if (playing) {
      return true;
    }
    playing = true;
    currentStep = 0;
    nextStepTime = audioCtx.currentTime + 0.04;
    applyMasterGain();
    scheduler();
    schedulerId = root.setInterval(scheduler, SCHEDULER_MS);
    return true;
  }

  function stop() {
    stopPlayback();
  }

  function setGameActive(active, stage) {
    gameActive = Boolean(active);
    if (!gameActive || (root.document && root.document.hidden)) {
      stop();
      return;
    }
    if (audioCtx && audioCtx.state === "running") {
      play(stage);
    }
  }

  function isPlaying() {
    return playing;
  }

  function inspectTrack(stage) {
    const track = trackForStage(stage || 1);
    return {
      id: track.id,
      bpm: track.bpm,
      duration: trackDuration(track),
      steps: track.melody.length,
      hasMelody: track.melody.some((step) => step.midi > 0),
      hasBass: track.bass.some((step) => step.midi > 0),
      hasRhythm: track.rhythm.some((step) => step.kick || step.snare || step.hat),
      defaultVolume: DEFAULT_SETTINGS.bgmVolume,
    };
  }

  if (root.document) {
    root.document.addEventListener("visibilitychange", function () {
      if (root.document.hidden) {
        stop();
      } else if (gameActive && settings.bgmOn && audioCtx && audioCtx.state === "running") {
        play();
      }
    });
    root.addEventListener("pagehide", stop);
  }

  const api = {
    STORAGE_KEY,
    unlock,
    getContext,
    play,
    stop,
    setGameActive,
    isPlaying,
    isRunning,
    getSettings,
    applySettings,
    inspectTrack,
    trackForStage,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.MathCatchBgm = api;
})(typeof window !== "undefined" ? window : global);
