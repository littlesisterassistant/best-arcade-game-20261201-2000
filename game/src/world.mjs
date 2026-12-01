// World state and rules for NOVA HARVEST: the ship, the falling star shards,
// the streaking comets, collisions, combo scoring, lives and waves.
//
// Everything random here comes from the world's seeded RNG, so the same seed
// replays the same game. The update step is pure simulation: it takes a
// resolved input frame { ax, ay, dash } and a small sound-callback object,
// which the deterministic shot driver can replace with no-ops.

import { makeRng, range, int, chance } from "./random.mjs";

export const WORLD_W = 1280;
export const WORLD_H = 720;

const SHIP_R = 16;
const SHIP_ACCEL = 1650;
const SHIP_DAMPING = 3.1;
const SHIP_MAX_SPEED = 470;
const DASH_SPEED = 980;
const DASH_TIME = 0.22;
const DASH_COOLDOWN = 1.2;
const COMBO_WINDOW = 2.5;

export function quotaForWave(wave) {
  return 6 + wave * 2;
}

export function comboMultiplier(combo) {
  // x1.00, then +0.25 per chained pickup, capped at x5.
  return 1 + Math.min(combo, 16) * 0.25;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    rng,
    seed,
    state: "title", // title | playing | paused | gameover
    time: 0,
    score: 0,
    best: 0,
    lives: 3,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    collected: 0,
    quota: quotaForWave(1),
    ship: {
      x: WORLD_W / 2,
      y: WORLD_H - 140,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      invuln: 0,
      dashCd: 0,
      dashTime: 0,
      thrust: 0,
    },
    shards: [],
    comets: [],
    particles: [],
    popups: [],
    shake: 0,
    banner: null,
    spawnTimer: 0.4,
    cometTimer: 2.4,
    stats: { nearMisses: 0, dashes: 0, nova: 0 },
    newBest: false,
  };

  // Backdrop: fixed-seed stars and nebulae so the sky never changes.
  const brng = makeRng(0xc0ffee);
  world.stars = [];
  for (let i = 0; i < 170; i++) {
    world.stars.push({
      x: brng() * WORLD_W,
      y: brng() * WORLD_H,
      r: 0.5 + brng() * 1.6,
      tw: 0.5 + brng() * 2.5,
      ph: brng() * Math.PI * 2,
      dim: brng() < 0.7,
    });
  }
  world.nebulae = [];
  const cols = ["#1b2a6b", "#3b1b6b", "#0b3b4d", "#4d1b3b", "#233a1b"];
  for (let i = 0; i < 5; i++) {
    world.nebulae.push({
      x: brng() * WORLD_W,
      y: brng() * WORLD_H,
      r: 180 + brng() * 220,
      color: cols[i % cols.length],
    });
  }
  return world;
}

export function resetWorld(world, seed) {
  const fresh = createWorld(seed === undefined ? world.seed : seed);
  fresh.best = world.best;
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  world.state = "playing";
}

function spawnShard(world, anywhere) {
  const rng = world.rng;
  const nova = chance(rng, 0.08);
  world.shards.push({
    x: range(rng, 30, WORLD_W - 30),
    y: anywhere ? range(rng, 70, WORLD_H - 130) : -24,
    vx: range(rng, -18, 18),
    vy: range(rng, 42, 78) + world.wave * 6,
    r: nova ? 15 : 10,
    spin: range(rng, -1.6, 1.6),
    rot: range(rng, 0, Math.PI * 2),
    nova,
  });
}

function spawnComet(world) {
  const rng = world.rng;
  const speed = range(rng, 190, 260) + world.wave * 22;
  let x, y, vx, vy;
  if (chance(rng, 0.25)) {
    // Steep diagonal from the top.
    x = range(rng, 120, WORLD_W - 120);
    y = -30;
    vx = range(rng, -90, 90);
    vy = speed;
  } else {
    // Horizontal streak from a side edge.
    const fromLeft = chance(rng, 0.5);
    x = fromLeft ? -30 : WORLD_W + 30;
    y = range(rng, 40, WORLD_H * 0.6);
    vx = (fromLeft ? 1 : -1) * speed;
    vy = range(rng, 20, 120);
  }
  world.comets.push({
    x,
    y,
    vx,
    vy,
    r: range(rng, 13, 20),
    trail: [],
    counted: false,
    prevDist: Infinity,
  });
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: range(world.rng, 0.35, 0.8),
      maxLife: 0.8,
      r: range(world.rng, 1.5, 3.5),
      color,
    });
  }
}

function addPopup(world, x, y, text, color) {
  world.popups.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

function collectShard(world, shard, sfx) {
  const mult = comboMultiplier(world.combo);
  const base = shard.nova ? 50 : 10;
  const gained = Math.round(base * mult);
  world.score += gained;
  world.combo += 1;
  world.comboTimer = COMBO_WINDOW;
  world.collected += 1;
  if (shard.nova) {
    world.stats.nova += 1;
    if (sfx.nova) sfx.nova();
  } else if (sfx.pickup) {
    sfx.pickup(world.combo);
  }
  burst(world, shard.x, shard.y, shard.nova ? "#7df9ff" : "#ffd34d", shard.nova ? 14 : 8, 160);
  addPopup(world, shard.x, shard.y - 14, "+" + gained, shard.nova ? "#7df9ff" : "#ffd34d");

  if (world.collected >= world.quota) {
    world.wave += 1;
    world.collected = 0;
    world.quota = quotaForWave(world.wave);
    world.banner = { text: "WAVE " + world.wave, sub: "QUOTA " + world.quota + " SHARDS — FASTER COMETS", t: 2.2 };
    if (sfx.wave) sfx.wave();
    for (let i = 0; i < 3; i++) spawnShard(world, true);
  }
}

function hitComet(world, comet, sfx) {
  world.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  world.ship.invuln = 2.2;
  world.shake = 16;
  burst(world, world.ship.x, world.ship.y, "#ff5a3c", 26, 320);
  burst(world, world.ship.x, world.ship.y, "#ffd34d", 14, 200);
  if (sfx.hit) sfx.hit();
  if (world.lives <= 0) {
    world.state = "gameover";
    world.newBest = world.score > world.best;
    if (world.newBest) world.best = world.score;
    if (sfx.gameover) sfx.gameover();
  }
}

function updateAmbient(world, dt) {
  // Title / game-over backdrop: shards drift, particles fade, nothing dies.
  for (const s of world.shards) {
    s.y += s.vy * dt;
    s.x += s.vx * dt;
    s.rot += s.spin * dt;
    if (s.y > WORLD_H + 30) {
      s.y = -24;
      s.x = range(world.rng, 30, WORLD_W - 30);
    }
  }
  updateParticles(world, dt);
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-2 * dt);
    p.vy *= Math.exp(-2 * dt);
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.popups.length - 1; i >= 0; i--) {
    const p = world.popups[i];
    p.y -= 34 * dt;
    p.life -= dt;
    if (p.life <= 0) world.popups.splice(i, 1);
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 40 * dt);
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }
}

export function update(world, input, dt, sfx) {
  world.time += dt;
  const ship = world.ship;

  if (world.state === "title" || world.state === "gameover") {
    updateAmbient(world, dt);
    return;
  }
  if (world.state !== "playing") return;

  // --- combo decay ---
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }

  // --- ship steering ---
  let ax = input.ax;
  let ay = input.ay;
  const mag = Math.hypot(ax, ay);
  if (mag > 1) {
    ax /= mag;
    ay /= mag;
  }
  ship.thrust = mag > 0.05 ? 1 : 0;

  if (input.dash && ship.dashCd <= 0) {
    let dx = ax;
    let dy = ay;
    if (Math.hypot(dx, dy) < 0.05) {
      dx = Math.cos(ship.angle);
      dy = Math.sin(ship.angle);
    }
    const len = Math.hypot(dx, dy);
    ship.vx = (dx / len) * DASH_SPEED;
    ship.vy = (dy / len) * DASH_SPEED;
    ship.dashTime = DASH_TIME;
    ship.dashCd = DASH_COOLDOWN;
    world.stats.dashes += 1;
    if (sfx.dash) sfx.dash();
  }
  if (ship.dashTime > 0) {
    ship.dashTime -= dt;
  } else {
    ship.vx += ax * SHIP_ACCEL * dt;
    ship.vy += ay * SHIP_ACCEL * dt;
  }
  const damp = Math.exp(-SHIP_DAMPING * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  const cap = ship.dashTime > 0 ? DASH_SPEED * 1.05 : SHIP_MAX_SPEED;
  if (speed > cap) {
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < SHIP_R) { ship.x = SHIP_R; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD_W - SHIP_R) { ship.x = WORLD_W - SHIP_R; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < SHIP_R) { ship.y = SHIP_R; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD_H - SHIP_R) { ship.y = WORLD_H - SHIP_R; ship.vy = -Math.abs(ship.vy) * 0.4; }
  if (speed > 40) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, 14 * dt);
  }
  if (ship.invuln > 0) ship.invuln -= dt;
  if (ship.dashCd > 0) ship.dashCd -= dt;

  // --- spawners ---
  world.spawnTimer -= dt;
  if (world.spawnTimer <= 0) {
    spawnShard(world, false);
    world.spawnTimer = Math.max(0.35, 0.9 - world.wave * 0.06);
  }
  if (world.shards.length < 3) spawnShard(world, true);
  world.cometTimer -= dt;
  if (world.cometTimer <= 0) {
    spawnComet(world);
    world.cometTimer = Math.max(1.1, 2.6 - world.wave * 0.18);
  }

  // --- shards ---
  for (let i = world.shards.length - 1; i >= 0; i--) {
    const s = world.shards[i];
    s.y += s.vy * dt;
    s.x += s.vx * dt;
    s.rot += s.spin * dt;
    if (s.y > WORLD_H + 30 || s.x < -40 || s.x > WORLD_W + 40) {
      world.shards.splice(i, 1);
      continue;
    }
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < SHIP_R + s.r + 2) {
      world.shards.splice(i, 1);
      collectShard(world, s, sfx);
    }
  }

  // --- comets ---
  for (let i = world.comets.length - 1; i >= 0; i--) {
    const c = world.comets[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.trail.push({ x: c.x, y: c.y });
    if (c.trail.length > 14) c.trail.shift();
    if (c.x < -90 || c.x > WORLD_W + 90 || c.y < -90 || c.y > WORLD_H + 90) {
      world.comets.splice(i, 1);
      continue;
    }
    const d = Math.hypot(c.x - ship.x, c.y - ship.y);
    if (ship.invuln <= 0 && d < SHIP_R + c.r * 0.85) {
      world.comets.splice(i, 1);
      hitComet(world, c, sfx);
      if (world.state !== "playing") break;
      continue;
    }
    // Near miss: the comet just swept past inside 70px and is now receding.
    if (!c.counted && c.prevDist < 70 && d > c.prevDist && ship.invuln <= 0) {
      c.counted = true;
      world.score += 25;
      world.stats.nearMisses += 1;
      addPopup(world, ship.x, ship.y - 26, "CLOSE! +25", "#ff9a3c");
      if (sfx.nearMiss) sfx.nearMiss();
    }
    c.prevDist = d;
  }

  updateParticles(world, dt);
}

// Ambient dressing for the title screen: a few drifting shards, no comets.
export function dressTitle(world) {
  for (let i = 0; i < 8; i++) spawnShard(world, true);
  world.ship.x = WORLD_W / 2;
  world.ship.y = WORLD_H - 150;
  world.ship.angle = -Math.PI / 2;
}
