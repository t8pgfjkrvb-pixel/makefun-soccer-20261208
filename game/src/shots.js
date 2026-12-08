// shots.js — deterministic screenshot scenes: real rules plus autopilot drive the match to each framed moment.
import { FIELD, fieldX, fieldY, goalCenterY, dist } from './config.js';
import { startMatch, resetKickoff, updateWorld, spawnConfetti } from './world.js';
import { shootBall } from './physics.js';

const dummyInput = {
  keys: new Set(), mouse: { x: 640, y: 300, down: false }, pressed: new Set(),
  axisX: 0, axisY: 0, sprint: false,
  poll() {}, consume() { return false; }, clearPressed() {},
};

function run(world, steps) {
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) updateWorld(world, dummyInput, dt);
}

function player(world, team, role, nth) {
  return world.players.filter(p => p.team === team && p.role === role)[nth || 0];
}

function place(p, nx, ny, dir) {
  p.x = fieldX(nx); p.y = fieldY(ny); p.vx = 0; p.vy = 0;
  if (dir !== undefined) p.dir = dir;
}

// cover: open midfield panorama — ball with the Neon midfielder near the centre circle,
// both teams stretched across the full width, nobody stacked on the ball.
function cover(world) {
  startMatch(world);
  world.score = [1, 1];
  world.timeLeft = 74;
  world.autopilot = true;
  const stage = () => {
    place(player(world, 0, 'GK'), 0.07, 0.5, 0);
    place(player(world, 0, 'DF', 0), 0.30, 0.20, -0.3);
    place(player(world, 0, 'DF', 1), 0.30, 0.80, 0.3);
    place(player(world, 0, 'MF'), 0.50, 0.44, -0.25);
    place(player(world, 0, 'FW'), 0.68, 0.28, -0.2);
    place(player(world, 1, 'GK'), 0.93, 0.5, Math.PI);
    place(player(world, 1, 'DF', 0), 0.75, 0.22, Math.PI + 0.3);
    place(player(world, 1, 'DF', 1), 0.75, 0.78, Math.PI - 0.3);
    place(player(world, 1, 'MF'), 0.62, 0.66, Math.PI + 0.5);
    place(player(world, 1, 'FW'), 0.37, 0.74, Math.PI - 0.4);
    const mf = player(world, 0, 'MF');
    mf.decideT = 3; // carrier keeps dribbling through the framed moment instead of passing instantly
    world.ball.owner = mf; world.ball.x = mf.x + 16; world.ball.y = mf.y;
    world.ball.z = 0; world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
    world.controlled = mf;
  };
  const framed = () => {
    if (world.state !== 'play' || !world.ball.owner || world.ball.owner.team !== 0 || world.ball.owner.role === 'GK') return false;
    const nx = (world.ball.x - FIELD.x) / FIELD.w;
    if (nx < 0.42 || nx > 0.62) return false;
    const carrier = world.ball.owner;
    for (const p of world.players) {
      if (p.team === 1 && dist(p.x, p.y, carrier.x, carrier.y) < 68) return false;
    }
    for (let i = 0; i < world.players.length; i++) {
      for (let j = i + 1; j < world.players.length; j++) {
        const a = world.players[i], b = world.players[j];
        if (dist(a.x, a.y, b.x, b.y) < 34) return false;
      }
    }
    return true;
  };
  stage();
  run(world, 30);
  const retrySteps = [24, 36, 20, 42, 16, 28, 12, 33];
  for (let tries = 0; tries < retrySteps.length && !framed(); tries++) {
    if (world.state !== 'play') { resetKickoff(world, 0); world.state = 'play'; }
    stage();
    run(world, retrySteps[tries]);
  }
  world.score = [1, 1];
  world.timeLeft = 71;
  world.setPiece = null;
  world.message = 'Neon United building from midfield';
}

// attack: the Neon striker has just struck — ball high in mid-flight toward the top corner,
// its shadow well clear of it, the keeper at full stretch across the goalmouth.
function attack(world) {
  startMatch(world);
  world.score = [1, 1];
  world.timeLeft = 52;
  world.autopilot = true;
  const cy = goalCenterY();
  const fw = player(world, 0, 'FW');
  const mf = player(world, 0, 'MF');
  const df1 = player(world, 1, 'DF', 0), df2 = player(world, 1, 'DF', 1);
  const gk = player(world, 1, 'GK');
  place(fw, 0.735, 0.435, 0); fw.y = cy - 34;
  place(mf, 0.60, 0.72, -0.4);
  place(player(world, 0, 'DF', 0), 0.40, 0.24, 0.2);
  place(player(world, 0, 'DF', 1), 0.42, 0.76, -0.2);
  place(player(world, 0, 'GK'), 0.07, 0.5, 0);
  place(df1, 0.85, 0.36, Math.PI + 0.4); df1.y = cy - 128;
  place(df2, 0.89, 0.62, Math.PI - 0.3); df2.y = cy + 72;
  place(player(world, 1, 'MF'), 0.55, 0.30, Math.PI + 0.3);
  place(player(world, 1, 'FW'), 0.33, 0.58, Math.PI);
  place(gk, 0.972, 0.5, Math.PI); gk.y = cy - 22;
  world.ball.owner = fw; world.ball.x = fw.x + 16; world.ball.y = fw.y;
  world.controlled = fw;
  shootBall(world.ball, fw, FIELD.x + FIELD.w, cy - 47, 0.92);
  world.stats.shots[0]++;
  run(world, 9); // freeze mid-flight: ball up in the air, keeper already stretching
  gk.dive = 0.55;
  gk.x = fieldX(0.966); gk.y = cy - 36;
  fw.dir = 0; fw.vx = 130; fw.vy = -30; // follow-through lean
  world.message = 'Struck toward the top corner!';
}

// goal: ball in the net, scorer celebrating with arms raised, teammates converging,
// keeper still on the turf, confetti falling and the crowd on its feet.
function goal(world) {
  startMatch(world);
  world.autopilot = true;
  const cy = goalCenterY();
  const scorer = player(world, 0, 'FW');
  const stage = () => {
    place(scorer, 0.815, 0.68, -2.4);
    place(player(world, 0, 'MF'), 0.70, 0.80, -0.9);
    place(player(world, 0, 'DF', 0), 0.46, 0.62, 0.5);
    place(player(world, 0, 'DF', 1), 0.54, 0.84, -0.6);
    place(player(world, 0, 'GK'), 0.08, 0.5, 0);
    const gk = player(world, 1, 'GK');
    place(gk, 0.952, 0.46, Math.PI); gk.y = cy - 20; gk.dive = 0.45;
    place(player(world, 1, 'DF', 0), 0.86, 0.44, Math.PI);
    place(player(world, 1, 'DF', 1), 0.88, 0.76, Math.PI);
    place(player(world, 1, 'MF'), 0.63, 0.54, Math.PI);
    place(player(world, 1, 'FW'), 0.36, 0.58, Math.PI);
    world.ball.owner = null;
    world.ball.x = FIELD.x + FIELD.w + 11; world.ball.y = cy - 26;
    world.ball.vx = 0; world.ball.vy = 0; world.ball.z = 0; world.ball.vz = 0;
  };
  stage();
  world.score = [2, 1];
  world.timeLeft = 38;
  world.lastScorer = 0;
  world.message = 'GOAL! Neon United score!';
  world.state = 'goal'; world.stateT = 2.7; world.crowdJump = 1;
  for (const p of world.players) if (p.team === 0) p.celebrate = 2.7;
  spawnConfetti(world);
  spawnConfetti(world);
  run(world, 52); // long enough for confetti to spread down the pitch
  // Re-assert the framed moment after the celebration drift.
  stage();
  world.state = 'goal'; world.stateT = 2.5; world.crowdJump = 0.95;
  world.score = [2, 1]; world.timeLeft = 38;
  for (const p of world.players) if (p.team === 0) p.celebrate = 2.5;
  player(world, 1, 'GK').dive = 0.45;
}

// fulltime: result screen with trophy and confetti after a 3-2 Neon win,
// winners celebrating across the pitch, Dockside standing off.
function fulltime(world) {
  startMatch(world);
  world.autopilot = true;
  spawnConfetti(world);
  spawnConfetti(world);
  run(world, 46); // confetti spreads before the winners are staged clear of the result panel
  place(player(world, 0, 'FW'), 0.64, 0.83, -2.6);
  place(player(world, 0, 'MF'), 0.52, 0.16, 2.8);
  place(player(world, 0, 'DF', 0), 0.37, 0.18, 0.4);
  place(player(world, 0, 'DF', 1), 0.40, 0.85, -0.5);
  place(player(world, 0, 'GK'), 0.14, 0.83, 0);
  place(player(world, 1, 'GK'), 0.90, 0.20, Math.PI);
  place(player(world, 1, 'DF', 0), 0.71, 0.85, Math.PI);
  place(player(world, 1, 'DF', 1), 0.73, 0.16, Math.PI);
  place(player(world, 1, 'MF'), 0.60, 0.88, Math.PI);
  place(player(world, 1, 'FW'), 0.30, 0.16, Math.PI);
  world.ball.owner = null;
  world.ball.x = fieldX(0.5); world.ball.y = fieldY(0.87); world.ball.z = 0;
  world.score = [3, 2];
  world.stats = { shots: [9, 7], passes: [41, 35] };
  world.timeLeft = 0;
  world.state = 'fulltime';
  world.crowdJump = 0.85;
  world.message = 'Full time — Neon United win!';
  for (const p of world.players) if (p.team === 0) p.celebrate = 2.2;
}

export const SHOTS = { cover, attack, goal, fulltime };

export function setupShot(world, name) {
  const fn = SHOTS[name] || cover;
  fn(world);
  world.shotReady = true;
}
