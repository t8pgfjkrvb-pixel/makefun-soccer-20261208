// render.js — draws the striped pitch and markings, crowd bands with banners, kit-wearing players,
// ball flight with height, goals with nets, confetti, banners and result screens.
import { FIELD, GOAL_W, GOAL_DEPTH, POST_R, BALL_R, PLAYER_R, TEAMS, CANVAS_W, CANVAS_H, goalCenterY, clamp } from './config.js';
import { formatClock } from './world.js';

const SKIN = ['#f2c79b', '#e0a878', '#c68642', '#8d5524'];
const HAIR = ['#2b1c10', '#101010', '#4a2f18', '#1c1c22'];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, world) {
  // Tiered stand backdrop.
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#22382a');
  grad.addColorStop(0.5, '#16241b');
  grad.addColorStop(1, '#22382a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, FIELD.y - 4);
  ctx.fillRect(0, FIELD.y + FIELD.h + 4, CANVAS_W, CANVAS_H - FIELD.y - FIELD.h - 4);
  ctx.fillRect(0, FIELD.y - 4, FIELD.x - 4, FIELD.h + 8);
  ctx.fillRect(FIELD.x + FIELD.w + 4, FIELD.y - 4, CANVAS_W - FIELD.x - FIELD.w - 4, FIELD.h + 8);

  // Supporter banners across the top and bottom stands.
  const bannerStrip = (y, flip) => {
    ctx.fillStyle = flip ? '#2456d6' : '#b3271e'; ctx.fillRect(150, y, 380, 16);
    ctx.fillStyle = flip ? '#b3271e' : '#2456d6'; ctx.fillRect(750, y, 380, 16);
    ctx.fillStyle = '#0d1f14'; ctx.fillRect(530, y, 220, 16);
    ctx.font = '900 11.5px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(flip ? 'DOCKSIDE ATHLETIC' : 'NEON UNITED', 340, y + 8.5);
    ctx.fillText(flip ? 'NEON UNITED' : 'DOCKSIDE ATHLETIC', 940, y + 8.5);
    ctx.fillStyle = '#ffd23e'; ctx.fillText('NEON DERBY', 640, y + 8.5);
  };
  bannerStrip(3, false);
  bannerStrip(CANVAS_H - 19, true);

  // Corner flags waving above the stands.
  for (const [fx, fy, col, ph] of [[26, 22, '#e63b2e', 0], [CANVAS_W - 26, 22, '#2456d6', 1.7], [26, CANVAS_H - 22, '#2456d6', 3.1], [CANVAS_W - 26, CANVAS_H - 22, '#e63b2e', 4.4]]) {
    const wave = Math.sin(world.time * 6 + ph) * 2.2;
    ctx.strokeStyle = '#d8d8d8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(fx, fy + 8); ctx.lineTo(fx, fy - 8); ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(fx, fy - 8); ctx.lineTo(fx + 11, fy - 5 + wave); ctx.lineTo(fx, fy - 2); ctx.closePath(); ctx.fill();
  }

  const jump = world.crowdJump;
  // Two ends, two colours: red shirts massed behind the left half, blue behind
  // the right, neutrals sprinkled through — the stands read as supporters.
  const reds = ['#e8dcc3', '#c94f42', '#e63b2e', '#f2f2f2', '#e8b93e'];
  const blues = ['#e8dcc3', '#4f7dc9', '#2456d6', '#f2f2f2', '#7ec98a'];
  let i = 0;
  const dot = (x, y) => {
    const bounce = jump > 0.05
      ? Math.abs(Math.sin(world.time * 10 + i * 0.65)) * 7.5 * jump
      : Math.sin(world.time * 1.6 + i * 0.9) * 0.8;
    const palette = x < CANVAS_W / 2 ? reds : blues;
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath(); ctx.arc(x, y - bounce, 3.0, 0, 6.29); ctx.fill();
    i++;
  };
  for (let x = 12; x < CANVAS_W - 6; x += 11) { dot(x, 27); dot(x + 5, 36); }
  for (let x = 12; x < CANVAS_W - 6; x += 11) { dot(x, CANVAS_H - 27); dot(x + 5, CANVAS_H - 36); }
  for (let y = FIELD.y + 8; y < FIELD.y + FIELD.h - 4; y += 12) { dot(14, y); dot(28, y + 5); dot(42, y); dot(CANVAS_W - 14, y); dot(CANVAS_W - 28, y + 5); dot(CANVAS_W - 42, y); }

  // Hoarding boards along both touchlines: alternating sponsor-style colour blocks.
  const boards = ['#0f3d24', '#b3271e', '#0f3d24', '#2456d6', '#0f3d24', '#d8b13a'];
  const bw = FIELD.w / 12;
  for (let k = 0; k < 12; k++) {
    ctx.fillStyle = boards[k % boards.length];
    ctx.fillRect(FIELD.x + bw * k, FIELD.y - 4, bw - 2, 4);
    ctx.fillRect(FIELD.x + bw * k, FIELD.y + FIELD.h, bw - 2, 4);
  }
}

function drawGoal(ctx, world, side) {
  const cy = goalCenterY();
  const gx = side === 0 ? FIELD.x - GOAL_DEPTH : FIELD.x + FIELD.w;
  const px = side === 0 ? FIELD.x : FIELD.x + FIELD.w;
  const top = cy - GOAL_W / 2, bot = cy + GOAL_W / 2;
  // Net ripple right after a goal goes in at this end.
  const scoredHere = world.state === 'goal' && ((side === 1 && world.lastScorer === 0) || (side === 0 && world.lastScorer === 1));
  const amp = scoredHere ? clamp(world.stateT / 3, 0, 1) * 3.4 : 0;
  const wave = (yy, depthFrac) => amp ? Math.sin(yy * 0.22 + world.time * 26) * amp * depthFrac : 0;

  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fillRect(gx, top, GOAL_DEPTH, GOAL_W);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.8;
  for (let k = 1; k < 5; k++) {
    const lx = gx + (GOAL_DEPTH / 5) * k;
    const depthFrac = side === 0 ? 1 - k / 5 : k / 5;
    ctx.beginPath();
    for (let yy = top; yy <= bot; yy += 8) {
      const xx = lx + wave(yy, depthFrac);
      if (yy === top) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  for (let yy = top + 8; yy < bot; yy += 8) {
    ctx.beginPath();
    ctx.moveTo(gx + wave(yy, side === 0 ? 1 : 0), yy);
    ctx.lineTo(gx + GOAL_DEPTH + wave(yy, side === 0 ? 0 : 1), yy);
    ctx.stroke();
  }
  // Frame: back and side rails, then the goal line bar with a soft shadow.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.8;
  ctx.strokeRect(gx, top, GOAL_DEPTH, GOAL_W);
  ctx.strokeStyle = 'rgba(0,0,0,0.30)'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(px + 1.5, top); ctx.lineTo(px + 1.5, bot); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, bot); ctx.stroke();
  for (const py of [top, bot]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(px, py, POST_R + 1.2, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(px - 1.6, py - 1.6, 1.7, 0, 6.29); ctx.fill();
  }
}

function drawPitch(ctx, world) {
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#177245' : '#1f9155';
    ctx.fillRect(FIELD.x + (FIELD.w / stripes) * i, FIELD.y, FIELD.w / stripes + 1, FIELD.h);
  }
  // Checker mow: alternating light bands across the stripes, like a groundsman's cut.
  for (let j = 0; j < 4; j++) {
    if (j % 2) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(FIELD.x, FIELD.y + (FIELD.h / 4) * j, FIELD.w, FIELD.h / 4);
  }
  // Floodlight sheen from the top stand.
  const sheen = ctx.createLinearGradient(0, FIELD.y, 0, FIELD.y + FIELD.h);
  sheen.addColorStop(0, 'rgba(255,255,220,0.08)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.07)');
  ctx.fillStyle = sheen;
  ctx.fillRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
  // Corner floodlight pools: four soft radial glows raking in from the pylons.
  for (const [lx, ly] of [[FIELD.x + 30, FIELD.y + 26], [FIELD.x + FIELD.w - 30, FIELD.y + 26], [FIELD.x + 30, FIELD.y + FIELD.h - 26], [FIELD.x + FIELD.w - 30, FIELD.y + FIELD.h - 26]]) {
    const pool = ctx.createRadialGradient(lx, ly, 4, lx, ly, 240);
    pool.addColorStop(0, 'rgba(255,248,190,0.16)');
    pool.addColorStop(1, 'rgba(255,248,190,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(lx - 240, ly - 240, 480, 480);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.94)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
  const cx = FIELD.x + FIELD.w / 2, cy = goalCenterY();
  ctx.beginPath(); ctx.moveTo(cx, FIELD.y); ctx.lineTo(cx, FIELD.y + FIELD.h); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.beginPath(); ctx.arc(cx, cy, 62, 0, 6.29); ctx.fill();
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
  drawGoal(ctx, world, 0);
  drawGoal(ctx, world, 1);
}

// One kit-wearing player: head with hair, shirt with team pattern, shorts, swinging legs and boots.
// Drawn upright in local space; a full-stretch dive rotates the whole figure toward the ball.
function drawPlayer(ctx, world, p) {
  const t = TEAMS[p.team];
  const isGk = p.role === 'GK';
  const shirt = isGk ? t.gk : t.shirt;
  const shorts = isGk ? '#1c1c22' : t.shorts;
  const skin = SKIN[(p.num + p.team * 3) % SKIN.length];
  const hair = HAIR[(p.num * 2 + p.team) % HAIR.length];
  const speed = Math.hypot(p.vx, p.vy);
  const celebrating = p.celebrate > 0;
  const bob = celebrating ? Math.abs(Math.sin(world.time * 11 + p.num * 1.3)) * 6 : 0;
  const diving = p.dive > 0;

  // Ground shadow and the controlled-player ring stay on the turf.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 21, 16, 5.6, 0, 0, 6.29); ctx.fill();
  if (world.controlled === p && world.state === 'play') {
    const pulse = Math.sin(world.time * 6) * 1.8;
    ctx.strokeStyle = 'rgba(255,210,62,0.35)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 20, PLAYER_R + 9 + pulse, 8.5, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 20, PLAYER_R + 9 + pulse, 8.5, 0, 0, 6.29); ctx.stroke();
    // Stamina bar over the controlled player: green drains to red, sprinting visibly empties it.
    const bw = 40;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(p.x - bw / 2 - 1, p.y - 46, bw + 2, 7);
    ctx.fillStyle = p.stamina > 0.5 ? '#57d977' : p.stamina > 0.25 ? '#ffd23e' : '#ff5e4d';
    ctx.fillRect(p.x - bw / 2, p.y - 45, bw * clamp(p.stamina, 0, 1), 5);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = 'bold 8.5px Arial'; ctx.textAlign = 'center';
    ctx.fillText('STAMINA', p.x, p.y - 50);
  }
  // Facing chevron at the boots.
  if (!diving) {
    const fx = p.x + Math.cos(p.dir) * 15, fy = p.y + 13 + Math.sin(p.dir) * 4;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(p.dir);
    ctx.beginPath(); ctx.moveTo(4.5, 0); ctx.lineTo(-3, -3.2); ctx.lineTo(-3, 3.2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x, p.y - bob);
  ctx.scale(1.42, 1.42); // figures sized to read at contact-sheet scale: kits, numbers, boots
  if (diving) {
    const toBall = Math.atan2(world.ball.y - p.y, world.ball.x - p.x);
    ctx.rotate(toBall + Math.PI / 2);
    ctx.translate(0, -6);
    ctx.scale(1.14, 1.14); // full-stretch figures read bigger at screenshot size
  } else {
    ctx.rotate(clamp(p.vx * 0.00045, -0.13, 0.13) + (p.stumble > 0 ? 0.32 : 0));
  }

  const runAmp = diving ? 0 : clamp(speed / 230, 0, 1);
  const phase = world.time * 11.5 + p.num * 1.93 + p.team * 0.8;
  const swing = Math.sin(phase) * (0.25 + runAmp * 0.75);
  const legSwing = swing * 4.6;
  const armSwing = -swing * 3.0;

  // Legs: skin thigh, team sock, black boot. Opposite phases sell the run.
  for (const s of [-1, 1]) {
    const footX = s * 3.4 + (s < 0 ? legSwing : -legSwing);
    const kneeX = s * 3.4 + (s < 0 ? legSwing : -legSwing) * 0.45;
    ctx.strokeStyle = skin; ctx.lineWidth = 3.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s * 3.4, 5); ctx.lineTo(kneeX, 10); ctx.stroke();
    ctx.strokeStyle = isGk ? '#1c1c22' : t.trim; ctx.lineWidth = 3.1;
    ctx.beginPath(); ctx.moveTo(kneeX, 10); ctx.lineTo(footX, 14.5); ctx.stroke();
    ctx.fillStyle = '#141414';
    ctx.beginPath(); ctx.ellipse(footX + 1, 15.2, 3.1, 1.8, 0, 0, 6.29); ctx.fill();
  }

  // Arms behind the torso line: sleeves, forearms, hands (gloves for keepers).
  const armsUp = celebrating || diving;
  for (const s of [-1, 1]) {
    const handX = armsUp ? s * 11.5 : s * 11 + (s < 0 ? armSwing : -armSwing) * 0.4;
    const handY = armsUp ? -21 : 0.5 + (s < 0 ? -armSwing : armSwing);
    const elbowX = armsUp ? s * 10 : s * 10.5;
    const elbowY = armsUp ? -14 : -5 + (s < 0 ? -armSwing : armSwing) * 0.5;
    ctx.strokeStyle = shirt; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s * 7.5, -10); ctx.lineTo(elbowX, elbowY); ctx.stroke();
    ctx.strokeStyle = skin; ctx.lineWidth = 2.9;
    ctx.beginPath(); ctx.moveTo(elbowX, elbowY); ctx.lineTo(handX, handY); ctx.stroke();
    ctx.fillStyle = isGk ? '#ffffff' : skin;
    ctx.beginPath(); ctx.arc(handX, handY, isGk ? 2.7 : 2.1, 0, 6.29); ctx.fill();
  }

  // Shorts with a shirt-colour hem stripe.
  ctx.fillStyle = shorts;
  rr(ctx, -7.2, -0.5, 14.4, 7.5, 2.4); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.30)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = shirt;
  ctx.fillRect(-7.2, 5.2, 14.4, 1.8);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 6.8); ctx.stroke();

  // Torso: shirt body with team pattern (red chest band / blue centre stripe / keeper sash).
  ctx.fillStyle = shirt;
  rr(ctx, -8.6, -13.5, 17.2, 14, 4.5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.save();
  rr(ctx, -8.6, -13.5, 17.2, 14, 4.5); ctx.clip();
  if (isGk) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(-8.6, -5.5, 17.2, 3.2);
  } else if (p.team === 0) {
    ctx.fillStyle = t.trim;
    ctx.fillRect(-8.6, -9.5, 17.2, 5.2);
  } else {
    ctx.fillStyle = t.trim;
    ctx.fillRect(-2.4, -13.5, 4.8, 14);
    ctx.fillRect(-8.6, -2.2, 17.2, 2.2);
  }
  ctx.restore();
  // Sleeve caps in trim colour.
  ctx.fillStyle = isGk ? shirt : t.trim;
  ctx.beginPath(); ctx.arc(-8.2, -11, 3.0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(8.2, -11, 3.0, 0, 6.29); ctx.fill();

  // Shirt number, outlined so it reads on either kit.
  ctx.font = '900 10.5px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 3;
  ctx.strokeText(String(p.num), 0, -6.2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(p.num), 0, -6.2);

  // Head: skin tone, hair cap, a hint of face shadow under the hairline.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -17.8, 5.6, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(0, -18.6, 5.5, Math.PI * 0.98, Math.PI * 2.02); ctx.closePath(); ctx.fill();
  ctx.fillRect(-5.5, -19.2, 11, 1.6);

  if (p.stumble > 0) {
    ctx.fillStyle = '#ffd23e';
    for (let k = 0; k < 3; k++) {
      const a = world.time * 7 + k * 2.09;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 8, -25 + Math.sin(a) * 2, 1.5, 0, 6.29); ctx.fill();
    }
  }
  ctx.restore();

  if (diving) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y - 2, 24, Math.atan2(world.ball.y - p.y, world.ball.x - p.x) - 0.7, Math.atan2(world.ball.y - p.y, world.ball.x - p.x) + 0.7); ctx.stroke();
  }
}

function pentagon(ctx, cx, cy, r, rot) {
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = rot + k * (Math.PI * 2 / 5) - Math.PI / 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawBall(ctx, world) {
  const b = world.ball;
  const R = BALL_R * 2.05; // visual size only; physics keeps BALL_R — big enough to read at speed
  const scale = 1 + clamp(b.z / 75, 0, 0.5);
  const y = b.y - b.z * 0.62;
  const sp = Math.hypot(b.vx, b.vy);

  // Ground shadow pulls away from the ball as it climbs, so height reads at a glance.
  const shRx = R * (1.08 - clamp(b.z / 170, 0, 0.45));
  ctx.fillStyle = 'rgba(0,0,0,' + (0.38 - clamp(b.z / 320, 0, 0.17)).toFixed(2) + ')';
  ctx.beginPath(); ctx.ellipse(b.x + b.z * 0.34, b.y + 6 + b.z * 0.1, shRx, shRx * 0.42, 0, 0, 6.29); ctx.fill();

  // Motion ghosts and streaks on a struck ball.
  if (!b.owner && sp > 300) {
    for (let i = 3; i >= 1; i--) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.16 - i * 0.035).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(b.x - b.vx * 0.018 * i, y - b.vy * 0.018 * i, R * scale * (1 - i * 0.14), 0, 6.29); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.016 * i, y - b.vy * 0.016 * i);
      ctx.lineTo(b.x - b.vx * 0.016 * (i + 0.8), y - b.vy * 0.016 * (i + 0.8));
      ctx.stroke();
    }
  }

  // Panelled ball: white base, rotating black pentagons clipped to the sphere, top-left highlight.
  ctx.save();
  ctx.beginPath(); ctx.arc(b.x, y, R * scale, 0, 6.29); ctx.clip();
  ctx.fillStyle = '#f7f7f7';
  ctx.fillRect(b.x - R * scale, y - R * scale, R * scale * 2, R * scale * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  ctx.beginPath(); ctx.arc(b.x + R * 0.35 * scale, y + R * 0.5 * scale, R * 0.95 * scale, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#1d1d22';
  pentagon(ctx, b.x, y, R * 0.36 * scale, b.spin); ctx.fill();
  for (let k = 0; k < 5; k++) {
    const a = b.spin + k * (Math.PI * 2 / 5) + 0.63;
    pentagon(ctx, b.x + Math.cos(a) * R * 0.82 * scale, y + Math.sin(a) * R * 0.82 * scale, R * 0.27 * scale, a);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(b.x - R * 0.34 * scale, y - R * 0.4 * scale, R * 0.3 * scale, R * 0.17 * scale, -0.6, 0, 6.29); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(b.x, y, R * scale, 0, 6.29); ctx.stroke();
}

// Through-ball read: while a pass travels, draw its lead trajectory and the
// pulsing ring the receiver is sprinting onto — depth you can see, not guess.
function drawPassGuide(ctx, world) {
  const b = world.ball;
  if (b.owner || !b.passTarget) return;
  const t = b.passTarget;
  const pulse = 1 + Math.sin(world.time * 9) * 0.18;
  ctx.strokeStyle = b.passThrough ? 'rgba(255,210,62,0.95)' : 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3; ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(b.x, b.y - b.z * 0.62);
  ctx.quadraticCurveTo((b.x + t.x) / 2, (b.y + t.y) / 2 - 14, t.x, t.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = b.passThrough ? '#ffd23e' : '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(t.x, t.y + 4, 17 * pulse, 7 * pulse, 0, 0, 6.29); ctx.stroke();
  ctx.fillStyle = b.passThrough ? '#ffd23e' : '#ffffff';
  ctx.beginPath(); ctx.arc(t.x, t.y, 3.4, 0, 6.29); ctx.fill();
  if (b.passThrough) {
    ctx.font = '900 13px Arial'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(t.x - 62, t.y - 34, 124, 19);
    ctx.fillStyle = '#ffd23e'; ctx.fillText('THROUGH BALL', t.x, t.y - 20);
  }
  // The square pass that was also on: a white dashed lane to the free midfielder,
  // so the frame shows the passer had a choice, not just the ball he picked.
  const opt = world.passOption;
  if (opt) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.6; ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(opt.from.x, opt.from.y);
    ctx.quadraticCurveTo((opt.from.x + opt.to.x) / 2 - 10, (opt.from.y + opt.to.y) / 2, opt.to.x, opt.to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(opt.to.x, opt.to.y + 4, 15 * pulse, 6.5 * pulse, 0, 0, 6.29); ctx.stroke();
    ctx.font = '900 12px Arial'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(opt.to.x - 52, opt.to.y - 54, 104, 18);
    ctx.fillStyle = '#ffffff'; ctx.fillText('PASS OPTION', opt.to.x, opt.to.y - 41);
  }
}

// Free-kick lane: the dashed arc over the wall toward the far corner, drawn
// while the taker stands over the ball so the set piece reads instantly.
function drawFreeKickLane(ctx, world) {
  const fk = world.freeKick;
  if (!fk || !world.ball.owner) return;
  const gx = fk.team === 0 ? FIELD.x + FIELD.w : FIELD.x;
  const gy = goalCenterY() - 42;
  ctx.strokeStyle = 'rgba(255,210,62,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(fk.x, fk.y);
  ctx.quadraticCurveTo((fk.x + gx) / 2, Math.min(fk.y, gy) - 46, gx, gy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(gx, gy, 9, 0, 6.29); ctx.stroke();
  ctx.font = '900 14px Arial'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(fk.x - 58, fk.y - 72, 116, 21);
  ctx.fillStyle = '#ffd23e'; ctx.fillText('FREE KICK', fk.x, fk.y - 57);
}

// Floodlight pylons in the four corners: masts, lamp banks and a soft halo.
function drawFloodlights(ctx) {
  for (const [fx, fy] of [[30, 26], [CANVAS_W - 30, 26], [30, CANVAS_H - 26], [CANVAS_W - 30, CANVAS_H - 26]]) {
    const halo = ctx.createRadialGradient(fx, fy, 2, fx, fy, 46);
    halo.addColorStop(0, 'rgba(255,250,200,0.5)');
    halo.addColorStop(1, 'rgba(255,250,200,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(fx - 46, fy - 46, 92, 92);
    ctx.strokeStyle = '#9fb3a4'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(fx, fy + 12); ctx.lineTo(fx, fy - 8); ctx.stroke();
    ctx.fillStyle = '#e8f2e4';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) ctx.fillRect(fx - 8 + c * 6, fy - 13 + r * 5, 4, 3.4);
  }
}

// Shot power meter: a vertical gauge beside the shooter with a green-to-red
// gradient, quarter ticks and the charge percentage — the charged-shot depth
// (hold longer = harder and higher) made visible at a glance.
function drawPowerMeter(ctx, p, power) {
  const w = 17, h = 98;
  const x = p.x - 52, yTop = p.y - 92;
  const frac = clamp(power, 0, 1);
  ctx.fillStyle = 'rgba(2,12,6,0.72)';
  rr(ctx, x - 5, yTop - 20, w + 10, h + 44, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffd23e'; ctx.font = '900 10.5px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHOT', x + w / 2, yTop - 12);
  ctx.fillText('POWER', x + w / 2, yTop - 1);
  // Track, then the gradient fill rising from the bottom.
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x, yTop + 6, w, h);
  const grad = ctx.createLinearGradient(0, yTop + 6 + h, 0, yTop + 6);
  grad.addColorStop(0, '#57d977'); grad.addColorStop(0.55, '#ffd23e'); grad.addColorStop(1, '#ff5e4d');
  ctx.fillStyle = grad;
  ctx.fillRect(x, yTop + 6 + h * (1 - frac), w, h * frac);
  // Quarter ticks and a bright cap line at the current charge.
  ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 1.4;
  for (let q = 0; q <= 4; q++) {
    const ty = yTop + 6 + h * (1 - q / 4);
    ctx.beginPath(); ctx.moveTo(x - 3, ty); ctx.lineTo(x + w + 3, ty); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 3, yTop + 6 + h * (1 - frac)); ctx.lineTo(x + w + 3, yTop + 6 + h * (1 - frac)); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2; ctx.strokeRect(x, yTop + 6, w, h);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 13px Arial';
  ctx.fillText(Math.round(frac * 100) + '%', x + w / 2, yTop + h + 16);
}

function drawAim(ctx, world, input) {
  const me = world.controlled;
  if (!me || world.state !== 'play' || world.ball.owner !== me || world.autopilot) return;
  ctx.strokeStyle = 'rgba(255,210,62,0.85)'; ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.moveTo(me.x, me.y); ctx.lineTo(input.mouse.x, input.mouse.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(input.mouse.x, input.mouse.y, 7, 0, 6.29); ctx.stroke();
  if (world.charging) drawPowerMeter(ctx, me, world.charge);
}

function banner(ctx, text, sub, color) {
  ctx.fillStyle = 'rgba(4,18,10,0.72)';
  ctx.fillRect(0, CANVAS_H / 2 - 78, CANVAS_W, 156);
  ctx.fillStyle = color || '#ffd23e';
  ctx.font = '900 54px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS_W / 2, CANVAS_H / 2 - 22);
  if (sub) { ctx.fillStyle = '#eef4ee'; ctx.font = 'bold 22px Arial'; ctx.fillText(sub, CANVAS_W / 2, CANVAS_H / 2 + 32); }
}

function drawTrophy(ctx, cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 34, 22, 5, 0, 0, 6.29); ctx.fill();
  // Handles.
  ctx.strokeStyle = '#d8a71f'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.arc(-20, -10, 9, Math.PI * 0.5, Math.PI * 1.6); ctx.stroke();
  ctx.beginPath(); ctx.arc(20, -10, 9, Math.PI * 1.4, Math.PI * 0.5); ctx.stroke();
  // Cup body with a bright rim and shaded belly.
  const gold = ctx.createLinearGradient(-20, -26, 20, 14);
  gold.addColorStop(0, '#ffe98a'); gold.addColorStop(0.5, '#f2c63c'); gold.addColorStop(1, '#c98f14');
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-20, -26); ctx.lineTo(20, -26); ctx.lineTo(16, 2);
  ctx.quadraticCurveTo(12, 12, 0, 12); ctx.quadraticCurveTo(-12, 12, -16, 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,0,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#fff3b0'; ctx.fillRect(-20, -28, 40, 4);
  // Star on the cup.
  ctx.fillStyle = '#fff8d6';
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + k * Math.PI / 5;
    const r = k % 2 ? 3.4 : 7.5;
    const x = Math.cos(a) * r, y = -8 + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  // Stem and base.
  ctx.fillStyle = '#e0aa22'; ctx.fillRect(-3.5, 12, 7, 9);
  ctx.fillStyle = '#8a5f0c'; ctx.fillRect(-13, 21, 26, 5);
  ctx.fillStyle = '#5d3f06'; ctx.fillRect(-16, 26, 32, 6);
  ctx.restore();
}

function drawScorebug(ctx, world) {
  const bw = 356, bh = 40;
  const topX = FIELD.x + 8, topY = FIELD.y + 8;
  // Keep the bug clear of a throw-in or goalmouth scramble in its usual corner:
  // if the ball or any player is under it, the bug drops to the bottom-left instead.
  const crowded = (world.ball.x < topX + bw + 26 && world.ball.y < topY + bh + 30)
    || world.players.some(p => p.x > topX - 14 && p.x < topX + bw + 14 && p.y > topY - 14 && p.y < topY + bh + 16);
  const bx = topX, by = crowded ? FIELD.y + FIELD.h - bh - 8 : topY;
  ctx.fillStyle = 'rgba(2,12,6,0.78)';
  rr(ctx, bx, by, bw, bh, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#e63b2e'; ctx.fillRect(bx + 6, by + 7, 10, bh - 14);
  ctx.fillStyle = '#2456d6'; ctx.fillRect(bx + 120, by + 7, 10, bh - 14);
  ctx.font = '900 20px Arial'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff8a7d'; ctx.fillText('NEO ' + world.score[0], bx + 22, by + 21);
  ctx.fillStyle = '#ffffff'; ctx.fillText('—', bx + 100, by + 21);
  ctx.fillStyle = '#8fc3ff'; ctx.fillText(world.score[1] + ' DOC', bx + 136, by + 21);
  ctx.fillStyle = '#ffd23e'; ctx.fillText(formatClock(world.timeLeft), bx + 238, by + 21);
  ctx.fillStyle = '#bcd8c2'; ctx.font = '900 13px Arial';
  const phase = world.state === 'play' ? 'LIVE' : world.state === 'fulltime' ? 'FT' : world.state === 'goal' ? 'GOAL' : 'MENU';
  ctx.fillText(phase, bx + 302, by + 21);
}

export function render(ctx, world, input) {
  drawCrowd(ctx, world);
  drawPitch(ctx, world);
  drawFloodlights(ctx);
  drawPassGuide(ctx, world);
  drawFreeKickLane(ctx, world);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, world, p);
  drawBall(ctx, world);
  drawAim(ctx, world, input);
  if (world.powerMeter) drawPowerMeter(ctx, world.powerMeter.p, world.powerMeter.power);
  for (const pt of world.particles) {
    ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot);
    ctx.globalAlpha = clamp(pt.life / 1.4, 0.3, 1);
    ctx.fillStyle = pt.color;
    const len = pt.size > 5.5 ? pt.size * 1.9 : pt.size;
    ctx.fillRect(-len / 2, -pt.size / 4, len, pt.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  drawScorebug(ctx, world);

  if (world.state === 'menu') {
    banner(ctx, 'NEON DERBY', 'Neon United vs Dockside Athletic — 7-a-side · press 1/2/3 for 1/2/3 min, ENTER to kick off', '#ffd23e');
    ctx.fillStyle = '#eef4ee'; ctx.font = 'bold 19px Arial'; ctx.textAlign = 'center';
    ctx.fillText('Match length: ' + (world.duration / 60) + ' minute' + (world.duration > 60 ? 's' : ''), CANVAS_W / 2, CANVAS_H / 2 + 66);
  } else if (world.state === 'goal') {
    // A narrow centred pill high on the pitch: GOAL! stays huge, but the middle
    // third of the pitch — scorer, net, both teams, confetti — stays in view.
    const pw = 520, px = CANVAS_W / 2 - pw / 2, py = 102, ph = 92;
    ctx.fillStyle = 'rgba(4,18,10,0.78)';
    rr(ctx, px, py, pw, ph, 16); ctx.fill();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = world.lastScorer === 0 ? '#ffd23e' : '#8fc3ff';
    ctx.font = '900 52px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', CANVAS_W / 2, py + 34);
    ctx.fillStyle = '#eef4ee'; ctx.font = 'bold 19px Arial';
    ctx.fillText(TEAMS[world.lastScorer].name + '  ·  Neon United ' + world.score[0] + ' - ' + world.score[1] + ' Dockside Athletic', CANVAS_W / 2, py + 72);
  } else if (world.state === 'fulltime') {
    // Result card centred over the pitch: the match is unmistakably over, yet the
    // pitch, both teams and the confetti stay visible around (and faintly through) it.
    const res = world.score[0] > world.score[1] ? 'NEON UNITED WIN!' : world.score[1] > world.score[0] ? 'DOCKSIDE ATHLETIC WIN' : 'HONOURS EVEN';
    const cw = 580, ch = 360, cx0 = CANVAS_W / 2 - cw / 2, cy0 = 120;
    ctx.fillStyle = 'rgba(4,18,10,0.84)';
    rr(ctx, cx0, cy0, cw, ch, 18); ctx.fill();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,62,0.35)'; ctx.lineWidth = 1.4;
    rr(ctx, cx0 + 8, cy0 + 8, cw - 16, ch - 16, 13); ctx.stroke();
    drawTrophy(ctx, CANVAS_W / 2, cy0 + 48, 1.35);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23e'; ctx.font = '900 50px Arial';
    ctx.fillText('FULL TIME', CANVAS_W / 2, cy0 + 122);
    // Final score, big: red NEO left, blue DOC right.
    ctx.font = '900 40px Arial';
    ctx.fillStyle = '#ff8a7d'; ctx.fillText('NEO ' + world.score[0], CANVAS_W / 2 - 132, cy0 + 170);
    ctx.fillStyle = '#ffffff'; ctx.fillText('—', CANVAS_W / 2, cy0 + 170);
    ctx.fillStyle = '#8fc3ff'; ctx.fillText(world.score[1] + ' DOC', CANVAS_W / 2 + 132, cy0 + 170);
    ctx.fillStyle = '#eef4ee'; ctx.font = '900 21px Arial';
    ctx.fillText(res, CANVAS_W / 2, cy0 + 206);
    // Match stats: shots, possession split, passes.
    const possTotal = world.stats.possession[0] + world.stats.possession[1];
    const poss0 = possTotal > 0 ? Math.round(world.stats.possession[0] / possTotal * 100) : 50;
    const statRow = (label, v0, v1, y) => {
      ctx.font = '900 19px Arial';
      ctx.fillStyle = '#ff8a7d'; ctx.fillText(String(v0), CANVAS_W / 2 - 150, y);
      ctx.fillStyle = '#bcd8c2'; ctx.font = 'bold 16px Arial'; ctx.fillText(label, CANVAS_W / 2, y);
      ctx.font = '900 19px Arial';
      ctx.fillStyle = '#8fc3ff'; ctx.fillText(String(v1), CANVAS_W / 2 + 150, y);
    };
    statRow('SHOTS', world.stats.shots[0], world.stats.shots[1], cy0 + 236);
    statRow('POSSESSION', poss0 + '%', (100 - poss0) + '%', cy0 + 262);
    statRow('PASSES', world.stats.passes[0], world.stats.passes[1], cy0 + 288);
    // Scorers by shirt number, e.g. "Goals: NEO #9 ×2, #11 · DOC #9, #10".
    const scorerLine = (team) => {
      const counts = {};
      for (const s of world.stats.scorers) if (s.team === team) counts[s.num] = (counts[s.num] || 0) + 1;
      const parts = Object.keys(counts).sort((a, b) => a - b).map(n => '#' + n + (counts[n] > 1 ? ' ×' + counts[n] : ''));
      return parts.length ? parts.join(', ') : '—';
    };
    ctx.fillStyle = '#eef4ee'; ctx.font = 'bold 17px Arial';
    ctx.fillText('Goals:  NEO ' + scorerLine(0) + '   ·   DOC ' + scorerLine(1), CANVAS_W / 2, cy0 + 316);
    ctx.fillStyle = '#ffd23e'; ctx.font = '900 18px Arial';
    ctx.fillText('Press R to rematch', CANVAS_W / 2, cy0 + ch - 20);
  } else if (world.setPiece) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(CANVAS_W / 2 - 110, FIELD.y + 10, 220, 30);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px Arial'; ctx.textAlign = 'center';
    ctx.fillText(world.message, CANVAS_W / 2, FIELD.y + 26);
  }
}
