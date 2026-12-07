// Harbor Cup: the screenshot scenes behind ?shot=title|play|goal|fulltime.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { decideTeam } from './ai.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** One idle input: stand still. */
function idle() {
  return { moveX: 0, moveY: 0, moving: false, sprint: false, pass: false, shootPower: 0, tackle: false };
}

/** Inputs for every player: AI for all but `controlled`, scripted input for it. */
function buildInputs(world, controlled, scripted) {
  const inputs = Array.from({ length: 10 }, () => idle());
  decideTeam(world, inputs, controlled, 'pro');
  if (controlled) {
    const idx = controlled.team * 5 + controlled.index;
    inputs[idx] = scripted;
  }
  return inputs;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * `world` must already exist; the scene always starts from a fresh match.
 */
export function stageShot(name, world) {
  world.startMatch();
  const state = world.state;
  if (name === 'title') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    // 22 seconds of real play, both teams driven by the match AI.
    for (let i = 0; i < 22 / SAMPLE; i += 1) {
      const inputs = Array.from({ length: 10 }, () => idle());
      decideTeam(world, inputs, null, 'pro');
      world.step(SAMPLE, inputs);
      if (state.phase === 'fulltime') break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // Put a Fox forward on the ball at the edge of the box and let him
    // shoot: a real shot, a real save attempt, a real goal.
    const shooter = state.players[4]; // Dedi, Foxes forward
    const gullsGoalY = state.ball.y;
    shooter.x = 100 + 1080 - 300;
    shooter.y = gullsGoalY - 40;
    state.ball.owner = shooter;
    state.ball.x = shooter.x + 20;
    state.ball.y = shooter.y;
    let scored = false;
    for (let i = 0; i < 6 / SAMPLE; i += 1) {
      const inputs = buildInputs(world, shooter, {
        moveX: 0, moveY: 0, moving: false, sprint: false,
        pass: false, shootPower: 0.92, aimY: gullsGoalY + 30, tackle: false,
      });
      // The scripted input shoots once, on the first step.
      if (i === 0) world.shoot(shooter, 0.92, gullsGoalY + 30);
      const events = world.step(SAMPLE, inputs);
      if (events & 1) { scored = true; break; }
      if (state.phase === 'fulltime') break;
    }
    if (!scored) {
      // The keeper got a hand to it: put the rebound in by hand is not a
      // real goal, so replay the shot harder from closer in.
      state.phase = 'play';
      state.phaseT = 0;
      shooter.x = 100 + 1080 - 190;
      shooter.y = gullsGoalY;
      state.ball.owner = shooter;
      state.ball.x = shooter.x + 20;
      state.ball.y = shooter.y;
      for (let i = 0; i < 4 / SAMPLE; i += 1) {
        const inputs = buildInputs(world, shooter, idle());
        if (i === 0) world.shoot(shooter, 1, gullsGoalY);
        if (world.step(SAMPLE, inputs) & 1) break;
      }
    }
    // Let the celebration breathe: crowd up, confetti falling.
    for (let i = 0; i < 0.9 / SAMPLE; i += 1) {
      world.step(SAMPLE, Array.from({ length: 10 }, () => idle()));
      if (state.phase !== 'goal') break;
    }
    return { screen: SCREEN_GOAL };
  }
  if (name === 'fulltime') {
    // A finished match: Foxes 2–1, scorers on the board. Step the last
    // second of play first, then write the staged result over it, so no
    // tackle or pass in that second can move the numbers.
    state.clock = 1.2;
    for (let i = 0; i < 4 / SAMPLE; i += 1) {
      const inputs = Array.from({ length: 10 }, () => idle());
      decideTeam(world, inputs, null, 'pro');
      if (world.step(SAMPLE, inputs) & 2) break;
    }
    state.score = [2, 1];
    state.scorers = [
      { team: 0, name: 'Dedi', minute: 34 },
      { team: 1, name: 'Raka', minute: 61 },
      { team: 0, name: 'Sari', minute: 78 },
    ];
    state.stats = { shots: [9, 7], passes: [41, 36], tackles: [12, 14] };
    return { screen: SCREEN_FULLTIME };
  }
  return { screen: SCREEN_TITLE };
}
