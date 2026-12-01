// Canvas drawing for NOVA HARVEST: backdrop, entities, HUD and screens.
//
// Everything is drawn on one 1280x720 canvas, HUD included, so a screenshot
// of the page is a screenshot of the whole game. No images, no fonts loaded
// over the network — system fonts only.

import { WORLD_W, WORLD_H, comboMultiplier } from "./world.mjs";

const FONT = '"Arial Black", "Segoe UI", Arial, sans-serif';
const BODY_FONT = '"Segoe UI", Arial, sans-serif';

function drawStarShard(ctx, x, y, r, rot, color, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.shadowColor = glow;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  const spikes = 4;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.38;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShip(ctx, x, y, angle, scale, thrust, time, invuln) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (invuln > 0 && Math.floor(time * 12) % 2 === 0) {
    ctx.globalAlpha = 0.35;
  }
  // Thruster flame.
  if (thrust > 0) {
    const flick = 14 + Math.sin(time * 42) * 5 + Math.sin(time * 91) * 3;
    const grad = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    grad.addColorStop(0, "rgba(255,210,80,0.95)");
    grad.addColorStop(1, "rgba(255,90,40,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: swept harvester dart.
  ctx.fillStyle = "#e8eef7";
  ctx.strokeStyle = "#ffd34d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-7, -4);
  ctx.lineTo(-16, 0);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = "#19b8d8";
  ctx.beginPath();
  ctx.arc(7, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  // Cargo prongs (the harvester claws).
  ctx.strokeStyle = "#ffd34d";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(24, -13);
  ctx.moveTo(14, 8);
  ctx.lineTo(24, 13);
  ctx.stroke();
  ctx.restore();
}

function drawComet(ctx, c) {
  // Fiery trail.
  if (c.trail.length > 1) {
    for (let i = 1; i < c.trail.length; i++) {
      const t = i / c.trail.length;
      ctx.strokeStyle = "rgba(255," + Math.floor(90 + 90 * t) + ",40," + (t * 0.55).toFixed(2) + ")";
      ctx.lineWidth = 1 + t * (c.r * 0.9);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(c.trail[i - 1].x, c.trail[i - 1].y);
      ctx.lineTo(c.trail[i].x, c.trail[i].y);
      ctx.stroke();
    }
  }
  const grad = ctx.createRadialGradient(c.x - c.r * 0.3, c.y - c.r * 0.3, 1, c.x, c.y, c.r);
  grad.addColorStop(0, "#ffe9a8");
  grad.addColorStop(0.45, "#ff9a3c");
  grad.addColorStop(1, "#c22e12");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(90,10,0,0.5)";
  ctx.beginPath();
  ctx.arc(c.x + c.r * 0.3, c.y + c.r * 0.2, c.r * 0.28, 0, Math.PI * 2);
  ctx.arc(c.x - c.r * 0.25, c.y + c.r * 0.35, c.r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, world) {
  // SCORE — top centre.
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 13px " + BODY_FONT;
  ctx.fillText("S C O R E", WORLD_W / 2, 26);
  ctx.fillStyle = "#ffffff";
  ctx.font = "42px " + FONT;
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 6;
  ctx.fillText(String(world.score), WORLD_W / 2, 66);
  ctx.shadowBlur = 0;
  if (world.combo >= 2) {
    ctx.fillStyle = "#ffd34d";
    ctx.font = "bold 19px " + FONT;
    ctx.fillText("COMBO x" + comboMultiplier(world.combo).toFixed(2).replace(/\.?0+$/, "") + "  ·  " + world.combo + " CHAIN", WORLD_W / 2, 94);
    // Combo timer bar.
    const w = 130;
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(WORLD_W / 2 - w / 2, 102, w, 5);
    ctx.fillStyle = "#ffd34d";
    ctx.fillRect(WORLD_W / 2 - w / 2, 102, w * Math.max(0, world.comboTimer / 2.5), 5);
  }

  // LIVES — top left corner.
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 13px " + BODY_FONT;
  ctx.fillText("L I V E S", 24, 26);
  for (let i = 0; i < 3; i++) {
    if (i < world.lives) {
      drawShip(ctx, 44 + i * 34, 52, 0, 0.85, 0, world.time, 0);
    } else {
      ctx.save();
      ctx.globalAlpha = 0.22;
      drawShip(ctx, 44 + i * 34, 52, 0, 0.85, 0, world.time, 0);
      ctx.restore();
    }
  }

  // WAVE — top right corner.
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 13px " + BODY_FONT;
  ctx.fillText("W A V E", WORLD_W - 24, 26);
  ctx.fillStyle = "#ffffff";
  ctx.font = "42px " + FONT;
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 6;
  ctx.fillText(String(world.wave), WORLD_W - 24, 66);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 13px " + BODY_FONT;
  ctx.fillText(world.collected + " / " + world.quota + " SHARDS", WORLD_W - 24, 92);

  // Dash readiness — bottom centre.
  const ready = world.ship.dashCd <= 0;
  ctx.textAlign = "center";
  ctx.fillStyle = ready ? "#7df9ff" : "rgba(255,255,255,0.45)";
  ctx.font = "bold 13px " + BODY_FONT;
  ctx.fillText(ready ? "DASH READY — SPACE / CLICK" : "DASH …", WORLD_W / 2, WORLD_H - 18);
  const bw = 120;
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.fillRect(WORLD_W / 2 - bw / 2, WORLD_H - 12, bw, 4);
  ctx.fillStyle = ready ? "#7df9ff" : "#5a7a8c";
  ctx.fillRect(WORLD_W / 2 - bw / 2, WORLD_H - 12, bw * (ready ? 1 : 1 - world.ship.dashCd / 1.2), 4);

  // Best — bottom right.
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = "600 13px " + BODY_FONT;
  ctx.fillText("BEST " + Math.max(world.best, world.score), WORLD_W - 24, WORLD_H - 18);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(5,8,24,0.78)";
  ctx.strokeStyle = "rgba(255,211,77,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();
}

export function render(ctx, world) {
  const t = world.time;
  ctx.save();
  if (world.shake > 0.3) {
    // Time-based wobble only: rendering must never consume the sim RNG.
    const sx = Math.sin(t * 127.1) * world.shake * 0.5;
    const sy = Math.cos(t * 149.7) * world.shake * 0.5;
    ctx.translate(sx, sy);
  }

  // Backdrop: deep-space gradient, nebulae, twinkling stars.
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  bg.addColorStop(0, "#070a1e");
  bg.addColorStop(0.55, "#0a1030");
  bg.addColorStop(1, "#12082a");
  ctx.fillStyle = bg;
  ctx.fillRect(-24, -24, WORLD_W + 48, WORLD_H + 48);
  for (const n of world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.color + "55");
    g.addColorStop(1, n.color + "00");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * s.tw + s.ph));
    ctx.globalAlpha = s.dim ? tw * 0.55 : tw;
    ctx.fillStyle = "#dfe8ff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Arena frame.
  ctx.strokeStyle = "rgba(125,249,255,0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, WORLD_W - 20, WORLD_H - 20);

  // Entities.
  for (const s of world.shards) {
    const pulse = s.nova ? 1 + 0.14 * Math.sin(t * 6 + s.rot) : 1;
    drawStarShard(ctx, s.x, s.y, s.r * pulse, s.rot, s.nova ? "#7df9ff" : "#ffd34d", s.nova ? "#7df9ff" : "#ffb52e");
  }
  for (const c of world.comets) drawComet(ctx, c);
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Ship (parked on the title screen, live in play).
  if (world.state !== "gameover") {
    drawShip(ctx, world.ship.x, world.ship.y, world.ship.angle, 1, world.ship.thrust, t, world.ship.invuln);
    if (world.ship.invuln > 0 && world.state === "playing") {
      ctx.strokeStyle = "rgba(125,249,255,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(world.ship.x, world.ship.y, 30 + Math.sin(t * 10) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Floating score popups.
  ctx.textAlign = "center";
  for (const p of world.popups) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.font = "bold 17px " + FONT;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  drawHud(ctx, world);

  // Wave banner.
  if (world.banner) {
    const a = Math.min(1, world.banner.t / 0.6);
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd34d";
    ctx.font = "54px " + FONT;
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = 10;
    ctx.fillText(world.banner.text, WORLD_W / 2, WORLD_H / 2 - 30);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px " + BODY_FONT;
    ctx.fillText(world.banner.sub, WORLD_W / 2, WORLD_H / 2 + 4);
    ctx.globalAlpha = 1;
  }

  // --- Screens ---
  if (world.state === "title") {
    ctx.fillStyle = "rgba(4,6,18,0.45)";
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    panel(ctx, WORLD_W / 2 - 330, 128, 660, 400);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd34d";
    ctx.font = "64px " + FONT;
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = 12;
    ctx.fillText("NOVA HARVEST", WORLD_W / 2, 218);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#7df9ff";
    ctx.font = "bold 20px " + BODY_FONT;
    ctx.fillText("Ride the shard storm. Dodge the comets.", WORLD_W / 2, 256);
    ctx.fillStyle = "#ffffff";
    ctx.font = "17px " + BODY_FONT;
    ctx.fillText("Fly through golden shards to harvest them — chain pickups", WORLD_W / 2, 306);
    ctx.fillText("fast to raise your combo multiplier. Nova shards are worth 50.", WORLD_W / 2, 332);
    ctx.fillText("Comets cost a life. Skim one for a CLOSE +25 bonus.", WORLD_W / 2, 358);
    ctx.fillStyle = "#ffd34d";
    ctx.font = "bold 17px " + BODY_FONT;
    ctx.fillText("WASD / ARROWS fly  ·  MOUSE steers  ·  SPACE / CLICK dash", WORLD_W / 2, 402);
    ctx.fillText("P pause  ·  R restart", WORLD_W / 2, 428);
    const blink = 0.65 + 0.35 * Math.sin(t * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px " + FONT;
    ctx.fillText("CLICK OR PRESS ENTER TO START", WORLD_W / 2, 486);
    ctx.globalAlpha = 1;
  }

  if (world.state === "paused") {
    ctx.fillStyle = "rgba(4,6,18,0.6)";
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "54px " + FONT;
    ctx.fillText("PAUSED", WORLD_W / 2, WORLD_H / 2 - 10);
    ctx.font = "bold 20px " + BODY_FONT;
    ctx.fillText("Press P to resume", WORLD_W / 2, WORLD_H / 2 + 30);
  }

  if (world.state === "gameover") {
    ctx.fillStyle = "rgba(4,6,18,0.55)";
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    panel(ctx, WORLD_W / 2 - 300, 150, 600, 380);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff5a3c";
    ctx.font = "60px " + FONT;
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = 12;
    ctx.fillText("GAME OVER", WORLD_W / 2, 238);
    ctx.shadowBlur = 0;
    if (world.newBest) {
      ctx.fillStyle = "#ffd34d";
      ctx.font = "bold 22px " + FONT;
      ctx.fillText("★ NEW BEST! ★", WORLD_W / 2, 280);
    }
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = "600 16px " + BODY_FONT;
    ctx.fillText("FINAL SCORE", WORLD_W / 2, 330);
    ctx.fillStyle = "#ffffff";
    ctx.font = "58px " + FONT;
    ctx.fillText(String(world.score), WORLD_W / 2, 392);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "18px " + BODY_FONT;
    ctx.fillText(
      "WAVE " + world.wave + "  ·  BEST " + world.best + "  ·  " + world.stats.nearMisses +
        (world.stats.nearMisses === 1 ? " CLOSE CALL" : " CLOSE CALLS"),
      WORLD_W / 2,
      436,
    );
    const blink = 0.65 + 0.35 * Math.sin(t * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 21px " + FONT;
    ctx.fillText("PRESS R OR CLICK TO PLAY AGAIN", WORLD_W / 2, 492);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}
