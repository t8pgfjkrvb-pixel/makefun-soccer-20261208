// render.js — draws the striped pitch and markings, crowd bands, players, ball flight, banners and result screens.
import { FIELD, GOAL_W, GOAL_DEPTH, POST_R, BALL_R, PLAYER_R, TEAMS, CANVAS_W, CANVAS_H, goalCenterY, clamp } from './config.js';
import { formatClock } from './world.js';

function drawCrowd(ctx, world) {
  ctx.fillStyle = '#1b2a20';
  ctx.fillRect(0, 0, CANVAS_W, FIELD.y - 4);
  ctx.fillRect(0, FIELD.y + FIELD.h + 4, CANVAS_W, CANVAS_H - FIELD.y - FIELD.h - 4);
  ctx.fillRect(0, FIELD.y - 4, FIELD.x - 4, FIELD.h + 8);
  ctx.fillRect(FIELD.x + FIELD.w + 4, FIELD.y - 4, CANVAS_W - FIELD.x - FIELD.w - 4, FIELD.h + 8);
  const jump = world.crowdJump;
  const colors = ['#e8dcc3', '#c94f42', '#4f7dc9', '#e8b93e', '#7ec98a', '#d8d8d8'];
  let i = 0;
  const dot = (x, y) => {
    const bounce = jump > 0.05 ? Math.abs(Math.sin(world.time * 9 + i * 0.7)) * 5 * jump : Math.sin(world.time * 1.4 + i) * 0.7;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath(); ctx.arc(x, y - bounce, 3.1, 0, 6.29); ctx.fill();
    i++;
  };
  for (let x = 14; x < CANVAS_W - 8; x += 13) { dot(x, 14); dot(x + 6, 28); }
  for (let x = 14; x < CANVAS_W - 8; x += 13) { dot(x, CANVAS_H - 26); dot(x + 6, CANVAS_H - 12); }
  for (let y = FIELD.y + 10; y < FIELD.y + FIELD.h; y += 14) { dot(16, y); dot(32, y + 6); dot(CANVAS_W - 16, y); dot(CANVAS_W - 32, y + 6); }
  // Hoardings with original slogans.
  ctx.fillStyle = '#0f3d24';
  ctx.fillRect(FIELD.x, FIELD.y - 4, FIELD.w, 4);
  ctx.fillRect(FIELD.x, FIELD.y + FIELD.h, FIELD.w, 4);
}

function drawPitch(ctx) {
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#177245' : '#1c854f';
    ctx.fillRect(FIELD.x + (FIELD.w / stripes) * i, FIELD.y, FIELD.w / stripes + 1, FIELD.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
  const cx = FIELD.x + FIELD.w / 2, cy = goalCenterY();
  ctx.beginPath(); ctx.moveTo(cx, FIELD.y); ctx.lineTo(cx, FIELD.y + FIELD.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 62, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, 6.29); ctx.fill();
  const boxW = 150, boxH = 270, sixW = 62, sixH = 150;
  for (const side of [0, 1]) {
    const gx = side === 0 ? FIELD.x : FIELD.x + FIELD.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? gx : gx - boxW, cy - boxH / 2, boxW, boxH);
    ctx.strokeRect(side === 0 ? gx : gx - sixW, cy - sixH / 2, sixW, sixH);
    ctx.beginPath(); ctx.arc(gx + dir * 104, cy, 3.5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(gx + dir * 104, cy, 52, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93); ctx.stroke();
  }
  for (const [px, py, a0, a1] of [
    [FIELD.x, FIELD.y, 0, Math.PI / 2],
    [FIELD.x + FIELD.w, FIELD.y, Math.PI / 2, Math.PI],
    [FIELD.x, FIELD.y + FIELD.h, -Math.PI / 2, 0],
    [FIELD.x + FIELD.w, FIELD.y + FIELD.h, Math.PI, Math.PI * 1.5],
  ]) {
    ctx.beginPath(); ctx.arc(px, py, 12, a0, a1); ctx.stroke();
  }
  // Goals: net box + posts.
  for (const side of [0, 1]) {
    const gx = side === 0 ? FIELD.x - GOAL_DEPTH : FIELD.x + FIELD.w;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, cy - GOAL_W / 2, GOAL_DEPTH, GOAL_W);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(gx + (GOAL_DEPTH / 4) * i, cy - GOAL_W / 2); ctx.lineTo(gx + (GOAL_DEPTH / 4) * i, cy + GOAL_W / 2); ctx.stroke(); }
    ctx.fillStyle = '#ffffff';
    const px = side === 0 ? FIELD.x : FIELD.x + FIELD.w;
    for (const py of [cy - GOAL_W / 2, cy + GOAL_W / 2]) { ctx.beginPath(); ctx.arc(px, py, POST_R, 0, 6.29); ctx.fill(); }
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(px, cy - GOAL_W / 2); ctx.lineTo(px, cy + GOAL_W / 2); ctx.stroke();
  }
}

function drawPlayer(ctx, world, p) {
  const t = TEAMS[p.team];
  const bob = p.celebrate > 0 ? Math.abs(Math.sin(world.time * 11 + p.num)) * 7 : 0;
  const diveLean = p.dive > 0 ? (p.y < world.ball.y ? 1 : -1) * 10 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 8, PLAYER_R, PLAYER_R * 0.45, 0, 0, 6.29); ctx.fill();
  const x = p.x, y = p.y - bob;
  // Controlled ring.
  if (world.controlled === p && world.state === 'play') {
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, PLAYER_R + 5 + Math.sin(world.time * 6) * 1.5, 0, 6.29); ctx.stroke();
  }
  // Body: shirt with trim band, shorts hint, head.
  ctx.fillStyle = p.role === 'GK' ? t.gk : t.shirt;
  ctx.beginPath(); ctx.arc(x, y, PLAYER_R, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = t.trim;
  ctx.fillRect(x - PLAYER_R + 2, y - 2.5, PLAYER_R * 2 - 4, 5);
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(x, y - 2, 5.2, 0, 6.29); ctx.fill();
  // Direction tick.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(p.dir) * (PLAYER_R + 4), y + Math.sin(p.dir) * (PLAYER_R + 4)); ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), x, y + 7.5);
  if (p.dive > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y + diveLean, PLAYER_R + 8, 0, 6.29); ctx.stroke();
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  const scale = 1 + b.z / 55;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(b.x + b.z * 0.12, b.y + 5, BALL_R * (1 - clamp(b.z / 220, 0, 0.4)), BALL_R * 0.45, 0, 0, 6.29); ctx.fill();
  const y = b.y - b.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, y, BALL_R * scale, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#222';
  for (let i = 0; i < 3; i++) {
    const a = b.spin + i * 2.09;
    ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * BALL_R * 0.5 * scale, y + Math.sin(a) * BALL_R * 0.5 * scale, 1.9 * scale, 0, 6.29); ctx.fill();
  }
  // Speed streaks keep a fast ball readable.
  const sp = Math.hypot(b.vx, b.vy);
  if (!b.owner && sp > 380) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.016 * i, y - b.vy * 0.016 * i);
      ctx.lineTo(b.x - b.vx * 0.016 * (i + 0.7), y - b.vy * 0.016 * (i + 0.7));
      ctx.stroke();
    }
  }
}

function drawAim(ctx, world, input) {
  const me = world.controlled;
  if (!me || world.state !== 'play' || world.ball.owner !== me || world.autopilot) return;
  ctx.strokeStyle = 'rgba(255,210,62,0.85)'; ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.moveTo(me.x, me.y); ctx.lineTo(input.mouse.x, input.mouse.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(input.mouse.x, input.mouse.y, 7, 0, 6.29); ctx.stroke();
  if (world.charging) {
    const w = 64;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(me.x - w / 2, me.y - 34, w, 9);
    ctx.fillStyle = world.charge > 0.75 ? '#ff5e4d' : '#ffd23e';
    ctx.fillRect(me.x - w / 2 + 1, me.y - 33, (w - 2) * world.charge, 7);
  }
}

function banner(ctx, text, sub, color) {
  ctx.fillStyle = 'rgba(4,18,10,0.72)';
  ctx.fillRect(0, CANVAS_H / 2 - 78, CANVAS_W, 156);
  ctx.fillStyle = color || '#ffd23e';
  ctx.font = '900 54px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS_W / 2, CANVAS_H / 2 - 22);
  if (sub) { ctx.fillStyle = '#eef4ee'; ctx.font = 'bold 22px Arial'; ctx.fillText(sub, CANVAS_W / 2, CANVAS_H / 2 + 32); }
}

export function render(ctx, world, input) {
  drawCrowd(ctx, world);
  drawPitch(ctx);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, world, p);
  drawBall(ctx, world);
  drawAim(ctx, world, input);
  for (const pt of world.particles) {
    ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot);
    ctx.fillStyle = pt.color; ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
    ctx.restore();
  }
  // In-canvas mini scorebug (DOM HUD mirrors it; screenshots read either).
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fillRect(FIELD.x + 8, FIELD.y + 8, 300, 34);
  ctx.font = 'bold 17px Arial'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff8a7d'; ctx.fillText('NEO ' + world.score[0], FIELD.x + 18, FIELD.y + 26);
  ctx.fillStyle = '#ffffff'; ctx.fillText('—', FIELD.x + 92, FIELD.y + 26);
  ctx.fillStyle = '#8fc3ff'; ctx.fillText(world.score[1] + ' DOC', FIELD.x + 112, FIELD.y + 26);
  ctx.fillStyle = '#ffd23e'; ctx.fillText(formatClock(world.timeLeft), FIELD.x + 210, FIELD.y + 26);
  ctx.fillStyle = '#bcd8c2'; ctx.font = 'bold 12px Arial';
  ctx.fillText(world.state === 'play' ? 'LIVE' : world.state.toUpperCase(), FIELD.x + 262, FIELD.y + 26);

  if (world.state === 'menu') {
    banner(ctx, 'NEON DERBY', 'Neon United vs Dockside Athletic — 5-a-side · press 1/2/3 for 1/2/3 min, ENTER to kick off', '#ffd23e');
    ctx.fillStyle = '#eef4ee'; ctx.font = 'bold 19px Arial'; ctx.textAlign = 'center';
    ctx.fillText('Match length: ' + (world.duration / 60) + ' minute' + (world.duration > 60 ? 's' : ''), CANVAS_W / 2, CANVAS_H / 2 + 66);
  } else if (world.state === 'goal') {
    banner(ctx, world.lastScorer === 0 ? 'GOAL!' : 'GOAL', TEAMS[world.lastScorer].name + '  ·  Neon United ' + world.score[0] + ' - ' + world.score[1] + ' Dockside Athletic', world.lastScorer === 0 ? '#ffd23e' : '#8fc3ff');
  } else if (world.state === 'fulltime') {
    const res = world.score[0] > world.score[1] ? 'NEON UNITED WIN!' : world.score[1] > world.score[0] ? 'DOCKSIDE ATHLETIC WIN' : 'HONOURS EVEN';
    banner(ctx, 'FULL TIME', res + '  ·  ' + world.score[0] + ' - ' + world.score[1] + '  ·  Shots ' + world.stats.shots[0] + '-' + world.stats.shots[1] + '  ·  press R to play again', '#ffd23e');
  } else if (world.setPiece) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(CANVAS_W / 2 - 110, FIELD.y + 10, 220, 30);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px Arial'; ctx.textAlign = 'center';
    ctx.fillText(world.message, CANVAS_W / 2, FIELD.y + 26);
  }
}
