// shots.js — deterministic screenshot scenes: real rules plus autopilot drive the match to each framed moment.
// Cover: a struck shot in flight across the full 7-a-side panorama, power meter beside the striker.
// Attack: a through ball with its lead ring, plus the square pass option that was also on.
// Goal: ball in the net, celebration and confetti under a narrow GOAL pill.
// Fulltime: the result card — final score, trophy, scorers and match stats — over the finished match.
import { FIELD, fieldX, fieldY, goalCenterY } from './config.js';
import { startMatch, updateWorld, spawnConfetti } from './world.js';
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

// nth player of a role on a team (FORMATION order: DF 4,5 · MF 8,10 · FW 9,11).
function player(world, team, role, nth) {
  return world.players.filter(p => p.team === team && p.role === role)[nth || 0];
}

function place(p, nx, ny, dir) {
  p.x = fieldX(nx); p.y = fieldY(ny); p.vx = 0; p.vy = 0;
  if (dir !== undefined) p.dir = dir;
}

// cover: the whole match in one frame — full pitch, both goals, both 7-a-side
// teams stretched out, and the Neon striker's shot already in flight toward the
// top corner with the keeper at full stretch. The shot power meter beside the
// striker shows the 94% charge that launched it. Scoreboard and clock top-left.
function cover(world) {
  startMatch(world);
  world.score = [2, 1];
  world.timeLeft = 47;
  world.autopilot = true;
  const cy = goalCenterY();
  const fw = player(world, 0, 'FW', 0);
  const gk = player(world, 1, 'GK');
  place(player(world, 0, 'GK'), 0.06, 0.50, 0);
  place(player(world, 0, 'DF', 0), 0.24, 0.20, -0.3);
  place(player(world, 0, 'DF', 1), 0.28, 0.80, 0.3);
  place(player(world, 0, 'MF', 0), 0.48, 0.30, -0.4);
  place(player(world, 0, 'MF', 1), 0.50, 0.66, -0.2);
  place(fw, 0.68, 0.42, 0); fw.y = cy - 30;
  place(player(world, 0, 'FW', 1), 0.62, 0.80, -0.5); // far-post run
  place(gk, 0.965, 0.5, Math.PI); gk.y = cy - 16;
  place(player(world, 1, 'DF', 0), 0.82, 0.28, Math.PI + 0.4);
  place(player(world, 1, 'DF', 1), 0.84, 0.70, Math.PI - 0.3);
  place(player(world, 1, 'MF', 0), 0.60, 0.16, Math.PI + 0.5);
  place(player(world, 1, 'MF', 1), 0.57, 0.50, Math.PI - 0.2);
  place(player(world, 1, 'FW', 0), 0.36, 0.62, Math.PI - 0.4);
  place(player(world, 1, 'FW', 1), 0.41, 0.36, Math.PI + 0.3);
  world.ball.owner = fw; world.ball.x = fw.x + 18; world.ball.y = fw.y;
  world.controlled = fw;
  fw.stamina = 0.58;
  shootBall(world.ball, fw, FIELD.x + FIELD.w, cy - 44, 0.94);
  world.stats.shots[0]++;
  world.lastShooter = fw;
  run(world, 8); // freeze with the ball high and travelling, shadow clear beneath it
  gk.dive = 0.55;
  gk.x = fieldX(0.958); gk.y = cy - 34;
  fw.dir = 0; fw.vx = 150; fw.vy = -36; // follow-through lean
  world.powerMeter = { p: fw, power: 0.94 }; // the charge that launched this shot
  world.score = [2, 1]; world.timeLeft = 47;
  world.message = 'Struck toward the top corner!';
}

// attack: the through ball — Neon MF 8 threads it into space, the dashed lead
// trajectory and ring show where it is going, FW 9 sprints onto it with the
// stamina bar draining, a Dockside defender lunges and misses. The white
// dashed lane to MF 10 shows the square pass that was also on.
function attack(world) {
  startMatch(world);
  world.score = [1, 1];
  world.timeLeft = 83;
  world.autopilot = true;
  const mf = player(world, 0, 'MF', 0);
  const mf10 = player(world, 0, 'MF', 1);
  const fw = player(world, 0, 'FW', 0);
  const lunger = player(world, 1, 'DF', 1);
  const stage = () => {
    place(player(world, 0, 'GK'), 0.07, 0.50, 0);
    place(player(world, 0, 'DF', 0), 0.28, 0.18, -0.2);
    place(player(world, 0, 'DF', 1), 0.32, 0.82, 0.2);
    place(mf, 0.46, 0.44, -0.15);
    place(mf10, 0.50, 0.78, -0.3); // wide and free: the square pass option
    place(fw, 0.60, 0.38, -0.1);
    place(player(world, 0, 'FW', 1), 0.62, 0.70, -0.4); // second runner, far side
    place(player(world, 1, 'GK'), 0.94, 0.50, Math.PI);
    place(player(world, 1, 'DF', 0), 0.76, 0.26, Math.PI + 0.3);
    place(lunger, 0.54, 0.55, Math.PI - 0.6);
    place(player(world, 1, 'MF', 0), 0.66, 0.58, Math.PI + 0.4);
    place(player(world, 1, 'MF', 1), 0.44, 0.62, Math.PI - 0.3);
    place(player(world, 1, 'FW', 0), 0.30, 0.56, Math.PI);
    place(player(world, 1, 'FW', 1), 0.36, 0.30, Math.PI + 0.2);
  };
  stage();
  fw.vx = 300; fw.vy = -40;
  lunger.stumble = 0.5;
  world.ball.owner = mf; world.ball.x = mf.x + 18; world.ball.y = mf.y;
  world.controlled = fw;
  fw.stamina = 0.55; // mid-sprint: the bar shows the cost of the run
  passTo(world.ball, mf, fw, true);
  world.stats.passes[0]++;
  run(world, 11); // ball travelling on its lead line, ring waiting ahead of the striker
  // Re-assert the framed positions after the autopilot drift; the ball keeps its flight.
  stage();
  world.controlled = fw;
  fw.stamina = 0.55;
  fw.x = fieldX(0.665); fw.y = fieldY(0.385);
  fw.vx = 310; fw.vy = -46; fw.dir = -0.15;
  mf.vx = 90; mf.vy = -20;
  lunger.stumble = 0.5;
  world.passOption = { from: { x: mf.x, y: mf.y }, to: { x: mf10.x, y: mf10.y } };
  world.score = [1, 1]; world.timeLeft = 83;
  world.message = 'Through ball — FW onto it!';
}

// goal: ball in the net, scorer celebrating with arms raised, teammates converging,
// keeper still on the turf, confetti falling and the crowd on its feet. The GOAL
// pill rides high and narrow so the celebration stays in frame.
function goal(world) {
  startMatch(world);
  world.autopilot = true;
  const cy = goalCenterY();
  const scorer = player(world, 0, 'FW', 0);
  const stage = () => {
    place(scorer, 0.815, 0.68, -2.4);
    place(player(world, 0, 'FW', 1), 0.76, 0.50, -0.8); // sprinting in to join him
    place(player(world, 0, 'MF', 0), 0.70, 0.82, -0.9);
    place(player(world, 0, 'MF', 1), 0.64, 0.28, -1.2);
    place(player(world, 0, 'DF', 0), 0.46, 0.62, 0.5);
    place(player(world, 0, 'DF', 1), 0.54, 0.86, -0.6);
    place(player(world, 0, 'GK'), 0.08, 0.50, 0);
    const gk = player(world, 1, 'GK');
    place(gk, 0.952, 0.46, Math.PI); gk.y = cy - 20; gk.dive = 0.45;
    place(player(world, 1, 'DF', 0), 0.86, 0.40, Math.PI);
    place(player(world, 1, 'DF', 1), 0.88, 0.76, Math.PI);
    place(player(world, 1, 'MF', 0), 0.62, 0.54, Math.PI);
    place(player(world, 1, 'MF', 1), 0.55, 0.68, Math.PI);
    place(player(world, 1, 'FW', 0), 0.36, 0.58, Math.PI);
    place(player(world, 1, 'FW', 1), 0.43, 0.41, Math.PI);
    world.ball.owner = null;
    world.ball.x = FIELD.x + FIELD.w + 11; world.ball.y = cy - 26;
    world.ball.vx = 0; world.ball.vy = 0; world.ball.z = 0; world.ball.vz = 0;
  };
  stage();
  world.score = [2, 1];
  world.timeLeft = 38;
  world.lastScorer = 0;
  world.stats.scorers = [{ team: 0, num: 9 }, { team: 1, num: 9 }, { team: 0, num: 9 }];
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

// fulltime: the whistle has gone — Neon United win 3-2. The result card carries
// the trophy, final score, scorers and match stats, while both 7-a-side teams
// stay visible around it: winners celebrating, Dockside standing off, confetti
// still falling and the ball at the match-winner's feet.
function fulltime(world) {
  startMatch(world);
  world.autopilot = true;
  const cy = goalCenterY();
  const stage = () => {
    // Winners spread to the edges so they frame the card, arms up.
    place(player(world, 0, 'GK'), 0.08, 0.50, 0);
    place(player(world, 0, 'DF', 0), 0.20, 0.15, -0.4);
    place(player(world, 0, 'DF', 1), 0.20, 0.87, 0.4);
    place(player(world, 0, 'MF', 0), 0.86, 0.14, -2.6);
    place(player(world, 0, 'MF', 1), 0.88, 0.86, -2.2);
    const hero = player(world, 0, 'FW', 0);
    place(hero, 0.93, 0.64, -2.8); hero.y = cy + 72;
    place(player(world, 0, 'FW', 1), 0.72, 0.08, -2.4);
    // Dockside: beaten, standing off around their own half and goal.
    place(player(world, 1, 'GK'), 0.93, 0.40, Math.PI); player(world, 1, 'GK').y = cy - 52;
    place(player(world, 1, 'DF', 0), 0.80, 0.26, Math.PI);
    place(player(world, 1, 'DF', 1), 0.80, 0.76, Math.PI);
    place(player(world, 1, 'MF', 0), 0.24, 0.30, Math.PI);
    place(player(world, 1, 'MF', 1), 0.24, 0.70, Math.PI);
    place(player(world, 1, 'FW', 0), 0.14, 0.30, Math.PI);
    place(player(world, 1, 'FW', 1), 0.14, 0.72, Math.PI);
    world.ball.owner = null;
    world.ball.x = hero.x - 24; world.ball.y = hero.y + 10;
    world.ball.vx = 0; world.ball.vy = 0; world.ball.z = 0; world.ball.vz = 0;
  };
  stage();
  world.score = [3, 2];
  world.timeLeft = 0;
  world.lastScorer = 0;
  world.stats = {
    shots: [9, 6], passes: [24, 18], possession: [342, 258],
    scorers: [
      { team: 0, num: 9 }, { team: 1, num: 9 }, { team: 0, num: 11 },
      { team: 1, num: 10 }, { team: 0, num: 9 },
    ],
  };
  world.message = 'Full time — Neon United win!';
  // Let confetti fall and the winners bounce for a moment, then freeze at full time.
  world.state = 'goal'; world.stateT = 3.0; world.crowdJump = 1;
  for (const p of world.players) if (p.team === 0) p.celebrate = 3.0;
  spawnConfetti(world);
  spawnConfetti(world);
  run(world, 46);
  stage();
  world.state = 'fulltime'; world.stateT = 0; world.crowdJump = 0.9;
  world.score = [3, 2]; world.timeLeft = 0;
  for (const p of world.players) if (p.team === 0) p.celebrate = 2.5;
}

export const SHOTS = { cover, attack, goal, fulltime };

export function setupShot(world, name) {
  const fn = SHOTS[name] || cover;
  fn(world);
  world.shotReady = true;
}
