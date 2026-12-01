// NOVA HARVEST — entry point. Live game loop, state transitions, and the
// deterministic shot driver (?shot=start|play|end&seed=N).
//
// Shot mode renders exactly one frame from a fixed seeded simulation, so the
// same URL always produces the same pixels: the title screen, a mid-action
// play frame with score > 0, or the game-over screen with a final score.
// Live mode seeds from the clock and plays for real.

import { createWorld, resetWorld, update, dressTitle, WORLD_W, WORLD_H } from "./world.mjs";
import { render } from "./render.mjs";
import { createInput } from "./input.mjs";
import {
  ensureAudio,
  sfxPickup,
  sfxNova,
  sfxNearMiss,
  sfxDash,
  sfxHit,
  sfxWave,
  sfxGameOver,
} from "./audio.mjs";

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const seedParam = parseInt(params.get("seed") || "1", 10);
const seed = Number.isFinite(seedParam) ? seedParam : 1;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const liveSfx = {
  pickup: sfxPickup,
  nova: sfxNova,
  nearMiss: sfxNearMiss,
  dash: sfxDash,
  hit: sfxHit,
  wave: sfxWave,
  gameover: sfxGameOver,
};
const silentSfx = {};

function loadBest() {
  try {
    return parseInt(localStorage.getItem("nova-harvest-best") || "0", 10) || 0;
  } catch (e) {
    return 0;
  }
}

function saveBest(best) {
  try {
    localStorage.setItem("nova-harvest-best", String(best));
  } catch (e) {
    // Best score is a nicety; never let storage break the game.
  }
}

// Autopilot: steer the ship by the same { ax, ay, dash } frame the keyboard
// and mouse produce. mode "harvest" seeks the nearest shard (fleeing close
// comets); mode "ram" seeks the nearest comet.
function autopilot(world, mode) {
  const ship = world.ship;
  let tx = ship.x;
  let ty = ship.y;
  let seek = null;
  if (mode === "ram") {
    seek = nearest(world.comets, ship);
    if (seek) {
      tx = seek.x;
      ty = seek.y;
    }
  } else {
    seek = nearest(world.shards, ship);
    if (seek) {
      tx = seek.x;
      ty = seek.y;
    }
    // Flee a comet that is about to cross the ship.
    for (const c of world.comets) {
      const dx = ship.x - c.x;
      const dy = ship.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 120 && d > 0.01) {
        const w = (120 - d) / 120;
        tx += (dx / d) * 260 * w;
        ty += (dy / d) * 260 * w;
      }
    }
  }
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 8) return { ax: 0, ay: 0, dash: false };
  return { ax: dx / d, ay: dy / d, dash: false };
}

function nearest(list, ship) {
  let best = null;
  let bestD = Infinity;
  for (const e of list) {
    const d = Math.hypot(e.x - ship.x, e.y - ship.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

// Run the fixed-step simulation. Returns true when the wanted end state held.
function simulate(world, steps, mode) {
  for (let i = 0; i < steps; i++) {
    if (world.state !== "playing") return false;
    update(world, autopilot(world, mode), 1 / 60, silentSfx);
  }
  return world.state === "playing";
}

function runShot(kind) {
  // Try a few seeds (deterministic order) until the wanted frame exists.
  for (let attempt = 0; attempt < 4; attempt++) {
    const s = seed + attempt * 101;
    const world = createWorld(s);
    world.best = 1250; // Fixed for shots: localStorage would differ per machine.
    if (kind === "start") {
      dressTitle(world);
      world.time = 3.2;
      render(ctx, world);
      expose(world);
      return;
    }
    if (kind === "play") {
      world.state = "playing";
      dressTitle(world);
      world.shards = [];
      if (simulate(world, 480, "harvest") && world.score > 0 && world.shards.length >= 2) {
        render(ctx, world);
        expose(world);
        return;
      }
      continue;
    }
    if (kind === "end") {
      world.state = "playing";
      dressTitle(world);
      world.shards = [];
      // Harvest first so the final score is a real one, then ram comets.
      simulate(world, 300, "harvest");
      let dead = world.state === "gameover";
      let steps = 0;
      while (!dead && steps < 3600) {
        update(world, autopilot(world, "ram"), 1 / 60, silentSfx);
        steps++;
        dead = world.state === "gameover";
      }
      if (dead && world.score > 0) {
        render(ctx, world);
        expose(world);
        return;
      }
      continue;
    }
    // Unknown ?shot= value: fall back to the title frame.
    dressTitle(world);
    render(ctx, world);
    expose(world);
    return;
  }
  // Last resort (should never happen): render the title frame.
  const world = createWorld(seed);
  world.best = 1250;
  dressTitle(world);
  render(ctx, world);
  expose(world);
}

function expose(world) {
  window.__nova = { world, shot: shot || null, seed };
}

function runLive() {
  const world = createWorld((Date.now() % 2147483647) >>> 0);
  world.best = loadBest();
  dressTitle(world);
  const input = createInput(canvas);
  expose(world);

  function startGame() {
    ensureAudio();
    resetWorld(world, (Date.now() % 2147483647) >>> 0);
    world.best = loadBest();
  }

  canvas.addEventListener("pointerdown", () => {
    ensureAudio();
    if (world.state === "title") startGame();
    else if (world.state === "gameover") startGame();
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
    last = now;

    if (input.consume("pause") && (world.state === "playing" || world.state === "paused")) {
      world.state = world.state === "playing" ? "paused" : "playing";
    }
    if (input.consume("enter")) {
      if (world.state === "title" || world.state === "gameover") startGame();
    }
    if (input.consume("restart")) {
      if (world.state !== "title") startGame();
    }

    if (world.state === "playing") {
      const before = world.lives;
      update(world, input.resolve(now, world.ship.x, world.ship.y), dt, liveSfx);
      if (world.state === "gameover" && world.newBest) saveBest(world.best);
      if (before !== world.lives && world.state === "playing") {
        // Life lost: keep playing (handled inside update).
      }
    } else if (world.state === "title" || world.state === "gameover") {
      update(world, { ax: 0, ay: 0, dash: false }, dt, silentSfx);
    }

    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runLive();
