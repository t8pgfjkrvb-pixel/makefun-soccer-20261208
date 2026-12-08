// shots.js — deterministic screenshot scenes: real rules plus autopilot drive the match to each framed moment.
import { FIELD, fieldX, goalCenterY } from './config.js';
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

// cover: a live mid-match panorama — 1-1, clock running, both teams spread in open play.
function cover(world) {
  startMatch(world);
  world.score = [1, 1];
  world.timeLeft = 74;
  world.autopilot = true;
  // Stage an open midfield shape, then let real autopilot play develop it; keep stepping
  // (deterministically) until the ball sits in the middle band with play live.
  const stage = () => {
    const spots = {
      '0GK': [0.06, 0.5], '0DF0': [0.3, 0.28], '0DF1': [0.3, 0.72], '0MF': [0.46, 0.42], '0FW': [0.58, 0.6],
      '1GK': [0.94, 0.5], '1DF0': [0.72, 0.3], '1DF1': [0.72, 0.7], '1MF': [0.56, 0.55], '1FW': [0.42, 0.38],
    };
    for (const p of world.players) {
      const idx = p.role === 'DF' ? world.players.filter(q => q.team === p.team && q.role === 'DF').indexOf(p) : '';
      const s = spots[p.team + p.role + idx];
      p.x = fieldX(s[0]); p.y = FIELD.y + s[1] * FIELD.h; p.vx = 0; p.vy = 0;
    }
    const mf = player(world, 0, 'MF');
    world.ball.owner = mf; world.ball.x = mf.x + 16; world.ball.y = mf.y;
    world.ball.z = 0; world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
    world.controlled = mf;
  };
  stage();
  run(world, 170);
  for (let tries = 0; tries < 6; tries++) {
    const nx = (world.ball.x - FIELD.x) / FIELD.w;
    if (world.state === 'play' && nx > 0.32 && nx < 0.72 && world.ball.owner && world.ball.owner.role !== 'GK') break;
    if (world.state !== 'play') { resetKickoff(world, 0); world.state = 'play'; stage(); }
    run(world, 80);
  }
  world.timeLeft = 71;
  world.message = world.ball.owner && world.ball.owner.team === 0 ? 'Neon United building from midfield' : 'Dockside pressing in midfield';
}

// attack: the Neon striker has just struck — ball rising toward the top corner, keeper at full stretch.
function attack(world) {
  startMatch(world);
  world.score = [1, 1];
  world.timeLeft = 52;
  world.autopilot = true;
  const fw = player(world, 0, 'FW');
  const mf = player(world, 0, 'MF');
  const df1 = player(world, 1, 'DF', 0), df2 = player(world, 1, 'DF', 1);
  const gk = player(world, 1, 'GK');
  fw.x = fieldX(0.79); fw.y = goalCenterY() - 40; fw.dir = 0;
  mf.x = fieldX(0.64); mf.y = goalCenterY() + 96;
  df1.x = fieldX(0.86); df1.y = goalCenterY() - 78;
  df2.x = fieldX(0.88); df2.y = goalCenterY() + 64;
  gk.x = fieldX(0.985); gk.y = goalCenterY() - 16;
  world.ball.owner = fw; world.ball.x = fw.x + 16; world.ball.y = fw.y;
  world.controlled = fw;
  shootBall(world.ball, fw, FIELD.x + FIELD.w, goalCenterY() - 46, 0.85);
  world.stats.shots[0]++;
  gk.dive = 0.55;
  run(world, 7); // freeze mid-flight: ball up in the air, keeper already stretching
  gk.dive = 0.5;
  world.message = 'Struck toward the top corner!';
}

// goal: the ball is in the net, confetti falling, crowd on its feet, score updated.
function goal(world) {
  startMatch(world);
  world.score = [2, 1];
  world.timeLeft = 38;
  world.autopilot = true;
  run(world, 60);
  world.score = [2, 1];
  world.lastScorer = 0;
  world.message = 'GOAL! Neon United score!';
  world.state = 'goal'; world.stateT = 2.7; world.crowdJump = 1;
  world.ball.owner = null;
  world.ball.x = FIELD.x + FIELD.w + 12; world.ball.y = goalCenterY() - 30;
  world.ball.vx = 0; world.ball.vy = 0; world.ball.z = 0;
  for (const p of world.players) if (p.team === 0) p.celebrate = 2.7;
  spawnConfetti(world);
  run(world, 22);
  world.state = 'goal'; world.stateT = 2.4; world.crowdJump = 0.95;
}

// fulltime: the result screen after a 3-2 Neon win.
function fulltime(world) {
  startMatch(world);
  world.score = [3, 2];
  world.stats = { shots: [9, 7], passes: [41, 35] };
  world.timeLeft = 0;
  world.autopilot = true;
  run(world, 90);
  world.score = [3, 2];
  world.stats = { shots: [9, 7], passes: [41, 35] };
  world.state = 'fulltime';
  world.message = 'Full time — Neon United win!';
  spawnConfetti(world);
  run(world, 18);
  world.state = 'fulltime';
}

export const SHOTS = { cover, attack, goal, fulltime };

export function setupShot(world, name) {
  const fn = SHOTS[name] || cover;
  fn(world);
  world.shotReady = true;
}
