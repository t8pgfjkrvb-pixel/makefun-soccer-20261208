// ai.js — teammate runs and support, opponent pressing and counter-attacks, and goalkeeper positioning/diving.
import { FIELD, GOAL_W, AI_SPEED, GK_SPEED, SPRINT_SPEED, fieldX, fieldY, goalCenterY, clamp, dist, norm } from './config.js';

function attackDir(team) { return team === 0 ? 1 : -1; }
function ownGoalX(team) { return team === 0 ? FIELD.x : FIELD.x + FIELD.w; }
function targetGoalX(team) { return team === 0 ? FIELD.x + FIELD.w : FIELD.x; }

// Formation anchor that slides with the ball so teams stay compact and keep width.
// With seven a side each lane keeps its own width: the front pair drift inside their
// half of the pitch (9 left-of-centre, 11 right), the midfield pair sway gently in
// their lanes, so the two lines never collapse onto one spot.
export function anchorFor(world, p) {
  const ballNx = (world.ball.x - FIELD.x) / FIELD.w;
  let nx = p.home.x + (ballNx - 0.5) * 0.18;
  let ny = p.home.y + ((world.ball.y - FIELD.y) / FIELD.h - 0.5) * 0.12;
  if (p.role === 'FW') {
    ny = p.home.y + Math.sin(world.time * 0.7 + p.num) * 0.08; // drift within his front-line lane
    nx = p.home.x + (ballNx - 0.5) * 0.22; // strikers ride higher with the ball
  } else if (p.role === 'MF') {
    ny = p.home.y + Math.sin(world.time * 0.5 + p.num * 1.7) * 0.045; // gentle lane sway, width kept
  }
  nx = clamp(nx, 0.03, 0.97); ny = clamp(ny, 0.06, 0.94);
  const x = p.team === 0 ? fieldX(nx) : fieldX(1 - nx);
  return { x, y: fieldY(ny) };
}

function moveToward(p, tx, ty, speed) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 6) return { vx: 0, vy: 0 };
  const n = norm(tx - p.x, ty - p.y);
  const s = speed * clamp(d / 60, 0.25, 1);
  return { vx: n.x * s, vy: n.y * s };
}

function nearestOpponent(world, p) {
  let best = null, bd = 1e9;
  for (const q of world.players) {
    if (q.team === p.team || q.role === 'GK') continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bd) { bd = d; best = q; }
  }
  return { player: best, dist: bd };
}

function bestPassTarget(world, p, through) {
  let best = null, bs = -1e9;
  for (const q of world.players) {
    if (q.team !== p.team || q === p || q.role === 'GK') continue;
    const ahead = (q.x - p.x) * attackDir(p.team);
    const d = dist(p.x, p.y, q.x, q.y);
    const space = nearestOpponent(world, q).dist;
    const score = ahead * 0.9 + space * 0.8 - d * 0.25 + (through ? ahead * 0.6 : 0);
    if (score > bs) { bs = score; best = q; }
  }
  return best;
}

// Goalkeeper: hold the line tracking ball height, rush loose balls in the box, dive at shots.
export function goalkeeperIntent(world, p) {
  const ball = world.ball;
  const gx = ownGoalX(p.team) + (p.team === 0 ? 16 : -16);
  const cy = goalCenterY();
  const ballNearBox = Math.abs(ball.x - ownGoalX(p.team)) < 240;
  if (!ball.owner && ballNearBox && ball.z < 20 && Math.hypot(ball.vx, ball.vy) < 260) {
    return moveToward(p, ball.x, ball.y, GK_SPEED); // rush and smother
  }
  const ty = cy + clamp((ball.y - cy) * 0.55, -GOAL_W / 2 + 8, GOAL_W / 2 - 8);
  const tx = gx + clamp((Math.abs(ball.x - gx) < 320 ? 14 : 4), 0, 16) * (p.team === 0 ? 1 : -1);
  return moveToward(p, tx, ty, GK_SPEED);
}

// Main AI decision for one outfield player. Returns desired velocity plus an optional ball action.
export function aiIntent(world, p, dt) {
  const ball = world.ball;
  const dir = attackDir(p.team);
  const rng = world.rng;
  p.decideT = (p.decideT || 0) - dt;

  // --- With the ball: dribble into space, pass under pressure, shoot in range. ---
  if (ball.owner === p) {
    const gx = targetGoalX(p.team), gy = goalCenterY() + (rng() - 0.5) * 40;
    const distGoal = dist(p.x, p.y, gx, gy);
    const press = nearestOpponent(world, p);
    if (p.decideT <= 0) {
      p.decideT = 0.35 + rng() * 0.3;
      if (distGoal < 300 && Math.abs(p.y - goalCenterY()) < 190) {
        return { vx: p.vx, vy: p.vy, action: 'shoot', aimX: gx, aimY: gy, power: clamp(1 - distGoal / 420, 0.35, 0.95) };
      }
      if (press.dist < 85 || rng() < 0.22) {
        const through = rng() < 0.35;
        const t = bestPassTarget(world, p, through);
        if (t) return { vx: p.vx, vy: p.vy, action: through ? 'through' : 'pass', target: t };
      }
    }
    // Dribble: head for goal, veer away from the nearest presser.
    let tx = gx, ty = goalCenterY() + Math.sin(world.time * 1.3 + p.num * 2) * 70;
    if (press.player && press.dist < 130) {
      ty = p.y + (p.y < press.player.y ? -120 : 120);
      tx = p.x + dir * 160;
    }
    return moveToward(p, tx, clamp(ty, FIELD.y + 30, FIELD.y + FIELD.h - 30), SPRINT_SPEED * 0.82);
  }

  const owner = ball.owner;
  const myTeamHasBall = owner && owner.team === p.team;

  // --- Teammate of the carrier: make a run, offer width and a passing lane. ---
  if (myTeamHasBall) {
    const a = anchorFor(world, p);
    const runX = a.x + dir * (p.role === 'FW' ? 150 : 60);
    const runY = a.y + (p.y < goalCenterY() ? -40 : 40);
    return moveToward(p, clamp(runX, FIELD.x + 20, FIELD.x + FIELD.w - 20), clamp(runY, FIELD.y + 24, FIELD.y + FIELD.h - 24), AI_SPEED * 1.05);
  }

  // --- Defending: nearest presses the carrier, next goalside, rest hold shape. ---
  if (owner && owner.team !== p.team) {
    const mates = world.players.filter(q => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, owner.x, owner.y) - dist(b.x, b.y, owner.x, owner.y));
    const rank = mates.indexOf(p);
    if (rank === 0) {
      const lead = 0.12;
      return moveToward(p, owner.x + owner.vx * lead, owner.y + owner.vy * lead, SPRINT_SPEED * 0.9);
    }
    if (rank === 1) {
      const gx = ownGoalX(p.team);
      return moveToward(p, (owner.x + gx) / 2, owner.y + (p.y < owner.y ? -50 : 50), AI_SPEED * 1.1);
    }
    const a = anchorFor(world, p);
    return moveToward(p, a.x - dir * 40, a.y, AI_SPEED);
  }

  // --- Loose ball: closest two chase, others take shape. ---
  const mates = world.players.filter(q => q.team === p.team && q.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  if (mates.indexOf(p) <= 1) {
    const t = 0.18;
    return moveToward(p, ball.x + ball.vx * t, ball.y + ball.vy * t, SPRINT_SPEED * 0.92);
  }
  const a = anchorFor(world, p);
  return moveToward(p, a.x, a.y, AI_SPEED);
}
