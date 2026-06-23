
// Game elements
const ninjaEl = document.getElementById("ninja");
const stageEl = document.getElementById("game-stage");
const startScreen = document.getElementById("start-screen");
const gameOverScreen = document.getElementById("game-over-screen");
const liveScoreEl = document.getElementById("live-score");
const liveHighScoreEl = document.getElementById("live-highscore");
const finalScoreEl = document.getElementById("final-score");
const overlayHighScoreEl = document.getElementById("overlay-highscore");
const highScoreBanner = document.getElementById("high-score-banner");

// Buttons
const btnStart = document.getElementById("btn-start");
const btnRestart = document.getElementById("btn-restart");

// Background Layers
const bgSkylineFar = document.getElementById("bg-skyline-far");
const bgSkylineNear = document.getElementById("bg-skyline-near");
const skylineBg = document.getElementById("skyline-bg");

// Canvas particle system setup
const canvas = document.getElementById("effects-canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
    canvas.width = stageEl.clientWidth;
    canvas.height = stageEl.clientHeight;
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

// Game Variables
let gameRunning = false;
let score = 0;
let highScore = parseInt(localStorage.getItem("ninja_highscore") || "0");
let baseSpeed = 5;
let currentSpeed = baseSpeed;
let obstacleTimer = 0;
let obstacleInterval = 130; // Spawns every N frames (approx 2s at 60fps)

// Physics variables
const groundY = 0; // Ninja's bottom offset from stage bottom
let ninjaY = groundY;
let ninjaVy = 0;
const gravity = 0.6;
const jumpForce = 12.5;
let isJumping = false;
const ninjaX = 70; // Fixed horizontal position
const ninjaWidth = 40; // Collision box width
const ninjaHeight = 44; // Collision box height

let obstacles = [];
let particles = [];
let animationFrameId = null;

// Initialize scores
liveHighScoreEl.textContent = highScore;

// Particle class/generator
class Particle {
    constructor(x, y, color, size, vx, vy, lifeDecay) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = size;
        this.vx = vx;
        this.vy = vy;
        this.alpha = 1;
        this.decay = lifeDecay; // Alpha reduction rate per frame
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.alpha -= this.decay;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, canvas.height - this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Create a particle burst
function spawnBurst(x, y, color, count = 10, speedMult = 1) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (0.5 + Math.random() * 4) * speedMult;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        const size = 1.5 + Math.random() * 3;
        const decay = 0.015 + Math.random() * 0.02;
        particles.push(new Particle(x, y, color, size, vx, vy, decay));
    }
}

// Create a running dust particle
function spawnRunParticle() {
    // Dust flies backward and slightly upward
    const x = ninjaX + 15;
    const y = ninjaY + 3;
    const vx = -currentSpeed * 0.5 - Math.random() * 2;
    const vy = Math.random() * 2;
    const size = 1.5 + Math.random() * 2.5;
    const decay = 0.02 + Math.random() * 0.03;
    // Alternate cyan and magenta trails
    const color = Math.random() > 0.4 ? "rgba(0, 240, 255, 0.8)" : "rgba(255, 0, 85, 0.8)";
    particles.push(new Particle(x, y, color, size, vx, vy, decay));
}

// Main Game Setup / Reset
function initGame() {
    // Clean up previous state
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
    }

    // Remove previous obstacles from DOM
    obstacles.forEach(obs => {
        if (obs.element) obs.element.remove();
    });

    obstacles = [];
    particles = [];
    score = 0;
    currentSpeed = baseSpeed;
    obstacleTimer = 0;
    ninjaY = groundY;
    ninjaVy = 0;
    isJumping = false;
    ninjaEl.style.bottom = `${groundY}px`;
    ninjaEl.style.transform = "rotate(0deg)";
    ninjaEl.className = "ninja-run";

    liveScoreEl.textContent = score;

    // Update background animations rates
    setParallaxState(true);
}

function setParallaxState(active) {
    const playState = active ? "running" : "paused";
    bgSkylineFar.style.animationPlayState = playState;
    bgSkylineNear.style.animationPlayState = playState;
    skylineBg.style.animationPlayState = playState;
}

function startGame() {
    initGame();
    gameRunning = true;
    startScreen.classList.remove("active");
    gameOverScreen.classList.remove("active");
    gameLoop();
}

function triggerJump() {
    if (!gameRunning || isJumping) return;
    isJumping = true;
    ninjaVy = jumpForce;
    ninjaEl.classList.remove("ninja-run");

    // Spawn jump burst
    spawnBurst(ninjaX + 25, ninjaY + 5, "rgba(0, 240, 255, 0.9)", 12, 0.8);
}

// Main Physics/Game Loop
function gameLoop() {
    if (!gameRunning) return;

    // 1. CLEAR CANVAS
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 2. NINJA PHYSICS
    if (isJumping) {
        ninjaVy -= gravity;
        ninjaY += ninjaVy;

        // Dynamic tilt rotation during jump based on velocity
        const angle = Math.max(-45, Math.min(45, ninjaVy * -3.5));
        ninjaEl.style.transform = `rotate(${angle}deg)`;

        if (ninjaY <= groundY) {
            ninjaY = groundY;
            ninjaVy = 0;
            isJumping = false;
            ninjaEl.classList.add("ninja-run");
            ninjaEl.style.transform = "rotate(0deg)";

            // Spawn landing burst
            spawnBurst(ninjaX + 25, groundY + 5, "rgba(255, 0, 85, 0.9)", 8, 0.6);
        }

        // Spawn a subtle jumping trail particle
        if (Math.random() > 0.5) {
            particles.push(new Particle(
                ninjaX + 15 + Math.random() * 20,
                ninjaY + 20,
                "rgba(0, 240, 255, 0.5)",
                2,
                -currentSpeed * 0.3,
                (Math.random() - 0.5),
                0.05
            ));
        }
    } else {
        // Run dust particles
        if (Math.random() > 0.4) {
            spawnRunParticle();
        }
    }
    ninjaEl.style.bottom = `${ninjaY}px`;

    // 3. HANDLE PARTICLES
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.update();
        if (p.alpha <= 0) {
            particles.splice(i, 1);
        } else {
            p.draw();
        }
    }

    // 4. SPAWN OBSTACLES
    obstacleTimer++;
    if (obstacleTimer >= obstacleInterval) {
        obstacleTimer = 0;

        // Choose difficulty stage based on score
        if (score < 5) {
            // Stage 1 (Rookie): Only single ground obstacles
            spawnObstacle("ground");
            obstacleInterval = 110 + Math.floor(Math.random() * 50); // 110-160 frames
        }
        else if (score < 10) {
            // Stage 2 (Trained): Ground or Air shurikens, slightly closer
            const spawnType = Math.random() < 0.25 ? "air" : "ground";
            spawnObstacle(spawnType);
            obstacleInterval = 85 + Math.floor(Math.random() * 45); // 85-130 frames
        }
        else if (score < 16) {
            // Stage 3 (Elite Ninja): Ground, Air, or Double ground obstacles
            const rand = Math.random();
            if (rand < 0.3) {
                // Double ground obstacles close together
                spawnObstacle("ground", 0);
                spawnObstacle("ground", 115);
                obstacleInterval = 115 + Math.floor(Math.random() * 45);
            } else if (rand < 0.55) {
                // Air shuriken
                spawnObstacle("air");
                obstacleInterval = 65 + Math.floor(Math.random() * 35);
            } else {
                // Ground shuriken
                spawnObstacle("ground");
                obstacleInterval = 65 + Math.floor(Math.random() * 35);
            }
        }
        else {
            // Stage 4 (Cyberpunk Chaos): Multiple combos, air + ground combos, rapid fire shurikens
            const rand = Math.random();
            if (rand < 0.2) {
                // Triple ground obstacles!
                spawnObstacle("ground", 0);
                spawnObstacle("ground", 100);
                spawnObstacle("ground", 200);
                obstacleInterval = 130 + Math.floor(Math.random() * 30);
            } else if (rand < 0.45) {
                // Combo: Ground followed by Air shuriken
                spawnObstacle("ground", 0);
                spawnObstacle("air", 120);
                obstacleInterval = 95 + Math.floor(Math.random() * 35);
            } else if (rand < 0.7) {
                // Combo: Air followed by Ground shuriken
                spawnObstacle("air", 0);
                spawnObstacle("ground", 120);
                obstacleInterval = 95 + Math.floor(Math.random() * 35);
            } else {
                // Single air or ground at rapid rate
                const spawnType = Math.random() < 0.5 ? "air" : "ground";
                spawnObstacle(spawnType);
                obstacleInterval = 45 + Math.floor(Math.random() * 25); // 45-70 frames
            }
        }
    }

    // 5. UPDATE OBSTACLES & DETECT COLLISION
    const stageWidth = stageEl.clientWidth;
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        obs.x -= currentSpeed;
        obs.element.style.left = `${obs.x}px`;

        // Check if out of bounds
        if (obs.x + obs.width < 0) {
            obs.element.remove();
            obstacles.splice(i, 1);
            continue;
        }

        // Collision Check (AABB box overlay)
        // Adjust values for custom hitboxes (make them a bit smaller/forgiving for good gameplay feel)
        const ninjaBox = {
            left: ninjaX + 12,
            right: ninjaX + ninjaWidth - 8,
            bottom: ninjaY,
            top: ninjaY + ninjaHeight - 6
        };

        const obsBox = {
            left: obs.x + 6,
            right: obs.x + obs.width - 6,
            bottom: obs.y,
            top: obs.y + obs.height - 4
        };

        if (
            ninjaBox.left < obsBox.right &&
            ninjaBox.right > obsBox.left &&
            ninjaBox.bottom < obsBox.top &&
            ninjaBox.top > obsBox.bottom
        ) {
            gameOver();
            return;
        }

        // Score check (once Ninja passes the center of obstacle)
        if (!obs.scored && obs.x < ninjaX) {
            obs.scored = true;
            score++;
            liveScoreEl.textContent = score;

            // Flash live score lightly on milestone
            if (score % 10 === 0) {
                liveScoreEl.style.color = "#ffcc00";
                setTimeout(() => liveScoreEl.style.color = "var(--secondary)", 300);
            }

            // Gradually speed up the game slightly to increase difficulty
            currentSpeed = baseSpeed + Math.min(10, score * 0.18);
        }
    }

    animationFrameId = requestAnimationFrame(gameLoop);
}

// Spawn Obstacle Element
function spawnObstacle(type = "ground", offsetX = 0) {
    const obstacleEl = document.createElement("div");
    obstacleEl.classList.add("obstacle");

    const width = 36;
    const height = 36;
    const startX = stageEl.clientWidth + offsetX;

    obstacleEl.style.left = `${startX}px`;
    obstacleEl.style.width = `${width}px`;
    obstacleEl.style.height = `${height}px`;

    let bottomY = 0;
    if (type === "air") {
        bottomY = 56; // Flying height, allows ninja (44px) to run under it
        obstacleEl.style.bottom = `${bottomY}px`;
        // Give air obstacles a distinctive neon blue cyan shadow glow
        obstacleEl.style.filter = "drop-shadow(0 0 8px var(--secondary)) hue-rotate(120deg)";
    } else {
        obstacleEl.style.bottom = "0px";
    }

    stageEl.appendChild(obstacleEl);

    obstacles.push({
        element: obstacleEl,
        x: startX,
        y: bottomY,
        width: width,
        height: height,
        type: type,
        scored: false
    });
}

// Game Over Handler
function gameOver() {
    gameRunning = false;
    cancelAnimationFrame(animationFrameId);
    setParallaxState(false);

    // Play death visual (ninja explosion)
    spawnBurst(ninjaX + 25, ninjaY + 25, "rgba(255, 0, 85, 1)", 40, 2);
    spawnBurst(ninjaX + 25, ninjaY + 25, "rgba(0, 240, 255, 0.8)", 20, 1.5);

    // Custom draw particles static for visual impact
    setTimeout(() => {
        // Redraw remaining death particles so they settle down
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => p.draw());
    }, 100);

    // Save high score
    let isNewHighScore = false;
    if (score > highScore) {
        highScore = score;
        localStorage.setItem("ninja_highscore", highScore.toString());
        liveHighScoreEl.textContent = highScore;
        isNewHighScore = true;
    }

    // Display Final scores
    finalScoreEl.textContent = score;
    overlayHighScoreEl.textContent = highScore;

    if (isNewHighScore) {
        highScoreBanner.innerHTML = 'SKOR TERBAIK BARU! ⭐ <span id="overlay-highscore" class="new-high-score-tag">' + highScore + '</span>';
    } else {
        highScoreBanner.innerHTML = 'Skor Tertinggi: <span id="overlay-highscore" style="color: #ffcc00;">' + highScore + '</span>';
    }

    // Activate GameOver Screen overlay
    gameOverScreen.classList.add("active");
}

// Event Listeners for Controls
document.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        if (gameRunning) {
            triggerJump();
        } else if (startScreen.classList.contains("active")) {
            startGame();
        } else if (gameOverScreen.classList.contains("active")) {
            startGame();
        }
    }
});

stageEl.addEventListener("mousedown", (e) => {
    e.preventDefault();
    if (gameRunning) {
        triggerJump();
    }
});

stageEl.addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (gameRunning) {
        triggerJump();
    } else if (startScreen.classList.contains("active")) {
        startGame();
    } else if (gameOverScreen.classList.contains("active")) {
        startGame();
    }
}, { passive: false });

// Buttons actions
btnStart.addEventListener("click", (e) => {
    e.stopPropagation();
    startGame();
});

btnRestart.addEventListener("click", (e) => {
    e.stopPropagation();
    startGame();
});

// Make sure background animations are paused on initial load
setParallaxState(false);
