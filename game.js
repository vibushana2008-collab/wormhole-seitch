// ============================================================================
// Canvas Setup & Dimensions
// ============================================================================
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;

canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;

// ============================================================================
// Input Handling
// ============================================================================
const keys = {};
const PREVENT_DEFAULT_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "Tab",
]);

function getCanvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function setupInput() {
  window.addEventListener("keydown", (event) => {
    if (PREVENT_DEFAULT_KEYS.has(event.code)) {
      event.preventDefault();
    }
    const wasPressed = keys[event.code];
    keys[event.code] = true;

    if (event.code === "Space" && !wasPressed) {
      triggerTeleport();
    }
    if (event.code === "KeyR") {
      resetGame(gameState.level || 1);
    }
    if (event.code === "KeyM" && !wasPressed) {
      toggleMusic();
    }
    if (event.code === "Enter" && gameState.gameOver) {
      resetGame(gameState.level || 1);
    }
    if (event.code === "KeyN" && gameState.levelComplete) {
      resetGame(gameState.level + 1);
    }

    // Wormhole keyboard selection (1-4, Tab to cycle, Enter to jump)
    if (!wasPressed && !gameState.gameOver && gameState.wormholes) {
      const digitMap = {
      Digit1: 0,
      Digit2: 1,
      Digit3: 2,
      Digit4: 3,
      Digit5: 4,
      Digit6: 5,
    };
      if (event.code in digitMap) {
        const idx = digitMap[event.code];
        if (idx < gameState.wormholes.length) {
          gameState.selectedWormholeIndex = idx;
          enterWormhole(gameState.wormholes[idx]);
        }
      } else if (event.code === "Tab") {
        gameState.selectedWormholeIndex =
          (gameState.selectedWormholeIndex + 1) % gameState.wormholes.length;
        playPortalActivateSound();
      } else if (event.code === "Enter") {
        const selected = gameState.wormholes[gameState.selectedWormholeIndex];
        if (selected) enterWormhole(selected);
      }
    }
  });

  window.addEventListener("keyup", (event) => {
    keys[event.code] = false;
  });

  window.addEventListener("blur", () => {
    for (const code of Object.keys(keys)) {
      keys[code] = false;
    }
  });

  // Mouse click to select & jump into a wormhole
  canvas.addEventListener("click", (event) => {
    if (gameState.gameOver || !gameState.wormholes) return;
    const { x, y } = getCanvasCoords(event);
    for (let i = 0; i < gameState.wormholes.length; i++) {
      const w = gameState.wormholes[i];
      if (Math.hypot(x - w.x, y - w.y) <= w.radius + 16) {
        gameState.selectedWormholeIndex = i;
        enterWormhole(w);
        break;
      }
    }
  });

  // Hover highlight
  canvas.addEventListener("mousemove", (event) => {
    if (!gameState.wormholes) return;
    const { x, y } = getCanvasCoords(event);
    let hovering = false;
    for (let i = 0; i < gameState.wormholes.length; i++) {
      const w = gameState.wormholes[i];
      if (Math.hypot(x - w.x, y - w.y) <= w.radius + 16) {
        gameState.selectedWormholeIndex = i;
        hovering = true;
        break;
      }
    }
    canvas.style.cursor = hovering ? "pointer" : "default";
  });
}

// ============================================================================
// Web Audio Sound Effects
// ============================================================================
let audioCtx = null;
let musicNodes = null;
let musicMuted = false;

function ensureAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  if (audioCtx && !musicNodes && !musicMuted) {
    startSpaceMusic();
  }
  return audioCtx;
}

function startSpaceMusic() {
  if (!audioCtx || musicNodes) return;
  const master = audioCtx.createGain();
  master.gain.setValueAtTime(musicMuted ? 0 : 0.045, audioCtx.currentTime);

  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(340, audioCtx.currentTime);

  const osc1 = audioCtx.createOscillator();
  osc1.type = "sine";
  osc1.frequency.setValueAtTime(55, audioCtx.currentTime); // Deep A1 drone

  const osc2 = audioCtx.createOscillator();
  osc2.type = "triangle";
  osc2.frequency.setValueAtTime(82.41, audioCtx.currentTime); // Soft E2 fifth

  const lfo = audioCtx.createOscillator();
  const lfoGain = audioCtx.createGain();
  lfo.type = "sine";
  lfo.frequency.setValueAtTime(0.12, audioCtx.currentTime);
  lfoGain.gain.setValueAtTime(140, audioCtx.currentTime);

  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(master);
  master.connect(audioCtx.destination);

  osc1.start();
  osc2.start();
  lfo.start();

  musicNodes = { master, filter, osc1, osc2, lfo };
}

function toggleMusic() {
  musicMuted = !musicMuted;
  if (!musicMuted) {
    ensureAudioContext();
  }
  if (musicNodes && audioCtx) {
    musicNodes.master.gain.setTargetAtTime(musicMuted ? 0 : 0.045, audioCtx.currentTime, 0.12);
  }
  showFeedback(musicMuted ? "MUSIC: OFF (M)" : "MUSIC: ON (M)", "#7dd3fc");
}

function playPortalActivateSound() {
  const actx = ensureAudioContext();
  if (!actx) return;
  const now = actx.currentTime;
  const osc = actx.createOscillator();
  const gain = actx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(320, now);
  osc.frequency.exponentialRampToValueAtTime(480, now + 0.08);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.06, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain);
  gain.connect(actx.destination);
  osc.start(now);
  osc.stop(now + 0.11);
}

function playSafeTeleportSound() {
  const actx = ensureAudioContext();
  if (!actx) return;
  const now = actx.currentTime;

  // Rising harmonic warp whoosh
  const osc = actx.createOscillator();
  const gain = actx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
  osc.frequency.exponentialRampToValueAtTime(440, now + 0.42);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

  osc.connect(gain);
  gain.connect(actx.destination);
  osc.start(now);
  osc.stop(now + 0.46);

  // Sparkling arrival chime
  const chime = actx.createOscillator();
  const chimeGain = actx.createGain();
  chime.type = "triangle";
  chime.frequency.setValueAtTime(660, now + 0.16);
  chime.frequency.exponentialRampToValueAtTime(1320, now + 0.34);

  chimeGain.gain.setValueAtTime(0.001, now + 0.16);
  chimeGain.gain.linearRampToValueAtTime(0.12, now + 0.2);
  chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

  chime.connect(chimeGain);
  chimeGain.connect(actx.destination);
  chime.start(now + 0.16);
  chime.stop(now + 0.52);
}

function playDangerSound() {
  const actx = ensureAudioContext();
  if (!actx) return;
  const now = actx.currentTime;

  const osc = actx.createOscillator();
  const gain = actx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.32);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

  osc.connect(gain);
  gain.connect(actx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
}

function playVictorySound() {
  const actx = ensureAudioContext();
  if (!actx) return;
  const now = actx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = "triangle";
    const t = now + i * 0.09;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain);
    gain.connect(actx.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  });
}

function playWarpDashSound() {
  const actx = ensureAudioContext();
  if (!actx) return;
  const now = actx.currentTime;

  const osc = actx.createOscillator();
  const gain = actx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.18);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.1, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

  osc.connect(gain);
  gain.connect(actx.destination);
  osc.start(now);
  osc.stop(now + 0.21);
}

// ============================================================================
// Space Environment Generators
// ============================================================================
function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function createNebulae() {
  return [
    { x: 180, y: 150, r: 240, hue: 265, alpha: 0.16, driftX: 4, driftY: 2, phase: 0 },
    { x: 620, y: 420, r: 260, hue: 195, alpha: 0.14, driftX: -3, driftY: 2.5, phase: 1.8 },
    { x: 430, y: 260, r: 200, hue: 320, alpha: 0.10, driftX: 2, driftY: -3, phase: 3.4 },
    { x: 120, y: 480, r: 190, hue: 215, alpha: 0.12, driftX: 3, driftY: -2, phase: 4.9 },
  ];
}

function createGalaxies() {
  return [
    {
      x: 150,
      y: 120,
      radius: 42,
      tilt: 0.42,
      rotation: 0.3,
      rotSpeed: 0.04,
      armColor: "rgba(167, 139, 250, 0.35)",
      coreColor: "rgba(245, 208, 254, 0.9)",
    },
    {
      x: 660,
      y: 135,
      radius: 30,
      tilt: 0.55,
      rotation: -0.8,
      rotSpeed: -0.055,
      armColor: "rgba(56, 189, 248, 0.3)",
      coreColor: "rgba(224, 242, 254, 0.85)",
    },
    {
      x: 410,
      y: 500,
      radius: 22,
      tilt: 0.35,
      rotation: 1.4,
      rotSpeed: 0.06,
      armColor: "rgba(244, 114, 182, 0.28)",
      coreColor: "rgba(255, 241, 242, 0.8)",
    },
  ];
}

function createStars() {
  const starColors = ["#ffffff", "#e0f2fe", "#fef3c7", "#ddd6fe", "#bae6fd"];
  const layers = [
    { count: 110, minR: 0.5, maxR: 1.2, speed: 4, parallax: 0.02 },
    { count: 65, minR: 1.0, maxR: 1.8, speed: 10, parallax: 0.05 },
    { count: 28, minR: 1.6, maxR: 2.6, speed: 20, parallax: 0.09 },
  ];

  const stars = [];
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      stars.push({
        x: Math.random() * GAME_WIDTH,
        y: Math.random() * GAME_HEIGHT,
        radius: randomRange(layer.minR, layer.maxR),
        color: starColors[Math.floor(Math.random() * starColors.length)],
        baseAlpha: randomRange(0.35, 0.95),
        twinkleSpeed: randomRange(1.0, 3.5),
        twinklePhase: Math.random() * Math.PI * 2,
        speed: layer.speed,
        parallax: layer.parallax,
      });
    }
  }
  return stars;
}

function createPlanets() {
  return [
    {
      x: 615,
      y: 390,
      radius: 62,
      baseColor: "#c084fc",
      darkColor: "#3b0764",
      glowColor: "rgba(192, 132, 252, 0.28)",
      hasRings: true,
      ringColor: "rgba(216, 180, 254, 0.45)",
      ringTilt: -0.32,
      bands: ["rgba(244, 114, 182, 0.28)", "rgba(96, 165, 250, 0.22)", "rgba(255, 255, 255, 0.14)"],
      parallax: 0.04,
      bobPhase: 0,
    },
    {
      x: 165,
      y: 430,
      radius: 36,
      baseColor: "#38bdf8",
      darkColor: "#0c4a6e",
      glowColor: "rgba(56, 189, 248, 0.25)",
      hasRings: false,
      craters: [
        { ox: -10, oy: -8, r: 7 },
        { ox: 12, oy: 6, r: 5 },
        { ox: -2, oy: 14, r: 4 },
      ],
      parallax: 0.06,
      bobPhase: 2.1,
    },
    {
      x: 490,
      y: 120,
      radius: 22,
      baseColor: "#fb923c",
      darkColor: "#7c2d12",
      glowColor: "rgba(251, 146, 60, 0.22)",
      hasRings: false,
      craters: [
        { ox: -5, oy: 3, r: 4 },
        { ox: 6, oy: -5, r: 3 },
      ],
      parallax: 0.03,
      bobPhase: 4.2,
    },
  ];
}

function createAsteroid(x, y) {
  const radius = randomRange(10, 26);
  const sides = Math.floor(randomRange(7, 11));
  const vertices = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2;
    const dist = radius * randomRange(0.72, 1.15);
    vertices.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
    });
  }
  return {
    x: x ?? Math.random() * GAME_WIDTH,
    y: y ?? Math.random() * GAME_HEIGHT,
    vx: randomRange(-28, 28) || 12,
    vy: randomRange(-18, 18) || 8,
    radius,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: randomRange(-0.9, 0.9),
    vertices,
    shade: Math.floor(randomRange(75, 115)),
    craterOffset: { x: randomRange(-0.3, 0.3) * radius, y: randomRange(-0.3, 0.3) * radius, r: radius * 0.22 },
  };
}

function createAsteroids(count = 10) {
  const asteroids = [];
  for (let i = 0; i < count; i++) {
    asteroids.push(createAsteroid());
  }
  return asteroids;
}

const WORMHOLE_STATES = [
  {
    name: "STABLE",
    symbol: "◆",
    color: "#22d3ee",
    secondaryColor: "#0284c7",
    coreColor: "#082f49",
    glowRgba: "34, 211, 238",
    isWarning: false,
  },
  {
    name: "ACTIVE",
    symbol: "▲",
    color: "#34d399",
    secondaryColor: "#14b8a6",
    coreColor: "#022c22",
    glowRgba: "52, 211, 153",
    isWarning: false,
  },
  {
    name: "SHIFT",
    symbol: "✦",
    color: "#fbbf24",
    secondaryColor: "#f97316",
    coreColor: "#451a03",
    glowRgba: "251, 191, 36",
    isWarning: false,
  },
  {
    name: "WARN",
    symbol: "⚠",
    color: "#f43f5e",
    secondaryColor: "#fb7185",
    coreColor: "#4c0519",
    glowRgba: "244, 63, 94",
    isWarning: true,
  },
];

function createWormholes(level = 1) {
  if (level === 1) {
    return [
      {
        id: "A1",
        pairId: "A2",
        x: 165,
        y: 300,
        radius: 38,
        stateIndex: 0, // Starts STABLE (matches initial SAFE signal!)
        channel: 1,
        cycleDuration: 9.0,
        cycleTimer: 9.0,
        rotation: 0,
        rotSpeed: 1.5,
        pulsePhase: 0,
        cooldown: 0,
      },
      {
        id: "A2",
        pairId: "A1",
        x: 635,
        y: 300,
        radius: 38,
        stateIndex: 3, // Starts WARN so beginners see safe vs danger side-by-side
        channel: 2,
        cycleDuration: 9.0,
        cycleTimer: 7.5,
        rotation: 1.2,
        rotSpeed: -1.7,
        pulsePhase: 1.6,
        cooldown: 0,
      },
    ];
  }

  const baseCycle = Math.max(2.6, 6.2 - (level - 2) * 0.7);
  const portals = [
    {
      id: "A1",
      pairId: "A2",
      x: 130,
      y: 130,
      homeX: 130,
      homeY: 130,
      radius: 34,
      stateIndex: 0,
      channel: 1,
      cycleDuration: baseCycle,
      cycleTimer: baseCycle,
      rotation: 0,
      rotSpeed: 1.8,
      pulsePhase: 0,
      driftAmp: level >= 2 ? 28 : 0,
      driftSpeed: 0.7,
      cooldown: 0,
    },
    {
      id: "A2",
      pairId: "A1",
      x: 670,
      y: 470,
      homeX: 670,
      homeY: 470,
      radius: 34,
      stateIndex: 1,
      channel: 2,
      cycleDuration: baseCycle + 0.5,
      cycleTimer: baseCycle * 0.72,
      rotation: 1.2,
      rotSpeed: -2.1,
      pulsePhase: 1.6,
      driftAmp: level >= 2 ? 28 : 0,
      driftSpeed: 0.85,
      cooldown: 0,
    },
    {
      id: "B1",
      pairId: "B2",
      x: 675,
      y: 135,
      homeX: 675,
      homeY: 135,
      radius: 32,
      stateIndex: 2,
      channel: 3,
      cycleDuration: Math.max(2.4, baseCycle - 0.3),
      cycleTimer: baseCycle * 0.55,
      rotation: 2.4,
      rotSpeed: 2.3,
      pulsePhase: 3.1,
      driftAmp: level >= 2 ? 24 : 0,
      driftSpeed: 0.9,
      cooldown: 0,
    },
    {
      id: "B2",
      pairId: "B1",
      x: 135,
      y: 465,
      homeX: 135,
      homeY: 465,
      radius: 32,
      stateIndex: 3,
      channel: 4,
      cycleDuration: baseCycle + 0.3,
      cycleTimer: baseCycle * 0.85,
      rotation: 0.7,
      rotSpeed: -1.9,
      pulsePhase: 4.5,
      driftAmp: level >= 2 ? 24 : 0,
      driftSpeed: 0.75,
      cooldown: 0,
    },
  ];

  // Add a 3rd wormhole pair (6 total) on Level 3+
  if (level >= 3) {
    portals.push(
      {
        id: "C1",
        pairId: "C2",
        x: 400,
        y: 115,
        homeX: 400,
        homeY: 115,
        radius: 30,
        stateIndex: 0,
        channel: 5,
        cycleDuration: Math.max(2.2, baseCycle - 0.5),
        cycleTimer: baseCycle * 0.4,
        rotation: 0.4,
        rotSpeed: 2.6,
        pulsePhase: 2.2,
        driftAmp: 36,
        driftSpeed: 1.0,
        cooldown: 0,
      },
      {
        id: "C2",
        pairId: "C1",
        x: 400,
        y: 495,
        homeX: 400,
        homeY: 495,
        radius: 30,
        stateIndex: 2,
        channel: 6,
        cycleDuration: Math.max(2.2, baseCycle - 0.4),
        cycleTimer: baseCycle * 0.65,
        rotation: 1.9,
        rotSpeed: -2.5,
        pulsePhase: 5.1,
        driftAmp: 36,
        driftSpeed: 1.05,
        cooldown: 0,
      }
    );
  }

  return portals;
}

function createHazards(level = 1) {
  if (level < 2) return [];
  const count = Math.min(3, level - 1);
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: randomRange(180, GAME_WIDTH - 180),
      y: randomRange(140, GAME_HEIGHT - 140),
      vx: randomRange(-36, 36) || 18,
      vy: randomRange(-28, 28) || -14,
      radius: randomRange(28, 36),
      pulsePhase: i * 1.9,
    });
  }
  return list;
}

function createEnvSwitches(level = 1) {
  if (level < 2) return [];
  return [
    {
      id: "SIGNAL",
      label: "SIGNAL",
      active: false,
      x: 400,
      y: 300,
      radius: 15,
      color: "#fbbf24",
      glowRgba: "251, 191, 36",
      cooldown: 0,
      maxCooldown: 0.9,
      pulsePhase: 0,
    },
    {
      id: "GATE",
      label: "GATE",
      active: true,
      x: 280,
      y: 220,
      radius: 14,
      color: "#38bdf8",
      glowRgba: "56, 189, 248",
      cooldown: 0,
      maxCooldown: 0.9,
      pulsePhase: 2.1,
    },
    {
      id: "SYNC",
      label: "SYNC",
      active: false,
      x: 520,
      y: 380,
      radius: 14,
      color: "#a855f7",
      glowRgba: "168, 85, 247",
      cooldown: 0,
      maxCooldown: 0.9,
      pulsePhase: 4.2,
    },
  ];
}

function createShootingStar() {
  const fromLeft = Math.random() < 0.5;
  return {
    x: fromLeft ? -40 : GAME_WIDTH + 40,
    y: randomRange(30, GAME_HEIGHT * 0.55),
    vx: fromLeft ? randomRange(320, 480) : randomRange(-480, -320),
    vy: randomRange(90, 180),
    length: randomRange(60, 110),
    life: 0,
    maxLife: randomRange(1.2, 2.0),
  };
}

// ============================================================================
// Game State & Initialization
// ============================================================================
let gameState = {};
let lastTimestamp = 0;

function resetGame(level = 1) {
  gameState = {
    level,
    levelGoal: 3 + (level - 1) * 2,
    levelComplete: false,
    time: 0,
    score: 0,
    streak: 0,
    successfulJumps: 0,
    failedAttempts: 0,
    timeRemaining: level === 1 ? 120 : 90,
    shields: 3,
    maxShields: 3,
    warpCells: 100,
    maxWarpCells: 100,
    switchCharges: level === 1 ? 0 : 4 + level,
    maxSwitchCharges: level === 1 ? 0 : 4 + level,
    gameOver: false,
    gameOverReason: "",
    feedbackText: "",
    feedbackColor: "#34d399",
    feedbackTimer: 0,
    screenFlash: 0,
    screenFlashColor: "#f43f5e",
    shakeTimer: 0,
    shakeIntensity: 0,
    empTimer: 0,
    safeRule: {
      stateIndex: 0, // Matches WORMHOLE_STATES[stateIndex]
      timer: level === 1 ? 16.0 : 10.0,
      duration: level === 1 ? 16.0 : 10.0,
    },
    player: {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: 18,
      maxSpeed: 290,
      accel: 920,
      drag: 4.5,
      angle: -Math.PI / 2, // pointing up
      isMoving: false,
      animState: "idle", // "idle" | "moving" | "teleport-out" | "teleport-in"
      thrustPower: 0,
      bankAmount: 0,
      teleportTimer: 0,
      teleportDurationOut: 0.18,
      teleportDurationIn: 0.24,
      teleportCooldown: 0,
      teleportMaxCooldown: 0.85,
      teleportDistance: 170,
      teleportOrigin: { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 },
      teleportTarget: { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 },
      hitCooldown: 0,
    },
    particles: [],
    portals: [],
    warpBeams: [],
    nebulae: createNebulae(),
    galaxies: createGalaxies(),
    stars: createStars(),
    planets: createPlanets(),
    wormholes: createWormholes(level),
    envSwitches: createEnvSwitches(level),
    hazards: createHazards(level),
    barrierOpen: true,
    selectedWormholeIndex: 0,
    asteroids: createAsteroids(Math.min(16, 3 + level * 2)),
    shootingStars: [],
    shootingStarTimer: randomRange(1.5, 4.0),
  };
}

function isWormholeSafe(w) {
  const state = WORMHOLE_STATES[w.stateIndex];
  if (state.isWarning) return false;
  return w.stateIndex === gameState.safeRule.stateIndex;
}

function showFeedback(text, color) {
  gameState.feedbackText = text;
  gameState.feedbackColor = color;
  gameState.feedbackTimer = 1.4;
}

function init() {
  resetGame();
  setupInput();
  lastTimestamp = performance.now();
  requestAnimationFrame(gameLoop);
}

// ============================================================================
// Teleportation & Particle Helpers
// ============================================================================
function spawnParticles(x, y, count, options) {
  for (let i = 0; i < count; i++) {
    const angle = options.angle !== undefined
      ? options.angle + randomRange(-options.spread, options.spread)
      : Math.random() * Math.PI * 2;
    const speed = randomRange(options.minSpeed, options.maxSpeed);
    gameState.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: randomRange(options.minSize, options.maxSize),
      color: options.colors[Math.floor(Math.random() * options.colors.length)],
      life: 0,
      maxLife: randomRange(options.minLife, options.maxLife),
    });
  }
}

function spawnPortal(x, y, color) {
  gameState.portals.push({
    x,
    y,
    radius: 8,
    maxRadius: 52,
    rotation: 0,
    color,
    life: 0,
    maxLife: 0.42,
  });
}

function spawnWarpBeam(x1, y1, x2, y2, color) {
  gameState.warpBeams.push({
    x1,
    y1,
    x2,
    y2,
    color,
    life: 0,
    maxLife: 0.45,
  });
}

function triggerTeleport() {
  const { player } = gameState;
  if (player.animState === "teleport-out" || player.animState === "teleport-in") return;
  if (player.teleportCooldown > 0) return;
  if (gameState.warpCells < 20) {
    showFeedback("LOW WARP ENERGY! (NEED 20%)", "#f43f5e");
    playDangerSound();
    return;
  }
  gameState.warpCells = Math.max(0, gameState.warpCells - 20);

  // Determine direction from movement keys, or fall back to facing angle
  let dx = 0;
  let dy = 0;
  if (keys["ArrowLeft"] || keys["KeyA"]) dx -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) dx += 1;
  if (keys["ArrowUp"] || keys["KeyW"]) dy -= 1;
  if (keys["ArrowDown"] || keys["KeyS"]) dy += 1;

  let dirX, dirY;
  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    dirX = dx / len;
    dirY = dy / len;
    player.angle = Math.atan2(dirY, dirX);
  } else {
    dirX = Math.cos(player.angle);
    dirY = Math.sin(player.angle);
  }

  const targetX = Math.max(
    player.radius + 10,
    Math.min(GAME_WIDTH - player.radius - 10, player.x + dirX * player.teleportDistance)
  );
  const targetY = Math.max(
    player.radius + 10,
    Math.min(GAME_HEIGHT - player.radius - 10, player.y + dirY * player.teleportDistance)
  );

  player.teleportOrigin = { x: player.x, y: player.y };
  player.teleportTarget = { x: targetX, y: targetY };
  player.animState = "teleport-out";
  player.teleportTimer = player.teleportDurationOut;
  player.teleportCooldown = player.teleportMaxCooldown;

  spawnPortal(player.x, player.y, "#c084fc");
  spawnWarpBeam(player.x, player.y, targetX, targetY, "#38bdf8");
  playWarpDashSound();
  spawnParticles(player.x, player.y, 18, {
    minSpeed: 50,
    maxSpeed: 180,
    minSize: 2,
    maxSize: 4.5,
    minLife: 0.25,
    maxLife: 0.55,
    colors: ["#c084fc", "#38bdf8", "#f472b6", "#e0f2fe"],
  });
}

// ============================================================================
// Update Logic
// ============================================================================
function normalizeAngleDiff(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function updatePlayer(dt) {
  const { player } = gameState;

  if (player.teleportCooldown > 0) {
    player.teleportCooldown = Math.max(0, player.teleportCooldown - dt);
  }
  if (player.hitCooldown > 0) {
    player.hitCooldown = Math.max(0, player.hitCooldown - dt);
  }

  // Handle teleport animation states
  if (player.animState === "teleport-out") {
    player.teleportTimer -= dt;
    if (player.teleportTimer <= 0) {
      player.x = player.teleportTarget.x;
      player.y = player.teleportTarget.y;
      player.animState = "teleport-in";
      player.teleportTimer = player.teleportDurationIn;
      spawnPortal(player.x, player.y, "#38bdf8");
      spawnParticles(player.x, player.y, 20, {
        minSpeed: 60,
        maxSpeed: 210,
        minSize: 2,
        maxSize: 5,
        minLife: 0.28,
        maxLife: 0.6,
        colors: ["#38bdf8", "#7dd3fc", "#f0abfc", "#ffffff"],
      });
    }
    return;
  }

  if (player.animState === "teleport-in") {
    player.teleportTimer -= dt;
    if (player.teleportTimer <= 0) {
      player.animState = "idle";
      player.teleportTimer = 0;
    }
    return;
  }

  // Smooth physics-based movement with acceleration and drag
  let ix = 0;
  let iy = 0;
  if (keys["ArrowLeft"] || keys["KeyA"]) ix -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) ix += 1;
  if (keys["ArrowUp"] || keys["KeyW"]) iy -= 1;
  if (keys["ArrowDown"] || keys["KeyS"]) iy += 1;

  const hasInput = ix !== 0 || iy !== 0;

  if (hasInput) {
    const len = Math.hypot(ix, iy);
    ix /= len;
    iy /= len;

    player.vx += ix * player.accel * dt;
    player.vy += iy * player.accel * dt;

    // Smoothly turn toward input direction
    const targetAngle = Math.atan2(iy, ix);
    const diff = normalizeAngleDiff(targetAngle, player.angle);
    player.angle += diff * Math.min(1, dt * 11);
    player.bankAmount += (Math.max(-1, Math.min(1, diff * 1.4)) - player.bankAmount) * Math.min(1, dt * 10);
  } else {
    // Apply smooth exponential drag when no keys are held
    const damping = Math.exp(-player.drag * dt);
    player.vx *= damping;
    player.vy *= damping;

    if (Math.hypot(player.vx, player.vy) < 4) {
      player.vx = 0;
      player.vy = 0;
    }
    player.bankAmount += (0 - player.bankAmount) * Math.min(1, dt * 8);
  }

  // Clamp to max speed (reduced while under EMP penalty from a dangerous wormhole)
  const effectiveMaxSpeed = gameState.empTimer > 0 ? player.maxSpeed * 0.55 : player.maxSpeed;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > effectiveMaxSpeed) {
    const scale = effectiveMaxSpeed / speed;
    player.vx *= scale;
    player.vy *= scale;
  }

  // Integrate position
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Keep inside canvas bounds with soft stop
  const minX = player.radius + 6;
  const maxX = GAME_WIDTH - player.radius - 6;
  const minY = player.radius + 6;
  const maxY = GAME_HEIGHT - player.radius - 6;

  if (player.x < minX) {
    player.x = minX;
    player.vx = Math.max(0, player.vx);
  } else if (player.x > maxX) {
    player.x = maxX;
    player.vx = Math.min(0, player.vx);
  }
  if (player.y < minY) {
    player.y = minY;
    player.vy = Math.max(0, player.vy);
  } else if (player.y > maxY) {
    player.y = maxY;
    player.vy = Math.min(0, player.vy);
  }

  const currentSpeed = Math.hypot(player.vx, player.vy);
  player.isMoving = hasInput || currentSpeed > 25;
  player.animState = player.isMoving ? "moving" : "idle";

  const targetThrust = hasInput ? 1 : Math.min(0.6, currentSpeed / player.maxSpeed);
  player.thrustPower += (targetThrust - player.thrustPower) * Math.min(1, dt * 10);

  // Emit thruster exhaust particles while accelerating
  if (hasInput && Math.random() < 0.85) {
    const exhaustX = player.x - Math.cos(player.angle) * (player.radius + 3);
    const exhaustY = player.y - Math.sin(player.angle) * (player.radius + 3);
    spawnParticles(exhaustX, exhaustY, 1, {
      angle: player.angle + Math.PI,
      spread: 0.32,
      minSpeed: 60,
      maxSpeed: 150,
      minSize: 1.8,
      maxSize: 4.0,
      minLife: 0.16,
      maxLife: 0.32,
      colors: ["#38bdf8", "#7dd3fc", "#f0abfc", "#fef08a"],
    });
  }
}

function enterWormhole(w) {
  const { player, wormholes } = gameState;
  const isTeleporting =
    player.animState === "teleport-out" || player.animState === "teleport-in";
  if (gameState.gameOver || gameState.levelComplete || isTeleporting || w.cooldown > 0) return;
  if (w.closedTimer > 0) {
    showFeedback(`${w.id} TEMPORARILY CLOSED!`, "#94a3b8");
    playDangerSound();
    return;
  }

  const target = wormholes.find((other) => other.id === w.pairId);
  if (!target) return;

  const state = WORMHOLE_STATES[w.stateIndex];
  const safe = isWormholeSafe(w);
  w.cooldown = 1.1;
  target.cooldown = 1.1;

  if (safe) {
    gameState.streak += 1;
    gameState.successfulJumps += 1;
    const points = 100 * gameState.streak;
    gameState.score += points;
    gameState.warpCells = Math.min(gameState.maxWarpCells, gameState.warpCells + 15);
    gameState.screenFlash = 0.28;
    gameState.screenFlashColor = "#34d399";
    if (gameState.successfulJumps >= gameState.levelGoal) {
      gameState.levelComplete = true;
      playVictorySound();
      showFeedback(`LEVEL ${gameState.level} COMPLETE! PRESS N`, "#34d399");
    } else if (gameState.streak % 3 === 0 && gameState.shields < gameState.maxShields) {
      gameState.shields += 1;
      showFeedback(`SAFE TRAVEL! +${points}  +1 SHIELD`, "#34d399");
    } else {
      showFeedback(`SAFE TRAVEL! +${points}`, "#34d399");
    }
  } else {
    const penaltyPoints = Math.min(gameState.score, 50);
    gameState.score = Math.max(0, gameState.score - penaltyPoints);
    gameState.failedAttempts += 1;
    gameState.shields = Math.max(0, gameState.shields - 1);
    gameState.streak = 0;
    gameState.shakeTimer = 0.38;
    gameState.shakeIntensity = 9;
    gameState.empTimer = 2.0;
    gameState.screenFlash = 0.5;
    gameState.screenFlashColor = "#f43f5e";
    if (gameState.shields <= 0) {
      gameState.gameOver = true;
      gameState.gameOverReason = "SHIELDS DEPLETED";
      showFeedback("SHIELDS DEPLETED — PRESS R", "#f43f5e");
    } else {
      showFeedback(
        state.isWarning
          ? `DANGER! -1 SHIELD  -${penaltyPoints} PTS  EMP SLOW`
          : `UNSAFE! -1 SHIELD  -${penaltyPoints} PTS  EMP SLOW`,
        "#f43f5e"
      );
    }
  }

  player.teleportOrigin = { x: player.x, y: player.y };
  player.teleportTarget = { x: target.x, y: target.y };
  player.animState = "teleport-out";
  player.teleportTimer = player.teleportDurationOut;

  spawnPortal(w.x, w.y, safe ? state.color : "#f43f5e");
  spawnWarpBeam(w.x, w.y, target.x, target.y, safe ? state.color : "#f43f5e");
  if (safe) {
    playSafeTeleportSound();
  } else {
    playDangerSound();
  }
  spawnParticles(w.x, w.y, 18, {
    minSpeed: 50,
    maxSpeed: 180,
    minSize: 2,
    maxSize: 4.5,
    minLife: 0.25,
    maxLife: 0.55,
    colors: safe ? [state.color, state.secondaryColor, "#ffffff"] : ["#f43f5e", "#fb7185", "#ffffff"],
  });
}

function getDifficultyMultiplier() {
  if (gameState.level === 1) return 1.0;
  return Math.min(2.6, 1 + (gameState.level - 1) * 0.2 + gameState.score / 1200 + gameState.streak * 0.06);
}

function isSwitchActive(id) {
  return Boolean(gameState.envSwitches && gameState.envSwitches.some((s) => s.id === id && s.active));
}

function updateWormholes(dt) {
  const { player, wormholes, safeRule } = gameState;
  const tempo = getDifficultyMultiplier() * (isSwitchActive("SYNC") ? 0.5 : 1);

  // Periodically rotate the active safe indicator rule (unless SIGNAL lock is ON)
  if (!isSwitchActive("SIGNAL")) {
    safeRule.timer -= dt * tempo;
  }
  if (safeRule.timer <= 0) {
    const safeCandidates = WORMHOLE_STATES.map((s, idx) => (!s.isWarning ? idx : -1)).filter(
      (idx) => idx >= 0 && idx !== safeRule.stateIndex
    );
    safeRule.stateIndex =
      safeCandidates[Math.floor(Math.random() * safeCandidates.length)];
    safeRule.timer = safeRule.duration;
    const newState = WORMHOLE_STATES[safeRule.stateIndex];
    showFeedback(`NEW SAFE SIGNAL: ${newState.symbol} ${newState.name}`, newState.color);
  }

  const isTeleporting =
    player.animState === "teleport-out" || player.animState === "teleport-in";

  for (const w of wormholes) {
    const state = WORMHOLE_STATES[w.stateIndex];
    const speedBoost = state.isWarning || w.cycleTimer <= 1.8 ? 1.8 : 1;
    w.rotation += w.rotSpeed * speedBoost * dt;

    // Slowly drift portal positions on Level 2+
    if (w.driftAmp && w.homeX !== undefined) {
      w.x = w.homeX + Math.sin(gameState.time * w.driftSpeed + w.pulsePhase) * w.driftAmp;
      w.y = w.homeY + Math.cos(gameState.time * w.driftSpeed * 0.8 + w.pulsePhase) * w.driftAmp * 0.65;
    }

    if (w.closedTimer > 0) {
      w.closedTimer = Math.max(0, w.closedTimer - dt);
    }

    // Cycle indicator state unpredictably, scaling speed with difficulty tempo
    w.cycleTimer -= dt * tempo;
    if (w.cycleTimer <= 0) {
      let nextIndex = w.stateIndex;
      while (nextIndex === w.stateIndex) {
        nextIndex = Math.floor(Math.random() * WORMHOLE_STATES.length);
      }
      w.stateIndex = nextIndex;
      w.channel = (w.channel % 9) + 1;
      w.cycleTimer = Math.max(2.6, w.cycleDuration * randomRange(0.72, 1.15));

      // Occasional temporary portal closure on Level 2+
      if (gameState.level >= 2 && Math.random() < 0.22) {
        w.closedTimer = 2.6;
      }

      const nextState = WORMHOLE_STATES[w.stateIndex];
      spawnParticles(w.x, w.y, 12, {
        minSpeed: 35,
        maxSpeed: 120,
        minSize: 1.8,
        maxSize: 3.8,
        minLife: 0.25,
        maxLife: 0.5,
        colors: [nextState.color, nextState.secondaryColor, "#ffffff"],
      });
    }

    if (w.cooldown > 0) {
      w.cooldown = Math.max(0, w.cooldown - dt);
    }

    if (gameState.gameOver || isTeleporting || w.cooldown > 0) continue;

    const dist = Math.hypot(player.x - w.x, player.y - w.y);
    if (dist < w.radius * 0.72) {
      enterWormhole(w);
    }
  }
}

function checkCollisions() {
  const { player, asteroids, planets } = gameState;
  const isTeleporting =
    player.animState === "teleport-out" || player.animState === "teleport-in";
  if (gameState.gameOver || gameState.levelComplete || isTeleporting) return;

  const offsetX = player.x - GAME_WIDTH / 2;
  const offsetY = player.y - GAME_HEIGHT / 2;

  // Spaceship <-> Planets (environmental obstacles): solid deflection bounce
  for (const p of planets) {
    const px = p.x - offsetX * p.parallax;
    const py = p.y - offsetY * p.parallax;
    const dx = player.x - px;
    const dy = player.y - py;
    const dist = Math.hypot(dx, dy);
    const minDist = player.radius + p.radius * 0.96;

    if (dist < minDist && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      player.x += nx * overlap;
      player.y += ny * overlap;

      const dot = player.vx * nx + player.vy * ny;
      if (dot < 0) {
        player.vx -= 1.6 * dot * nx;
        player.vy -= 1.6 * dot * ny;
        spawnParticles(player.x - nx * player.radius, player.y - ny * player.radius, 6, {
          minSpeed: 40,
          maxSpeed: 120,
          minSize: 1.5,
          maxSize: 3.2,
          minLife: 0.18,
          maxLife: 0.35,
          colors: ["#7dd3fc", p.baseColor, "#ffffff"],
        });
      }
    }
  }

  // Spaceship <-> Asteroids: bounce + shield damage (with invulnerability cooldown)
  for (const ast of asteroids) {
    const dx = player.x - ast.x;
    const dy = player.y - ast.y;
    const dist = Math.hypot(dx, dy);
    const minDist = player.radius + ast.radius * 0.85;

    if (dist < minDist && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;

      // Separate ship and asteroid
      player.x += nx * overlap * 0.65;
      player.y += ny * overlap * 0.65;
      ast.x -= nx * overlap * 0.35;
      ast.y -= ny * overlap * 0.35;

      // Bounce velocities
      const push = 160;
      player.vx = nx * push;
      player.vy = ny * push;
      ast.vx = -nx * 70;
      ast.vy = -ny * 70;

      if (player.hitCooldown <= 0) {
        player.hitCooldown = 1.1;
        gameState.shields = Math.max(0, gameState.shields - 1);
        gameState.streak = 0;
        gameState.shakeTimer = 0.32;
        gameState.shakeIntensity = 8;
        gameState.screenFlash = 0.4;
        gameState.screenFlashColor = "#f43f5e";
        playDangerSound();

        spawnParticles(player.x - nx * player.radius, player.y - ny * player.radius, 14, {
          minSpeed: 60,
          maxSpeed: 190,
          minSize: 2,
          maxSize: 4.2,
          minLife: 0.22,
          maxLife: 0.48,
          colors: ["#f43f5e", "#fbbf24", "#94a3b8", "#ffffff"],
        });

        if (gameState.shields <= 0) {
          gameState.gameOver = true;
          showFeedback("SHIP DESTROYED — PRESS R", "#f43f5e");
        } else {
          showFeedback("ASTEROID IMPACT! -1 SHIELD", "#f43f5e");
        }
      }
    }
  }
}

function toggleEnvSwitch(sw) {
  const { safeRule } = gameState;
  if (gameState.switchCharges <= 0) {
    sw.cooldown = 0.6;
    showFeedback("NO SWITCH CHARGES LEFT!", "#f43f5e");
    playDangerSound();
    return;
  }
  gameState.switchCharges -= 1;
  sw.active = !sw.active;
  sw.cooldown = sw.maxCooldown;
  playWarpDashSound();

  if (sw.id === "SIGNAL") {
    showFeedback(
      sw.active ? "SIGNAL LOCK: ON (TIMER FROZEN)" : "SIGNAL LOCK: OFF (AUTO SHIFT)",
      sw.active ? "#fbbf24" : "#94a3b8"
    );
  } else if (sw.id === "GATE") {
    gameState.barrierOpen = sw.active;
    showFeedback(
      sw.active ? "GATE: ON (PATHWAY OPEN)" : "GATE: OFF (PATHWAY SEALED)",
      sw.active ? "#38bdf8" : "#f43f5e"
    );
  } else if (sw.id === "SYNC") {
    showFeedback(
      sw.active ? "SYNC: ON (SLOW PORTAL SHIFTS)" : "SYNC: OFF (NORMAL SPEED)",
      sw.active ? "#a855f7" : "#94a3b8"
    );
    if (sw.active) {
      const safeState = WORMHOLE_STATES[safeRule.stateIndex];
      spawnParticles(sw.x, sw.y, 16, {
        minSpeed: 50,
        maxSpeed: 150,
        minSize: 2,
        maxSize: 4,
        minLife: 0.25,
        maxLife: 0.5,
        colors: ["#a855f7", safeState.color, "#ffffff"],
      });
      return;
    }
  }

  spawnParticles(sw.x, sw.y, 12, {
    minSpeed: 40,
    maxSpeed: 130,
    minSize: 1.8,
    maxSize: 3.6,
    minLife: 0.2,
    maxLife: 0.42,
    colors: [sw.color, "#ffffff"],
  });
}

function updateEnvSwitches(dt) {
  const { player, envSwitches } = gameState;
  if (!envSwitches || gameState.gameOver || gameState.levelComplete) return;

  for (const sw of envSwitches) {
    if (sw.cooldown > 0) {
      sw.cooldown = Math.max(0, sw.cooldown - dt);
      continue;
    }

    const dist = Math.hypot(player.x - sw.x, player.y - sw.y);
    if (dist < player.radius + sw.radius) {
      toggleEnvSwitch(sw);
    }
  }
}

function updateHazards(dt) {
  const { player, hazards } = gameState;
  if (!hazards) return;
  for (const h of hazards) {
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    if (h.x < h.radius + 40 || h.x > GAME_WIDTH - h.radius - 40) h.vx *= -1;
    if (h.y < h.radius + 60 || h.y > GAME_HEIGHT - h.radius - 40) h.vy *= -1;

    if (gameState.gameOver || gameState.levelComplete || player.hitCooldown > 0) continue;
    const isTeleporting =
      player.animState === "teleport-out" || player.animState === "teleport-in";
    if (isTeleporting) continue;

    if (Math.hypot(player.x - h.x, player.y - h.y) < player.radius + h.radius * 0.78) {
      player.hitCooldown = 1.1;
      gameState.shields = Math.max(0, gameState.shields - 1);
      gameState.streak = 0;
      gameState.shakeTimer = 0.3;
      gameState.shakeIntensity = 7;
      gameState.screenFlash = 0.4;
      gameState.screenFlashColor = "#f97316";
      playDangerSound();
      if (gameState.shields <= 0) {
        gameState.gameOver = true;
        gameState.gameOverReason = "HAZARD DAMAGE";
        showFeedback("HAZARD DESTRUCTION — PRESS R", "#f43f5e");
      } else {
        showFeedback("RADIATION HAZARD! -1 SHIELD", "#f97316");
      }
    }
  }
}

function update(dt) {
  gameState.time += dt;
  const { stars, galaxies, asteroids, particles, portals } = gameState;

  if (gameState.feedbackTimer > 0) {
    gameState.feedbackTimer = Math.max(0, gameState.feedbackTimer - dt);
  }
  if (gameState.screenFlash > 0) {
    gameState.screenFlash = Math.max(0, gameState.screenFlash - dt);
  }
  if (gameState.shakeTimer > 0) {
    gameState.shakeTimer = Math.max(0, gameState.shakeTimer - dt);
  }
  if (gameState.empTimer > 0) {
    gameState.empTimer = Math.max(0, gameState.empTimer - dt);
  }

  if (!gameState.gameOver && !gameState.levelComplete) {
    gameState.timeRemaining = Math.max(0, gameState.timeRemaining - dt);
    if (gameState.timeRemaining <= 0) {
      gameState.gameOver = true;
      gameState.gameOverReason = "TIME EXPIRED";
      playDangerSound();
      showFeedback("TIME EXPIRED — PRESS R", "#fbbf24");
    } else if (gameState.warpCells <= 0) {
      gameState.gameOver = true;
      gameState.gameOverReason = "ENERGY DEPLETED";
      playDangerSound();
      showFeedback("ENERGY DEPLETED — PRESS R", "#f43f5e");
    }
    updatePlayer(dt);
  }
  updateWormholes(dt);
  updateEnvSwitches(dt);
  updateHazards(dt);
  checkCollisions();

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life += dt;
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
    }
  }

  // Update teleport portals
  for (let i = portals.length - 1; i >= 0; i--) {
    const portal = portals[i];
    portal.life += dt;
    portal.rotation += 7 * dt;
    const progress = portal.life / portal.maxLife;
    portal.radius = portal.maxRadius * Math.sin(progress * Math.PI);
    if (portal.life >= portal.maxLife) {
      portals.splice(i, 1);
    }
  }

  // Update warp energy beams
  for (let i = gameState.warpBeams.length - 1; i >= 0; i--) {
    const beam = gameState.warpBeams[i];
    beam.life += dt;
    if (beam.life >= beam.maxLife) {
      gameState.warpBeams.splice(i, 1);
    }
  }

  // Drift stars gently downward-left
  for (const star of stars) {
    star.x -= star.speed * 0.35 * dt;
    star.y += star.speed * 0.12 * dt;
    if (star.x < 0) star.x += GAME_WIDTH;
    if (star.y > GAME_HEIGHT) star.y -= GAME_HEIGHT;
  }

  // Rotate distant galaxies slowly
  for (const galaxy of galaxies) {
    galaxy.rotation += galaxy.rotSpeed * dt;
  }

  // Move and spin asteroids, wrapping around screen edges
  for (const ast of asteroids) {
    ast.x += ast.vx * dt;
    ast.y += ast.vy * dt;
    ast.rotation += ast.rotSpeed * dt;

    const pad = ast.radius + 10;
    if (ast.x < -pad) ast.x = GAME_WIDTH + pad;
    if (ast.x > GAME_WIDTH + pad) ast.x = -pad;
    if (ast.y < -pad) ast.y = GAME_HEIGHT + pad;
    if (ast.y > GAME_HEIGHT + pad) ast.y = -pad;
  }

  // Spawn and update shooting stars
  gameState.shootingStarTimer -= dt;
  if (gameState.shootingStarTimer <= 0) {
    gameState.shootingStars.push(createShootingStar());
    gameState.shootingStarTimer = randomRange(2.5, 6.0);
  }

  for (let i = gameState.shootingStars.length - 1; i >= 0; i--) {
    const s = gameState.shootingStars[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life += dt;
    if (s.life >= s.maxLife) {
      gameState.shootingStars.splice(i, 1);
    }
  }
}

// ============================================================================
// Rendering Functions
// ============================================================================
function renderBackground(time) {
  const bg = ctx.createRadialGradient(
    GAME_WIDTH * 0.5,
    GAME_HEIGHT * 0.45,
    60,
    GAME_WIDTH * 0.5,
    GAME_HEIGHT * 0.5,
    GAME_WIDTH * 0.78
  );
  bg.addColorStop(0, "#131936");
  bg.addColorStop(0.55, "#090c1d");
  bg.addColorStop(1, "#04050c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  for (const n of gameState.nebulae) {
    const nx = n.x + Math.sin(time * 0.18 + n.phase) * n.driftX * 6;
    const ny = n.y + Math.cos(time * 0.14 + n.phase) * n.driftY * 6;
    const pulse = 1 + Math.sin(time * 0.4 + n.phase) * 0.08;
    const r = n.r * pulse;

    const grad = ctx.createRadialGradient(nx, ny, 0, nx, ny, r);
    grad.addColorStop(0, `hsla(${n.hue}, 80%, 60%, ${n.alpha})`);
    grad.addColorStop(0.45, `hsla(${n.hue + 18}, 70%, 42%, ${n.alpha * 0.45})`);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(nx, ny, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderGalaxies() {
  for (const g of gameState.galaxies) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.scale(1, g.tilt);
    ctx.rotate(g.rotation);

    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, g.radius * 1.6);
    halo.addColorStop(0, g.armColor);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, g.radius * 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = g.armColor;
    ctx.lineWidth = 3;
    for (let arm = 0; arm < 2; arm++) {
      ctx.beginPath();
      const baseAngle = arm * Math.PI;
      for (let t = 0; t < 28; t++) {
        const angle = baseAngle + t * 0.22;
        const dist = (t / 28) * g.radius * 1.25;
        const x = Math.cos(angle) * dist;
        const y = Math.sin(angle) * dist;
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, g.radius * 0.45);
    core.addColorStop(0, g.coreColor);
    core.addColorStop(0.5, g.armColor);
    core.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, g.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function renderStars(time, offsetX, offsetY) {
  for (const star of gameState.stars) {
    const twinkle = 0.72 + 0.28 * Math.sin(time * star.twinkleSpeed + star.twinklePhase);
    const sx = (star.x - offsetX * star.parallax + GAME_WIDTH) % GAME_WIDTH;
    const sy = (star.y - offsetY * star.parallax + GAME_HEIGHT) % GAME_HEIGHT;

    ctx.globalAlpha = star.baseAlpha * twinkle;
    ctx.fillStyle = star.color;
    ctx.beginPath();
    ctx.arc(sx, sy, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function renderShootingStars() {
  for (const s of gameState.shootingStars) {
    const progress = s.life / s.maxLife;
    const alpha = Math.sin(progress * Math.PI);
    const speed = Math.hypot(s.vx, s.vy);
    const tx = s.x - (s.vx / speed) * s.length;
    const ty = s.y - (s.vy / speed) * s.length;

    const grad = ctx.createLinearGradient(s.x, s.y, tx, ty);
    grad.addColorStop(0, `rgba(224, 242, 254, ${alpha})`);
    grad.addColorStop(1, "rgba(224, 242, 254, 0)");

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }
}

function renderPlanets(time, offsetX, offsetY) {
  for (const p of gameState.planets) {
    const px = p.x - offsetX * p.parallax;
    const py = p.y - offsetY * p.parallax + Math.sin(time * 0.6 + p.bobPhase) * 3;

    ctx.save();
    ctx.translate(px, py);

    const glow = ctx.createRadialGradient(0, 0, p.radius * 0.85, 0, 0, p.radius * 1.45);
    glow.addColorStop(0, p.glowColor);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    if (p.hasRings) {
      ctx.save();
      ctx.rotate(p.ringTilt);
      ctx.strokeStyle = p.ringColor;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.65, p.radius * 0.36, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.clip();

    const bodyGrad = ctx.createRadialGradient(
      -p.radius * 0.35,
      -p.radius * 0.35,
      p.radius * 0.15,
      0,
      0,
      p.radius * 1.05
    );
    bodyGrad.addColorStop(0, p.baseColor);
    bodyGrad.addColorStop(1, p.darkColor);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(-p.radius, -p.radius, p.radius * 2, p.radius * 2);

    if (p.bands) {
      p.bands.forEach((bandColor, idx) => {
        ctx.fillStyle = bandColor;
        const y = -p.radius * 0.55 + idx * p.radius * 0.48;
        ctx.fillRect(-p.radius, y, p.radius * 2, p.radius * 0.22);
      });
    }

    if (p.craters) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      for (const c of p.craters) {
        ctx.beginPath();
        ctx.arc(c.ox, c.oy, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    if (p.hasRings) {
      ctx.save();
      ctx.rotate(p.ringTilt);
      ctx.strokeStyle = p.ringColor;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.65, p.radius * 0.36, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}

function renderAsteroids() {
  for (const ast of gameState.asteroids) {
    ctx.save();
    ctx.translate(ast.x, ast.y);
    ctx.rotate(ast.rotation);

    ctx.beginPath();
    ast.vertices.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();

    const grad = ctx.createRadialGradient(
      -ast.radius * 0.25,
      -ast.radius * 0.25,
      ast.radius * 0.1,
      0,
      0,
      ast.radius * 1.1
    );
    grad.addColorStop(0, `rgb(${ast.shade + 38}, ${ast.shade + 34}, ${ast.shade + 42})`);
    grad.addColorStop(1, `rgb(${ast.shade - 38}, ${ast.shade - 40}, ${ast.shade - 30})`);

    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = "rgba(226, 232, 240, 0.18)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.beginPath();
    ctx.arc(ast.craterOffset.x, ast.craterOffset.y, ast.craterOffset.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function renderWormholes(time) {
  for (let idx = 0; idx < gameState.wormholes.length; idx++) {
    const w = gameState.wormholes[idx];
    const isSelected = idx === gameState.selectedWormholeIndex;
    const state = WORMHOLE_STATES[w.stateIndex];
    const isAboutToChange = w.cycleTimer <= 1.8;
    const warningActive = state.isWarning || isAboutToChange;
    const flash = warningActive ? 0.55 + 0.45 * Math.sin(time * 16) : 1;

    const pulse = 1 + Math.sin(time * (warningActive ? 6.5 : 3.2) + w.pulsePhase) * (warningActive ? 0.12 : 0.08);
    const r = w.radius * pulse;

    ctx.save();
    ctx.translate(w.x, w.y);

    // Selection reticle around the currently targeted wormhole
    if (isSelected) {
      const box = r * 1.48 + Math.sin(time * 6) * 2.5;
      const corner = 12;
      ctx.save();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(-box, -box + corner);
      ctx.lineTo(-box, -box);
      ctx.lineTo(-box + corner, -box);
      // Top-right
      ctx.moveTo(box - corner, -box);
      ctx.lineTo(box, -box);
      ctx.lineTo(box, -box + corner);
      // Bottom-right
      ctx.moveTo(box, box - corner);
      ctx.lineTo(box, box);
      ctx.lineTo(box - corner, box);
      // Bottom-left
      ctx.moveTo(-box + corner, box);
      ctx.lineTo(-box, box);
      ctx.lineTo(-box, box - corner);
      ctx.stroke();
      ctx.restore();
    }

    // Expanding warning pulse ring when warning or shifting soon
    if (warningActive) {
      const wave = (time * 1.4 + w.pulsePhase) % 1;
      ctx.save();
      ctx.strokeStyle = state.isWarning ? "#f43f5e" : "#fbbf24";
      ctx.globalAlpha = (1 - wave) * 0.75;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * (1.25 + wave * 0.9), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Outer glowing aura
    const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.1);
    aura.addColorStop(0, `rgba(${state.glowRgba}, ${0.45 * flash})`);
    aura.addColorStop(0.55, `rgba(${state.glowRgba}, ${0.16 * flash})`);
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Outer counter-rotating dashed energy ring
    ctx.save();
    ctx.rotate(-w.rotation * 0.75);
    ctx.strokeStyle = state.secondaryColor;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 8]);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Main glowing circular portal rim
    ctx.strokeStyle = state.color;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = state.color;
    ctx.shadowBlur = warningActive ? 22 : 16;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Deep vortex core
    const core = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 0.96);
    core.addColorStop(0, "#020617");
    core.addColorStop(0.58, state.coreColor);
    core.addColorStop(1, state.color);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
    ctx.fill();

    // Swirling inner energy arcs
    ctx.save();
    ctx.rotate(w.rotation);
    ctx.strokeStyle = state.color;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const start = (i * Math.PI * 2) / 3;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, start, start + Math.PI * 0.45);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, start + 0.4, start + 0.4 + Math.PI * 0.35);
      ctx.stroke();
      ctx.strokeStyle = state.color;
    }
    ctx.restore();

    // Orbiting energy nodes
    const nodeCount = 4;
    for (let i = 0; i < nodeCount; i++) {
      const angle = w.rotation * 1.3 + (i * Math.PI * 2) / nodeCount;
      const nx = Math.cos(angle) * r * 1.12;
      const ny = Math.sin(angle) * r * 1.12;
      ctx.fillStyle = i % 2 === 0 ? state.color : "#ffffff";
      ctx.beginPath();
      ctx.arc(nx, ny, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center changing symbol
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.92;
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(state.symbol, 0, 0);

    // Warning signal badge above portal
    if (warningActive) {
      ctx.globalAlpha = flash;
      ctx.fillStyle = state.isWarning ? "#f43f5e" : "#fbbf24";
      ctx.font = "bold 11px monospace";
      ctx.fillText(
        state.isWarning ? "⚠ WARNING" : `⚠ SHIFT ${Math.ceil(w.cycleTimer)}s`,
        0,
        -r - 20
      );
    }

  // Bottom indicator badge: key shortcut, ID, channel number, and countdown
    const safe = isWormholeSafe(w);
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = state.color;
    ctx.font = "bold 11px monospace";
    const countdown = Math.ceil(w.cycleTimer);
    ctx.fillText(`[${idx + 1}] ${w.id} #${w.channel} (${countdown}s)`, 0, r + 22);

    ctx.fillStyle = w.closedTimer > 0 ? "#64748b" : safe ? "#34d399" : state.isWarning ? "#f43f5e" : "#94a3b8";
    ctx.font = "bold 10px monospace";
    ctx.fillText(
      w.closedTimer > 0
        ? `CLOSED ${w.closedTimer.toFixed(1)}s`
        : safe
          ? "● SAFE"
          : state.isWarning
            ? "✕ DANGER"
            : "○ UNSAFE",
      0,
      r + 35
    );

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}

function renderWarpBeams() {
  for (const beam of gameState.warpBeams) {
    const alpha = Math.max(0, 1 - beam.life / beam.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;

    // Outer glow line
    ctx.strokeStyle = beam.color;
    ctx.lineWidth = 10 * alpha + 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();

    // Inner bright core
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3 * alpha + 0.5;
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();

    ctx.restore();
  }
}

function renderPortals() {
  for (const portal of gameState.portals) {
    if (portal.radius <= 0.5) continue;
    const alpha = Math.max(0, 1 - portal.life / portal.maxLife);

    ctx.save();
    ctx.translate(portal.x, portal.y);
    ctx.rotate(portal.rotation);

    const glow = ctx.createRadialGradient(0, 0, portal.radius * 0.2, 0, 0, portal.radius * 1.3);
    glow.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.5})`);
    glow.addColorStop(0.5, `rgba(192, 132, 252, ${alpha * 0.4})`);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, portal.radius * 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = portal.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, portal.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function renderParticles() {
  for (const p of gameState.particles) {
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function renderPlayer(time) {
  const { player } = gameState;

  let scaleX = 1;
  let scaleY = 1 - Math.abs(player.bankAmount) * 0.14;
  let alpha = 1;
  let bobY = 0;

  if (player.animState === "idle") {
    bobY = Math.sin(time * 3.2) * 3.2;
  } else if (player.animState === "teleport-out") {
    const progress = 1 - player.teleportTimer / player.teleportDurationOut;
    scaleX = 1 + progress * 0.65;
    scaleY = Math.max(0.05, 1 - progress * 0.95);
    alpha = Math.max(0, 1 - progress);
  } else if (player.animState === "teleport-in") {
    const progress = 1 - player.teleportTimer / player.teleportDurationIn;
    scaleX = 1.65 - progress * 0.65;
    scaleY = 0.08 + progress * 0.92;
    alpha = progress;
  }

  // Invulnerability blink after asteroid collision
  if (player.hitCooldown > 0 && Math.floor(time * 16) % 2 === 0) {
    alpha *= 0.4;
  }

  ctx.save();
  ctx.translate(player.x, player.y + bobY);
  ctx.rotate(player.angle);
  ctx.scale(scaleX, scaleY);
  ctx.globalAlpha = alpha;

  // Engine glow (idle pulse vs bright movement flame)
  const flicker = 0.85 + Math.sin(time * 42) * 0.18;
  const idleGlow = 0.45 + 0.15 * Math.sin(time * 5);
  const flameLength = (10 + player.thrustPower * 20) * flicker;

  // Soft engine halo
  const halo = ctx.createRadialGradient(-16, 0, 2, -16, 0, 18 + player.thrustPower * 10);
  halo.addColorStop(0, `rgba(56, 189, 248, ${0.45 + player.thrustPower * 0.35})`);
  halo.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(-16, 0, 18 + player.thrustPower * 10, 0, Math.PI * 2);
  ctx.fill();

  // Thruster flame cone
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(-14 - flameLength, 0);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  const flameGrad = ctx.createLinearGradient(-14, 0, -14 - flameLength, 0);
  flameGrad.addColorStop(0, "#ffffff");
  flameGrad.addColorStop(0.4, player.isMoving ? "#38bdf8" : `rgba(56, 189, 248, ${idleGlow})`);
  flameGrad.addColorStop(1, "rgba(244, 114, 182, 0)");
  ctx.fillStyle = flameGrad;
  ctx.fill();

  // Wings
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.lineTo(-16, -20);
  ctx.lineTo(-14, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-4, 8);
  ctx.lineTo(-16, 20);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main fuselage
  const hullGrad = ctx.createLinearGradient(20, -10, -14, 10);
  hullGrad.addColorStop(0, "#e0f2fe");
  hullGrad.addColorStop(0.55, "#64748b");
  hullGrad.addColorStop(1, "#334155");

  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = "#bae6fd";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.quadraticCurveTo(6, -12, -14, -9);
  ctx.lineTo(-11, 0);
  ctx.lineTo(-14, 9);
  ctx.quadraticCurveTo(6, 12, 22, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit canopy with shimmer
  const shimmer = 0.75 + 0.25 * Math.sin(time * 3.5);
  const canopyGrad = ctx.createRadialGradient(5, -2, 1, 3, 0, 8);
  canopyGrad.addColorStop(0, `rgba(224, 242, 254, ${shimmer})`);
  canopyGrad.addColorStop(0.5, "#38bdf8");
  canopyGrad.addColorStop(1, "#0369a1");

  ctx.fillStyle = canopyGrad;
  ctx.beginPath();
  ctx.ellipse(4, 0, 7.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Teleport flash overlay
  if (player.animState === "teleport-out" || player.animState === "teleport-in") {
    ctx.strokeStyle = "#f0abfc";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
  ctx.globalAlpha = 1;
}

function renderHUD() {
  const {
    player,
    safeRule,
    score,
    streak,
    successfulJumps,
    failedAttempts,
    timeRemaining,
    shields,
    maxShields,
    warpCells,
    wormholes,
    selectedWormholeIndex,
    feedbackText,
    feedbackColor,
    feedbackTimer,
    screenFlash,
    screenFlashColor,
    gameOver,
    gameOverReason,
  } = gameState;

  const ready = player.teleportCooldown <= 0;
  const pct = 1 - player.teleportCooldown / player.teleportMaxCooldown;
  const safeState = WORMHOLE_STATES[safeRule.stateIndex];
  const selectedW = wormholes[selectedWormholeIndex];
  const selectedState = selectedW ? WORMHOLE_STATES[selectedW.stateIndex] : null;
  const selectedSafe = selectedW ? isWormholeSafe(selectedW) : false;

  // Screen flash on safe/unsafe jump
  if (screenFlash > 0) {
    ctx.save();
    ctx.fillStyle = screenFlashColor;
    ctx.globalAlpha = screenFlash * 0.28;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.restore();
  }

  // Top-left compact stats panel
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(10, 10, 260, 74);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.4)";
  ctx.lineWidth = 1;
  ctx.strokeRect(10, 10, 260, 74);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 12px monospace";
  const mins = Math.floor(timeRemaining / 60);
  const secs = Math.floor(timeRemaining % 60).toString().padStart(2, "0");
  ctx.fillText(`SCORE: ${score}  (x${Math.max(1, streak)})`, 18, 28);

  ctx.fillStyle = timeRemaining <= 15 ? "#f43f5e" : "#7dd3fc";
  ctx.fillText(`TIME: ${mins}:${secs}`, 18, 45);

  ctx.fillStyle = "#34d399";
  ctx.fillText(`OK: ${successfulJumps}`, 120, 45);
  ctx.fillStyle = "#f43f5e";
  ctx.fillText(`FAIL: ${failedAttempts}`, 182, 45);

  // Selected wormhole readout
  if (selectedW && selectedState) {
    ctx.fillStyle = selectedSafe ? "#34d399" : selectedState.isWarning ? "#f43f5e" : "#cbd5e1";
    ctx.font = "11px monospace";
    ctx.fillText(
      `SEL: ${selectedW.id} ${selectedState.symbol} ${selectedSafe ? "SAFE" : selectedState.isWarning ? "DANGER" : "UNSAFE"}`,
      18,
      62
    );
  }

  // Resources: Shields, Warp Energy & Switch Charges
  ctx.fillStyle = "#fb7185";
  ctx.font = "11px monospace";
  ctx.fillText(`SHLD:${"♥".repeat(shields)}${"♡".repeat(maxShields - shields)}`, 18, 77);
  ctx.fillStyle = warpCells >= 20 ? "#38bdf8" : "#f43f5e";
  ctx.fillText(`WARP:${Math.round(warpCells)}%`, 104, 77);
  if (gameState.maxSwitchCharges > 0) {
    ctx.fillStyle = gameState.switchCharges > 0 ? "#fbbf24" : "#f43f5e";
    ctx.fillText(`CHG:${gameState.switchCharges}/${gameState.maxSwitchCharges}`, 182, 77);
  }

  // Bottom-left compact warp cooldown bar
  ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
  ctx.fillRect(10, GAME_HEIGHT - 22, 130, 8);
  ctx.fillStyle = ready ? "#38bdf8" : "#c084fc";
  ctx.fillRect(10, GAME_HEIGHT - 22, 130 * pct, 8);
  ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
  ctx.lineWidth = 1;
  ctx.strokeRect(10, GAME_HEIGHT - 22, 130, 8);

  ctx.fillStyle = ready ? "#7dd3fc" : "#d8b4fe";
  ctx.font = "10px monospace";
  ctx.fillText(
    `${ready ? "WARP READY" : "RECHARGING"}  ·  [M] MUSIC: ${musicMuted ? "OFF" : "ON"}`,
    148,
    GAME_HEIGHT - 14
  );

  // Top-right active SAFE SIGNAL indicator panel
  const boxW = 225;
  const boxH = 54;
  const boxX = GAME_WIDTH - boxW - 10;
  const boxY = 10;
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = safeState.color;
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.textAlign = "center";
  ctx.fillStyle = safeState.color;
  ctx.font = "bold 13px monospace";
  ctx.fillText(`SAFE: ${safeState.symbol} ${safeState.name}`, boxX + boxW / 2, boxY + 19);
  ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
  ctx.font = "10px monospace";
  ctx.fillText(
    `Next: ${Math.ceil(safeRule.timer)}s  Tempo: ${getDifficultyMultiplier().toFixed(1)}x`,
    boxX + boxW / 2,
    boxY + 34
  );
  const stageMode =
    gameState.level === 1 ? "TRAINING" : gameState.level === 2 ? "SWITCH TRIAL" : "OVERDRIVE";
  ctx.fillStyle = gameState.level >= 3 ? "#f43f5e" : "#7dd3fc";
  ctx.fillText(
    `LVL ${gameState.level} · ${stageMode} (${successfulJumps}/${gameState.levelGoal})`,
    boxX + boxW / 2,
    boxY + 47
  );

  // Transient feedback banner
  if (feedbackTimer > 0 && !gameOver) {
    ctx.globalAlpha = Math.min(1, feedbackTimer);
    ctx.fillStyle = feedbackColor;
    ctx.font = "bold 15px monospace";
    ctx.fillText(feedbackText, GAME_WIDTH / 2, 38);
    ctx.globalAlpha = 1;
  }

  // Level 1 guided indicator instructions panel (bottom-right)
  if (gameState.level === 1 && !gameOver && !gameState.levelComplete) {
    const gx = GAME_WIDTH - 245;
    const gy = GAME_HEIGHT - 96;
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.fillRect(gx, gy, 235, 86);
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(gx, gy, 235, 86);

    ctx.fillStyle = "#34d399";
    ctx.font = "bold 11px monospace";
    ctx.fillText(`LEVEL 1: TRAINING (${successfulJumps}/${gameState.levelGoal})`, gx + 10, gy + 18);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "10px monospace";
    ctx.fillText("1. Match top-right SAFE symbol", gx + 10, gy + 36);
    ctx.fillText("2. Avoid ⚠ WARN red portals", gx + 10, gy + 51);
    ctx.fillText("3. Fly in, Click, or press 1-2", gx + 10, gy + 66);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillText("Goal: Make 3 safe jumps", gx + 10, gy + 80);
  }

  // Level complete overlay
  if (gameState.levelComplete) {
    ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.textAlign = "center";
    ctx.fillStyle = "#34d399";
    ctx.font = "bold 34px monospace";
    ctx.fillText(`LEVEL ${gameState.level} COMPLETE!`, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 26);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "17px monospace";
    ctx.fillText(
      `Score: ${score}  |  ${gameState.levelGoal} Safe Jumps Completed`,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 12
    );
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "14px monospace";
    ctx.fillText(
      `Press N for Level ${gameState.level + 1}  or  R to replay`,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 48
    );
  }

  // Game Over overlay
  if (gameOver) {
    ctx.fillStyle = "rgba(2, 6, 23, 0.74)";
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.fillStyle = gameOverReason === "TIME EXPIRED" ? "#fbbf24" : "#f43f5e";
    ctx.font = "bold 36px monospace";
    ctx.fillText(gameOverReason || "GAME OVER", GAME_WIDTH / 2, GAME_HEIGHT / 2 - 28);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "18px monospace";
    ctx.fillText(
      `Final Score: ${score}  |  OK: ${successfulJumps}  FAIL: ${failedAttempts}`,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 12
    );
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "14px monospace";
    ctx.fillText("Press R to restart", GAME_WIDTH / 2, GAME_HEIGHT / 2 + 50);
  }

  ctx.textAlign = "left";
}

function renderEnvSwitches(time) {
  if (!gameState.envSwitches) return;

  // Draw optional pathway barrier controlled by GATE switch (Level 2+)
  if (gameState.level >= 2 && !gameState.barrierOpen) {
    ctx.save();
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.globalAlpha = 0.65 + 0.2 * Math.sin(time * 8);
    ctx.beginPath();
    ctx.moveTo(GAME_WIDTH / 2, 160);
    ctx.lineTo(GAME_WIDTH / 2, 440);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  for (const sw of gameState.envSwitches) {
    const active = Boolean(sw.active);
    const pulse = 1 + Math.sin(time * 5 + sw.pulsePhase) * (active ? 0.12 : 0.04);
    const r = sw.radius * pulse;
    const color = sw.color || "#fbbf24";
    const glowRgba = sw.glowRgba || "251, 191, 36";

    ctx.save();
    ctx.translate(sw.x, sw.y);
    ctx.globalAlpha = active ? 0.96 : 0.5;

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.2);
    glow.addColorStop(0, active ? `rgba(${glowRgba}, 0.55)` : "rgba(148, 163, 184, 0.2)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(time * (active ? 1.8 : 0.3));
    ctx.strokeStyle = active ? color : "#64748b";
    ctx.lineWidth = 2;
    ctx.strokeRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
    ctx.fillStyle = active ? "#ffffff" : "#475569";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(-time * (active ? 1.8 : 0.3));
    ctx.fillStyle = active ? color : "#94a3b8";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`${sw.label}: ${active ? "ON" : "OFF"}`, 0, r + 15);
    ctx.textAlign = "left";

    ctx.restore();
  }
}

function renderHazards(time) {
  if (!gameState.hazards) return;
  for (const h of gameState.hazards) {
    const pulse = 1 + Math.sin(time * 4.5 + h.pulsePhase) * 0.1;
    const r = h.radius * pulse;
    ctx.save();
    ctx.translate(h.x, h.y);
    const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
    grad.addColorStop(0, "rgba(249, 115, 22, 0.5)");
    grad.addColorStop(0.65, "rgba(244, 63, 94, 0.25)");
    grad.addColorStop(1, "rgba(244, 63, 94, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(249, 115, 22, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#fdba74";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText("☢ HAZARD", 0, 4);
    ctx.textAlign = "left";
    ctx.restore();
  }
}

function render() {
  const { time, player, shakeTimer, shakeIntensity } = gameState;
  const offsetX = player.x - GAME_WIDTH / 2;
  const offsetY = player.y - GAME_HEIGHT / 2;

  ctx.save();
  if (shakeTimer > 0) {
    const mag = shakeIntensity * (shakeTimer / 0.38);
    ctx.translate(randomRange(-mag, mag), randomRange(-mag, mag));
  }

  renderBackground(time);
  renderGalaxies();
  renderStars(time, offsetX, offsetY);
  renderShootingStars();
  renderPlanets(time, offsetX, offsetY);
  renderWormholes(time);
  renderEnvSwitches(time);
  renderHazards(time);
  renderWarpBeams();
  renderAsteroids();
  renderPortals();
  renderParticles();
  renderPlayer(time);
  ctx.restore();

  renderHUD();
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
  lastTimestamp = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

// Start the game once the script loads
init();
