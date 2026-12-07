// Harbor Cup: boot and the one loop. Input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, play, paused, goal (a banner over live play) and
// full time. ?seed=N fixes the match; ?shot=title|play|goal|fulltime
// (with &seed=N) stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.
import { CANVAS_H, CANVAS_W, DIFFICULTY_ORDER, GOAL_RIGHT, SHOT_CHARGE_TIME, STEP, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { EVENT_FULLTIME, EVENT_GOAL, createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT_PRESS, ACTION_SHOOT_RELEASE, ACTION_TACKLE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { decideTeam } from './ai.js';
import {
  SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer, fulltimeButtons, titleButtons,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let difficulty = 'pro';
let shotCharge = 0;
let charging = false;
let muted = false;

function announce(message) {
  status.textContent = message;
}

function startMatch() {
  world.startMatch();
  shotCharge = 0;
  charging = false;
  screen = SCREEN_PLAY;
  announce('Playing. Ember Foxes against Tide Gulls, three minutes.');
}

function screenForPhase() {
  const phase = world.state.phase;
  if (phase === 'goal') return SCREEN_GOAL;
  if (phase === 'fulltime') return SCREEN_FULLTIME;
  return SCREEN_PLAY;
}

function playAudioEvents() {
  for (const ev of world.drainAudioEvents()) {
    if (ev === 'kick' || ev === 'kick-hard') audio.kick(ev === 'kick-hard' ? 0.9 : 0.4);
    else if (ev === 'pass') audio.pass();
    else if (ev === 'tackle') audio.tackle();
    else if (ev === 'whistle-short') audio.whistle(false);
    else if (ev === 'whistle-long') audio.whistle(true);
    else if (ev === 'goal') { audio.goalHorn(); audio.cheer(); }
  }
}

function hitButton(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function runShot(name) {
  const scene = stageShot(name, world);
  if (scene.screen === SCREEN_GOAL && world.state.goalTeam >= 0) {
    renderer.celebrate(TEAMS[world.state.goalTeam].color);
  }
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { difficulty, muted, shotCharge: 0, mouse: { x: -1, y: -1 } }, STEP);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const idleInput = { moveX: 0, moveY: 0, moving: false, sprint: false, pass: false, shootPower: 0, tackle: false };
  let accumulator = 0;
  let last = performance.now();

  // A fresh match stands behind the title screen.
  world.startMatch();
  screen = SCREEN_TITLE;
  announce('Harbor Cup. Press Enter or click Kick Off to start.');

  function handleTitleClick(x, y) {
    const buttons = titleButtons();
    for (const b of buttons.difficulty) {
      if (hitButton(b, x, y)) {
        difficulty = b.id;
        audio.click();
        return;
      }
    }
    audio.unlock();
    startMatch();
  }

  function handleActions(snapshot) {
    const actions = snapshot.actions;
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM || actions & ACTION_SHOOT_PRESS) {
        audio.unlock();
        startMatch();
      } else if (snapshot.pointer.clicked) {
        handleTitleClick(snapshot.pointer.clickX, snapshot.pointer.clickY);
      }
      if (snapshot.pointer.clicked) return;
      // Keys 1/2/3 pick a difficulty on the title screen.
      return;
    }
    if (screen === SCREEN_FULLTIME) {
      if (actions & ACTION_CONFIRM || snapshot.pointer.clicked) {
        audio.unlock();
        startMatch();
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = screenForPhase();
        announce('Playing.');
      }
    }
  }

  function stepPlay(snapshot, dt, first) {
    const state = world.state;
    const controlled = state.controlled;
    const inputs = Array.from({ length: 10 }, () => ({ ...idleInput }));
    // The Foxes' own AI always plays at Pro: the difficulty setting is
    // the opposition's strength, so Amateur stays winnable.
    decideTeam(world, inputs, controlled, { 0: 'pro', 1: difficulty });
    if (controlled) {
      const idx = controlled.team * 5 + controlled.index;
      const human = {
        moveX: snapshot.moveX, moveY: snapshot.moveY, moving: snapshot.moving,
        sprint: snapshot.sprint, pass: false, shootPower: 0,
        // One-shot actions fire on the frame's first sub-step only.
        tackle: first && !!(snapshot.actions & ACTION_TACKLE),
      };
      inputs[idx] = human;
      const hasBall = state.ball.owner === controlled;
      if (first && snapshot.actions & ACTION_SHOOT_PRESS && hasBall) charging = true;
      if (charging) {
        if (!hasBall) charging = false;
        else shotCharge = Math.min(1, input.shootHeldTime() / SHOT_CHARGE_TIME);
      }
      if (first && snapshot.actions & ACTION_SHOOT_RELEASE && charging) {
        charging = false;
        if (hasBall) {
          const goal = GOAL_RIGHT;
          const goalY = goal.top + 170 / 2;
          const aimY = goalY + snapshot.moveY * 62;
          world.shoot(controlled, Math.max(0.25, shotCharge), aimY);
        }
        shotCharge = 0;
      }
      if (first && snapshot.actions & ACTION_PASS && hasBall) {
        charging = false;
        shotCharge = 0;
        if (snapshot.pointer.clicked) {
          world.pass(controlled, snapshot.pointer.clickX, snapshot.pointer.clickY);
        } else {
          world.pass(controlled, controlled.x + controlled.faceX * 300, controlled.y + controlled.faceY * 300);
        }
      }
    }
    state.shotCharge = shotCharge;
    const events = world.step(dt, inputs);
    if (events & EVENT_GOAL) {
      renderer.celebrate(TEAMS[state.goalTeam].color);
      announce(`Goal! ${state.goalScorer ? state.goalScorer.name : ''} — ${TEAMS[0].short} ${state.score[0]}, ${TEAMS[1].short} ${state.score[1]}.`);
    }
    if (events & EVENT_FULLTIME) {
      announce(`Full time: ${TEAMS[0].name} ${state.score[0]}, ${TEAMS[1].name} ${state.score[1]}.`);
    }
    playAudioEvents();
    screen = screenForPhase();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const snapshot = input.take(dt);
    handleActions(snapshot);
    if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      accumulator += dt;
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_PLAY || screen === SCREEN_GOAL)) {
        stepPlay(snapshot, STEP, first);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, {
      difficulty, muted, shotCharge, mouse: snapshot.pointer,
    }, dt);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === SCREEN_PLAY || screen === SCREEN_GOAL)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('keydown', (event) => {
    if (screen === SCREEN_TITLE && ['Digit1', 'Digit2', 'Digit3'].includes(event.code)) {
      difficulty = DIFFICULTY_ORDER[Number(event.code.slice(-1)) - 1];
    }
    if (screen === SCREEN_FULLTIME && event.code === 'KeyR') {
      audio.unlock();
      startMatch();
    }
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
