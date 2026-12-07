// Harbor Cup: tuning, pitch geometry, teams and match settings.
// One job: every number the rest of the game shares lives here.
export const STEP = 1 / 60;
export const MATCH_SECONDS = 180;
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// The pitch, in canvas pixels. Goals sit outside the left/right edges.
export const PITCH = { x: 100, y: 130, w: 1080, h: 580 };
export const GOAL = { mouth: 170, depth: 30, post: 5 };
export const GOAL_LEFT = { x: PITCH.x - GOAL.depth, cx: PITCH.x, top: PITCH.y + (PITCH.h - GOAL.mouth) / 2 };
export const GOAL_RIGHT = { x: PITCH.x + PITCH.w, cx: PITCH.x + PITCH.w, top: PITCH.y + (PITCH.h - GOAL.mouth) / 2 };

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;
export const WALK_SPEED = 235;
export const SPRINT_SPEED = 325;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34; // per second of sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting
export const TACKLE_COST = 18;
export const TACKLE_RANGE = 30;
export const TACKLE_RECOVER = 0.55; // seconds the tackler is out of the play

export const BALL_FRICTION = 0.55; // exponential damping per second
export const DRIBBLE_AHEAD = 20;
export const PASS_SPEED = 560;
export const SHOT_SPEED_MIN = 480;
export const SHOT_SPEED_MAX = 980;
export const SHOT_CHARGE_TIME = 0.9;
export const SHOT_RISE = 340; // upward speed of a full-power shot (ball "rises")
export const GRAVITY_Z = 780;

export const TEAMS = [
  {
    id: 0,
    name: 'Ember Foxes',
    short: 'FOX',
    color: '#ff7a1a',
    dark: '#c85a08',
    trim: '#fff3e0',
    attackDir: 1, // attacks the right-hand goal
    players: [
      { num: 1, name: 'Agus', role: 'gk' },
      { num: 2, name: 'Rani', role: 'df' },
      { num: 3, name: 'Bimo', role: 'df' },
      { num: 4, name: 'Sari', role: 'fw' },
      { num: 5, name: 'Dedi', role: 'fw' },
    ],
  },
  {
    id: 1,
    name: 'Tide Gulls',
    short: 'GUL',
    color: '#12a5b4',
    dark: '#0b7280',
    trim: '#eafcff',
    attackDir: -1, // attacks the left-hand goal
    players: [
      { num: 1, name: 'Budi', role: 'gk' },
      { num: 2, name: 'Mira', role: 'df' },
      { num: 3, name: 'Tono', role: 'df' },
      { num: 4, name: 'Lia', role: 'fw' },
      { num: 5, name: 'Raka', role: 'fw' },
    ],
  },
];

export const DIFFICULTY = {
  amateur: { label: 'Amateur', aiSpeed: 0.82, aiReact: 0.55, aiShootRange: 195, aiPass: 0.45, gk: 0.8 },
  pro: { label: 'Pro', aiSpeed: 1.0, aiReact: 0.28, aiShootRange: 235, aiPass: 0.7, gk: 1.0 },
  legend: { label: 'Legend', aiSpeed: 1.13, aiReact: 0.14, aiShootRange: 270, aiPass: 0.9, gk: 1.18 },
};
export const DIFFICULTY_ORDER = ['amateur', 'pro', 'legend'];

/** Formation home spots, as fractions of the pitch from the team's own goal. */
export const FORMATION = {
  gk: [0.04, 0.5],
  df: [0.28, 0.28],
  df2: [0.28, 0.72],
  fw: [0.58, 0.32],
  fw2: [0.58, 0.68],
};
export function homeSpot(team, index) {
  const def = TEAMS[team].players[index];
  const key = def.role === 'gk' ? 'gk' : def.role === 'df' ? (index === 1 ? 'df' : 'df2') : index === 3 ? 'fw' : 'fw2';
  const [fx, fy] = FORMATION[key];
  const dir = TEAMS[team].attackDir;
  const x = dir === 1 ? PITCH.x + fx * PITCH.w : PITCH.x + (1 - fx) * PITCH.w;
  return { x, y: PITCH.y + fy * PITCH.h };
}
