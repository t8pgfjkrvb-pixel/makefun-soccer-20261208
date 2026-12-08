// config.js — pitch geometry, team identities, formations and physics constants for Neon Derby.
export const CANVAS_W = 1280;
export const CANVAS_H = 600;

// Pitch rectangle inside the canvas (crowd bands sit outside it).
export const FIELD = { x: 52, y: 44, w: 1176, h: 512 };
export const GOAL_W = 116;          // goal mouth height (vertical span on screen)
export const GOAL_DEPTH = 20;
export const POST_R = 5;

export const BALL_R = 7;
export const PLAYER_R = 12;
export const CONTROL_R = 20;        // distance at which a player can take a loose ball
export const BALL_FRICTION = 0.55;  // per-second velocity retention factor base (exp decay rate)
export const BALL_GRAVITY = 900;    // px/s^2 pulling a lifted ball back down
export const PLAYER_SPEED = 215;    // px/s cruising
export const SPRINT_SPEED = 315;
export const AI_SPEED = 200;
export const GK_SPEED = 265;

export const TEAMS = [
  { name: 'Neon United', short: 'NEO', shirt: '#e63b2e', trim: '#ffffff', shorts: '#ffffff', gk: '#ffd23e', attacksRight: true },
  { name: 'Dockside Athletic', short: 'DOC', shirt: '#2456d6', trim: '#ffffff', shorts: '#16265c', gk: '#37d67a', attacksRight: false },
];

// 5-a-side shape in normalized pitch coords (x: 0 own goal -> 1 opponent goal, y: 0 top -> 1 bottom).
export const FORMATION = [
  { role: 'GK', num: 1, x: 0.045, y: 0.50 },
  { role: 'DF', num: 4, x: 0.24, y: 0.30 },
  { role: 'DF', num: 5, x: 0.24, y: 0.70 },
  { role: 'MF', num: 8, x: 0.44, y: 0.50 },
  { role: 'FW', num: 9, x: 0.47, y: 0.50 },
];

export const DURATIONS = [60, 120, 180];
export const DEFAULT_DURATION = 120;

export function fieldX(nx) { return FIELD.x + nx * FIELD.w; }
export function fieldY(ny) { return FIELD.y + ny * FIELD.h; }
export function goalCenterY() { return FIELD.y + FIELD.h / 2; }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return Math.hypot(dx, dy); }
export function len(x, y) { return Math.hypot(x, y); }
export function norm(x, y) { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; }
