// Harbor Cup: the match itself — players, ball physics, possession,
// goals, the clock and the event feed. It knows nothing about the
// keyboard or the canvas; main.js feeds it inputs, render.js paints it.
import {
  BALL_FRICTION, BALL_RADIUS, DRIBBLE_AHEAD, GOAL, GOAL_LEFT, GOAL_RIGHT,
  GRAVITY_Z, MATCH_SECONDS, PASS_SPEED, PITCH, PLAYER_RADIUS, SHOT_RISE,
  SHOT_SPEED_MAX, SHOT_SPEED_MIN, STAMINA_DRAIN, STAMINA_MAX, STAMINA_REGEN,
  STEP, TACKLE_COST, TACKLE_RANGE, TACKLE_RECOVER, TEAMS, WALK_SPEED, SPRINT_SPEED,
  homeSpot,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICKOFF = 4;

const CROSSBAR_Z = 70;

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'kickoff', // kickoff | play | goal | fulltime
    phaseT: 0,
    kickoffTeam: 0,
    goalScorer: null,
    goalTeam: -1,
    events: [],
    scorers: [],
    excitement: 0,
    controlled: null,
    shotCharge: 0,
    stats: { shots: [0, 0], passes: [0, 0], tackles: [0, 0] },
  };
  let audioEvents = [];

  function logEvent(text) {
    state.events.unshift({ t: state.clock, text });
    if (state.events.length > 4) state.events.length = 4;
  }

  function makePlayers() {
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let i = 0; i < 5; i += 1) {
        const def = TEAMS[team].players[i];
        const spot = homeSpot(team, i);
        state.players.push({
          team, index: i, num: def.num, name: def.name, role: def.role,
          x: spot.x, y: spot.y, vx: 0, vy: 0,
          faceX: TEAMS[team].attackDir, faceY: 0,
          stamina: STAMINA_MAX, recover: 0, trapCooldown: 0, tackleCooldown: 0,
          tackleAnim: 0, thinkT: random.next() * 0.3, cached: null,
        });
      }
    }
  }

  function resetPositions(kickoffTeam) {
    makePlayers();
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = PITCH.y + PITCH.h / 2;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    const kicker = state.players[kickoffTeam * 5 + 3];
    kicker.x = state.ball.x - TEAMS[kickoffTeam].attackDir * 26;
    kicker.y = state.ball.y;
    state.ball.owner = kicker;
    state.ball.lastTouch = kicker;
    state.kickoffTeam = kickoffTeam;
    pickControlled();
  }

  function pickControlled() {
    // The human plays the outfield Fox nearest the ball.
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 0 || p.role === 'gk') continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (state.controlled && best && state.ball.owner === state.controlled) return;
    if (best && (!state.controlled || bestD < dist(state.controlled.x, state.controlled.y, state.ball.x, state.ball.y) - 46)) {
      state.controlled = best;
    }
    if (!state.controlled) state.controlled = best;
  }

  function inMouth(y) {
    return y > GOAL_LEFT.top && y < GOAL_LEFT.top + GOAL.mouth;
  }

  function kickBall(player, vx, vy, vz, power) {
    state.ball.owner = null;
    state.ball.vx = vx;
    state.ball.vy = vy;
    state.ball.vz = vz;
    state.ball.lastTouch = player;
    audioEvents.push(power > 0.55 ? 'kick-hard' : 'kick');
  }

  function shoot(player, power, aimY) {
    const dir = TEAMS[player.team].attackDir;
    const goal = dir === 1 ? GOAL_RIGHT : GOAL_LEFT;
    const gx = goal.cx + dir * 10;
    const gy = clamp(aimY, goal.top + 12, goal.top + GOAL.mouth - 12);
    const dx = gx - state.ball.x;
    const dy = gy - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = SHOT_SPEED_MIN + (SHOT_SPEED_MAX - SHOT_SPEED_MIN) * power;
    kickBall(player, (dx / len) * speed, (dy / len) * speed, SHOT_RISE * power, power);
    state.stats.shots[player.team] += 1;
    state.shotCharge = 0;
  }

  function pass(player, aimX, aimY) {
    // Best receiver: aligned with the aim, open, and up the pitch.
    let best = null;
    let bestScore = -Infinity;
    const ax = aimX - state.ball.x;
    const ay = aimY - state.ball.y;
    const alen = Math.hypot(ax, ay) || 1;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player) continue;
      const dx = mate.x - state.ball.x;
      const dy = mate.y - state.ball.y;
      const d = Math.hypot(dx, dy) || 1;
      const align = (dx * ax + dy * ay) / (d * alen);
      let nearestOpp = Infinity;
      for (const opp of state.players) {
        if (opp.team === player.team) continue;
        nearestOpp = Math.min(nearestOpp, dist(mate.x, mate.y, opp.x, opp.y));
      }
      const forward = (mate.x - state.ball.x) * TEAMS[player.team].attackDir;
      const score = align * 2.2 + Math.min(nearestOpp, 220) / 220 + forward / 500 - d / 900;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (!best) return;
    const lead = 0.28;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = clamp(PASS_SPEED * (0.75 + d / 700), 380, 820);
    kickBall(player, (dx / d) * speed, (dy / d) * speed, 0, 0.25);
    state.stats.passes[player.team] += 1;
    audioEvents.push('pass');
  }

  function tackle(player) {
    if (player.recover > 0 || player.tackleCooldown > 0 || player.stamina < TACKLE_COST) return;
    player.stamina -= TACKLE_COST;
    player.recover = TACKLE_RECOVER;
    player.tackleCooldown = 1.2;
    player.tackleAnim = 0.22;
    state.stats.tackles[player.team] += 1;
    audioEvents.push('tackle');
    const ball = state.ball;
    if (ball.owner && ball.owner.team !== player.team) {
      const d = dist(player.x, player.y, ball.x, ball.y);
      if (d < TACKLE_RANGE + 14) {
        if (random.next() < 0.78) {
          ball.owner = player;
          player.trapCooldown = 0.3;
          logEvent(`${player.name} wins it back!`);
        } else {
          const a = random.next() * Math.PI * 2;
          kickBall(ball.owner, Math.cos(a) * 260, Math.sin(a) * 260, 0, 0.3);
          logEvent(`${player.name}'s tackle spills it loose.`);
        }
      }
    }
  }

  function trapBall(player) {
    if (player.trapCooldown > 0 || state.ball.z > 26) return;
    state.ball.owner = player;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.z = 0;
    player.trapCooldown = 0.25;
  }

  function goalScored(team) {
    state.score[team] += 1;
    const scorer = state.ball.lastTouch;
    const minute = Math.max(1, Math.ceil((MATCH_SECONDS - state.clock) / 60));
    state.scorers.push({ team, name: scorer ? scorer.name : TEAMS[team].name, minute });
    state.goalScorer = scorer;
    state.goalTeam = team;
    state.phase = 'goal';
    state.phaseT = 0;
    state.excitement = 1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    logEvent(`GOAL! ${scorer ? scorer.name : ''} — ${TEAMS[0].short} ${state.score[0]}-${state.score[1]} ${TEAMS[1].short}`);
    audioEvents.push('goal');
  }

  function stepPlayer(p, dt, input) {
    if (p.recover > 0) p.recover -= dt;
    if (p.trapCooldown > 0) p.trapCooldown -= dt;
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
    if (p.tackleAnim > 0) p.tackleAnim -= dt;
    const sprinting = input.sprint && p.stamina > 4 && input.moving && p.recover <= 0;
    if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
    else p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
    let speed = (sprinting ? SPRINT_SPEED : WALK_SPEED) * (p.role === 'gk' ? 0.92 : 1);
    speed *= input.pace ?? 1;
    // Dribbling slows a player down: the ball is at his feet.
    if (state.ball.owner === p) speed *= 0.9;
    const lx = p.tackleAnim > 0 ? p.vx : input.moveX * speed;
    const ly = p.tackleAnim > 0 ? p.vy : input.moveY * speed;
    if (p.tackleAnim > 0) {
      // A lunging player slides on, slowing down.
      p.vx *= Math.max(0, 1 - 3.2 * dt);
      p.vy *= Math.max(0, 1 - 3.2 * dt);
    } else {
      p.vx = lx;
      p.vy = ly;
    }
    if (input.moving) {
      p.faceX = input.moveX;
      p.faceY = input.moveY;
    }
    if (input.tackle) tackle(p);
    // A decision to pass or shoot only matters for the ball's owner.
    if (state.ball.owner === p) {
      if (input.pass) {
        const aimX = input.aimX ?? p.x + p.faceX * 300;
        const aimY = input.aimY ?? p.y + p.faceY * 300;
        pass(p, aimX, aimY);
      } else if (input.shootPower > 0) {
        shoot(p, input.shootPower, input.aimY ?? p.y);
      }
    }
    p.x = clamp(p.x + p.vx * dt, PITCH.x - GOAL.depth + 6, PITCH.x + PITCH.w + GOAL.depth - 6);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + 8, PITCH.y + PITCH.h - 8);
    // Keep players out of the netting except the goal area mouth.
    if (p.x < PITCH.x + 4 || p.x > PITCH.x + PITCH.w - 4) {
      if (!inMouth(p.y)) p.x = clamp(p.x, PITCH.x + 4, PITCH.x + PITCH.w - 4);
    }
  }

  function stepBall(dt) {
    const b = state.ball;
    if (b.owner) {
      const o = b.owner;
      b.x = o.x + o.faceX * DRIBBLE_AHEAD;
      b.y = o.y + o.faceY * DRIBBLE_AHEAD;
      b.z = 0;
      return;
    }
    const damp = Math.exp(-BALL_FRICTION * dt);
    b.vx *= damp;
    b.vy *= damp;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.z > 0 || b.vz > 0) {
      b.vz -= GRAVITY_Z * dt;
      b.z += b.vz * dt;
      if (b.z < 0) { b.z = 0; b.vz = 0; }
    }
    const speed = Math.hypot(b.vx, b.vy);
    // Top and bottom boards: the ball stays live.
    if (b.y < PITCH.y + BALL_RADIUS) { b.y = PITCH.y + BALL_RADIUS; b.vy = Math.abs(b.vy) * 0.72; }
    if (b.y > PITCH.y + PITCH.h - BALL_RADIUS) { b.y = PITCH.y + PITCH.h - BALL_RADIUS; b.vy = -Math.abs(b.vy) * 0.72; }
    // Left and right: a goal mouth lets it in, the boards bounce it back.
    if (b.x < PITCH.x) {
      if (inMouth(b.y) && b.z < CROSSBAR_Z) goalScored(1);
      else { b.x = PITCH.x + BALL_RADIUS; b.vx = Math.abs(b.vx) * 0.72; }
    }
    if (b.x > PITCH.x + PITCH.w) {
      if (inMouth(b.y) && b.z < CROSSBAR_Z) goalScored(0);
      else { b.x = PITCH.x + PITCH.w - BALL_RADIUS; b.vx = -Math.abs(b.vx) * 0.72; }
    }
    // A loose ball is trapped by the nearest player who can reach it.
    if (state.phase === 'play') {
      // Goalkeeper save first: a fast ball heading for goal is parried
      // when it comes within the keeper's dive.
      let saved = false;
      for (const gk of state.players) {
        if (gk.role !== 'gk' || gk.trapCooldown > 0 || b.owner) continue;
        const towardGoal = (gk.team === 0 && b.vx < 0) || (gk.team === 1 && b.vx > 0);
        if (!towardGoal || speed < 420) continue;
        if (dist(gk.x, gk.y, b.x, b.y) < 68) {
          b.vx = -b.vx * 0.35;
          b.vy = (random.next() - 0.5) * 420;
          b.vz = 130;
          b.x += b.vx * 0.03;
          gk.trapCooldown = 0.5;
          logEvent(`${gk.name} parries it away!`);
          audioEvents.push('kick');
          saved = true;
          break;
        }
      }
      if (!saved) {
        let best = null;
        let bestD = Infinity;
        for (const p of state.players) {
          if (p.trapCooldown > 0) continue;
          const d = dist(p.x, p.y, b.x, b.y);
          if (d < bestD) { bestD = d; best = p; }
        }
        if (best && bestD < PLAYER_RADIUS + BALL_RADIUS + 4 && speed < 650) trapBall(best);
      }
    }
  }

  function step(dt, inputs) {
    let events = EVENT_NONE;
    state.phaseT += dt;
    state.excitement = Math.max(0, state.excitement - dt * 0.25);
    if (state.phase === 'goal' && state.phaseT > 1.9) {
      resetPositions(1 - state.goalTeam);
      state.phase = 'kickoff';
      state.phaseT = 0;
      events |= EVENT_KICKOFF;
      audioEvents.push('whistle-short');
    } else if (state.phase === 'kickoff' && state.phaseT > 0.9) {
      state.phase = 'play';
      state.phaseT = 0;
    } else if (state.phase === 'play') {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'fulltime';
        state.phaseT = 0;
        events |= EVENT_FULLTIME;
        audioEvents.push('whistle-long');
        logEvent('Full time.');
      }
    }
    if (state.phase === 'play' || state.phase === 'kickoff') {
      for (let i = 0; i < state.players.length; i += 1) {
        stepPlayer(state.players[i], dt, inputs[i]);
      }
      stepBall(dt);
      // A goal scored during this step (stepBall flips the phase).
      if (state.phase === 'goal') events |= EVENT_GOAL;
      if (state.phase === 'play') pickControlled();
    }
    return events;
  }

  function startMatch() {
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    state.events = [];
    state.scorers = [];
    state.excitement = 0;
    state.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0] };
    state.goalScorer = null;
    state.goalTeam = -1;
    resetPositions(0);
    state.phase = 'kickoff';
    state.phaseT = 0;
    logEvent('Kick off! Ember Foxes vs Tide Gulls.');
    audioEvents.push('whistle-short');
  }

  return {
    state,
    STEP,
    random,
    startMatch,
    resetPositions,
    step,
    shoot,
    pass,
    drainAudioEvents() {
      const out = audioEvents;
      audioEvents = [];
      return out;
    },
  };
}
