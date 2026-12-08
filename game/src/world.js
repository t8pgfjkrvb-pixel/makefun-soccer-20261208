// world.js — match state and rules: kickoff, possession, tackles, goals, set pieces, clock and full time.
import { FIELD, FORMATION, PLAYER_SPEED, SPRINT_SPEED, CONTROL_R, BALL_R, PLAYER_R, DEFAULT_DURATION, fieldX, fieldY, goalCenterY, clamp, dist, norm } from './config.js';
import { makeBall, stepBall, stepPlayer, separatePlayers, passTo, shootBall, kickBall } from './physics.js';
import { aiIntent, goalkeeperIntent } from './ai.js';
import { makeRng } from './random.js';
import { sfx } from './audio.js';

export function createWorld(seed) {
  const world = {
    rng: makeRng(seed || 12345),
    time: 0, state: 'menu', // menu | play | goal | fulltime
    duration: DEFAULT_DURATION, timeLeft: DEFAULT_DURATION,
    score: [0, 0], players: [], ball: makeBall(),
    controlled: null, charge: 0, charging: false,
    stateT: 0, message: 'Press ENTER to kick off', lastScorer: -1,
    particles: [], crowdJump: 0, autopilot: false, setPiece: null, freeKick: null,
    powerMeter: null, passOption: null, lastShooter: null,
    stats: { shots: [0, 0], passes: [0, 0], possession: [0, 0], scorers: [] },
  };
  for (let team = 0; team < 2; team++) {
    for (const f of FORMATION) {
      world.players.push({
        team, role: f.role, num: f.num, home: { x: f.x, y: f.y },
        x: 0, y: 0, vx: 0, vy: 0, dir: team === 0 ? 0 : Math.PI,
        stamina: 1, tackleCd: 0, stumble: 0, dive: 0, decideT: 0, celebrate: 0,
      });
    }
  }
  resetKickoff(world, 0);
  world.state = 'menu';
  return world;
}

export function resetKickoff(world, kickingTeam) {
  for (const p of world.players) {
    const nx = p.team === 0 ? p.home.x : 1 - p.home.x;
    p.x = fieldX(nx); p.y = fieldY(p.home.y);
    p.vx = 0; p.vy = 0; p.dir = p.team === 0 ? 0 : Math.PI; p.celebrate = 0;
  }
  const fw = world.players.find(p => p.team === kickingTeam && p.role === 'FW');
  fw.x = fieldX(0.5) + (kickingTeam === 0 ? -14 : 14); fw.y = goalCenterY();
  world.ball.x = fieldX(0.5); world.ball.y = goalCenterY();
  world.ball.z = 0; world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
  world.ball.owner = fw; world.ball.lastTouch = kickingTeam;
  world.setPiece = null;
  pickControlled(world);
}

export function startMatch(world) {
  world.score = [0, 0]; world.timeLeft = world.duration; world.time = 0;
  world.stats = { shots: [0, 0], passes: [0, 0], possession: [0, 0], scorers: [] };
  world.powerMeter = null; world.passOption = null; world.lastShooter = null;
  resetKickoff(world, 0);
  world.state = 'play'; world.message = 'Kick off!';
  sfx.whistle(false);
}

function pickControlled(world) {
  const ball = world.ball;
  if (ball.owner && ball.owner.team === 0) { world.controlled = ball.owner; return; }
  let best = null, bd = 1e9;
  for (const p of world.players) {
    if (p.team !== 0 || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  world.controlled = best;
}

function aimPoint(world, input, p) {
  if (world.autopilot) {
    const gx = p.team === 0 ? FIELD.x + FIELD.w : FIELD.x;
    return { x: gx, y: goalCenterY() };
  }
  return { x: input.mouse.x, y: input.mouse.y };
}

function doPass(world, p, input, through) {
  const aim = aimPoint(world, input, p);
  let best = null, bs = -1e9;
  for (const q of world.players) {
    if (q.team !== p.team || q === p || q.role === 'GK') continue;
    const toQ = norm(q.x - p.x, q.y - p.y);
    const toAim = norm(aim.x - p.x, aim.y - p.y);
    const align = toQ.x * toAim.x + toQ.y * toAim.y;
    const d = dist(p.x, p.y, q.x, q.y);
    const score = align * 220 - d * 0.18 + (through ? (q.x - p.x) * (p.team === 0 ? 1 : -1) * 0.35 : 0);
    if (score > bs) { bs = score; best = q; }
  }
  if (best) {
    passTo(world.ball, p, best, through);
    world.stats.passes[p.team]++;
    sfx.pass();
  }
}

function doShoot(world, p, input, power) {
  const aim = aimPoint(world, input, p);
  shootBall(world.ball, p, aim.x, aim.y, power);
  world.stats.shots[p.team]++;
  world.lastShooter = p;
  sfx.kick(power);
}

function tryTackle(world, p, slide) {
  const ball = world.ball;
  if (!ball.owner || ball.owner.team === p.team || p.tackleCd > 0 || p.stumble > 0) return;
  const reach = slide ? 46 : 30;
  const d = dist(p.x, p.y, ball.owner.x, ball.owner.y);
  if (d > reach) { if (slide) { p.tackleCd = 0.7; p.stumble = 0.35; } return; }
  const carrier = ball.owner;
  const winChance = slide ? 0.72 : 0.58;
  p.tackleCd = slide ? 0.9 : 0.5;
  sfx.tackle();
  if (world.rng() < winChance) {
    ball.owner = p; ball.lastTouch = p.team;
    carrier.stumble = 0.45;
    if (slide) p.stumble = 0.25;
  } else {
    p.stumble = slide ? 0.6 : 0.3;
    if (slide && world.rng() < 0.3) {
      // Foul: a real free kick — play pauses, a two-man wall forms 90px away,
      // and the fouled team restarts from the spot (see awardFreeKick).
      awardFreeKick(world, carrier.team, carrier.x, carrier.y);
    }
  }
}

// Goalkeeper save check: a fast, low ball within reach gets parried or caught.
function gkSave(world, gk, dt) {
  const ball = world.ball;
  if (ball.owner || ball.z > 24) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  const towardGoal = gk.team === 0 ? ball.vx < -60 : ball.vx > 60;
  const d = dist(gk.x, gk.y, ball.x, ball.y);
  if (towardGoal && d < 62 && speed > 200) {
    gk.dive = 0.55;
    const catchChance = speed < 430 ? 0.55 : 0.22;
    sfx.save();
    if (world.rng() < catchChance) {
      ball.owner = gk; ball.lastTouch = gk.team; ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
      world.message = 'Saved and held!';
      setTimeout(() => {
        if (ball.owner === gk && world.state === 'play') {
          const mate = world.players.filter(q => q.team === gk.team && q.role !== 'GK')
            .sort((a, b) => dist(b.x, b.y, gk.x, gk.y) - dist(a.x, a.y, gk.x, gk.y))[0];
          if (mate) { passTo(ball, gk, mate, false); }
        }
      }, 700);
    } else {
      const away = gk.team === 0 ? 1 : -1;
      kickBall(ball, away * 0.7, (ball.y < gk.y ? -1 : 1) * 0.9, 330, 120, gk);
      world.message = 'Parried away!';
    }
    return;
  }
  // Smother a slow loose ball at the keeper's feet.
  if (d < CONTROL_R + 6 && speed < 240 && ball.loose <= 0) {
    ball.owner = gk; ball.lastTouch = gk.team; ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
  }
}

// Foul restart: ball on the spot, taker behind it, and the defending team
// builds a two-man wall on the line to goal. The renderer draws the dashed
// shooting lane while world.freeKick is live; the taker shoots or passes out.
export function awardFreeKick(world, team, x, y) {
  const bx = clamp(x, FIELD.x + 40, FIELD.x + FIELD.w - 40);
  const by = clamp(y, FIELD.y + 30, FIELD.y + FIELD.h - 30);
  world.ball.x = bx; world.ball.y = by;
  world.ball.z = 0; world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
  world.ball.passTarget = null; world.ball.shotTrail = false;
  const taker = world.players.filter(p => p.team === team && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, bx, by) - dist(b.x, b.y, bx, by))[0];
  taker.x = bx + (team === 0 ? -18 : 18); taker.y = by;
  taker.dir = team === 0 ? 0 : Math.PI;
  world.ball.owner = taker; world.ball.lastTouch = team;
  const gx = team === 0 ? FIELD.x + FIELD.w : FIELD.x;
  const wall = world.players.filter(p => p.team !== team && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, bx, by) - dist(b.x, b.y, bx, by)).slice(0, 2);
  const n = norm(gx - bx, goalCenterY() - by);
  wall.forEach((p, i) => {
    p.x = bx + n.x * 92; p.y = by + n.y * 92 + (i === 0 ? -21 : 21);
    p.vx = 0; p.vy = 0; p.dir = Math.atan2(by - p.y, bx - p.x);
  });
  world.freeKick = { team, x: bx, y: by, t: 2.4 };
  world.message = 'Foul! Free kick';
  sfx.whistle(false);
}

function awardSetPiece(world, kind, team, x, y) {
  world.setPiece = { kind, team, t: 0.9 };
  world.ball.x = clamp(x, FIELD.x + 10, FIELD.x + FIELD.w - 10);
  world.ball.y = clamp(y, FIELD.y + 10, FIELD.y + FIELD.h - 10);
  world.ball.z = 0; world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
  const taker = world.players.filter(p => p.team === team && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, world.ball.x, world.ball.y) - dist(b.x, b.y, world.ball.x, world.ball.y))[0];
  taker.x = world.ball.x + (team === 0 ? -16 : 16); taker.y = world.ball.y;
  taker.dir = team === 0 ? 0 : Math.PI;
  world.ball.owner = taker; world.ball.lastTouch = team;
  world.message = kind === 'corner' ? 'Corner kick' : kind === 'goalkick' ? 'Goal kick' : 'Throw-in';
}

function handleOut(world, ev) {
  const ball = world.ball;
  const last = ball.lastTouch;
  const other = 1 - last;
  if (ev === 'out-top' || ev === 'out-bottom') {
    awardSetPiece(world, 'throw', other, ball.x, ev === 'out-top' ? FIELD.y + 8 : FIELD.y + FIELD.h - 8);
  } else {
    // Behind a goal: corner if the defending team touched last, else goal kick.
    const leftSide = ev === 'out-left';
    const defendingTeam = leftSide ? 0 : 1;
    if (last === defendingTeam) {
      awardSetPiece(world, 'corner', other, leftSide ? FIELD.x + 12 : FIELD.x + FIELD.w - 12, ball.y < goalCenterY() ? FIELD.y + 12 : FIELD.y + FIELD.h - 12);
    } else {
      awardSetPiece(world, 'goalkick', defendingTeam, leftSide ? FIELD.x + 90 : FIELD.x + FIELD.w - 90, goalCenterY());
    }
  }
  sfx.whistle(false);
}

function onGoal(world, scoringTeam) {
  world.score[scoringTeam]++;
  world.lastScorer = scoringTeam;
  const scorerNum = world.lastShooter && world.lastShooter.team === scoringTeam ? world.lastShooter.num : 9;
  world.stats.scorers.push({ team: scoringTeam, num: scorerNum });
  world.state = 'goal'; world.stateT = 3.0;
  world.crowdJump = 1;
  world.message = scoringTeam === 0 ? 'GOAL! Neon United score!' : 'Goal for Dockside Athletic';
  for (const p of world.players) if (p.team === scoringTeam) p.celebrate = 3.0;
  spawnConfetti(world);
  if (scoringTeam === 0) sfx.cheer(); else sfx.groan();
  sfx.whistle(false);
}

export function spawnConfetti(world) {
  const colors = ['#ffd23e', '#ff6b5e', '#5eb2ff', '#57d977', '#ffffff', '#ff9ff3'];
  for (let i = 0; i < 230; i++) {
    world.particles.push({
      x: FIELD.x + world.rng() * FIELD.w, y: FIELD.y - 10 - world.rng() * 90,
      vx: (world.rng() - 0.5) * 100, vy: 50 + world.rng() * 170,
      life: 2.8 + world.rng() * 1.6, color: colors[i % colors.length], size: 3 + world.rng() * 5, rot: world.rng() * 6.28,
    });
  }
}

function stepParticles(world, dt) {
  for (const pt of world.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 130 * dt; pt.rot += dt * 5; pt.life -= dt;
  }
  world.particles = world.particles.filter(pt => pt.life > 0 && pt.y < FIELD.y + FIELD.h + 30);
  world.crowdJump = Math.max(0, world.crowdJump - dt * 0.35);
}

export function updateWorld(world, input, dt) {
  world.time += dt;
  stepParticles(world, dt);

  if (world.state === 'menu') {
    if (input.consume('dur1')) { world.duration = 60; world.timeLeft = 60; }
    if (input.consume('dur2')) { world.duration = 120; world.timeLeft = 120; }
    if (input.consume('dur3')) { world.duration = 180; world.timeLeft = 180; }
    if (input.consume('start') || input.consume('pass')) startMatch(world);
    idleDrift(world, dt);
    return;
  }
  if (world.state === 'fulltime') {
    if (input.consume('restart') || input.consume('start')) startMatch(world);
    idleDrift(world, dt);
    return;
  }
  if (world.state === 'goal') {
    world.stateT -= dt;
    for (const p of world.players) {
      if (p.celebrate > 0) { p.celebrate -= dt; stepPlayer(p, 0, Math.sin(world.time * 10 + p.num) * 30, dt); }
    }
    stepBall(world.ball, dt);
    if (world.stateT <= 0) {
      if (world.timeLeft <= 0) finishMatch(world);
      else { resetKickoff(world, 1 - world.lastScorer); world.state = 'play'; world.message = 'Back to the centre spot'; }
    }
    return;
  }

  // ---- play ----
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) { world.timeLeft = 0; finishMatch(world); return; }
  if (world.ball.owner) world.stats.possession[world.ball.owner.team] += dt; // feeds the full-time possession split
  if (world.setPiece) { world.setPiece.t -= dt; if (world.setPiece.t <= 0) world.setPiece = null; }
  if (world.freeKick) { world.freeKick.t -= dt; if (world.freeKick.t <= 0 || !world.ball.owner) world.freeKick = null; }

  pickControlled(world);
  const me = world.controlled;
  const ball = world.ball;

  // Human actions.
  if (!world.autopilot && me) {
    const sprinting = input.sprint && me.stamina > 0.05;
    const speed = sprinting ? SPRINT_SPEED : PLAYER_SPEED;
    const mag = Math.hypot(input.axisX, input.axisY) || 1;
    stepPlayer(me, (input.axisX / mag) * speed * (input.axisX || input.axisY ? 1 : 0), (input.axisY / mag) * speed * (input.axisX || input.axisY ? 1 : 0), dt);
    if (sprinting && (input.axisX || input.axisY)) me.stamina = clamp(me.stamina - dt * 0.22, 0, 1);
    else me.stamina = clamp(me.stamina + dt * 0.07, 0, 1);
    if (ball.owner === me) {
      const aim = aimPoint(world, input, me);
      me.dir = Math.atan2(aim.y - me.y, aim.x - me.x);
      if (input.consume('pass')) doPass(world, me, input, false);
      else if (input.consume('through')) doPass(world, me, input, true);
      else if (input.consume('shootDown')) { world.charging = true; world.charge = 0; }
    } else {
      if (input.consume('pass')) tryTackle(world, me, false);
      if (input.consume('through')) tryTackle(world, me, true);
    }
    if (world.charging) {
      world.charge = clamp(world.charge + dt * 1.5, 0, 1);
      if (input.consume('shootUp')) {
        if (ball.owner === me) doShoot(world, me, input, 0.25 + world.charge * 0.75);
        world.charging = false; world.charge = 0;
      }
    }
  }

  // AI for everyone else (and for the whole player team under autopilot).
  for (const p of world.players) {
    if (!world.autopilot && p === me) continue;
    if (p.role === 'GK') {
      const it = goalkeeperIntent(world, p);
      stepPlayer(p, it.vx, it.vy, dt);
      if (ball.owner !== p) gkSave(world, p, dt);
      else p.dir = p.team === 0 ? 0 : Math.PI;
      continue;
    }
    if (p.stumble > 0) { stepPlayer(p, 0, 0, dt); continue; }
    const it = aiIntent(world, p, dt);
    const carrierSpeedCap = ball.owner === p ? 0.88 : 1;
    stepPlayer(p, it.vx * carrierSpeedCap, it.vy * carrierSpeedCap, dt);
    p.stamina = clamp(p.stamina + dt * 0.05, 0, 1);
    if (it.action === 'pass' && it.target) { passTo(ball, p, it.target, false); world.stats.passes[p.team]++; sfx.pass(); }
    else if (it.action === 'through' && it.target) { passTo(ball, p, it.target, true); world.stats.passes[p.team]++; sfx.pass(); }
    else if (it.action === 'shoot') { shootBall(ball, p, it.aimX, it.aimY, it.power); world.stats.shots[p.team]++; world.lastShooter = p; sfx.kick(it.power); }
    // AI tackles when close to an opposing carrier.
    if (ball.owner && ball.owner.team !== p.team && dist(p.x, p.y, ball.owner.x, ball.owner.y) < 30) {
      tryTackle(world, p, world.rng() < 0.3);
    }
  }

  // Loose-ball pickup: nearest eligible player takes control of a slow, low ball.
  if (!ball.owner && ball.loose <= 0 && ball.z < 16) {
    let best = null, bd = CONTROL_R + 4;
    for (const p of world.players) {
      if (p.stumble > 0) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      const speed = Math.hypot(ball.vx, ball.vy);
      const reach = speed > 420 ? CONTROL_R * 0.55 : bd;
      if (d < reach && d < bd + 30) { if (d < bd || !best) { bd = Math.min(bd, d); best = p; } }
    }
    if (best && bd < CONTROL_R + 6) {
      ball.owner = best; ball.lastTouch = best.team; ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
      best.dir = best.team === 0 ? 0 : Math.PI;
    }
  }

  separatePlayers(world.players);
  const ev = stepBall(ball, dt);
  if (ev === 'goal0') onGoal(world, 0);
  else if (ev === 'goal1') onGoal(world, 1);
  else if (ev === 'post') { sfx.post(); world.message = 'Off the post!'; }
  else if (ev) handleOut(world, ev);
}

function finishMatch(world) {
  world.state = 'fulltime';
  world.message = world.score[0] > world.score[1] ? 'Full time — Neon United win!' :
    world.score[1] > world.score[0] ? 'Full time — Dockside Athletic win' : 'Full time — honours even';
  sfx.whistle(true);
  if (world.score[0] >= world.score[1]) { sfx.cheer(); spawnConfetti(world); }
}

function idleDrift(world, dt) {
  for (const p of world.players) {
    const nx = p.team === 0 ? p.home.x : 1 - p.home.x;
    const tx = fieldX(nx), ty = fieldY(p.home.y) + Math.sin(world.time * 1.2 + p.num) * 4;
    stepPlayer(p, (tx - p.x) * 2, (ty - p.y) * 2, dt);
  }
  if (world.ball.owner) stepBall(world.ball, dt);
}

export function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
