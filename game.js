// game.js — усиленные уровни и движущиеся враги (уровни 6-10)
// движение по удержанию клавиши, монеты, ловушки, автопрореживание недостижимых монет

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// grid
const tileSize = 32;
const cols = 13;
const rows = 13;
canvas.width = cols * tileSize;
canvas.height = rows * tileSize;

// UI
const scoreEl = document.getElementById("score-val");
const bestEl = document.getElementById("best-val");
const restartBtn = document.getElementById("restart");

// state
let currentLevel = 0;
let score = 0;
let best = parseInt(localStorage.getItem("best") || "0", 10);
scoreEl.textContent = score;
bestEl.textContent = best;

// ------------------------------------
// LEVELS: 10 карт. Больше стен/ловушек в средних и особенно сложных.
// '1' = стена, '0' = пусто, '2' = монета, 'P' = игрок, 'X' = ловушка, 'E' = враг (спавн)
// ------------------------------------
const levels = [
  // 1 — лёгкий (открытая)
  [
    "1111111111111",
    "1P00000200001",
    "1000000000001",
    "1000200002001",
    "1000000000001",
    "1000000000001",
    "1000200020001",
    "1000000000001",
    "1000000000001",
    "1000200020001",
    "1000000000001",
    "1000000000201",
    "1111111111111"
  ],
  // 2 — лёгкий (немного препятствий)
  [
    "1111111111111",
    "1P00002000001",
    "1000111100001",
    "1000100002001",
    "1000111100001",
    "1000000000001",
    "1000200002001",
    "1000001100001",
    "1000111100001",
    "1000100002001",
    "1000000000001",
    "1000000000201",
    "1111111111111"
  ],
  // 3 — средний (плотнее)
  [
    "1111111111111",
    "1P00101010001",
    "1010111011101",
    "1000100010001",
    "1011101110101",
    "1000100010101",
    "1010111010101",
    "1000100010001",
    "1011101111101",
    "1000200100001",
    "1011110111101",
    "1000000000201",
    "1111111111111"
  ],
  // 4 — средний (больше хитростей)
  [
    "1111111111111",
    "1P00011000001",
    "1011101110101",
    "1000000010001",
    "1010111010101",
    "1000100010101",
    "1010101110101",
    "1000100000001",
    "1010111110101",
    "1000000100001",
    "1011111110101",
    "1000000000201",
    "1111111111111"
  ],
  // 5 — средний (длинные коридоры)
  [
    "1111111111111",
    "1P00000000001",
    "1011110111101",
    "1000000100001",
    "1011101110101",
    "1000100000101",
    "1010101110101",
    "1000100000001",
    "1011110111101",
    "1000000100001",
    "1010111101101",
    "1000000000201",
    "1111111111111"
  ],
  // 6 — сложный (враги начинают появляться)
  [
    "1111111111111",
    "1P01010101001",
    "1010101X10101",
    "10E1010101001",
    "1010111010101",
    "1000100000101",
    "1010101E10101",
    "1000X00001001",
    "1010111011101",
    "1000200000001",
    "1011110111101",
    "1000000000201",
    "1111111111111"
  ],
  // 7 — сложный (узкие проходы + враги)
  [
    "1111111111111",
    "1P00101010001",
    "1010111110101",
    "1000100E00101",
    "1010101110101",
    "100010X000101",
    "1010111E10101",
    "1000000000001",
    "1011110111101",
    "10002000X0001",
    "1010111110101",
    "1000000000201",
    "1111111111111"
  ],
  // 8 — сложный (много ловушек + враги)
  [
    "1111111111111",
    "1P010X0101001",
    "101111X111101",
    "10E00X0000001",
    "10111X1111101",
    "100010000E101",
    "1010101010101",
    "1000X0E000001",
    "1011110111101",
    "1000X00000001",
    "1010111110101",
    "1000000000201",
    "1111111111111"
  ],
  // 9 — нереально (очень плотный, много врагов и ловушек)
  [
    "1111111111111",
    "1P01010101001",
    "1010E01010101",
    "10X0101X10001",
    "1010101E01011",
    "1000100X10101",
    "1010111010101",
    "10X0101000E01",
    "1011101111101",
    "10002000X0001",
    "1010111E10101",
    "1000000000201",
    "1111111111111"
  ],
  // 10 — нереально (очень сложный лабиринт + враги)
  [
    "1111111111111",
    "1P01010101E01",
    "1010101110101",
    "100X1000100X1",
    "1010111010101",
    "1000100X10101",
    "1010101110101",
    "10001E0000X01",
    "1010111111101",
    "10X00000X001",
    "1010111E10101",
    "1000000000201",
    "1111111111111"
  ]
];

// map runtime
let map = [];
let coins = [];
let traps = [];
let enemies = [];
let player = { x: 0, y: 0, speed: 3 };

// ----------------- ensureCoinsReachable (BFS and minimal carving) -----------------
function ensureCoinsReachable(rawMap, startR, startC) {
  const h = rows, w = cols;
  const coinPositions = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (rawMap[r][c] === "2") coinPositions.push([r, c]);

  function bfsReachable(mapArr) {
    const q = [];
    const vis = Array.from({ length: h }, () => Array(w).fill(false));
    q.push([startR, startC]);
    vis[startR][startC] = true;
    while (q.length) {
      const [r, c] = q.shift();
      for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nc < 0 || nr >= h || nc >= w) continue;
        if (vis[nr][nc]) continue;
        if (mapArr[nr][nc] === "1") continue;
        vis[nr][nc] = true;
        q.push([nr,nc]);
      }
    }
    return vis;
  }

  let vis = bfsReachable(rawMap);
  const unreachable = coinPositions.filter(([r,c]) => !vis[r][c]);
  if (unreachable.length === 0) return;

  for (const [tr, tc] of unreachable) {
    const q = [];
    const vis2 = Array.from({ length: h }, () => Array(w).fill(false));
    const parent = Array.from({ length: h }, () => Array(w).fill(null));
    q.push([startR, startC]); vis2[startR][startC] = true;
    let found = false;
    while (q.length && !found) {
      const [r, c] = q.shift();
      for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nc < 0 || nr >= h || nc >= w) continue;
        if (vis2[nr][nc]) continue;
        vis2[nr][nc] = true;
        parent[nr][nc] = [r, c];
        q.push([nr, nc]);
        if (nr === tr && nc === tc) { found = true; break; }
      }
    }
    if (!found) continue;
    let cur = [tr, tc];
    const path = [];
    while (cur) {
      path.push(cur);
      cur = parent[cur[0]][cur[1]];
    }
    // from coin towards start, break walls minimally
    for (let i = 0; i < path.length; i++) {
      const [r, c] = path[i];
      if (rawMap[r][c] === "1") {
        rawMap[r] = rawMap[r].substr(0, c) + "0" + rawMap[r].substr(c + 1);
      }
    }
    vis = bfsReachable(rawMap);
  }
}

// ----------------- load level (parse enemies 'E') -----------------
function loadLevel(num) {
  enemies = [];
  const raw = levels[num].slice(); // copy
  // pad/ensure border walls
  for (let r = 0; r < rows; r++) {
    if (!raw[r] || raw[r].length !== cols) raw[r] = (raw[r] || "") + "1".repeat(cols);
    raw[r] = raw[r].substr(0, cols);
    if (r === 0 || r === rows - 1) raw[r] = "1".repeat(cols);
    else {
      if (raw[r][0] !== "1") raw[r] = "1" + raw[r].substr(1);
      if (raw[r][cols-1] !== "1") raw[r] = raw[r].substr(0, cols-1) + "1";
    }
  }

  // locate start
  let startR = 1, startC = 1;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (raw[r][c] === "P") { startR = r; startC = c; }

  // ensure coins reachable (auto-carve)
  ensureCoinsReachable(raw, startR, startC);

  // build runtime map, coins, traps, enemies, player pos
  map = [];
  coins = [];
  traps = [];
  for (let r = 0; r < rows; r++) {
    map[r] = [];
    for (let c = 0; c < cols; c++) {
      const ch = raw[r][c];
      map[r][c] = ch;
      if (ch === "P") {
        player.x = c * tileSize;
        player.y = r * tileSize;
        map[r][c] = "0";
      } else if (ch === "2") {
        coins.push({ x: c * tileSize, y: r * tileSize });
      } else if (ch === "X") {
        traps.push({ x: c * tileSize, y: r * tileSize });
      } else if (ch === "E") {
        enemies.push({
          x: c * tileSize,
          y: r * tileSize,
          speed: 2, // px/frame
          dir: [0,0],
          target: null,
          lastDir: [0,0]
        });
        map[r][c] = "0";
      }
    }
  }

  scoreEl.textContent = score;
  bestEl.textContent = best;
}

// helper: tile at center point
function tileAtXY(worldX, worldY) {
  const cx = Math.floor((worldX + tileSize / 2) / tileSize);
  const ry = Math.floor((worldY + tileSize / 2) / tileSize);
  return map[ry]?.[cx] ?? "1";
}

// input
const keys = { up: false, down: false, left: false, right: false };
document.addEventListener("keydown", e => {
  if (e.key === "ArrowUp" || e.key === "w") keys.up = true;
  if (e.key === "ArrowDown" || e.key === "s") keys.down = true;
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = true;
});
document.addEventListener("keyup", e => {
  if (e.key === "ArrowUp" || e.key === "w") keys.up = false;
  if (e.key === "ArrowDown" || e.key === "s") keys.down = false;
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = false;
});

// on-screen buttons
["up","down","left","right"].forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("mousedown", e => { e.preventDefault(); keys[id] = true; });
  el.addEventListener("mouseup", e => { e.preventDefault(); keys[id] = false; });
  el.addEventListener("mouseleave", e => { e.preventDefault(); keys[id] = false; });
  el.addEventListener("touchstart", e => { e.preventDefault(); keys[id] = true; });
  el.addEventListener("touchend", e => { e.preventDefault(); keys[id] = false; });
});

// restart
restartBtn.addEventListener("click", () => {
  loadLevel(currentLevel);
});

// enemy helpers
function gridPos(worldX, worldY) {
  return [ Math.floor((worldY + tileSize/2) / tileSize), Math.floor((worldX + tileSize/2) / tileSize) ];
}
function canWalkAtGrid(r, c) {
  if (r < 0 || c < 0 || r >= rows || c >= cols) return false;
  return map[r][c] !== "1";
}
function lineClearRowCol(r1,c1,r2,c2) {
  if (r1 === r2) {
    const start = Math.min(c1,c2)+1, end = Math.max(c1,c2)-1;
    for (let c = start; c <= end; c++) if (map[r1][c] === "1") return false;
    return true;
  }
  if (c1 === c2) {
    const start = Math.min(r1,r2)+1, end = Math.max(r1,r2)-1;
    for (let r = start; r <= end; r++) if (map[r][c1] === "1") return false;
    return true;
  }
  return false;
}

// choose next direction for enemy at grid cell (r,c)
// returns [dx,dy] as tile delta (-1,0,1)
function chooseEnemyDir(er, ec, lastDir, playerR, playerC) {
  // if player visible on same row/col -> chase along that axis
  if (er === playerR && lineClearRowCol(er, ec, playerR, playerC)) {
    return [(playerC > ec) ? 1 : (playerC < ec ? -1 : 0), 0];
  }
  if (ec === playerC && lineClearRowCol(er, ec, playerR, playerC)) {
    return [0, (playerR > er) ? 1 : (playerR < er ? -1 : 0)];
  }
  // otherwise choose a random available direction, prefer not to reverse
  const options = [];
  for (const [dr, dc] of [[0,-1],[0,1],[-1,0],[1,0]]) {
    const nr = er + dc, nc = ec + dr; // note: matrix coords vs screen - careful below
    // We'll treat dr as dx in grid coords: consistent approach below we will use mapping
  }
  // simpler reliable approach: test four directions [dx,dy] as screen coords:
  const cand = [[-1,0],[1,0],[0,-1],[0,1]]; // left,right,up,down in tile deltas (x,y)
  const avail = [];
  for (const [dx,dy] of cand) {
    const nr = er + dy; // row = y delta
    const nc = ec + dx; // col = x delta
    if (canWalkAtGrid(nr, nc)) {
      // avoid immediate reverse (lastDir is [x,y])
      if (lastDir && dx === -lastDir[0] && dy === -lastDir[1]) continue;
      avail.push([dx,dy]);
    }
  }
  if (avail.length === 0) {
    // allow reverse if stuck
    for (const [dx,dy] of cand) {
      const nr = er + dy; const nc = ec + dx;
      if (canWalkAtGrid(nr,nc)) return [dx,dy];
    }
    return [0,0];
  }
  return avail[Math.floor(Math.random()*avail.length)];
}

// update enemies: smooth movement tile-by-tile
function updateEnemies() {
  const px = player.x + tileSize/2, py = player.y + tileSize/2;
  const [playerR, playerC] = gridPos(player.x, player.y);

  enemies.forEach(enemy => {
    // if enemy currently not heading to a target tile, pick one
    if (!enemy.target) {
      // current grid coords
      const [er, ec] = gridPos(enemy.x, enemy.y);
      // choose direction
      const dir = chooseEnemyDir(er, ec, enemy.lastDir, playerR, playerC);
      enemy.dir = dir;
      enemy.lastDir = dir;
      const targetCol = ec + dir[0];
      const targetRow = er + dir[1];
      if (dir[0] === 0 && dir[1] === 0) {
        enemy.target = null;
      } else if (canWalkAtGrid(targetRow, targetCol)) {
        enemy.target = { x: targetCol * tileSize, y: targetRow * tileSize };
      } else {
        enemy.target = null;
      }
    }

    // move toward target smoothly
    if (enemy.target) {
      const dx = enemy.target.x - enemy.x;
      const dy = enemy.target.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (dist < enemy.speed) {
        enemy.x = enemy.target.x;
        enemy.y = enemy.target.y;
        enemy.target = null;
      } else {
        enemy.x += (dx / dist) * enemy.speed;
        enemy.y += (dy / dist) * enemy.speed;
      }
    } else {
      // small idle jitter or try random step
      if (Math.random() < 0.02) {
        // attempt to find any available direction
        const [er, ec] = gridPos(enemy.x, enemy.y);
        const dir = chooseEnemyDir(er, ec, enemy.lastDir, playerR, playerC);
        enemy.lastDir = dir;
        const targetCol = ec + dir[0];
        const targetRow = er + dir[1];
        if (canWalkAtGrid(targetRow, targetCol)) {
          enemy.target = { x: targetCol * tileSize, y: targetRow * tileSize };
        }
      }
    }

    // collision with player?
    const ex = enemy.x + tileSize/2;
    const ey = enemy.y + tileSize/2;
    const pdx = ex - px, pdy = ey - py;
    if (Math.hypot(pdx, pdy) < tileSize * 0.6) {
      // death -> reload current level after tiny delay
      setTimeout(() => loadLevel(currentLevel), 80);
      return;
    }
  });
}

// update (player + enemies + coins + traps)
function update() {
  // player movement by holding keys
  let dx = 0, dy = 0;
  if (keys.left) dx -= 1;
  if (keys.right) dx += 1;
  if (keys.up) dy -= 1;
  if (keys.down) dy += 1;
  if (dx !== 0 && dy !== 0) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }

  const nextX = player.x + dx * player.speed;
  const nextY = player.y + dy * player.speed;

  if (dx !== 0) {
    if (tileAtXY(nextX, player.y) !== "1") player.x = nextX;
    else {
      const col = Math.floor((player.x + tileSize/2) / tileSize);
      player.x = col * tileSize;
    }
  }
  if (dy !== 0) {
    if (tileAtXY(player.x, nextY) !== "1") player.y = nextY;
    else {
      const row = Math.floor((player.y + tileSize/2) / tileSize);
      player.y = row * tileSize;
    }
  }

  // update enemies
  if (enemies.length) updateEnemies();

  // collect coins
  for (let i = coins.length - 1; i >= 0; i--) {
    const coin = coins[i];
    const cx = coin.x + tileSize/2;
    const cy = coin.y + tileSize/2;
    const px = player.x + tileSize/2;
    const py = player.y + tileSize/2;
    if (Math.hypot(cx - px, cy - py) < tileSize * 0.45) {
      coins.splice(i, 1);
      score++;
      scoreEl.textContent = score;
      if (score > best) {
        best = score;
        bestEl.textContent = best;
        localStorage.setItem("best", String(best));
      }
    }
  }

  // traps check
  for (const t of traps) {
    const tx = t.x + tileSize/2;
    const ty = t.y + tileSize/2;
    const px = player.x + tileSize/2;
    const py = player.y + tileSize/2;
    if (Math.hypot(tx - px, ty - py) < tileSize * 0.45) {
      setTimeout(() => loadLevel(currentLevel), 80);
      return;
    }
  }

  // next level when coins gone
  if (coins.length === 0) {
    currentLevel++;
    if (currentLevel >= levels.length) currentLevel = 0;
    setTimeout(() => loadLevel(currentLevel), 220);
  }
}

// draw
function draw() {
  ctx.fillStyle = "#071021";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = map[r][c];
      if (ch === "1") {
        ctx.fillStyle = "#253244";
        ctx.fillRect(c * tileSize, r * tileSize, tileSize, tileSize);
        ctx.fillStyle = "#0e1a24";
        ctx.fillRect(c * tileSize + 4, r * tileSize + 4, tileSize - 8, tileSize - 8);
      } else {
        ctx.fillStyle = "#06121a";
        ctx.fillRect(c * tileSize, r * tileSize, tileSize, tileSize);
      }
    }
  }

  // coins
  ctx.fillStyle = "#ffd166";
  coins.forEach(coin => {
    ctx.beginPath();
    ctx.arc(coin.x + tileSize/2, coin.y + tileSize/2, tileSize*0.18, 0, Math.PI * 2);
    ctx.fill();
  });

  // traps
  ctx.fillStyle = "#ff6b6b";
  traps.forEach(t => {
    const x = t.x, y = t.y;
    ctx.beginPath();
    ctx.moveTo(x + tileSize/2, y + 6);
    ctx.lineTo(x + 6, y + tileSize - 6);
    ctx.lineTo(x + tileSize - 6, y + tileSize - 6);
    ctx.closePath();
    ctx.fill();
  });

  // enemies
  enemies.forEach(e => {
    ctx.fillStyle = "#ff4d4d";
    ctx.fillRect(e.x + 6, e.y + 6, tileSize - 12, tileSize - 12);
    // eye indicator
    ctx.fillStyle = "#111";
    ctx.fillRect(e.x + tileSize/2 - 4, e.y + tileSize/2 - 6, 3, 3);
    ctx.fillRect(e.x + tileSize/2 + 2, e.y + tileSize/2 - 6, 3, 3);
  });

  // player
  ctx.fillStyle = "#00e6a6";
  ctx.fillRect(player.x + 4, player.y + 4, tileSize - 8, tileSize - 8);
}

// loop
function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

// start
loadLevel(currentLevel);
loop();
