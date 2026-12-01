// Keyboard + mouse input for NOVA HARVEST.
//
// The game reads one resolved frame per tick: { ax, ay, dash } where ax/ay is
// the wanted acceleration direction (-1..1) and dash is an edge trigger.
// Keyboard (WASD / arrows) wins when held; otherwise the ship steers gently
// toward the mouse cursor if the mouse moved recently; Space or a click
// dashes. resolve() is the only thing the world update ever sees, so the
// deterministic shot autopilot can build the same shape by hand.

import { WORLD_W, WORLD_H } from "./world.mjs";

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: WORLD_W / 2, y: WORLD_H - 140, down: false, movedAt: -1e9 },
    dashQueued: false,
    pressedEnter: false,
    pressedRestart: false,
    pressedPause: false,
  };

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = WORLD_W / rect.width;
    const sy = WORLD_H / rect.height;
    return { x: (clientX - rect.left) * sx, y: (clientY - rect.top) * sy };
  }

  window.addEventListener("keydown", (e) => {
    // Edge-triggered actions must fire once per press: a held key's
    // auto-repeat would otherwise toggle pause twice and cancel itself.
    if (!e.repeat) {
      if (e.code === "Space") {
        input.dashQueued = true;
        e.preventDefault();
      }
      if (e.code === "Enter") input.pressedEnter = true;
      if (e.code === "KeyR") input.pressedRestart = true;
      if (e.code === "KeyP") input.pressedPause = true;
    }
    if (e.code === "Space") e.preventDefault();
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
    input.keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => {
    input.keys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  canvas.addEventListener("pointermove", (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.movedAt = performance.now();
  });

  canvas.addEventListener("pointerdown", (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.movedAt = performance.now();
    input.mouse.down = true;
    input.dashQueued = true;
  });

  window.addEventListener("pointerup", () => {
    input.mouse.down = false;
  });

  // Resolve one frame of intent from the raw device state.
  input.resolve = function (nowMs, shipX, shipY) {
    const k = input.keys;
    let ax = 0;
    let ay = 0;
    if (k.has("KeyA") || k.has("ArrowLeft")) ax -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) ax += 1;
    if (k.has("KeyW") || k.has("ArrowUp")) ay -= 1;
    if (k.has("KeyS") || k.has("ArrowDown")) ay += 1;
    if (ax !== 0 || ay !== 0) {
      const len = Math.hypot(ax, ay);
      ax /= len;
      ay /= len;
    } else if (nowMs - input.mouse.movedAt < 1500) {
      // No keys held: steer toward the cursor.
      const dx = input.mouse.x - shipX;
      const dy = input.mouse.y - shipY;
      const d = Math.hypot(dx, dy);
      if (d > 10) {
        ax = dx / d;
        ay = dy / d;
      }
    }
    const frame = { ax, ay, dash: input.dashQueued };
    input.dashQueued = false;
    return frame;
  };

  // Edge-triggered one-shot actions, consumed by the main loop.
  input.consume = function (name) {
    if (name === "enter" && input.pressedEnter) {
      input.pressedEnter = false;
      return true;
    }
    if (name === "restart" && input.pressedRestart) {
      input.pressedRestart = false;
      return true;
    }
    if (name === "pause" && input.pressedPause) {
      input.pressedPause = false;
      return true;
    }
    return false;
  };

  return input;
}
