// main.js — boots Neon Derby: fixed-step game loop, DOM scoreboard sync, and the ?shot= screenshot entry.
import { createWorld, updateWorld, formatClock } from './world.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261208);
const world = createWorld(seed);

const scoreEl = document.getElementById('score');
const clockEl = document.getElementById('clock');
const msgEl = document.getElementById('msg');
const stamEl = document.getElementById('stamfill');

function syncHud() {
  scoreEl.textContent = world.score[0] + ' - ' + world.score[1];
  clockEl.textContent = formatClock(world.timeLeft);
  msgEl.textContent = world.message;
  const s = world.controlled ? world.controlled.stamina : 1;
  stamEl.style.width = Math.round(s * 100) + '%';
  stamEl.style.background = s < 0.25 ? '#ff5e4d' : '#57d977';
}

const shotName = params.get('shot');
if (shotName) {
  setupShot(world, shotName);
  render(ctx, world, input);
  syncHud();
  window.__shotReady = true;
  // Keep rendering the frozen scene so a late screenshot still shows it.
  setInterval(() => { render(ctx, world, input); syncHud(); }, 500);
} else {
  const STEP = 1 / 60;
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min((now - last) / 1000, 0.1);
    last = now;
    input.poll();
    while (acc >= STEP) { updateWorld(world, input, STEP); acc -= STEP; }
    input.clearPressed();
    render(ctx, world, input);
    syncHud();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
