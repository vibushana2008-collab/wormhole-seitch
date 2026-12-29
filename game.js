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
]);

function setupInput() {
  window.addEventListener("keydown", (event) => {
    if (PREVENT_DEFAULT_KEYS.has(event.code)) {
      event.preventDefault();
    }
    keys[event.code] = true;

    if (event.code === "KeyR") {
      resetGame();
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

function resetGame() {
  gameState = {
    time: 0,
    player: {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2,
      radius: 16,
      speed: 260,
      color: "#38bdf8",
    },
    actionActive: false,
    nebulae: createNebulae(),
    galaxies: createGalaxies(),
    stars: createStars(),
    planets: createPlanets(),
    asteroids: createAsteroids(11),
    shootingStars: [],
    shootingStarTimer: randomRange(1.5, 4.0),
  };
}

function init() {
  resetGame();
  setupInput();
  lastTimestamp = performance.now();
  requestAnimationFrame(gameLoop);
}

// ============================================================================
// Update Logic
// ============================================================================
function update(dt) {
  gameState.time += dt;
  const { player, stars, galaxies, asteroids } = gameState;

  let dx = 0;
  let dy = 0;

  if (keys["ArrowLeft"] || keys["KeyA"]) dx -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) dx += 1;
  if (keys["ArrowUp"] || keys["KeyW"]) dy -= 1;
  if (keys["ArrowDown"] || keys["KeyS"]) dy += 1;

  if (dx !== 0 && dy !== 0) {
    const inv = 1 / Math.SQRT2;
    dx *= inv;
    dy *= inv;
  }

  player.x += dx * player.speed * dt;
  player.y += dy * player.speed * dt;

  player.x = Math.max(player.radius, Math.min(GAME_WIDTH - player.radius, player.x));
  player.y = Math.max(player.radius, Math.min(GAME_HEIGHT - player.radius, player.y));

  gameState.actionActive = Boolean(keys["Space"]);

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

  // Animated cosmic nebula clouds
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

    // Outer halo
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, g.radius * 1.6);
    halo.addColorStop(0, g.armColor);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, g.radius * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Spiral arms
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

    // Bright galactic core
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

    // Atmosphere glow
    const glow = ctx.createRadialGradient(0, 0, p.radius * 0.85, 0, 0, p.radius * 1.45);
    glow.addColorStop(0, p.glowColor);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Back half of ring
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

    // Planet body clipped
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

    // Gas giant bands
    if (p.bands) {
      p.bands.forEach((bandColor, idx) => {
        ctx.fillStyle = bandColor;
        const y = -p.radius * 0.55 + idx * p.radius * 0.48;
        ctx.fillRect(-p.radius, y, p.radius * 2, p.radius * 0.22);
      });
    }

    // Craters
    if (p.craters) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      for (const c of p.craters) {
        ctx.beginPath();
        ctx.arc(c.ox, c.oy, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // Front half of ring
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

    // Subtle surface crater
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.beginPath();
    ctx.arc(ast.craterOffset.x, ast.craterOffset.y, ast.craterOffset.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function renderPlayer() {
  const { player, actionActive } = gameState;

  // Soft player aura
  const aura = ctx.createRadialGradient(player.x, player.y, 4, player.x, player.y, player.radius * 2.2);
  aura.addColorStop(0, actionActive ? "rgba(244, 114, 182, 0.45)" : "rgba(56, 189, 248, 0.4)");
  aura.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fillStyle = actionActive ? "#f472b6" : player.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#e0f2fe";
  ctx.stroke();
}

function render() {
  const { time, player, actionActive } = gameState;
  const offsetX = player.x - GAME_WIDTH / 2;
  const offsetY = player.y - GAME_HEIGHT / 2;

  renderBackground(time);
  renderGalaxies();
  renderStars(time, offsetX, offsetY);
  renderShootingStars();
  renderPlanets(time, offsetX, offsetY);
  renderAsteroids();
  renderPlayer();

  // HUD text
  ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
  ctx.font = "13px monospace";
  ctx.fillText(
    `Pos: (${Math.round(player.x)}, ${Math.round(player.y)})  Action: ${actionActive ? "ON" : "OFF"}`,
    12,
    24
  );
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
