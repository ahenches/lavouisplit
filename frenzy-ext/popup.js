// ─── Constants ───────────────────────────────────────────────────────────────
const W = 360, H = 520;
const COLS = 4, ROWS = 4;
const TILE_W = 80, TILE_H = 80;
const GRID_X = (W - COLS * TILE_W) / 2; // 20px
const GRID_Y = 110;
const GAME_DURATION = 30;

// ─── Canvas setup ────────────────────────────────────────────────────────────
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

// ─── State ───────────────────────────────────────────────────────────────────
let state = 'menu'; // 'menu' | 'countdown' | 'playing' | 'gameover'
let tiles = [];
let score = 0;
let timeLeft = GAME_DURATION;
let gaugeValue = 0;
let hiScore = 0;
let shakeTime = 0;
let endReason = '';
let splits = {};       // { 20: score, 10: score, 0: score }
let splitsDone = new Set();
let countdownVal = 3;
let countdownTimer = 0;
let lastTs = null;

// ─── Tile ─────────────────────────────────────────────────────────────────────
function Tile(col, row) {
    this.col = col;
    this.row = row;
    this.x = GRID_X + col * TILE_W;
    this.y = GRID_Y + row * TILE_H;
    this.highlighted = false;
    this.highlightAlpha = 0;
    this.flashColor = null;
    this.flashAlpha = 0;
    this.flashText = null;
    this.flashTextAlpha = 0;
    this.flashTextColor = '#ff4400';
}

Tile.prototype.highlight = function () {
    this.highlighted = true;
    this.highlightAlpha = 1;
};

Tile.prototype.disable = function () {
    this.highlighted = false;
    this.highlightAlpha = 0;
};

Tile.prototype.contains = function (x, y) {
    return x >= this.x && x < this.x + TILE_W && y >= this.y && y < this.y + TILE_H;
};

Tile.prototype.update = function (dt) {
    if (this.flashAlpha > 0)     this.flashAlpha     = Math.max(0, this.flashAlpha     - dt * 4);
    if (this.flashTextAlpha > 0) this.flashTextAlpha = Math.max(0, this.flashTextAlpha - dt * 4);
};

Tile.prototype.render = function () {
    // Base white
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(this.x, this.y, TILE_W, TILE_H);

    // Black highlight
    if (this.highlightAlpha > 0) {
        ctx.globalAlpha = this.highlightAlpha;
        ctx.fillStyle = '#000000';
        ctx.fillRect(this.x, this.y, TILE_W, TILE_H);
        ctx.globalAlpha = 1;
    }

    // Color flash (ok / error)
    if (this.flashAlpha > 0) {
        ctx.globalAlpha = this.flashAlpha;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(this.x, this.y, TILE_W, TILE_H);
        ctx.globalAlpha = 1;
    }

    // Grid border
    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 1;
    ctx.strokeRect(this.x + 0.5, this.y + 0.5, TILE_W - 1, TILE_H - 1);

    // Score popup text
    if (this.flashText && this.flashTextAlpha > 0) {
        ctx.globalAlpha = this.flashTextAlpha;
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = this.flashTextColor;
        ctx.fillText(this.flashText, this.x + TILE_W / 2, this.y + TILE_H / 2);
        ctx.globalAlpha = 1;
    }
};

// ─── Storage ──────────────────────────────────────────────────────────────────
function loadHiScore() {
    if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.get('frenzy_hi', (data) => { hiScore = data.frenzy_hi || 0; });
    } else {
        hiScore = parseInt(localStorage.getItem('frenzy_hi') || '0', 10);
    }
}

function saveHiScore() {
    if (score > hiScore) {
        hiScore = score;
        if (typeof chrome !== 'undefined' && chrome.storage) {
            chrome.storage.local.set({ frenzy_hi: hiScore });
        } else {
            localStorage.setItem('frenzy_hi', hiScore);
        }
    }
}

// ─── Game logic ───────────────────────────────────────────────────────────────
function initTiles() {
    tiles = [];
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
            tiles.push(new Tile(c, r));
}

function highlightRandom(excludeIdx) {
    let idx, tries = 0;
    do {
        idx = Math.floor(Math.random() * tiles.length);
        tries++;
    } while ((tiles[idx].highlighted || idx === excludeIdx) && tries < 100);
    if (!tiles[idx].highlighted) tiles[idx].highlight();
}

function startCountdown() {
    state = 'countdown';
    score = 0;
    timeLeft = GAME_DURATION;
    gaugeValue = 0;
    shakeTime = 0;
    endReason = '';
    splits = {};
    splitsDone = new Set();
    countdownVal = 3;
    countdownTimer = 1;
    initTiles();
}

function launchGame() {
    state = 'playing';
    for (let i = 0; i < 3; i++) highlightRandom(-1);
}

function triggerGameOver(reason) {
    state = 'gameover';
    endReason = reason;
    splits[0] = score;
    saveHiScore();
    saveAttempt();
}

function saveAttempt() {
    const attempt = {
        date:     Date.now(),
        split_20: splits[20] ?? null,
        split_10: splits[10] ?? null,
        final:    splits[0]  ?? null,
    };
    if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.get('frenzy_attempts', (data) => {
            const list = data.frenzy_attempts || [];
            list.push(attempt);
            chrome.storage.local.set({ frenzy_attempts: list });
        });
    } else {
        const list = JSON.parse(localStorage.getItem('frenzy_attempts') || '[]');
        list.push(attempt);
        localStorage.setItem('frenzy_attempts', JSON.stringify(list));
    }
}

function openHistory() {
    if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.tabs.create({ url: chrome.runtime.getURL('history.html') });
    }
}

function tileClicked(idx) {
    const tile = tiles[idx];
    if (tile.highlighted) {
        const pts = Math.max(1, Math.ceil(5 * gaugeValue));
        score += pts;
        tile.flashColor = '#00ff00';
        tile.flashAlpha = 1;
        tile.flashText = '+' + pts;
        tile.flashTextAlpha = 1;
        tile.flashTextColor = '#ff4400';
        tile.disable();
        gaugeValue = Math.min(1, gaugeValue + 0.08);
        highlightRandom(idx);
    } else {
        tile.flashColor = '#ff0000';
        tile.flashAlpha = 1;
        shakeTime = 0.4;
        triggerGameOver('wrong');
    }
}

// ─── Input ────────────────────────────────────────────────────────────────────
function getCanvasPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: (clientX - rect.left) * (W / rect.width),
        y: (clientY - rect.top)  * (H / rect.height)
    };
}

canvas.addEventListener('click', (e) => {
    handleInput(getCanvasPos(e.clientX, e.clientY));
});

canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    handleInput(getCanvasPos(t.clientX, t.clientY));
}, { passive: false });

function handleInput(pos) {
    if (state === 'menu') {
        if (pos.x >= W / 2 - 90 && pos.x <= W / 2 + 90 &&
            pos.y >= 270        && pos.y <= 322) {
            startCountdown();
        } else if (pos.x >= W / 2 - 60 && pos.x <= W / 2 + 60 &&
                   pos.y >= 400        && pos.y <= 436) {
            openHistory();
        }
        return;
    }

    if (state === 'gameover') {
        // Retry button: centered, near bottom
        if (pos.x >= W / 2 - 75 && pos.x <= W / 2 + 75 &&
            pos.y >= H - 55     && pos.y <= H - 13) {
            startCountdown();
        }
        return;
    }

    if (state !== 'playing') return;

    for (let i = 0; i < tiles.length; i++) {
        if (tiles[i].contains(pos.x, pos.y)) {
            tileClicked(i);
            break;
        }
    }
}

// ─── Update ───────────────────────────────────────────────────────────────────
function update(dt) {
    if (state === 'countdown') {
        countdownTimer -= dt;
        if (countdownTimer <= 0) {
            countdownVal--;
            if (countdownVal <= 0) {
                launchGame();
            } else {
                countdownTimer = 1;
            }
        }
        return;
    }

    if (state === 'playing') {
        timeLeft = Math.max(0, timeLeft - dt);
        gaugeValue = Math.max(0, gaugeValue - 0.3 * dt);
        shakeTime -= dt;
        for (const t of tiles) t.update(dt);
        for (const cp of [20, 10]) {
            if (!splitsDone.has(cp) && timeLeft <= cp) {
                splits[cp] = score;
                splitsDone.add(cp);
            }
        }
        if (timeLeft <= 0) triggerGameOver('time');
        return;
    }

    if (state === 'gameover') {
        for (const t of tiles) t.update(dt);
    }
}

// ─── Render helpers ───────────────────────────────────────────────────────────
function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y,     x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x,     y + h, r);
    ctx.arcTo(x,     y + h, x,     y,     r);
    ctx.arcTo(x,     y,     x + w, y,     r);
    ctx.closePath();
}

function drawButton(label, x, y, w, h, bgColor, textColor) {
    roundRect(x, y, w, h, 10);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.fillText(label, x + w / 2, y + h / 2);
}

// ─── Render screens ───────────────────────────────────────────────────────────
function renderMenu() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Title
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 38px Arial';
    ctx.fillStyle = '#111111';
    ctx.fillText("DON'T TAP", W / 2, 70);

    ctx.font = '16px Arial';
    ctx.fillStyle = '#888888';
    ctx.fillText('FRENZY MODE', W / 2, 108);

    // Hi-score
    ctx.font = 'bold 14px Arial';
    ctx.fillStyle = '#aaaaaa';
    ctx.fillText('HI-SCORE', W / 2, 155);
    ctx.font = 'bold 36px Arial';
    ctx.fillStyle = '#1ba7c0';
    ctx.fillText(hiScore, W / 2, 192);

    // Instructions
    ctx.font = '14px Arial';
    ctx.fillStyle = '#666666';
    ctx.fillText('30 seconds, nothing more.', W / 2, 235);
    ctx.fillText('Build combos for bonus points!', W / 2, 254);

    // Play button
    drawButton('PLAY', W / 2 - 90, 270, 180, 52, '#111111', '#ffffff');

    // Small tips at bottom
    ctx.font = '12px Arial';
    ctx.fillStyle = '#bbbbbb';
    ctx.fillText('Tap black tiles  •  Avoid white tiles', W / 2, 345);
    ctx.fillText('Score = ceil(5 × combo) per tap', W / 2, 362);

    // History button
    drawButton('History', W / 2 - 60, 400, 120, 36, '#21262d', '#8b949e');
}

function renderHUD() {
    const LABEL_FONT = '11px Arial';
    const VALUE_FONT = 'bold 30px Arial';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Hi-score (left)
    ctx.font = LABEL_FONT;
    ctx.fillStyle = '#aaaaaa';
    ctx.fillText('HI-SCORE', 60, 22);
    ctx.font = VALUE_FONT;
    ctx.fillStyle = '#888888';
    ctx.fillText(hiScore, 60, 55);

    // Score (center)
    ctx.font = LABEL_FONT;
    ctx.fillStyle = '#aaaaaa';
    ctx.fillText('SCORE', W / 2, 22);
    ctx.font = 'bold 40px Arial';
    ctx.fillStyle = '#1ba7c0';
    ctx.fillText(score, W / 2, 60);

    // Time (right)
    ctx.font = LABEL_FONT;
    ctx.fillStyle = '#aaaaaa';
    ctx.fillText('TIME', W - 60, 22);
    const timeColor = timeLeft <= 5 ? '#ff0000' : '#f1ac37';
    ctx.font = VALUE_FONT;
    ctx.fillStyle = timeColor;
    ctx.fillText(Math.ceil(timeLeft), W - 60, 55);
}

function renderGauge() {
    const gx = 20, gy = GRID_Y + ROWS * TILE_H + 18;
    const gw = W - 40, gh = 14;

    // Track
    ctx.fillStyle = '#e0e0e0';
    ctx.fillRect(gx, gy, gw, gh);

    // Fill
    ctx.fillStyle = '#33e4fb';
    ctx.fillRect(gx + 1, gy + 1, Math.max(0, (gw - 2) * gaugeValue), gh - 2);

    // Combo label
    const pts = Math.max(1, Math.ceil(5 * gaugeValue));
    ctx.font = '11px Arial';
    ctx.fillStyle = '#555555';
    ctx.textAlign = 'center';
    ctx.fillText('COMBO ×' + pts, W / 2, gy + gh + 13);
}

function renderGrid() {
    for (const t of tiles) t.render();
}

function renderCountdown() {
    // Dim overlay
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = 'bold 140px Arial';
    ctx.fillStyle = '#00abcd';
    ctx.fillText(countdownVal, W / 2, H / 2 - 30);

    ctx.font = '16px Arial';
    ctx.fillStyle = '#888888';
    ctx.fillText('30 seconds, nothing more', W / 2, H / 2 + 70);
}

function renderGameOver() {
    // Dark overlay
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Reason
    const headline = endReason === 'time' ? "Time's Up!" : 'Wrong Tile!';
    ctx.font = 'bold 34px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(headline, W / 2, H / 2 - 100);

    // Score
    ctx.font = '16px Arial';
    ctx.fillStyle = '#aaaaaa';
    ctx.fillText('YOU SCORED', W / 2, H / 2 - 52);
    ctx.font = 'bold 64px Arial';
    ctx.fillStyle = '#1ba7c0';
    ctx.fillText(score, W / 2, H / 2 + 10);

    // New hi-score badge
    if (score > 0 && score >= hiScore) {
        ctx.font = 'bold 15px Arial';
        ctx.fillStyle = '#f1ac37';
        ctx.fillText('NEW HI-SCORE!', W / 2, H / 2 + 62);
    }

    // Splits table
    const s20 = splits[20] ?? null;
    const s10 = splits[10] ?? null;
    const s0  = splits[0]  ?? null;
    const rows = [
        { label: '@20s',    val: s20 },
        { label: '20→10s',  val: (s20 != null && s10 != null) ? s10 - s20 : null },
        { label: '@10s',    val: s10 },
        { label: 'final',   val: s0  },
    ];
    ctx.font = '12px Arial';
    ctx.textBaseline = 'middle';
    let sy = H / 2 + 78;
    for (const row of rows) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#666666';
        ctx.fillText(row.label, W / 2 - 80, sy);
        ctx.textAlign = 'right';
        ctx.fillStyle = row.val != null ? '#ffffff' : '#444444';
        ctx.fillText(row.val != null ? row.val : '—', W / 2 + 80, sy);
        sy += 18;
    }

    // Retry button
    drawButton('RETRY', W / 2 - 75, H - 55, 150, 42, '#ffffff', '#111111');
}

// ─── Main loop ────────────────────────────────────────────────────────────────
function render() {
    // Shake offset
    const ox = shakeTime > 0 ? Math.floor(Math.random() * 14) - 7 : 0;
    const oy = shakeTime > 0 ? Math.floor(Math.random() * 14) - 7 : 0;

    ctx.save();
    ctx.translate(ox, oy);

    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    if (state === 'menu') {
        renderMenu();
    } else if (state === 'countdown') {
        renderHUD();
        renderGrid();
        renderCountdown();
    } else if (state === 'playing') {
        renderHUD();
        renderGrid();
        renderGauge();
    } else if (state === 'gameover') {
        renderHUD();
        renderGrid();
        renderGauge();
        renderGameOver();
    }

    ctx.restore();
}

function loop(ts) {
    const now = ts / 1000;
    const dt = lastTs === null ? 0 : Math.min(now - lastTs, 0.1);
    lastTs = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
}

// ─── Boot ─────────────────────────────────────────────────────────────────────
loadHiScore();
requestAnimationFrame(loop);
