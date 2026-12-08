// shots.js — deterministic screenshot scenes: real rules plus autopilot drive the match to each framed moment.
// Cover: a struck shot in flight across the full panorama. Attack: a through ball
// with its lead ring. Goal: net ripple and celebration. Freekick: wall and shooting lane.
import { FIELD, fieldX, fieldY, goalCenterY, dist } from './config.js';
import { startMatch, resetKickoff, updateWorld, spawnConfetti, awardFreeKick } from './world.js';
import { shootBall, passTo } from './physics.js';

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

// cover: the whole match in one frame — full pitch, both goals, both teams
// stretched out, and the Neon striker's shot already in flight toward the top
// corner with the keeper at full stretch. Scoreboard and clock top-left.
function cover(world) {
  startMatch(world);
  world.score = [2, 1];
  world.timeLeft = 47;
  world.autopilot = true;
  const cy = goalCenterY();
  const fw = player(world, 0, 'FW');
  const gk = player(world, 1, 'GK');
  place(player(world, 0, 'GK'), 0.06, 0.5, 0);
  place(player(world, 0, 'DF', 0), 0.26, 0.18, -0.3);
  place(player(world, 0, 'DF', 1), 0.30, 0.82, 0.3);
  place(player(world, 0, 'MF'), 0.52, 0.68, -0.4);
  place(fw, 0.68, 0.42, 0); fw.y = cy - 30;
  place(gk, 0.965, 0.5, Math.PI); gk.y = cy - 16;
  place(player(world, 1, 'DF', 0), 0.82, 0.30, Math.PI + 0.4);
  place(player(world, 1, 'DF', 1), 0.84, 0.72, Math.PI - 0.3);
  place(player(world, 1, 'MF'), 0.58, 0.30, Math.PI + 0.5);
  place(player(world, 1, 'FW'), 0.38, 0.58, Math.PI - 0.4);
  world.ball.owner = fw; world.ball.x = fw.x + 18; world.ball.y = fw.y;
  world.controlled = fw;
  fw.stamina = 0.58;
  shootBall(world.ball, fw, FIELD.x + FIELD.w, cy - 44, 0.94);
  world.stats.shots[0]++;
  run(world, 8); // freeze with the ball high and travelling, shadow clear beneath it
  gk.dive = 0.55;
  gk.x = fieldX(0.958); gk.y = cy - 34;
  fw.dir = 0; fw.vx = 150; fw.vy = -36; // follow-through lean
  world.score = [2, 1]; world.timeLeft = 47;
  world.message = 'Struck toward the top corner!';
}

// attack: the through ball — Neon MF threads it into space, the dashed lead
// trajectory and ring show where it is going, FW sprints onto it with the
// stamina bar draining, a Dockside defender lunges and misses.
function attack(world) {
  startMatch(world);
  world.score = [1, 1];
  world.timeLeft = 83;
  world.autopilot = true;
  const mf = player(world, 0, 'MF');
  const fw = player(world, 0, 'FW');
  place(player(world, 0, 'GK'), 0.07, 0.5, 0);
  place(player(world, 0, 'DF', 0), 0.30, 0.22, -0.2);
  place(player(world, 0, 'DF', 1), 0.34, 0.78, 0.2);
  place(mf, 0.46, 0.46, -0.15);
  place(fw, 0.60, 0.40, -0.1); fw.vx = 300; fw.vy = -40;
  place(player(world, 1, 'GK'), 0.94, 0.5, Math.PI);
  place(player(world, 1, 'DF', 0), 0.74, 0.30, Math.PI + 0.3);
  const lunger = player(world, 1, 'DF', 1);
  place(lunger, 0.56, 0.52, Math.PI - 0.6); lunger.stumble = 0.5;
  place(player(world, 1, 'MF'), 0.50, 0.66, Math.PI + 0.4);
  place(player(world, 1, 'FW'), 0.32, 0.60, Math.PI);
  world.ball.owner = mf; world.ball.x = mf.x + 18; world.ball.y = mf.y;
  world.controlled = fw;
  fw.stamina = 0.55; // mid-sprint: the bar shows the cost of the run
  passTo(world.ball, mf, fw, true);
  world.stats.passes[0]++;
  run(world, 11); // ball travelling on its lead line, ring waiting ahead of the striker
  world.controlled = fw;
  fw.stamina = 0.55;
  fw.x = fieldX(0.665); fw.y = fieldY(0.385);
  fw.vx = 310; fw.vy = -46; fw.dir = -0.15;
  mf.vx = 90; mf.vy = -20;
  lunger.stumble = 0.5;
  world.score = [1, 1]; world.timeLeft = 83;
  world.message = 'Through ball — FW onto it!';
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

// freekick: a slide-tackle foul 25 yards out — the two-man wall is set, the
// dashed lane bends over it to the far corner, the taker stands over the ball
// and the keeper guards the near post. Nine seconds left, 2-1 on the clock.
function freekick(world) {
  startMatch(world);
  world.autopilot = true;
  const cy = goalCenterY();
  place(player(world, 0, 'GK'), 0.07, 0.5, 0);
  place(player(world, 0, 'DF', 0), 0.34, 0.24, -0.2);
  place(player(world, 0, 'DF', 1), 0.38, 0.80, 0.2);
  place(player(world, 0, 'MF'), 0.56, 0.72, -0.5);
  const fw = player(world, 0, 'FW');
  place(fw, 0.70, 0.44, 0);
  place(player(world, 1, 'GK'), 0.955, 0.5, Math.PI);
  place(player(world, 1, 'DF', 0), 0.80, 0.40, Math.PI);
  place(player(world, 1, 'DF', 1), 0.80, 0.54, Math.PI);
  const fouler = player(world, 1, 'MF');
  place(fouler, 0.66, 0.58, Math.PI - 0.4); fouler.stumble = 0.4;
  place(player(world, 1, 'FW'), 0.40, 0.36, Math.PI);
  awardFreeKick(world, 0, fieldX(0.715), cy - 26);
  place(fouler, 0.60, 0.66, Math.PI - 0.4); fouler.stumble = 0.45; // the fouler trails behind the play
  world.controlled = fw;
  fw.stamina = 0.72;
  world.score = [2, 1];
  world.timeLeft = 9;
  world.message = 'Foul! Free kick — nine seconds left';
}

export const SHOTS = { cover, attack, goal, freekick };

export function setupShot(world, name) {
  const fn = SHOTS[name] || cover;
  fn(world);
  world.shotReady = true;
}
