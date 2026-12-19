// Special shots. Triggered by jumping (E) with the ball and shooting (D) in the air.
// path(progress 0..1, tick, side) returns offsets from the straight line to goal:
//   dy  – sideways offset, dz – height offset, z – absolute height override.
// Add new specials here and reference their id from a player in teams.js.
SKL.SPECIALS = {
  COMET: {
    name: 'COMET BLAST', speed: 8.2, power: 9, cost: 22, color: '#ff8020', trail: 'fire',
    path: function (p, t) { return { dy: 0, dz: 0 }; }
  },
  ZIGZAG: {
    name: 'LIGHTNING ZIGZAG', speed: 6.6, power: 8, cost: 20, color: '#ffff40', trail: 'spark',
    path: function (p, t) {
      var ph = (t % 24) / 24;                      // triangle wave
      var tri = ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4;
      return { dy: tri * 20 * (1 - p * 0.8), dz: 0 };
    }
  },
  PHOENIX: {
    name: 'RISING PHOENIX', speed: 7.2, power: 9, cost: 22, color: '#ff4040', trail: 'fire',
    path: function (p, t) {
      if (p < 0.6) return { z: 2 };
      return { z: 2 + (p - 0.6) / 0.4 * 20 };
    }
  },
  CANNON: {
    name: 'IRON CANNON', speed: 7.0, power: 10, cost: 26, color: '#c0c0d0', trail: 'smoke', pierce: true,
    path: function (p, t) { return { dy: 0, dz: 0 }; }
  },
  SPLIT: {
    name: 'MIRAGE SPLIT', speed: 7.0, power: 8, cost: 20, color: '#80ffff', trail: 'ghost', mirage: true,
    path: function (p, t) { return { dy: 0, dz: Math.sin(t * 0.2) * 2 }; }
  },
  DRILL: {
    name: 'DIVE DRILL', speed: 7.6, power: 9, cost: 22, color: '#ffa0ff', trail: 'spiral',
    path: function (p, t) {
      if (p < 0.4) return { z: 42 * (1 - p / 0.4) + 2 };
      return { z: 3 };
    }
  },
  BANANA: {
    name: 'BANANA BEND', speed: 7.0, power: 8, cost: 20, color: '#ffe040', trail: 'spark',
    path: function (p, t, side) { return { dy: Math.sin(p * Math.PI) * 46 * side, dz: 0 }; }
  },
  VANISH: {
    name: 'GHOST SHOT', speed: 7.0, power: 8, cost: 22, color: '#a0a0ff', trail: 'none', vanish: true,
    path: function (p, t) { return { dy: 0, dz: 0 }; }
  },
  HOP: {
    name: 'RABBIT HOP', speed: 6.6, power: 8, cost: 18, color: '#80ff80', trail: 'spark',
    path: function (p, t) { return { z: Math.abs(Math.sin(t * 0.22)) * 20 + 1 }; }
  },
  TORNADO: {
    name: 'TORNADO SPIRAL', speed: 7.2, power: 9, cost: 24, color: '#40ffc0', trail: 'spiral',
    path: function (p, t) {
      var k = 1 - p * 0.7;
      return { dy: Math.cos(t * 0.35) * 16 * k, z: 12 + Math.sin(t * 0.35) * 10 * k };
    }
  }
};

// ---------------------------------------------------------------- Turkey's signature shots (one per forward).
// Extra optional hooks used by these:
//   aim(s, by)                     – change the target when the shot starts
//   speedMul(s)                    – pace factor this tick (slow start, slowing down)
//   fly(ball, s, match)            – runs after the ball moves each tick (pop-up lob, snap off the post)
//   hitDefender(match, p, ball, s) – own rule for an outfield defender in the way:
//                                    true = handled, 'block' = he stops it, false = knocked over as usual
//   reach                          – how far from the ball a defender is affected (default 10)
//   skipKeeper(match, gk, s)       – true while the keeper cannot get to it
//   keeperMod(match, gk, s)        – change to the keeper's save chance; onKeeper(match, gk, s) on contact
//   heavy                          – the keeper duel drives him back further; a tired keeper is carried over the line
(function () {
  var U = SKL.util;
  function goalLine(s) { return s.targetX - s.dir * 12; }
  function keeperOf(match, s) { return match.otherTeam(s.by.team).gk(); }
  function goalMid() { return (SKL.GOAL_TOP + SKL.GOAL_BOTTOM) / 2; }

  // 1. A grey wolf on a flat, dead-straight line: runs through defenders, stuns the keeper's dive.
  SKL.SPECIALS.WOLF = {
    name: 'BOZKURT VOLLEY', speed: 7.8, power: 10, cost: 24, color: '#60d8ff', trail: 'wolf', pierce: true,
    path: function () { return { z: 5 }; },
    speedMul: function (s) { return (s.pierced || 0) >= 2 ? 0.84 : 1; },        // loses a little pace after two
    hitDefender: function (match, p, ball, s) {                                 // straight through: a frost scuff only
      s.pierced = (s.pierced || 0) + 1;
      p.flashT = 6;
      for (var i = 0; i < 10; i++) match.particles.push({ x: p.x + U.rand(-4, 4), y: p.y, z: U.rand(2, 18), vx: U.rand(-0.5, 0.5),
        vy: U.rand(-0.3, 0.3), vz: U.rand(0.1, 0.8), life: U.randInt(12, 20), float: true, fade: true, star: i % 3 === 0, size: 1,
        color: ['#ffffff', '#c8ecff', '#80c8ff'][i % 3] });
      match.textPop(p, s.pierced >= 2 ? 'SLOWING...' : 'FROSTED', '#a8e0ff');
      return true;
    },
    keeperMod: function (match, gk) { return Math.abs(gk.y - match.ball.y) < 5 ? 0.2 : -0.06; },   // read the lane early: he parries it
    onKeeper: function (match, gk) { gk.flashT = 9; match.hitStop(9); match.shake(6); }          // ~0.3 s hit-stun on contact
  };

  // 2. A war drum on a heavy rising arc: shoves defenders out of the lane, drives the keeper back.
  SKL.SPECIALS.DRUM = {
    name: 'MEHTER THUNDER', speed: 6.4, power: 10, cost: 26, color: '#e02838', trail: 'drum', heavy: true, reach: 22,
    blockText: ' BODY-CHECKS IT!',
    path: function (p) { var a = Math.min(1, p * 1.15); return { z: 4 + Math.sin(a * Math.PI) * 12 + p * 5 }; },
    speedMul: function (s) { return Math.min(1, 0.4 + s.t / 18); },             // slow, heavy start
    hitDefender: function (match, p, ball, s) {
      var d = U.dist(p.x, p.y, ball.x, ball.y), side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      if (d <= 10 && p.z > 3 && U.chance(0.5)) return 'block';                  // a timed jump into it stops it
      if (d <= 10) { p.takeDamage(s.def.power * 2); p.knockDown(match, 70, s.dir * 1.2); p.vy = side * 3.2; }
      else { p.hurt(match, 18, s.dir * 0.4); p.vy = side * 2.8; }               // the shock wave shoves him aside
      p.flashT = 4;
      match.particles.push({ x: p.x, y: p.y, z: 8, ring: true, r: 3, dr: 1.4, life: 12, fade: true, color: '#ffe8c0' });
      match.hitStop(2);
      return true;
    },
    keeperMod: function (match, gk) { return gk.st.strength >= 14 ? 0.12 : -0.04; }   // a big keeper can absorb it
  };

  // 3. An evil-eye bead bent at the near post: off the post it snaps inside, past a keeper who went with the curve.
  SKL.SPECIALS.EYE = {
    name: 'EVIL EYE RICOCHET', speed: 7.0, power: 9, cost: 22, color: '#3060ff', trail: 'eye',
    aim: function (s) {
      var top = s.y0 < goalMid();
      s.post = top ? SKL.GOAL_TOP : SKL.GOAL_BOTTOM; s.inward = top ? 1 : -1;
      s.targetY = s.post - s.inward;                                            // dead on the near post
    },
    path: function (p, t, side, s) { return { dy: -Math.sin(p * Math.PI) * 30 * s.inward, dz: 0 }; },   // wide banana
    // only a keeper already standing on the near post when it is struck can deal with it; one who moves
    // across with the curve is caught off balance by the snap
    skipKeeper: function (match, gk, s) { return !s.snapped && !s.planted; },
    keeperMod: function (match, gk, s) { return s.planted ? 0.15 : 0; },              // he was waiting for it
    fly: function (ball, s, match) {
      if (s.planted === undefined) {                       // on the post already, or a good keeper reads it and stays there
        var k0 = keeperOf(match, s), read = U.clamp(0.3 + (k0.st.tackle + k0.st.strength - 22) * 0.02, 0.25, 0.5);
        s.planted = Math.abs(k0.y - s.post) <= 8 || U.chance(read);
      }
      if (s.snapped || (goalLine(s) - ball.x) * s.dir > s.def.speed + 0.5) return;
      s.snapped = true;
      var gk = keeperOf(match, s), planted = s.planted, central = Math.abs(s.y0 - goalMid()) < 8;
      ball.x = goalLine(s) - s.dir * 2; ball.y = s.post + s.inward; ball.z = Math.min(ball.z, 10);
      ball.special = null; ball.trail.length = 0;
      match.woodwork = { side: s.dir > 0 ? 1 : 0, post: s.post === SKL.GOAL_TOP ? 'far' : 'near', t: 16 };
      match.sfx('ting'); match.shake(5); match.flashT = Math.max(match.flashT, 4);
      match.particles.push({ impact: true, float: true, x: ball.x, y: ball.y + 0.5, z: ball.z + 4, life: 9, color: '#ffffff', size: 7 });
      for (var i = 0; i < 8; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-1, 1), vy: U.rand(-1, 1), vz: U.rand(-0.5, 1.5),
        life: 14, float: true, star: true, color: i % 2 ? '#ffffff' : '#80c8ff' });
      if (central) {                                                            // no angle to snap: a dead ball for the keeper
        ball.vx = -s.dir * 1.1; ball.vy = (gk.y - ball.y) * 0.04; ball.vz = 0.8;
        match.notice('OFF THE POST!', '#ffffff', 60);
        return;
      }
      ball.vx = s.dir * 1.0; ball.vy = s.inward * 5.2; ball.vz = 0.3;           // the snap: inside, along the line
      if (ball.shot) { ball.shot.duelGoal = true; ball.shot.checked = planted ? null : gk; }
      if (!planted) ball.ignore[gk.id] = 24;                                    // he went with the curve: off balance
      match.notice('EVIL EYE!', '#80b0ff', 60);
    }
  };

  // 4. A ferry skimming ankle-high, then popping up over a keeper who came off his line.
  SKL.SPECIALS.FERRY = {
    name: 'BOSPHORUS FERRY', speed: 7.2, power: 9, cost: 22, color: '#f0f4ff', trail: 'ferry', blockText: ' HEADS IT CLEAR!',
    path: function (p, t, side, s) {
      if (!s.popX) return { z: 2 };
      var k = Math.min(1, Math.abs(s.cx - s.popX) / s.popD);
      return { z: 2 + 144 * k * (1 - k) + 4 * k };                            // the lob: peaks high, drops under the bar
    },
    fly: function (ball, s, match) {
      if (s.popX) return;
      var lx = goalLine(s), gk = keeperOf(match, s), left = Math.abs(lx - ball.x);
      if (left > Math.max(62, Math.abs(gk.x - lx) + 36)) return;
      s.popX = ball.x; s.popD = Math.max(20, left);
      match.sfx('bounce');
      for (var i = 0; i < 10; i++) match.particles.push({ x: ball.x, y: ball.y + U.rand(-3, 3), z: 1, vx: U.rand(-1, 1) - s.dir * 0.5, vy: U.rand(-0.6, 0.6),
        vz: U.rand(0.8, 2), life: 16, size: 1.5, color: i % 2 ? '#ffffff' : '#b8e0ff' });
      match.particles.push({ x: ball.x, y: ball.y, z: 16, vx: 0, vy: 0, vz: 0.5, float: true, text: 'TOOT!', life: 22, fade: true, color: '#ffffff' });
    },
    hitDefender: function (match, p, ball, s) {
      if (!s.popX) {                                                            // skimming: a slide tackle goes under it
        if (p.state === 'slide') { match.textPop(p, 'OVER!', '#b8e0ff'); return true; }
        return false;
      }
      return ball.z > 6 && ball.z < 30 && U.chance(0.4) ? 'block' : true;       // the lob: he may head it away
    },
    keeperMod: function (match, gk, s) { return Math.abs(gk.x - goalLine(s)) < 12 ? 0.12 : 0; }   // deep on his line: can tip it over
  };
})();

for (var _id in SKL.SPECIALS) SKL.SPECIALS[_id].id = _id;
