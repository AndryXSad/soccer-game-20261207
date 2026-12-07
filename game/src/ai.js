// Harbor Cup: the brains of every player the human is not controlling —
// the opposition, the goalkeepers, and the human's own teammates making
// supporting runs. One decision per player, rethought every aiReact
// seconds, so difficulty reads as reaction time as well as pace.
import { DIFFICULTY, GOAL_LEFT, GOAL_RIGHT, PITCH, TEAMS, homeSpot } from './config.js';

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function norm(dx, dy) {
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function ownGoal(player) {
  return player.team === 0 ? GOAL_LEFT : GOAL_RIGHT;
}
function attackGoal(player) {
  return player.team === 0 ? GOAL_RIGHT : GOAL_LEFT;
}

function moveToward(player, tx, ty, sprint, pace = 1) {
  const d = norm(tx - player.x, ty - player.y);
  const far = dist(player.x, player.y, tx, ty) > 26;
  return {
    moveX: far ? d.x : 0, moveY: far ? d.y : 0,
    moving: far, sprint: !!sprint && far, pace,
    pass: false, shootPower: 0, tackle: false,
  };
}

function decideKeeper(world, player, diff) {
  const ball = world.state.ball;
  const goal = ownGoal(player);
  const goalY = goal.top + 170 / 2;
  // With the ball at his feet, the keeper clears it upfield at once.
  if (ball.owner === player) {
    const attack = attackGoal(player);
    return {
      moveX: 0, moveY: 0, moving: false, sprint: false,
      pass: true, aimX: attack.cx, aimY: attack.top + 85, tackle: false,
    };
  }
  // Stand on the line between the ball and the middle of the goal.
  const guardX = goal.cx + (player.team === 0 ? 14 : -14);
  const t = clamp((ball.y - goalY) / 320, -1, 1);
  const guardY = goalY + t * 62;
  const shot = !ball.owner && Math.hypot(ball.vx, ball.vy) > 430;
  const incoming = shot && Math.sign(ball.vx) === (player.team === 0 ? 1 : -1)
    && Math.abs(ball.y - player.y) < 190
    && dist(player.x, player.y, ball.x, ball.y) < 330 * diff.gk;
  if (incoming) return moveToward(player, ball.x, ball.y, true, 1.12);
  // A loose ball near the box: come and claim it.
  if (!ball.owner && dist(player.x, player.y, ball.x, ball.y) < 150) {
    return moveToward(player, ball.x, ball.y, false);
  }
  return moveToward(player, guardX, guardY, false);
}

function decideOutfield(world, player, diff) {
  const ball = world.state.ball;
  const state = world.state;
  const myTeam = player.team;
  const hasBall = ball.owner === player;
  const weHaveIt = ball.owner && ball.owner.team === myTeam;
  const goal = attackGoal(player);
  const goalY = goal.top + 170 / 2;

  if (hasBall) {
    const dGoal = dist(player.x, player.y, goal.cx, goalY);
    const nearestOpp = nearestOpponent(world, player);
    const pressured = nearestOpp < 55;
    if (dGoal < diff.aiShootRange && Math.abs(player.y - goalY) < 240) {
      return {
        moveX: 0, moveY: 0, moving: false, sprint: false,
        pass: false, shootPower: clamp(0.55 + (1 - dGoal / 340) * 0.45, 0.55, 1),
        aimY: goalY + clamp((player.y - goalY) * 0.25, -60, 60) + (world.random.next() - 0.5) * 84,
        tackle: false,
      };
    }
    if (pressured && world.random.next() < diff.aiPass) {
      // A pressured carrier plays it forward to the most open teammate.
      return {
        moveX: 0, moveY: 0, moving: false, sprint: false,
        pass: true, aimX: goal.cx, aimY: goalY, tackle: false,
      };
    }
    if (!pressured) {
      // Build-up: a forward teammate standing open gets the ball.
      for (const mate of world.state.players) {
        if (mate.team !== player.team || mate === player) continue;
        const forward = (mate.x - player.x) * TEAMS[player.team].attackDir;
        if (forward > 120 && nearestOpponent(world, mate) > 170 && world.random.next() < 0.1) {
          return {
            moveX: 0, moveY: 0, moving: false, sprint: false,
            pass: true, aimX: goal.cx, aimY: goalY, tackle: false,
          };
        }
      }
    }
    // Dribble up the pitch, veering away from the nearest opponent.
    let tx = goal.cx;
    let ty = goalY + (player.y < goalY ? -40 : 40);
    if (nearestOpp < 90) {
      const opp = nearestOpponentPlayer(world, player);
      if (opp) { tx = player.x + (player.x - opp.x) * 0.6; ty = player.y + (player.y - opp.y) * 0.9; }
    }
    return moveToward(player, tx, ty, true);
  }

  if (weHaveIt) {
    // Support run: push up into space on the far side of the ball.
    const spot = supportSpot(world, player);
    return moveToward(player, spot.x, spot.y, dist(player.x, player.y, spot.x, spot.y) > 130);
  }

  // Defending: the two nearest outfielders press, the rest go goalside.
  const pressers = [...state.players]
    .filter((p) => p.team === myTeam && p.role !== 'gk')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  const iPress = pressers.indexOf(player);
  if (iPress === 0 || iPress === 1) {
    // Pressers close a step faster than the dribbler runs.
    const toBall = moveToward(player, ball.x, ball.y, true, 1.09);
    const close = dist(player.x, player.y, ball.x, ball.y) < 38;
    if (close && ball.owner && ball.owner.team !== myTeam) toBall.tackle = true;
    return toBall;
  }
  // Goalside cover: between the ball and our goal, near our shape.
  const home = homeSpot(myTeam, player.index);
  const gx = ownGoal(player).cx;
  const coverX = home.x * 0.55 + ball.x * 0.2 + gx * 0.25;
  const coverY = home.y * 0.6 + ball.y * 0.4;
  return moveToward(player, coverX, coverY, false);
}

function nearestOpponent(world, player) {
  let best = Infinity;
  for (const p of world.state.players) {
    if (p.team === player.team) continue;
    best = Math.min(best, dist(p.x, p.y, player.x, player.y));
  }
  return best;
}
function nearestOpponentPlayer(world, player) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.state.players) {
    if (p.team === player.team) continue;
    const d = dist(p.x, p.y, player.x, player.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function supportSpot(world, player) {
  const ball = world.state.ball;
  const dir = TEAMS[player.team].attackDir;
  const lane = player.index === 3 ? 0.3 : 0.68;
  const ahead = clamp(ball.x + dir * 190, PITCH.x + 60, PITCH.x + PITCH.w - 60);
  return { x: ahead, y: PITCH.y + PITCH.h * lane };
}

/** Fill `inputs[i]` for every player except the human-controlled one.
 * `difficulty` is one key, or {0, 1} keys per team. */
export function decideTeam(world, inputs, controlled, difficulty) {
  const diffFor = (team) => DIFFICULTY[typeof difficulty === 'string' ? difficulty : difficulty[team]];
  for (let i = 0; i < world.state.players.length; i += 1) {
    const p = world.state.players[i];
    if (p === controlled) continue;
    const diff = diffFor(p.team);
    p.thinkT -= 1 / 60;
    if (p.thinkT <= 0 || !p.cached) {
      p.cached = p.role === 'gk'
        ? decideKeeper(world, p, diff)
        : decideOutfield(world, p, diff);
      p.thinkT = diff.aiReact;
    }
    inputs[i] = p.cached;
  }
}
