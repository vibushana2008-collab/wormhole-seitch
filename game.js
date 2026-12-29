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
    // Clear pressed keys when the window loses focus
    for (const code of Object.keys(keys)) {
      keys[code] = false;
    }
  });
}

// ============================================================================
// Game State & Initialization
// ============================================================================
let gameState = {};
let lastTimestamp = 0;

function resetGame() {
  gameState = {
    player: {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2,
      radius: 16,
      speed: 260, // pixels per second
      color: "#38bdf8",
    },
    actionActive: false,
  };
}

function init() {
  resetGame();
  setupInput();
  lastTimestamp = performance.now();
  requestAnimationFrame(gameLoop);
}

// ============================================================================
// Update & Render Loop
// ============================================================================
function update(dt) {
  const { player } = gameState;

  let dx = 0;
  let dy = 0;

  if (keys["ArrowLeft"] || keys["KeyA"]) dx -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) dx += 1;
  if (keys["ArrowUp"] || keys["KeyW"]) dy -= 1;
  if (keys["ArrowDown"] || keys["KeyS"]) dy += 1;

  // Normalize diagonal movement
  if (dx !== 0 && dy !== 0) {
    const inv = 1 / Math.SQRT2;
    dx *= inv;
    dy *= inv;
  }

  player.x += dx * player.speed * dt;
  player.y += dy * player.speed * dt;

  // Keep player within canvas bounds
  player.x = Math.max(player.radius, Math.min(GAME_WIDTH - player.radius, player.x));
  player.y = Math.max(player.radius, Math.min(GAME_HEIGHT - player.radius, player.y));

  gameState.actionActive = Boolean(keys["Space"]);
}

function render() {
  // Clear canvas
  ctx.fillStyle = "#111629";
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Subtle background grid
  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= GAME_WIDTH; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GAME_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= GAME_HEIGHT; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(GAME_WIDTH, y);
    ctx.stroke();
  }

  // Draw placeholder player
  const { player, actionActive } = gameState;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fillStyle = actionActive ? "#f472b6" : player.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#e0f2fe";
  ctx.stroke();

  // HUD text
  ctx.fillStyle = "#94a3b8";
  ctx.font = "14px monospace";
  ctx.fillText(
    `Pos: (${Math.round(player.x)}, ${Math.round(player.y)})  Action: ${actionActive ? "ON" : "OFF"}`,
    12,
    24
  );
}

function gameLoop(timestamp) {
  // Clamp delta time to avoid huge jumps when switching tabs
  const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
  lastTimestamp = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

// Start the game once the script loads
init();
