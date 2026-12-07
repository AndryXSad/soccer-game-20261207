// Harbor Cup: everything the eye sees — the stands and crowd, the striped
// pitch, goals, players, the ball that rises off its shadow, the
// scoreboard, and the title / pause / goal / full-time screens.
import {
  BALL_RADIUS, CANVAS_H, CANVAS_W, GOAL, GOAL_LEFT, GOAL_RIGHT,
  MATCH_SECONDS, PITCH, PLAYER_RADIUS, STAMINA_MAX, TEAMS,
} from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

const GK_COLORS = ['#ffd23e', '#c77dff'];
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function titleButtons() {
  return {
    start: { id: 'start', x: 540, y: 560, w: 200, h: 56 },
    difficulty: [
      { id: 'amateur', x: 440, y: 470, w: 120, h: 40 },
      { id: 'pro', x: 580, y: 470, w: 120, h: 40 },
      { id: 'legend', x: 720, y: 470, w: 120, h: 40 },
    ],
  };
}
export function fulltimeButtons() {
  return { again: { id: 'again', x: 540, y: 600, w: 200, h: 56 } };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];
  const rng = createRandom(20261207);
  // A ring of supporters around the pitch, each with its own seat and bounce phase.
  for (let i = 0; i < 420; i += 1) {
    const side = i % 4;
    let x = 0;
    let y = 0;
    if (side === 0) { x = rng.range(14, CANVAS_W - 14); y = rng.range(76, PITCH.y - 14); }
    else if (side === 1) { x = rng.range(14, CANVAS_W - 14); y = rng.range(PITCH.y + PITCH.h + 14, CANVAS_H - 14); }
    else if (side === 2) { x = rng.range(14, PITCH.x - 16); y = rng.range(76, CANVAS_H - 14); }
    else { x = rng.range(PITCH.x + PITCH.w + 16, CANVAS_W - 14); y = rng.range(76, CANVAS_H - 14); }
    crowd.push({
      x, y, phase: rng.next() * Math.PI * 2,
      color: rng.pick(['#e63946', '#f4d35e', '#faf0ca', '#2a9d8f', '#ee964b', '#ffffff', '#8ecae6']),
      r: rng.range(2.4, 4.2),
    });
  }
  const particles = [];
  let time = 0;

  function celebrate(color) {
    for (let i = 0; i < 160; i += 1) {
      particles.push({
        x: CANVAS_W / 2 + (rng.next() - 0.5) * 500,
        y: 180 + (rng.next() - 0.5) * 80,
        vx: (rng.next() - 0.5) * 260,
        vy: rng.next() * -260 - 60,
        life: rng.range(0.9, 1.8),
        color: rng.pick([color, '#ffffff', '#ffd23e', '#f4d35e']),
        size: rng.range(3, 7),
      });
    }
  }

  function drawCrowd(state, dt) {
    const excitement = state.excitement;
    for (const c of crowd) {
      const bounce = excitement > 0.05
        ? Math.abs(Math.sin(time * 9 + c.phase)) * excitement * 9
        : Math.sin(time * 1.4 + c.phase) * 0.8;
      ctx.fillStyle = c.color;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.arc(c.x, c.y - bounce, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPitch() {
    // Grass stripes.
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / 12, PITCH.y, PITCH.w / 12 + 1, PITCH.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and arcs.
    for (const dir of [1, -1]) {
      const bx = dir === 1 ? PITCH.x : PITCH.x + PITCH.w - 150;
      ctx.strokeRect(bx, PITCH.y + 130, 150, PITCH.h - 260);
      const sx = dir === 1 ? PITCH.x + 96 : PITCH.x + PITCH.w - 96;
      ctx.strokeRect(sx, PITCH.y + 200, 54, PITCH.h - 400);
    }
    // Penalty spots and corner arcs.
    for (const dir of [1, -1]) {
      const px = dir === 1 ? PITCH.x + 108 : PITCH.x + PITCH.w - 108;
      ctx.beginPath();
      ctx.arc(px, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
      [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2], [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const [goal, dir] of [[GOAL_LEFT, -1], [GOAL_RIGHT, 1]]) {
      const gx = dir === -1 ? goal.x : goal.x;
      ctx.fillStyle = '#e9ecef';
      ctx.fillRect(gx, goal.top, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx, goal.top + (i * GOAL.mouth) / 4);
        ctx.lineTo(gx + GOAL.depth, goal.top + (i * GOAL.mouth) / 4);
        ctx.stroke();
      }
      for (let i = 0; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (i * GOAL.depth) / 3, goal.top);
        ctx.lineTo(gx + (i * GOAL.depth) / 3, goal.top + GOAL.mouth);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dir === -1 ? PITCH.x - 4 : PITCH.x + PITCH.w - 1, goal.top - 4, 5, GOAL.mouth + 8);
    }
  }

  function drawPlayer(p, controlled) {
    const team = TEAMS[p.team];
    const shirt = p.role === 'gk' ? GK_COLORS[p.team] : team.color;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, PLAYER_RADIUS * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    if (controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
      ctx.lineTo(p.x - 7, p.y - PLAYER_RADIUS - 26);
      ctx.lineTo(p.x + 7, p.y - PLAYER_RADIUS - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Body.
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER_RADIUS - 2), p.y + p.faceY * (PLAYER_RADIUS - 2));
    ctx.stroke();
    // Number.
    ctx.fillStyle = p.role === 'gk' ? '#222222' : '#ffffff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Name tag for the controlled player.
    if (controlled) {
      ctx.font = `bold 12px ${FONT}`;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const w = ctx.measureText(p.name).width + 12;
      rr(ctx, p.x - w / 2, p.y + PLAYER_RADIUS + 8, w, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(p.name, p.x, p.y + PLAYER_RADIUS + 17.5);
      // Stamina bar.
      const sw = 44;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      rr(ctx, p.x - sw / 2, p.y + PLAYER_RADIUS + 30, sw, 6, 3);
      ctx.fill();
      ctx.fillStyle = p.stamina > 35 ? '#69f0ae' : '#ff5252';
      rr(ctx, p.x - sw / 2 + 1, p.y + PLAYER_RADIUS + 31, (sw - 2) * (p.stamina / STAMINA_MAX), 4, 2);
      ctx.fill();
    }
  }

  function drawBall(state) {
    const b = state.ball;
    // Ground shadow stays where the ball will land.
    ctx.fillStyle = `rgba(0,0,0,${0.32 - Math.min(0.2, b.z * 0.0009)})`;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, BALL_RADIUS + 2, (BALL_RADIUS + 2) * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z;
    const r = BALL_RADIUS + b.z * 0.035;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9aa0a6';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(b.x, by, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * r * 0.62, by + Math.sin(a) * r * 0.62, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScoreboard(state) {
    const w = 620;
    const x = (CANVAS_W - w) / 2;
    ctx.fillStyle = 'rgba(10,16,24,0.92)';
    rr(ctx, x, 10, w, 56, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    rr(ctx, x, 10, w, 56, 12);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAMS[0].color;
    ctx.fillText(TEAMS[0].name.toUpperCase(), x + 218, 30);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAMS[1].color;
    ctx.fillText(TEAMS[1].name.toUpperCase(), x + w - 218, 30);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, CANVAS_W / 2, 31);
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = state.clock <= 30 && state.phase === 'play' ? '#ff8a80' : '#b0bec5';
    const phaseLabel = state.phase === 'fulltime' ? 'FULL TIME'
      : state.phase === 'goal' ? 'GOAL'
      : state.phase === 'kickoff' ? 'KICK-OFF' : fmtClock(state.clock);
    ctx.fillText(phaseLabel, CANVAS_W / 2, 54);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = '#78909c';
    ctx.textAlign = 'left';
    ctx.fillText('HARBOR CUP', x + 16, 54);
    ctx.textAlign = 'right';
    ctx.fillText(state.phase === 'play' ? 'LIVE' : '—', x + w - 16, 54);
  }

  function drawHud(state, ui) {
    // Event feed, bottom left.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    let fy = CANVAS_H - 66;
    for (const ev of state.events) {
      const minute = Math.max(1, Math.ceil((MATCH_SECONDS - ev.t) / 60));
      ctx.font = `600 14px ${FONT}`;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      const w = ctx.measureText(`${minute}'  ${ev.text}`).width + 16;
      rr(ctx, 14, fy - 16, w, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${minute}'  ${ev.text}`, 22, fy);
      fy -= 26;
    }
    // Controls hint, bottom right.
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · Shift sprint · X / click pass · hold Space shoot · C tackle · P pause · M mute', CANVAS_W - 16, CANVAS_H - 14);
    // Shot power meter while charging.
    if (ui.shotCharge > 0) {
      const bw = 190;
      const bx = (CANVAS_W - bw) / 2;
      const by = CANVAS_H - 52;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      rr(ctx, bx - 8, by - 8, bw + 16, 30, 10);
      ctx.fill();
      ctx.fillStyle = '#263238';
      rr(ctx, bx, by, bw, 12, 6);
      ctx.fill();
      const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, '#69f0ae');
      grad.addColorStop(0.6, '#ffd23e');
      grad.addColorStop(1, '#ff5252');
      ctx.fillStyle = grad;
      rr(ctx, bx, by, bw * ui.shotCharge, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('SHOT POWER', CANVAS_W / 2, by - 14);
    }
    if (ui.muted) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('MUTED (M)', 16, 24);
    }
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(state, ui) {
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('★  THE HARBOR CUP  ★', CANVAS_W / 2, 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText('HARBOR CUP', CANVAS_W / 2, 180);
    ctx.font = `600 24px ${FONT}`;
    ctx.fillStyle = '#cfd8dc';
    ctx.fillText('5-a-side soccer  ·  Ember Foxes vs Tide Gulls', CANVAS_W / 2, 232);
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = '#eceff1';
    ctx.fillText('Outscore the Gulls before the clock runs out. Pass into space,', CANVAS_W / 2, 292);
    ctx.fillText('sprint on fresh legs, and charge your shot — the crowd loves a riser.', CANVAS_W / 2, 318);
    // Difficulty pills.
    ctx.font = `bold 16px ${FONT}`;
    const buttons = titleButtons();
    for (const b of buttons.difficulty) {
      const active = ui.difficulty === b.id;
      ctx.fillStyle = active ? '#ffd23e' : 'rgba(255,255,255,0.12)';
      rr(ctx, b.x, b.y, b.w, b.h, 20);
      ctx.fill();
      ctx.strokeStyle = active ? '#ffd23e' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.5;
      rr(ctx, b.x, b.y, b.w, b.h, 20);
      ctx.stroke();
      ctx.fillStyle = active ? '#222222' : '#ffffff';
      ctx.fillText(b.id.toUpperCase(), b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = '#90a4ae';
    ctx.fillText('DIFFICULTY', CANVAS_W / 2, 452);
    // Start button.
    const s = buttons.start;
    const hover = ui.mouse && ui.mouse.x >= s.x && ui.mouse.x <= s.x + s.w && ui.mouse.y >= s.y && ui.mouse.y <= s.y + s.h;
    ctx.fillStyle = hover ? '#ff9e40' : '#ff7a1a';
    rr(ctx, s.x, s.y, s.w, s.h, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('KICK OFF', s.x + s.w / 2, s.y + s.h / 2 + 1);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = '#b0bec5';
    ctx.fillText('WASD / arrows move · Shift sprint · X or click pass · hold Space to shoot · C tackle', CANVAS_W / 2, 648);
    ctx.fillText('P pause · M mute · Enter also kicks off', CANVAS_W / 2, 672);
    ctx.fillStyle = '#78909c';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('An original game — no licensed teams, no network, no files beyond this folder.', CANVAS_W / 2, 716);
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.goalTeam];
    ctx.fillStyle = 'rgba(8,12,20,0.45)';
    ctx.fillRect(0, 250, CANVAS_W, 190);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = team.color;
    ctx.font = `900 96px ${FONT}`;
    ctx.fillText('GOAL!', CANVAS_W / 2, 318);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 30px ${FONT}`;
    const scorer = state.goalScorer ? state.goalScorer.name : '';
    ctx.fillText(`${scorer} scores for ${team.name}`, CANVAS_W / 2, 382);
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = '#cfd8dc';
    ctx.fillText(`${TEAMS[0].short} ${state.score[0]}  –  ${state.score[1]} ${TEAMS[1].short}`, CANVAS_W / 2, 416);
  }

  function drawFulltime(state, ui) {
    ctx.fillStyle = 'rgba(8,12,20,0.78)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('FULL TIME', CANVAS_W / 2, 130);
    const [a, b] = state.score;
    const result = a > b ? 'Ember Foxes win the Harbor Cup!'
      : a < b ? 'Tide Gulls take it — run it back.'
      : 'Dead level. A draw under the lights.';
    ctx.font = `600 24px ${FONT}`;
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(result, CANVAS_W / 2, 190);
    ctx.font = `900 72px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${TEAMS[0].short} ${a}  –  ${b} ${TEAMS[1].short}`, CANVAS_W / 2, 268);
    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = '#cfd8dc';
    if (state.scorers.length === 0) {
      ctx.fillText('No goals — a goalless classic.', CANVAS_W / 2, 340);
    } else {
      ctx.fillText('Scorers', CANVAS_W / 2, 336);
      state.scorers.forEach((s, i) => {
        ctx.fillStyle = TEAMS[s.team].color;
        ctx.fillText(`${s.minute}'  ${s.name}  (${TEAMS[s.team].short})`, CANVAS_W / 2, 372 + i * 30);
      });
    }
    const y0 = 372 + Math.max(0, state.scorers.length) * 30 + 26;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = '#90a4ae';
    ctx.fillText(
      `Shots ${state.stats.shots[0]}–${state.stats.shots[1]}   ·   Passes ${state.stats.passes[0]}–${state.stats.passes[1]}   ·   Tackles ${state.stats.tackles[0]}–${state.stats.tackles[1]}`,
      CANVAS_W / 2, y0,
    );
    const btn = fulltimeButtons().again;
    ctx.fillStyle = '#ff7a1a';
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('PLAY AGAIN', btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = '#b0bec5';
    ctx.fillText('Press R or click Play Again', CANVAS_W / 2, btn.y + btn.h + 30);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,12,20,0.66)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 56px ${FONT}`;
    ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 20);
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = '#cfd8dc';
    ctx.fillText('Press P to resume', CANVAS_W / 2, CANVAS_H / 2 + 28);
  }

  function draw(state, screen, ui, dt) {
    time += dt;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#12261a';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    drawCrowd(state, dt);
    drawPitch();
    drawGoals();
    // Players and ball (hidden under the title dim, still visible behind it).
    for (const p of state.players) drawPlayer(p, p === state.controlled && screen !== SCREEN_TITLE);
    drawBall(state);
    drawParticles(dt);
    // Shot charge ring around the ball carrier.
    if (ui.shotCharge > 0 && state.ball.owner) {
      const o = state.ball.owner;
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(o.x, o.y, PLAYER_RADIUS + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ui.shotCharge);
      ctx.stroke();
    }
    drawScoreboard(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_GOAL) drawHud(state, ui);
    if (screen === SCREEN_TITLE) drawTitle(state, ui);
    else if (screen === SCREEN_GOAL) drawGoalBanner(state);
    else if (screen === SCREEN_FULLTIME) drawFulltime(state, ui);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw, celebrate, titleButtons, fulltimeButtons };
}
