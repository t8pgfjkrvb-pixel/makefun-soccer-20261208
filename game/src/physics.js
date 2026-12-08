// physics.js — ball flight, friction and bounce; player motion; kicks, shots with height, and post rebounds.
import { FIELD, GOAL_W, GOAL_DEPTH, POST_R, BALL_R, BALL_FRICTION, BALL_GRAVITY, goalCenterY, clamp, norm, dist } from './config.js';

export function makeBall() {
  return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, lastTouch: 0, loose: 0, passTarget: null, passThrough: false, shotTrail: false };
}

export function kickBall(ball, dirX, dirY, speed, lift, kicker) {
  const d = norm(dirX, dirY);
  ball.vx = d.x * speed; ball.vy = d.y * speed;
  ball.vz = lift; ball.z = Math.max(ball.z, lift > 0 ? 2 : 0);
  ball.owner = null; ball.loose = 0.12;
  ball.passTarget = null; ball.passThrough = false; ball.shotTrail = false;
  if (kicker) ball.lastTouch = kicker.team;
}

// Ground pass with lead: aim where the receiver will be, speed scaled to distance.
// The lead point is kept on the ball so the renderer can draw the through-ball
// trajectory and the ring the receiver is running onto.
export function passTo(ball, from, target, through) {
  const lead = through ? 0.55 : 0.32;
  const tx = target.x + target.vx * lead + (through ? (target.team === 0 ? 90 : -90) : 0);
  const ty = target.y + target.vy * lead;
  const d = dist(from.x, from.y, tx, ty);
  const speed = clamp(d * 2.1, 260, through ? 640 : 560);
  kickBall(ball, tx - from.x, ty - from.y, speed, through ? 60 : 0, from);
  ball.passTarget = { x: tx, y: ty };
  ball.passThrough = !!through;
}

// Charged shot: power 0..1 drives speed and launch height (lobbed at high power).
export function shootBall(ball, from, aimX, aimY, power) {
  const speed = 430 + power * 520;
  const lift = power * power * 330;
  kickBall(ball, aimX - from.x, aimY - from.y, speed, lift, from);
  ball.shotTrail = true;
}

// Posts as circles at both goal mouths.
export function postPositions() {
  const cy = goalCenterY(), half = GOAL_W / 2;
  return [
    { x: FIELD.x, y: cy - half }, { x: FIELD.x, y: cy + half },
    { x: FIELD.x + FIELD.w, y: cy - half }, { x: FIELD.x + FIELD.w, y: cy + half },
  ];
}

// Advance the ball one step. Returns an event string: 'goal0'|'goal1'|'post'|'out-top'|'out-bottom'|'out-left'|'out-right'|null.
// goal0 means team 0 scored (ball entered the right-hand goal it attacks).
export function stepBall(ball, dt) {
  if (ball.owner) {
    const o = ball.owner;
    const ahead = 16;
    ball.x = o.x + Math.cos(o.dir) * ahead;
    ball.y = o.y + Math.sin(o.dir) * ahead;
    ball.z = 0; ball.vx = o.vx; ball.vy = o.vy; ball.vz = 0;
    ball.spin += Math.hypot(o.vx, o.vy) * dt * 0.06;
    return null;
  }
  ball.loose = Math.max(0, ball.loose - dt);
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  ball.z += ball.vz * dt; ball.vz -= BALL_GRAVITY * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -160) { ball.vz = -ball.vz * 0.45; ball.vx *= 0.86; ball.vy *= 0.86; }
    else ball.vz = 0;
  }
  const decay = Math.exp(-BALL_FRICTION * dt * (ball.z > 1 ? 0.25 : 1));
  ball.vx *= decay; ball.vy *= decay;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.05;
  if (Math.hypot(ball.vx, ball.vy) < 4 && ball.z === 0) { ball.vx = 0; ball.vy = 0; }

  // Post rebounds (only when the ball is low enough to hit the frame).
  if (ball.z < 26) {
    for (const p of postPositions()) {
      const d = dist(ball.x, ball.y, p.x, p.y);
      if (d < BALL_R + POST_R && d > 0.01) {
        const nx = (ball.x - p.x) / d, ny = (ball.y - p.y) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * 0.72;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.72;
        ball.x = p.x + nx * (BALL_R + POST_R + 1);
        ball.y = p.y + ny * (BALL_R + POST_R + 1);
        return 'post';
      }
    }
  }
  const cy = goalCenterY(), half = GOAL_W / 2;
  const inMouth = Math.abs(ball.y - cy) < half - 2 && ball.z < 30;
  if (ball.x < FIELD.x - GOAL_DEPTH * 0.4 && inMouth) return 'goal1';
  if (ball.x > FIELD.x + FIELD.w + GOAL_DEPTH * 0.4 && inMouth) return 'goal0';
  if (ball.y < FIELD.y - BALL_R) return 'out-top';
  if (ball.y > FIELD.y + FIELD.h + BALL_R) return 'out-bottom';
  if (ball.x < FIELD.x - BALL_R && !inMouth) return 'out-left';
  if (ball.x > FIELD.x + FIELD.w + BALL_R && !inMouth) return 'out-right';
  // Net backstop: a scored ball settles inside the net instead of flying away.
  if (inMouth) {
    if (ball.x < FIELD.x - GOAL_DEPTH + BALL_R) { ball.x = FIELD.x - GOAL_DEPTH + BALL_R; ball.vx = 0; }
    if (ball.x > FIELD.x + FIELD.w + GOAL_DEPTH - BALL_R) { ball.x = FIELD.x + FIELD.w + GOAL_DEPTH - BALL_R; ball.vx = 0; }
  }
  return null;
}

// Integrate one player's movement toward a desired velocity with acceleration and pitch bounds.
export function stepPlayer(p, wantVx, wantVy, dt) {
  const accel = 1400;
  p.vx += clamp(wantVx - p.vx, -accel * dt, accel * dt);
  p.vy += clamp(wantVy - p.vy, -accel * dt, accel * dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  const m = 14;
  p.x = clamp(p.x, FIELD.x - 6, FIELD.x + FIELD.w + 6);
  p.y = clamp(p.y, FIELD.y + 4, FIELD.y + FIELD.h - 4);
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 25) p.dir = Math.atan2(p.vy, p.vx);
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  p.stumble = Math.max(0, (p.stumble || 0) - dt);
  p.dive = Math.max(0, (p.dive || 0) - dt);
  return sp;
}

// Soft separation so players do not stack on one spot.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      const d = dist(a.x, a.y, b.x, b.y);
      const min = 21;
      if (d < min && d > 0.01) {
        const push = (min - d) / 2, nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
    }
  }
}
