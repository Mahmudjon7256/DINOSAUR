
// =====================================
// RMR DINO RUN
// =====================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("bestScore");
const speedEl = document.getElementById("speed");

const overlay = document.getElementById("overlay");
const startBtn = document.getElementById("startBtn");
const cardTitle = document.getElementById("cardTitle");
const cardLabel = document.getElementById("cardLabel");
const cardDescription = document.getElementById("cardDescription");

const jumpBtn = document.getElementById("jumpBtn");
const soundBtn = document.getElementById("soundBtn");
const soundIcon = document.getElementById("soundIcon");

// =====================================
// CANVAS SIZE
// =====================================

let W = 900;
let H = 430;
let groundY = 345;
let dpr = 1;

function resize() {
  const rect = canvas.getBoundingClientRect();

  dpr = Math.min(window.devicePixelRatio || 1, 2);

  W = rect.width;
  H = rect.height;
  groundY = H - 85;

  canvas.width = W * dpr;
  canvas.height = H * dpr;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resize);
resize();

// =====================================
// GAME STATE
// =====================================

let state = "menu";

let score = 0;
let bestScore = Number(localStorage.getItem("rmr-dino-best")) || 0;

let speed = 6;
let distance = 0;
let lastTime = 0;
let gameTime = 0;

let obstacles = [];
let particles = [];
let clouds = [];

let spawnTimer = 0;
let nextSpawn = 110;

let soundEnabled = true;
let audioContext = null;

bestScoreEl.textContent = String(bestScore).padStart(5, "0");

// =====================================
// DINO
// =====================================

const dino = {
  x: 90,
  y: 0,
  width: 58,
  height: 65,
  velocity: 0,
  gravity: 0.75,
  jumpPower: -15,
  jumping: false,
  runTime: 0
};

function resetDino() {
  dino.y = 0;
  dino.velocity = 0;
  dino.jumping = false;
  dino.runTime = 0;
}

// =====================================
// AUDIO
// =====================================

function playSound(frequency = 400, duration = 0.08) {
  if (!soundEnabled) return;

  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(0.08, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    console.log("Audio unavailable");
  }
}

soundBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundIcon.textContent = soundEnabled ? "♪" : "×";

  if (soundEnabled) playSound(500);
});

// =====================================
// BACKGROUND CLOUDS
// =====================================

function createClouds() {
  clouds = [];

  for (let i = 0; i < 7; i++) {
    clouds.push({
      x: Math.random() * W,
      y: 35 + Math.random() * 115,
      size: 20 + Math.random() * 25,
      speed: 0.25 + Math.random() * 0.4
    });
  }
}

createClouds();

// =====================================
// DRAW CLOUD
// =====================================

function drawCloud(x, y, size) {
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();

  ctx.arc(x, y, size * 0.55, 0, Math.PI * 2);
  ctx.arc(x + size * 0.55, y - size * 0.25, size * 0.7, 0, Math.PI * 2);
  ctx.arc(x + size * 1.2, y, size * 0.55, 0, Math.PI * 2);

  ctx.fill();
}

// =====================================
// BACKGROUND
// =====================================

function drawBackground() {
  const cycle = (gameTime / 100) % 1;

  const night = cycle > 0.55 && cycle < 0.85;

  const gradient = ctx.createLinearGradient(0, 0, 0, H);

  if (night) {
    gradient.addColorStop(0, "#182644");
    gradient.addColorStop(1, "#66718b");
  } else {
    gradient.addColorStop(0, "#f5bd83");
    gradient.addColorStop(0.65, "#f9d5a3");
    gradient.addColorStop(1, "#ffe5b6");
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  // SUN / MOON

  ctx.beginPath();
  ctx.arc(W - 110, 90, 34, 0, Math.PI * 2);

  ctx.fillStyle = night ? "#e5eaff" : "#ffed9a";
  ctx.shadowColor = night ? "#dce7ff" : "#ffe18a";
  ctx.shadowBlur = 35;
  ctx.fill();
  ctx.shadowBlur = 0;

  // STARS

  if (night) {
    for (let i = 0; i < 45; i++) {
      const x = (i * 137.5) % W;
      const y = (i * 47.3) % (H * 0.55);

      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.4 + Math.sin(gameTime + i) * 0.3;

      ctx.fillRect(x, y, 2, 2);
    }

    ctx.globalAlpha = 1;
  }

  // MOUNTAINS

  drawMountain("#dca779", 0.65, 0.0008);
  drawMountain("#c88d65", 0.77, 0.0013);

  // CLOUDS

  clouds.forEach(cloud => {
    drawCloud(cloud.x, cloud.y, cloud.size);

    if (state === "playing") {
      cloud.x -= cloud.speed;
    }

    if (cloud.x < -100) {
      cloud.x = W + 50;
      cloud.y = 35 + Math.random() * 100;
    }
  });

  // DISTANT DESERT BUSHES

  for (let i = 0; i < 9; i++) {
    const x = ((i * 170 - distance * 0.3) % (W + 200) + W + 200) % (W + 200) - 50;

    ctx.fillStyle = night ? "#525c68" : "#b98755";
    ctx.beginPath();
    ctx.arc(x, groundY - 8, 10, Math.PI, 0);
    ctx.fill();
  }
}

function drawMountain(color, height, factor) {
  const offset = (distance * factor) % 180;

  ctx.fillStyle = color;
  ctx.beginPath();

  ctx.moveTo(0, groundY);

  for (let x = -200; x <= W + 200; x += 90) {
    const y = groundY - Math.abs(Math.sin((x + offset) * 0.008)) * H * (1 - height);

    ctx.lineTo(x, y);
  }

  ctx.lineTo(W, groundY);
  ctx.closePath();
  ctx.fill();
}

// =====================================
// GROUND
// =====================================

function drawGround() {
  const gradient = ctx.createLinearGradient(0, groundY, 0, H);

  gradient.addColorStop(0, "#d99b58");
  gradient.addColorStop(1, "#bb7746");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, groundY, W, H - groundY);

  ctx.fillStyle = "#8e573d";
  ctx.fillRect(0, groundY, W, 5);

  // MOVING SAND DETAILS

  for (let i = 0; i < 35; i++) {
    const x = ((i * 83 - distance * 1.5) % (W + 100) + W + 100) % (W + 100);

    ctx.fillStyle = i % 2 ? "#f4c18a" : "#a96844";

    ctx.fillRect(
      x,
      groundY + 20 + (i % 5) * 12,
      12 + (i % 4) * 5,
      2
    );
  }
}

// =====================================
// DRAW DINO
// =====================================

function drawDino() {
  const x = dino.x;
  const y = groundY - dino.height - dino.y;

  const running = !dino.jumping && state === "playing";
  const legMove = running ? Math.sin(dino.runTime * 0.4) * 9 : 0;

  ctx.save();

  // SHADOW

  ctx.fillStyle = "rgba(70,40,20,0.18)";
  ctx.beginPath();
  ctx.ellipse(x + 29, groundY + 3, 29 - dino.y * 0.08, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // TAIL

  ctx.fillStyle = "#286a4d";
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 40);
  ctx.lineTo(x - 17, y + 51);
  ctx.lineTo(x + 9, y + 57);
  ctx.closePath();
  ctx.fill();

  // LEGS

  ctx.fillStyle = "#235d43";

  drawRoundRect(
    x + 12,
    y + 48 + legMove,
    12,
    19 - legMove * 0.4,
    5
  );

  drawRoundRect(
    x + 35,
    y + 48 - legMove,
    12,
    19 + legMove * 0.4,
    5
  );

  // BODY

  ctx.fillStyle = "#398b63";
  drawRoundRect(x + 5, y + 19, 47, 39, 12);

  // BELLY

  ctx.fillStyle = "#a5ce91";
  drawRoundRect(x + 30, y + 37, 20, 15, 7);

  // NECK AND HEAD

  ctx.fillStyle = "#398b63";
  drawRoundRect(x + 33, y + 3, 24, 34, 9);

  // HEAD

  ctx.fillStyle = "#49a976";
  drawRoundRect(x + 35, y, 30, 26, 9);

  // SPIKES

  ctx.fillStyle = "#f2b65d";

  for (let i = 0; i < 4; i++) {
    const sx = x + 12 + i * 10;

    ctx.beginPath();
    ctx.moveTo(sx, y + 21);
    ctx.lineTo(sx + 5, y + 10);
    ctx.lineTo(sx + 10, y + 21);
    ctx.fill();
  }

  // EYE

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x + 56, y + 9, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#202a37";
  ctx.beginPath();
  ctx.arc(x + 57, y + 9, 2, 0, Math.PI * 2);
  ctx.fill();

  // SMILE

  ctx.strokeStyle = "#235d43";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 55, y + 20);
  ctx.quadraticCurveTo(x + 61, y + 24, x + 65, y + 18);
  ctx.stroke();

  ctx.restore();
}

function drawRoundRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

// =====================================
// OBSTACLE CREATOR
// =====================================

function createObstacle() {
  const type = Math.random() > 0.25 ? "cactus" : "rock";

  if (type === "cactus") {
    obstacles.push({
      type,
      x: W + 40,
      width: 35,
      height: 65 + Math.random() * 20
    });
  } else {
    obstacles.push({
      type,
      x: W + 40,
      width: 38,
      height: 30
    });
  }
}

// =====================================
// DRAW OBSTACLES
// =====================================

function drawObstacle(obstacle) {
  const x = obstacle.x;
  const y = groundY - obstacle.height;

  if (obstacle.type === "cactus") {
    ctx.fillStyle = "#26734f";

    drawRoundRect(x + 12, y, 15, obstacle.height, 7);

    drawRoundRect(
      x,
      y + obstacle.height * 0.4,
      14,
      30,
      6
    );

    drawRoundRect(
      x - 5,
      y + obstacle.height * 0.4,
      13,
      8,
      4
    );

    drawRoundRect(
      x + 27,
      y + obstacle.height * 0.25,
      12,
      25,
      5
    );

    drawRoundRect(
      x + 23,
      y + obstacle.height * 0.25,
      15,
      8,
      4
    );

    ctx.fillStyle = "#6cb37d";
    ctx.fillRect(x + 16, y + 8, 3, obstacle.height - 18);

  } else {
    ctx.fillStyle = "#85624c";

    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + 8, y + 8);
    ctx.lineTo(x + 22, y);
    ctx.lineTo(x + 37, y + 10);
    ctx.lineTo(x + 42, groundY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ae8a6b";
    ctx.fillRect(x + 12, y + 12, 10, 3);
  }
}

// =====================================
// PARTICLES
// =====================================

function createParticles(x, y) {
  for (let i = 0; i < 8; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 5,
      vy: -Math.random() * 4,
      life: 1,
      size: 2 + Math.random() * 4
    });
  }
}

function drawParticles() {
  particles.forEach(particle => {
    ctx.globalAlpha = particle.life;
    ctx.fillStyle = "#fff0bd";

    ctx.beginPath();
    ctx.arc(
      particle.x,
      particle.y,
      particle.size,
      0,
      Math.PI * 2
    );
    ctx.fill();

    if (state === "playing") {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.vy += 0.15;
      particle.life -= 0.035;
    }
  });

  ctx.globalAlpha = 1;

  particles = particles.filter(p => p.life > 0);
}

// =====================================
// JUMP
// =====================================

function jump() {
  if (state !== "playing") return;

  if (!dino.jumping) {
    dino.velocity = dino.jumpPower;
    dino.jumping = true;

    createParticles(dino.x + 25, groundY - 5);
    playSound(500, 0.12);
  }
}

document.addEventListener("keydown", event => {
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();

    jump();
  }

  if (event.code === "Escape") {
    togglePause();
  }

  if (event.code === "KeyR") {
    if (state === "playing" || state === "over" || state === "paused") {
      startGame();
    }
  }
});

jumpBtn.addEventListener("click", jump);

canvas.addEventListener("pointerdown", jump);

// =====================================
// COLLISION
// =====================================

function checkCollision(obstacle) {
  const dx = dino.x + 9;
  const dy = groundY - dino.height - dino.y + 9;

  const dw = 42;
  const dh = 53;

  const ox = obstacle.x + 5;
  const oy = groundY - obstacle.height + 5;

  const ow = obstacle.width - 10;
  const oh = obstacle.height - 5;

  return (
    dx < ox + ow &&
    dx + dw > ox &&
    dy < oy + oh &&
    dy + dh > oy
  );
}

// =====================================
// GAME UPDATE
// =====================================

function update(delta) {
  if (state !== "playing") return;

  const dt = Math.min(delta / 16.67, 2);

  gameTime += dt;
  distance += speed * dt;

  score += 0.12 * dt * speed;
  scoreEl.textContent = String(Math.floor(score)).padStart(5, "0");

  // SPEED

  speed = Math.min(6 + score / 180, 15);

  speedEl.textContent = (speed / 6).toFixed(1) + "x";

  // DINO PHYSICS

  if (dino.jumping) {
    dino.velocity += dino.gravity * dt;
    dino.y -= dino.velocity * dt;

    if (dino.y <= 0) {
      dino.y = 0;
      dino.velocity = 0;
      dino.jumping = false;

      createParticles(dino.x + 25, groundY - 5);
    }
  }

  dino.runTime += dt;

  // OBSTACLES

  spawnTimer += dt;

  if (spawnTimer > nextSpawn) {
    createObstacle();
    spawnTimer = 0;
    nextSpawn = 90 + Math.random() * 65;
  }

  obstacles.forEach(obstacle => {
    obstacle.x -= speed * dt;

    if (checkCollision(obstacle)) {
      endGame();
    }
  });

  obstacles = obstacles.filter(obstacle => obstacle.x > -80);
}

// =====================================
// DRAW GAME
// =====================================

function render() {
  ctx.clearRect(0, 0, W, H);

  drawBackground();
  drawGround();

  obstacles.forEach(drawObstacle);

  drawParticles();
  drawDino();
}

// =====================================
// START GAME
// =====================================

function startGame() {
  state = "playing";

  score = 0;
  speed = 6;
  distance = 0;
  gameTime = 0;
  spawnTimer = 0;
  nextSpawn = 110;

  obstacles = [];
  particles = [];

  resetDino();

  scoreEl.textContent = "00000";
  speedEl.textContent = "1.0x";

  overlay.style.display = "none";

  playSound(600, 0.15);
}

// =====================================
// GAME OVER
// =====================================

function endGame() {
  if (state !== "playing") return;

  state = "over";

  const finalScore = Math.floor(score);

  if (finalScore > bestScore) {
    bestScore = finalScore;

    localStorage.setItem("rmr-dino-best", bestScore);

    bestScoreEl.textContent = String(bestScore).padStart(5, "0");
  }

  cardLabel.textContent = "RUN COMPLETED";
  cardTitle.textContent = "GAME OVER";
  cardDescription.textContent =
    `Your score: ${finalScore} · Best: ${bestScore}`;

  startBtn.innerHTML = "<span>↻</span> PLAY AGAIN";

  overlay.style.display = "grid";

  playSound(150, 0.3);
}

// =====================================
// PAUSE
// =====================================

function togglePause() {
  if (state === "playing") {
    state = "paused";

    cardLabel.textContent = "GAME PAUSED";
    cardTitle.textContent = "TAKE A BREAK";
    cardDescription.textContent = "Your adventure is waiting for you.";

    startBtn.innerHTML = "<span>▶</span> RESUME GAME";

    overlay.style.display = "grid";

  } else if (state === "paused") {
    state = "playing";
    overlay.style.display = "none";
  }
}

// =====================================
// BUTTON
// =====================================

startBtn.addEventListener("click", () => {
  if (state === "paused") {
    togglePause();
  } else {
    startGame();
  }
});

// =====================================
// MAIN LOOP
// =====================================

function animate(timestamp) {
  const delta = lastTime ? timestamp - lastTime : 16.67;
  lastTime = timestamp;

  update(delta);
  render();

  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);

// =====================================
// INITIAL MENU
// =====================================

render();
