// input.js — keyboard and mouse state: movement axes, aim point, and one-shot action presses.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 640, y: 300, down: false },
    pressed: new Set(),   // actions pressed since last frame: pass, through, shootDown, shootUp, tackle, slide, start, restart, dur1..3
    axisX: 0, axisY: 0, sprint: false,
  };
  const keyMap = {
    KeyJ: 'pass', KeyK: 'through', KeyL: 'shoot', Space: 'shoot',
    Enter: 'start', KeyR: 'restart', Digit1: 'dur1', Digit2: 'dur2', Digit3: 'dur3',
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    const a = keyMap[e.code];
    if (a === 'shoot') input.pressed.add('shootDown');
    else if (a) input.pressed.add(a);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    if (keyMap[e.code] === 'shoot') input.pressed.add('shootUp');
  });
  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }
  canvas.addEventListener('mousemove', (e) => { const p = toCanvas(e); input.mouse.x = p.x; input.mouse.y = p.y; });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e); input.mouse.x = p.x; input.mouse.y = p.y; input.mouse.down = true;
    if (e.button === 0) input.pressed.add('pass');
    if (e.button === 2) input.pressed.add('shootDown');
  });
  window.addEventListener('mouseup', (e) => {
    input.mouse.down = false;
    if (e.button === 2) input.pressed.add('shootUp');
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  input.poll = function poll() {
    const k = input.keys;
    input.axisX = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    input.axisY = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    input.sprint = k.has('ShiftLeft') || k.has('ShiftRight');
  };
  input.consume = function consume(action) {
    if (input.pressed.has(action)) { input.pressed.delete(action); return true; }
    return false;
  };
  input.clearPressed = function clearPressed() { input.pressed.clear(); };
  return input;
}
