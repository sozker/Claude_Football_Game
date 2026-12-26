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
  // 5. A Bayraktar TB2 drone: a high, straight flyover toward the bar that drops 2-3 micro-bombs on the turf behind it.
  //    Each blast briefly stuns (~0.4 s) defenders inside the ring; sidestepping out of the shadow lane avoids it.
  //    It descends late under the bar and is light: a keeper who holds the centre line catches it cleanly.
  var TB2_BLAST = 16, TB2_STUN = 12;                 // blast radius (px), stun (ticks at 30 per second = 0.4 s)
  function tb2K(s) { return U.clamp(Math.abs((s.cx === undefined ? s.x0 : s.cx) - s.x0) / Math.max(1, Math.abs(goalLine(s) - s.x0)), 0, 1); }
  function tb2Blast(match, q) {
    var s = q.shot;
    match.particles.push({ blast: true, float: true, x: q.x, y: q.y, z: 0, r0: 5, r1: TB2_BLAST + 2, life: 20, color: '#ffffff' });   // shows the stun radius
    match.particles.push({ impact: true, float: true, x: q.x, y: q.y + 0.5, z: 5, life: 9, color: '#ffb040', size: 9 });
    for (var i = 0; i < 10; i++) match.particles.push({ x: q.x, y: q.y, z: 1, vx: U.rand(-1.4, 1.4), vy: U.rand(-0.8, 0.8), vz: U.rand(1, 2.6),
      life: 16, size: 2, color: i % 3 ? match.dustColor() : '#ff8030' });
    for (var j = 0; j < 4; j++) match.particles.push({ x: q.x + U.rand(-4, 4), y: q.y, z: 3, vx: U.rand(-0.3, 0.3), vy: 0, vz: U.rand(0.6, 1.2),
      life: 22, float: true, fade: true, size: 3, color: j % 2 ? '#505058' : '#707078' });   // smoke puffs
    match.sfx('knock'); match.shake(3);
    if (match.state !== 'play') return;                // no stuns after the whistle or a goal
    match.otherTeam(s.by.team).onField.forEach(function (p) {
      if (p.isGK || p.isDown() || p.state === 'hurt') return;
      if (U.dist(p.x, p.y, q.x, q.y) > TB2_BLAST) return;
      var sx = U.sign(p.x - q.x) || s.dir, sy = U.sign(p.y - q.y) || U.pick([-1, 1]);
      p.hurt(match, TB2_STUN, sx * 1.2); p.vy = sy * 1.6; p.flashT = 4;
      s.bombed = (s.bombed || 0) + 1;
      match.textPop(p, 'STUNNED!', '#fff0a0');
    });
  }
  SKL.SPECIALS.TB2 = {
    name: 'BAYRAKTAR TB2', speed: 6.8, power: 8, cost: 22, color: '#ff4040', trail: 'tb2', blockText: ' HEADS IT DOWN!',
    path: function (p, t, side, s) {
      var k = tb2K(s);
      if (k < 0.12) return { z: 6 + 28 * Math.sin(k / 0.12 * Math.PI / 2) };   // climbs to cruising height
      if (k < 0.74) return { z: 34 };                                          // over every header and slide
      return { z: 34 - 20 * snap01((k - 0.74) / 0.26) };                      // the final descent, under the bar
    },
    fly: function (ball, s, match) {
      if (s.drops === undefined) {                       // 3 bombs on a long run, 2 on a short one
        s.drops = Math.abs(goalLine(s) - s.x0) >= 120 ? [0.26, 0.44, 0.62] : [0.36, 0.6];
        s.dropped = 0;
      }
      var k = tb2K(s);
      if (s.dropped < s.drops.length && k >= s.drops[s.dropped]) {
        s.dropped++;
        match.particles.push({ bomb: true, x: ball.x - s.dir * 2, y: ball.y, z: Math.max(4, ball.z - 3), vx: s.dir * 0.9, vy: 0, vz: 0, grav: 0.6,
          life: 60, color: '#3a4048', shot: s, onLand: tb2Blast });
        if (!match.silent) match.sfx('pass');
      }
    },
    hitDefender: function (match, p, ball, s) {
      if (tb2K(s) < 0.74) return true;                   // cruising: far over his head
      return p.z > 3 && U.chance(0.4) ? 'block' : false; // a leap at the descent can head it down
    },
    keeperMod: function (match, gk, s) {
      s.calm = gk.tb2Calm = Math.abs(gk.y - goalMid()) < 6;   // held the centre line
      return s.calm ? 0.18 : 0;
    },
    onParry: function (match, gk) { if (gk.tb2Calm) { gk.tb2Calm = false; return 'held'; } }   // light at the end: caught cleanly
  };

  // ---------------------------------------------------------------- France's signature shots (one per forward)
  function boxDist(s, x) { return Math.abs(goalLine(s) - x); }
  function prog(s) { return Math.min(1, s.dist / (s.def.speed * s.travel)); }

  // 1. A lightning rooster: a diagonal drive into the top corner, rising late; unstoppable once in the box.
  SKL.SPECIALS.ROOSTER = {
    name: 'COQ FOUDRE', speed: 7.6, power: 9, cost: 22, color: '#ffe040', trail: 'rooster', blockText: ' HEADS IT AWAY!',
    aim: function (s) {                                  // diagonal, across to the far top corner
      var mid = goalMid();
      var far = s.y0 < mid ? 1 : -1;
      s.targetY = mid + far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.38;
    },
    path: function (p) { return { z: p < 0.62 ? 6 : 6 + (p - 0.62) / 0.38 * 16 }; },   // late lift under the bar
    hitDefender: function (match, p, ball, s) {
      if (boxDist(s, ball.x) < 76) {                     // spark aura inside the box: blocks just bounce off
        p.takeDamage(s.def.power * 2); p.knockDown(match, 60, s.dir * 2.5); p.flashT = 4;
        for (var i = 0; i < 6; i++) match.particles.push({ x: p.x, y: p.y, z: 10, vx: U.rand(-1.5, 1.5), vy: U.rand(-0.8, 0.8), vz: U.rand(0, 2),
          life: 10, float: true, star: true, color: i % 2 ? '#ffffff' : '#ffe040' });
        return true;
      }
      if (p.z < 1 && p.st.strength >= 12 && U.chance(0.3)) return 'block';   // a clean standing header early fizzles it
      return false;
    },
    keeperMod: function (match, gk, s) {
      var read = Math.abs(gk.y - s.targetY) < 6 ? 0.15 : 0;                    // he read the corner: palms it wide
      return read - (gk.st.speed < 11 ? 0.08 : 0);                             // slow reactions: gloves up too late
    }
  };

  // 2. A high-speed train: starts steady, accelerates past the arc, barges defenders aside, rebounds hard.
  SKL.SPECIALS.TGV = {
    name: 'TGV EXPRESS', speed: 7.4, power: 10, cost: 24, color: '#4878ff', trail: 'tgv', reach: 14,
    path: function () { return { z: 4 }; },              // on rails: dead straight, no curve
    speedMul: function (s) {
      var m = boxDist(s, s.cx === undefined ? s.x0 : s.cx) > 92 ? 0.72 : Math.min(1.3, 0.72 + (s.tAcc = (s.tAcc || 0) + 1) * 0.06);   // ramps up past the arc
      return m * ((s.hits || 0) >= 2 ? 0.8 : 1);         // two defenders stacked in front shave its speed
    },
    hitDefender: function (match, p, ball, s) {
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      s.hits = (s.hits || 0) + 1;
      p.hurt(match, 22, s.dir * 1.5); p.vy = side * 2.4; p.flashT = 4;   // brushed aside with a stumble
      if (s.hits === 2) match.textPop(p, 'SLOWED!', '#a0c0ff');
      if (boxDist(s, ball.x) > 92) s.targetY = U.clamp(s.targetY - side * 9, SKL.GOAL_TOP - 14, SKL.GOAL_BOTTOM + 14);   // nudged off its line
      for (var i = 0; i < 5; i++) match.particles.push({ x: p.x, y: p.y, z: 2, vx: U.rand(-1, 1), vy: side * U.rand(0.3, 1), vz: U.rand(0.5, 1.5), life: 12, size: 1.5, color: match.dustColor() });
      return true;
    },
    onParry: function (match, gk, ball, D) {             // the parry rockets back out instead of dropping dead
      ball.kick(gk, -D.goalDir * U.rand(4.5, 5.5), U.rand(-2.5, 2.5), 2.6);
      match.notice('IT ROCKETS OFF HIS GLOVES!', '#a0c0ff', 70);
    }
  };

  // 3. A gargoyle: lofted high over the defence, then a steep spike down past the penalty spot.
  SKL.SPECIALS.GARGOYLE = {
    name: 'GARGOUILLE DIVE', speed: 6.8, power: 9, cost: 22, color: '#9080c0', trail: 'gargoyle', blockText: ' GETS UP TO IT!',
    path: function (p, t, side, s) {
      var d = boxDist(s, s.cx), d0 = Math.max(60, Math.abs(goalLine(s) - s.x0));
      if (d > 48) { var f = (d0 - d) / (d0 - 48); return { z: 4 + 38 * Math.sin(U.clamp(f, 0, 1) * Math.PI / 2) }; }   // the loft
      var k = d / 48; return { z: Math.max(1.5, 42 * k * k) };                                                          // the spike
    },
    hitDefender: function (match, p, ball, s) {
      if (p.z < 3) return true;                          // ground tackles and low blocks can't touch it
      var dropping = boxDist(s, ball.x) <= 48;
      return U.chance(dropping ? 0.1 : 0.45) ? 'block' : true;   // an early jump can contest the apex
    },
    keeperMod: function (match, gk, s) {
      var off = Math.abs(gk.x - goalLine(s));
      return off > 12 ? -0.15 : off < 8 ? 0.15 : 0;     // stepped out: awkward low dive; stayed back: catches the drop
    },
    fly: function (ball, s, match) {
      if (!s.spiked && boxDist(s, ball.x) <= 48) {
        s.spiked = true;
        match.particles.push({ x: ball.x, y: ball.y, z: ball.z + 8, vx: 0, vy: 0, vz: 0.4, float: true, text: 'DIVE!', life: 20, fade: true, color: '#c0b0ff' });
      }
      if (s.spiked && !s.landed && ball.z < 2) {         // hits the turf and skids on
        s.landed = true; match.shake(3);
        for (var i = 0; i < 8; i++) match.particles.push({ x: ball.x, y: ball.y + U.rand(-2, 2), z: 0.5, vx: U.rand(-1, 1), vy: U.rand(-0.5, 0.5), vz: U.rand(0.5, 1.6), life: 14, size: 1.5, color: '#a0a0a8' });
      }
    }
  };

  // 4. A golden vortex: bends hard to the far post; if the keeper is covering it hangs there, orbits, and swings
  //    to the other side. Parries spin back to an attacker; a composed keeper smothers it.
  SKL.SPECIALS.GOLD = {
    name: "TOURBILLON D'OR", speed: 7.0, power: 8, cost: 22, color: '#f0c040', trail: 'gold', reach: 18,
    aim: function (s) {
      var top = s.y0 < goalMid();
      s.targetY = top ? SKL.GOAL_BOTTOM - 5 : SKL.GOAL_TOP + 5;   // the far post
      s.bend = top ? -1 : 1;
    },
    path: function (p, t, side, s) {
      if (s.orbitT > 0) {                                // hanging in the goalmouth, circling
        var a = (14 - s.orbitT) / 14 * Math.PI * 2;
        return { dy: Math.sin(a) * 7, z: 9 + Math.cos(a) * 5 };
      }
      var k = U.clamp(Math.abs(s.cx - s.x0) / Math.max(1, Math.abs(goalLine(s) - s.x0) - 30), 0, 1);
      return { dy: Math.sin(k * Math.PI) * 28 * s.bend, dz: 0 };   // bends round the wall, back on target before the keeper
    },
    speedMul: function (s) { return s.orbitT > 0 ? 0 : s.orbited ? 0.6 : 1; },     // hangs, then swings across slower
    fly: function (ball, s, match) {
      if (s.orbitT > 0) {
        if (--s.orbitT === 0) {                          // released: swings to the other side of the goal
          s.targetY = s.targetY > goalMid() ? SKL.GOAL_TOP + 6 : SKL.GOAL_BOTTOM - 6;
          s.y0 = ball.y; s.bend = 0;
          match.sfx('special');
        }
        return;
      }
      if (s.orbited || boxDist(s, ball.x) > 24) return;
      var gk = keeperOf(match, s);
      if (Math.abs(gk.y - ball.y) > 10) return;          // keeper not covering it: no need
      s.orbited = true; s.orbitT = 14;
      match.particles.push({ x: ball.x, y: ball.y, z: ball.z + 8, vx: 0, vy: 0, vz: 0.4, float: true, text: 'SPIN!', life: 22, fade: true, color: '#ffe080' });
    },
    hitDefender: function (match, p, ball, s) {          // slipstream: tugs blockers in and tangles a lunge
      var d = U.dist(p.x, p.y, ball.x, ball.y);
      if (p.state === 'slide') { p.hurt(match, 14, 0); match.textPop(p, 'TANGLED!', '#ffe080'); return true; }
      if (d > 10) { p.vx += (ball.x - p.x) * 0.08; p.vy += (ball.y - p.y) * 0.08; return true; }
      return false;
    },
    keeperMod: function (match, gk) { return gk.st.tackle >= 14 ? 0.1 : 0; },
    onParry: function (match, gk, ball, D) {
      if (gk.st.tackle >= 14 && U.chance(0.5)) return 'held';     // both hands on it: the vortex dies
      var att = match.otherTeam(gk.team).onField.filter(function (q) { return !q.isGK && !q.isDown(); });
      att.sort(function (a, b) { return U.dist(a.x, a.y, ball.x, ball.y) - U.dist(b.x, b.y, ball.x, ball.y); });
      var t = att[0]; if (!t) return;
      var dx = t.x - ball.x, dy = t.y - ball.y, l = Math.max(1, Math.sqrt(dx * dx + dy * dy)), v = Math.min(4.2, 1.2 + l * 0.04);
      ball.kick(gk, dx / l * v, dy / l * v, 2.2);         // the spin carries it back to an attacker's feet
      match.notice('IT SPINS BACK OUT!', '#ffe080', 70);
    }
  };

  // 5. A baguette lance: a needle-thin, dead-straight drive at chest height. It slips between defenders it only grazes
  //    (a puff of flour); one standing square in its line can chest it dead. Off the keeper's gloves its springy crust
  //    pops up and sideways into the six-yard box, unless he is square to it and smothers the tip.
  SKL.SPECIALS.BAGUETTE = {
    name: 'BAGUETTE LANCE', speed: 7.6, power: 8, cost: 20, color: '#e8b060', trail: 'baguette', blockText: ' CHESTS IT DEAD!',
    path: function () { return { z: 9 }; },              // waist-to-chest high, no drop, no curve
    hitDefender: function (match, p, ball, s) {
      var inLine = Math.abs(p.y - ball.y) <= 2.5;        // the hitbox is long and very thin
      if (!inLine || p.z > 1 || p.state === 'slide') {   // grazed: flour dust, the shot carries on
        s.grazes = (s.grazes || 0) + 1;
        for (var i = 0; i < 8; i++) match.particles.push({ x: p.x, y: p.y, z: U.rand(6, 14), vx: U.rand(-0.6, 0.6), vy: U.rand(-0.4, 0.4), vz: U.rand(0, 0.6),
          life: U.randInt(12, 20), float: true, fade: true, size: 1.5, color: i % 3 ? '#fff4dc' : '#e8c890' });
        match.textPop(p, 'FLOURED!', '#fff0c8');
        return true;
      }
      var still = Math.abs(p.vx) + Math.abs(p.vy) < 0.3;  // holding the central lane early: a solid chest block
      if (U.chance(still ? 0.35 : 0.12)) { s.chest = true; return 'block'; }
      s.grazes = (s.grazes || 0) + 1;
      match.textPop(p, 'SLICED PAST!', '#fff0c8');
      return true;                                       // no knockback armour either way: nobody is knocked over
    },
    keeperMod: function (match, gk, s) {
      gk.lanceSquare = Math.abs(gk.y - match.ball.y) < 4;  // square to the tip
      return gk.lanceSquare ? 0.15 : 0;
    },
    onParry: function (match, gk, ball, D) {
      if (gk.lanceSquare) { gk.lanceSquare = false; return 'held'; }   // both hands on the tip: snapped out of the air
      var side = U.pick([-1, 1]);
      ball.kick(gk, -D.goalDir * U.rand(1.2, 2.2), side * U.rand(2.2, 3.6), U.rand(4.2, 6));   // springy crust: up and sideways
      match.notice('CRUSTY REBOUND!', '#ffe0a0', 70);
    }
  };

  // ---------------------------------------------------------------- Argentina's signature shots (one per forward)
  // 1. The Sun of May: dead straight, no drop. Its glare makes defenders in the lane flinch and keeps a keeper who
  //    parried it down for longer, leaving the rebound for a trailing striker.
  SKL.SPECIALS.SUN = {
    name: 'SOL DE MAYO', speed: 8.0, power: 10, cost: 24, color: '#ffc820', trail: 'sun', reach: 16, recoverT: 56,
    path: function () { return { z: 7 }; },
    hitDefender: function (match, p, ball, s) {
      if (U.dist(p.x, p.y, ball.x, ball.y) > 10) {      // the glare ring: a flinch that spoils a late tackle
        p.hurt(match, 6, 0); p.flashT = 6; match.textPop(p, 'GLARE!', '#ffe060');
        return true;
      }
      if (!p.isDown() && p.z < 1 && p.st.strength >= 13 && U.chance(0.2)) return 'block';   // planted square in front of it
      return false;
    },
    keeperMod: function (match, gk) { return Math.abs(gk.y - match.ball.y) < 4 ? 0.15 : 0; },   // square on: takes it in the chest
    onParry: function (match, gk, ball, D) {             // blinded: the rebound drops into the box
      ball.kick(gk, -D.goalDir * U.rand(1.4, 2.2), U.rand(-2, 2), 2);
      match.notice('BLINDED BY THE SUN!', '#ffe060', 70);
    }
  };

  // 2. An Andean condor: climbs high over everything, drifts across on a thermal, then swoops down to the far post.
  SKL.SPECIALS.CONDOR = {
    name: 'CONDOR ANDINO', speed: 6.0, power: 9, cost: 24, color: '#e8e8f0', trail: 'condor', blockText: ' INTERCEPTS THE SWOOP!',
    aim: function (s) {
      var top = s.y0 < goalMid();
      s.targetY = top ? SKL.GOAL_BOTTOM - 5 : SKL.GOAL_TOP + 5;   // the far post
      s.drift = top ? -1 : 1;                            // first drifts toward the near side
    },
    path: function (p, t, side, s) {
      var L = Math.max(1, Math.abs(goalLine(s) - s.x0)), done = Math.abs(s.cx - s.x0);
      var k = U.clamp(done / L, 0, 1), kd = U.clamp(done / Math.max(1, L - 30), 0, 1);
      var z = k < 0.55 ? 4 + 34 * Math.sin(k / 0.55 * Math.PI / 2) : 38 - 30 * ((k - 0.55) / 0.45);   // climb, then swoop
      return { dy: Math.sin(kd * Math.PI) * 26 * s.drift, z: z };
    },
    fly: function (ball, s, match) { if (s.gkY0 === undefined) s.gkY0 = keeperOf(match, s).y; },
    hitDefender: function (match, p, ball, s) {
      var near = boxDist(s, ball.x) < 50;
      if (near && p.z > 4 && U.chance(0.5)) return 'block';                       // a timed leap at the swoop
      if (near && p.st.speed >= 14 && U.chance(0.3)) return 'block';              // a quick full-back tracking back
      return true;                                       // everything else is under it
    },
    keeperMod: function (match, gk, s) {
      var nearPost = s.drift < 0 ? SKL.GOAL_TOP : SKL.GOAL_BOTTOM, y0 = s.gkY0 === undefined ? gk.y : s.gkY0;
      if (Math.abs(y0 - nearPost) < 10) return -0.15;    // camped on the near post: scrambles across too late
      return Math.abs(y0 - goalMid()) < 6 ? 0.12 : 0;    // held the centre: cuts the angle
    }
  };

  // 3. A tango rose: fired brisk, stops dead for a beat, then cuts forward on a new line. Early tackles and keepers
  //    who go early are left behind; a patient keeper smothers it.
  SKL.SPECIALS.TANGO = {
    name: 'TANGO CORTADO', speed: 7.6, power: 7, cost: 20, color: '#e02848', trail: 'tango',
    path: function () { return { z: 8 }; },
    speedMul: function (s) { return s.stallT > 0 ? 0 : 1; },
    fly: function (ball, s, match) {
      if (s.stallT > 0) {
        if (--s.stallT === 0) {                          // the cut: a shifted lane, away from the keeper
          var gk = keeperOf(match, s), pr = prog(s), nt = U.clamp(s.targetY + (gk.y < s.targetY ? 14 : -14), SKL.GOAL_TOP + 4, SKL.GOAL_BOTTOM - 4);
          s.targetY = nt; s.y0 = pr < 1 ? (ball.y - pr * nt) / (1 - pr) : ball.y;   // carry on smoothly from here
          match.sfx('kick');
          match.particles.push({ x: ball.x, y: ball.y, z: ball.z + 8, vx: 0, vy: 0, vz: 0.4, float: true, text: 'CORTE!', life: 20, fade: true, color: '#ff8098' });
        }
        return;
      }
      if (s.stalled || prog(s) < 0.45) return;
      s.stalled = true; s.stallT = 6;                    // the hesitation: about 0.2 s
      var gk = keeperOf(match, s);
      if (U.chance(U.clamp(0.6 - (gk.st.tackle - 10) * 0.04, 0.25, 0.7))) {   // he bites on the first kick
        s.committed = true;
        gk.keeperDive(match, U.sign(s.targetY - gk.y) || U.pick([-1, 1]), 'side', 1);
      }
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },          // stuck in his dive
    keeperMod: function () { return 0.2; },              // a patient keeper is set for it
    hitDefender: function (match, p, ball, s) {
      if (p.state === 'slide' || p.state === 'charge') { match.textPop(p, 'SOLD!', '#ff8098'); return true; }   // committed early
      return false;
    },
    onParry: function () { return 'held'; }              // he waited it out: smothered, no power left in it
  };

  // ---------------------------------------------------------------- Brazil's signature shots (one per forward)
  // progress toward the keeper (lateral moves must be done by the time it reaches him)
  function kKeeper(s, margin) {
    return U.clamp(Math.abs((s.cx === undefined ? s.x0 : s.cx) - s.x0) / Math.max(1, Math.abs(goalLine(s) - s.x0) - (margin || 30)), 0, 1);
  }

  // 1. A jaguar: two sharp jukes mid-flight, then straight for the corner. A keeper who dives on the first juke is
  //    caught leaning the wrong way; a patient one, or a defender closing the shooter down early, smothers it.
  SKL.SPECIALS.JAGUAR = {
    name: 'GINGA JAGUAR', speed: 7.4, power: 8, cost: 22, color: '#e8a030', trail: 'jaguar', blockText: ' CLOSES HIM DOWN!',
    aim: function (s) {
      s.juke = s.y0 < goalMid() ? 1 : -1;                // first cut toward the middle
      s.targetY = goalMid() + s.juke * 14;               // the far side corner
    },
    path: function (p, t, side, s) {
      var k = kKeeper(s, 34), j = s.juke * 16;
      function snap(f) { return f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f); }
      var dy = k < 0.3 ? j * snap(k / 0.12) : k < 0.62 ? j - 2 * j * snap((k - 0.3) / 0.12) : -j + j * snap((k - 0.62) / 0.12);
      return { dy: dy, z: 6 };
    },
    fly: function (ball, s, match) {
      var k = kKeeper(s, 34), stage = k < 0.3 ? 0 : k < 0.62 ? 1 : 2;
      if (s.stage === undefined) s.stage = 0;
      if (stage !== s.stage) {                           // a cut: amber afterimage + paw sparks
        s.stage = stage; s.cuts = (s.cuts || 0) + 1;
        match.particles.push({ x: ball.x, y: ball.y, z: ball.z, ring: true, r: 2, dr: 1.2, flat: 1, life: 10, fade: true, color: '#ffb040' });
        for (var i = 0; i < 5; i++) match.particles.push({ x: ball.x, y: ball.y + U.rand(-3, 3), z: 0.5, vx: U.rand(-0.6, 0.6), vy: U.rand(-0.4, 0.4), vz: U.rand(0.3, 1),
          life: 12, star: true, color: '#ffd060' });
        if (stage === 1) {                               // the first juke: does the keeper bite?
          var gk = keeperOf(match, s);
          if (U.chance(U.clamp(0.55 - (gk.st.tackle - 10) * 0.04, 0.2, 0.65))) { s.committed = true; gk.keeperDive(match, s.juke, 'side', 1); }
        }
      }
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },      // leaning the wrong way
    keeperMod: function () { return 0.15; },             // held his centre line
    hitDefender: function (match, p, ball, s) {
      if (prog(s) < 0.25 && U.chance(0.4)) return 'block';                // closed down before the first cut
      if (Math.abs(p.vx) + Math.abs(p.vy) < 0.3) { match.textPop(p, 'SKINNED!', '#ffd060'); return true; }   // a defender holding one line
      return false;
    }
  };

  // 2. A carnival tamborim: skips in a short hop - long skip - sharp pop rhythm, hard to time; slows on the third.
  SKL.SPECIALS.TAMBORIM = {
    name: 'SAMBA TAMBORIM', speed: 7.0, power: 8, cost: 20, color: '#30d070', trail: 'tamborim',
    path: function (p) {
      var segs = [[0, 0.18, 7], [0.18, 0.52, 17], [0.52, 0.72, 11]];
      for (var i = 0; i < segs.length; i++) if (p < segs[i][1]) return { z: 1 + segs[i][2] * Math.sin(Math.PI * (p - segs[i][0]) / (segs[i][1] - segs[i][0])) };
      return { z: 2 + Math.sin(p * 40) * 1.5 };
    },
    speedMul: function (s) { return prog(s) > 0.52 ? 0.8 : 1; },       // loses pace after the third bounce
    fly: function (ball, s, match) {
      var low = ball.z < 2.2;
      if (low && !s.wasLow && s.t > 2) {                 // it kisses the turf: confetti and a beat
        s.hops = (s.hops || 0) + 1;
        match.particles.push({ x: ball.x, y: ball.y, z: 0, ring: true, r: 2, dr: 1.3, life: 12, fade: true, color: '#ffe040' });
        for (var i = 0; i < 7; i++) match.particles.push({ x: ball.x, y: ball.y, z: 1, vx: U.rand(-1, 1), vy: U.rand(-0.6, 0.6), vz: U.rand(0.8, 2),
          life: 16, size: 1, color: ['#30d070', '#ffe040', '#3060ff', '#ff4080'][i % 4] });
        if (!match.silent) match.sfx('bounce');
      }
      s.wasLow = low;
    },
    hitDefender: function (match, p, ball, s) {
      if (prog(s) < 0.18 && U.chance(0.5)) return 'block';                // smothered on the first hop
      if (p.state === 'slide' || ball.z > 8) { match.textPop(p, 'OVER!', '#80ff80'); return true; }   // it skips over the boot
      return false;
    },
    keeperMod: function () { return -0.05; },            // its height is hard to read
    onParry: function (match, gk, ball, D) {             // a bad hop off the wrists: a high, floaty rebound
      ball.kick(gk, -D.goalDir * U.rand(0.5, 1), U.rand(-1, 1), 5.2);
      match.notice('IT POPS OFF HIS WRISTS!', '#80ff80', 70);
    }
  };

  // 3. A macaw: launched wide toward the touchline, then whipped in to the far top corner (outside of the boot).
  SKL.SPECIALS.ARARA = {
    name: 'ARARA FLARE', speed: 7.0, power: 9, cost: 22, color: '#ff3030', trail: 'arara', blockText: ' CLEARS IT OFF THE LINE!',
    aim: function (s) {
      var top = s.y0 < goalMid();
      s.out = top ? -1 : 1;                              // first out toward the near touchline
      s.targetY = top ? SKL.GOAL_BOTTOM - 5 : SKL.GOAL_TOP + 5;   // then the far corner
    },
    path: function (p, t, side, s) { return { dy: Math.sin(kKeeper(s, 30) * Math.PI) * 30 * s.out, z: 10 + 13 * p }; },   // rises to the top corner
    fly: function (ball, s, match) { if (s.gkY0 === undefined) s.gkY0 = keeperOf(match, s).y; },
    hitDefender: function (match, p, ball, s) {
      var d = boxDist(s, ball.x);
      if (d < 30 && p.st.speed >= 14 && U.chance(0.35)) return 'block';   // a quick full-back back on the line
      if (d < 70 && p.z > 3 && p.st.strength >= 13 && U.chance(0.35)) return 'block';   // a tall centre-back leaps
      return true;                                       // over and round everything else
    },
    keeperMod: function (match, gk, s) {
      var nearPost = s.out < 0 ? SKL.GOAL_TOP : SKL.GOAL_BOTTOM, y0 = s.gkY0 === undefined ? gk.y : s.gkY0;
      return Math.abs(y0 - nearPost) < 10 ? -0.15 : 0;  // hugging the near post: stranded
    },
    onParry: function (match, gk, ball, D) {             // full stretch: often just tipped onto the bar
      if (U.chance(0.5)) {
        ball.kick(gk, -D.goalDir * U.rand(1.2, 2), U.rand(-1.5, 1.5), 3.4); ball.z = SKL.GOAL_HEIGHT - 3;
        match.woodwork = { side: D.goalDir > 0 ? 1 : 0, post: 'bar', t: 16 };
        match.sfx('ting'); match.notice('TIPPED ONTO THE BAR!', '#ff8080', 70);
      }
    }
  };

  // 4. A tidal bore: a wide, steady wall of water that sweeps defenders aside and shoves the keeper sideways.
  SKL.SPECIALS.WAVE = {
    name: 'POROROCA WAVE', speed: 6.4, power: 9, cost: 24, color: '#30c0b0', trail: 'wave', reach: 15,
    path: function () { return { z: 4 }; },
    hitDefender: function (match, p, ball, s) {          // swept off his lane with a slip
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      p.hurt(match, 16, s.dir * 0.8); p.vy = side * 2.6; p.flashT = 4;
      for (var i = 0; i < 6; i++) match.particles.push({ x: p.x, y: p.y, z: 1, vx: U.rand(-1, 1), vy: side * U.rand(0.2, 1), vz: U.rand(0.6, 1.6), life: 12, size: 1, color: i % 2 ? '#ffffff' : '#60d0e0' });
      match.textPop(p, 'SWEPT!', '#80e0e0');
      return true;
    },
    keeperMod: function (match, gk, s) {
      gk.waveSquare = Math.abs(gk.y - match.ball.y) < 4;  // stepped into the middle of the crest
      return gk.waveSquare ? 0.15 : 0;
    },
    onParry: function (match, gk, ball, D) {
      if (gk.waveSquare) { gk.waveSquare = false; return 'held'; }   // absorbed it: no rebound
      var side = U.pick([-1, 1]);
      gk.y = U.clamp(gk.y + side * 7, SKL.GOAL_TOP - 6, SKL.GOAL_BOTTOM + 6);   // shoved a step sideways
      ball.kick(gk, -D.goalDir * U.rand(0.8, 1.4), -side * U.rand(4, 5), 0.4);   // a slick rebound across the goal
      match.notice('IT SKIMS ACROSS THE GOAL!', '#80e0e0', 70);
    }
  };

  // ---------------------------------------------------------------- England's signature shots
  function snap01(f) { return f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f); }

  // 1. A heraldic lion: a blistering low volley. Its roar breaks the poise of defenders stepping into the lane;
  //    weak keepers fumble it back into the six-yard box.
  SKL.SPECIALS.LION = {
    name: 'LIONHEART VOLLEY', speed: 8.2, power: 10, cost: 24, color: '#ffc030', trail: 'lion', reach: 18,
    path: function () { return { z: 6 }; },
    hitDefender: function (match, p, ball, s) {
      if (U.dist(p.x, p.y, ball.x, ball.y) > 10) {      // the roar cone: a poise break, his block is gone
        p.hurt(match, 6, 0); p.flashT = 5; match.textPop(p, 'ROAR!', '#ffc030');
        return true;
      }
      if (prog(s) < 0.4 && p.z < 1 && p.st.strength >= 14 && U.chance(0.3)) return 'block';   // held his ground early
      return false;
    },
    keeperMod: function (match, gk) {
      return (Math.abs(gk.y - match.ball.y) < 4 ? 0.12 : 0) - (gk.st.tackle + gk.st.strength < 24 ? 0.08 : 0);
    },
    onParry: function (match, gk, ball, D) {
      if (gk.st.tackle + gk.st.strength < 26) {         // glove break: knocked straight back into the six-yard box
        ball.kick(gk, -D.goalDir * U.rand(1, 1.6), U.rand(-1.5, 1.5), 1.5);
        match.notice('GLOVE BREAK!', '#ffc030', 70);
      }
    }
  };

  // 2. A bronze bell: launched slow, hangs high over the midfield, then drops hard as the clock strikes twelve.
  SKL.SPECIALS.BIGBEN = {
    name: 'BIG BEN CHIME', speed: 6.0, power: 9, cost: 24, color: '#e0a040', trail: 'bigben', blockText: ' READS THE DROP!', recoverT: 54,
    path: function (p, t, side, s) {
      var k = kKeeper(s, 0);
      if (k < 0.6) return { z: 4 + 32 * Math.sin(k / 0.6 * Math.PI / 2) };
      return { z: Math.max(4, 36 - 30 * Math.pow((k - 0.6) / 0.4, 1.5)) };
    },
    speedMul: function (s) { return s.struck ? 1.4 : 1; },             // the chime: it accelerates down
    fly: function (ball, s, match) {
      if (s.t % 6 === 0) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, ring: true, r: 3, dr: 1.2, life: 12, fade: true, color: '#ffc060' });
      if (!s.struck && kKeeper(s, 0) >= 0.6) {
        s.struck = true; match.shake(3); if (!match.silent) match.sfx('ting');
        match.particles.push({ x: ball.x, y: ball.y, z: ball.z + 8, vx: 0, vy: 0, vz: 0.4, float: true, text: 'BONG!', life: 22, fade: true, color: '#ffd080' });
      }
    },
    hitDefender: function (match, p, ball, s) {
      if (!s.struck && boxDist(s, ball.x) < 70 && p.st.speed >= 14 && U.chance(0.35)) return 'block';   // tracked back and read it
      if (p.z > 3) { match.textPop(p, 'TOO EARLY!', '#ffd080'); return true; }   // jumped too soon: it falls past him
      p.hurt(match, 14, s.dir * 0.6); p.flashT = 4;                            // the bass vibration knocks him off balance
      return true;
    },
    onKeeper: function (match, gk) {                     // a radial chime shockwave on the gloves
      for (var i = 0; i < 3; i++) match.particles.push({ x: gk.x, y: gk.y, z: 10, ring: true, r: 2 + i * 3, dr: 1.8, life: 14, fade: true, color: i % 2 ? '#ffffff' : '#ffc060' });
      match.shake(5);
    },
    onParry: function (match, gk, ball, D) { ball.kick(gk, -D.goalDir * U.rand(1.2, 2), U.rand(-2, 2), 2.2); }   // a live rebound
  };

  // 3. A legendary sword: razor flat to the side netting. Slices through one defender; a second one in the box can
  //    deflect it. If the shooter is spent (or just off), it sails wide.
  SKL.SPECIALS.SWORD = {
    name: 'EXCALIBUR STRIKE', speed: 8.6, power: 9, cost: 22, color: '#a0e0ff', trail: 'sword',
    aim: function (s, by) {
      var top = s.y0 < goalMid();
      s.targetY = top ? SKL.GOAL_BOTTOM - 4 : SKL.GOAL_TOP + 4;   // the far side netting
      if (by.staminaPct() < 0.3 || U.chance(0.08)) s.targetY += top ? 9 : -9;   // a fraction off: wide of the post
    },
    path: function () { return { z: 5 }; },
    hitDefender: function (match, p, ball, s) {
      s.cuts = (s.cuts || 0) + 1;
      if (s.cuts >= 2 && boxDist(s, ball.x) < 76) {      // a second man in the box deflects the blade
        s.targetY += U.pick([-1, 1]) * U.rand(5, 10); match.textPop(p, 'DEFLECTED!', '#a0e0ff');
        return true;
      }
      p.takeDamage(s.def.power * 2); p.knockDown(match, 60, s.dir * 2); p.flashT = 4;
      match.textPop(p, 'SLICED!', '#e0f8ff');
      return true;                                       // and it carries on, on line
    },
    keeperMod: function (match, gk) { return gk.state === 'dive' ? -0.15 : 0; }   // slips past half-committed fingertips
  };

  // 4. A pocket of London fog: goes misty through the middle third, then reveals itself with a sharp late bend.
  //    Keepers who dive at the reveal often go the wrong way; a patient one catches it.
  SKL.SPECIALS.FOG = {
    name: 'THAMES FOGGER', speed: 7.0, power: 7, cost: 20, color: '#b0c0d8', trail: 'fog',
    aim: function (s) { s.targetY = goalMid() + (s.y0 < goalMid() ? -4 : 4); },
    path: function (p, t, side, s) {
      var k = kKeeper(s, 30);
      return { dy: s.snapDir ? s.snapDir * 16 * snap01((k - 0.66) / 0.14) : 0, dz: 0 };
    },
    fly: function (ball, s, match) {
      var k = kKeeper(s, 30);
      s.fogged = k > 0.33 && k < 0.66;
      if (!s.snapDir && k >= 0.66) {                     // the reveal: bends away from where the keeper stands
        var gk = keeperOf(match, s);
        s.snapDir = gk.y < goalMid() ? 1 : -1;
        match.particles.push({ x: ball.x, y: ball.y, z: ball.z + 8, vx: 0, vy: 0, vz: 0.4, float: true, text: 'REVEAL!', life: 20, fade: true, color: '#ffd080' });
        if (U.chance(U.clamp(0.55 - (gk.st.tackle - 10) * 0.04, 0.2, 0.65))) { s.committed = true; gk.keeperDive(match, -s.snapDir, 'side', 1); }   // the wrong way
      }
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },
    keeperMod: function () { return 0.15; },             // stayed planted on his line
    hitDefender: function (match, p, ball, s) {
      if (s.fogged) { match.textPop(p, 'LOST IT!', '#b0c0d8'); return true; }   // can't see it in the fog
      return false;
    },
    onParry: function () { return 'held'; }              // both hands, cleanly
  };

  // ---------------------------------------------------------------- Italy's signature shots
  // set y0 so the straight line from here to a new target carries on smoothly from where the ball is now
  function reline(s, ball, newTarget) {
    var pr = prog(s); s.targetY = newTarget; s.y0 = pr < 1 ? (ball.y - pr * newTarget) / (1 - pr) : ball.y;
  }

  // 1. A Roman shield: a straight, relentless drive. Single blocks bounce off it; only two men together slow it, and a
  //    calm pair holding the lane can absorb it. It shoves the keeper back (carries a tired one over the line).
  SKL.SPECIALS.SHIELD = {
    name: 'GLADIATORE SCUDO', speed: 7.4, power: 10, cost: 24, color: '#e03030', trail: 'shield', heavy: true, blockText: ' AND A TEAM-MATE ABSORB IT!',
    path: function () { return { z: 7 }; },
    speedMul: function (s) { return s.sandwich ? 0.72 : 1; },
    hitDefender: function (match, p, ball, s) {
      var now = s.t;
      if (s.lastHitT !== undefined && now - s.lastHitT < 12) {     // two men together
        s.sandwich = true;
        if (p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.6 && U.chance(0.4)) return 'block';   // calm, holding the lane
        match.textPop(p, 'SLOWED!', '#ff9090');
      } else match.textPop(p, 'CLANG!', '#ffd0a0');
      s.lastHitT = now;
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      p.hurt(match, 16, s.dir * 1.2); p.vy = side * 1.8; p.flashT = 4;   // bounces off the shield face
      for (var i = 0; i < 5; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-1, 1), vy: U.rand(-1, 1), vz: U.rand(0, 1.5), life: 8, float: true, star: true, color: '#ffffff' });
      return true;
    }
  };

  // 2. A volcanic boulder: a steep mortar arc that crashes down around the penalty spot with a tremor, then skids on.
  //    Parries erupt upward off the gloves; a keeper who comes out to meet the drop smothers it.
  SKL.SPECIALS.VESUVIO = {
    name: 'VESUVIO BLAST', speed: 6.6, power: 10, cost: 26, color: '#ff7020', trail: 'vesuvio', recoverT: 48,
    path: function (p, t, side, s) {
      var d = boxDist(s, s.cx === undefined ? s.x0 : s.cx), d0 = Math.max(70, Math.abs(goalLine(s) - s.x0));
      if (d > 44) { var f = U.clamp((d0 - d) / (d0 - 44), 0, 1); return { z: 4 + 46 * Math.sin(f * Math.PI) }; }
      return { z: 3 };                                   // landed: skids on
    },
    fly: function (ball, s, match) {
      if (s.landed || boxDist(s, ball.x) > 44) return;
      s.landed = true; match.shake(5); if (!match.silent) match.sfx('knock');
      tremor(match, ball, s);
    },
    hitDefender: function (match, p, ball, s) { tremor(match, ball, s); return false; },   // clipping a man sets one off too
    keeperMod: function (match, gk, s) {
      gk.metDrop = Math.abs(gk.x - goalLine(s)) > 12;   // came out to attack the drop
      return gk.metDrop ? 0.15 : 0;
    },
    onParry: function (match, gk, ball, D) {
      if (gk.metDrop) { gk.metDrop = false; return 'held'; }
      ball.kick(gk, -D.goalDir * U.rand(0.4, 1.6), U.rand(-2.2, 2.2), U.rand(4.8, 6));   // erupts upward off the gloves
      for (var i = 0; i < 8; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-1.2, 1.2), vy: U.rand(-0.6, 0.6), vz: U.rand(0.5, 2), life: 14, size: 1, color: i % 2 ? '#ffb020' : '#ff4010' });
      match.notice('ERUPTION OFF THE GLOVES!', '#ffa040', 70);
    }
  };
  function tremor(match, ball, s) {                      // a ring that makes nearby defenders stumble
    if (s.tremorT !== undefined && s.t - s.tremorT < 10) return;
    s.tremorT = s.t; s.tremors = (s.tremors || 0) + 1;
    match.particles.push({ x: ball.x, y: ball.y, z: 0, ring: true, r: 4, dr: 2.4, life: 14, fade: true, color: '#ff8030' });
    for (var i = 0; i < 8; i++) match.particles.push({ x: ball.x, y: ball.y, z: 0.5, vx: U.rand(-1.5, 1.5), vy: U.rand(-0.8, 0.8), vz: U.rand(0.5, 1.8), life: 16, size: 1, color: i % 3 ? '#ff6010' : '#ffd040' });
    match.otherTeam(s.by.team).onField.forEach(function (q) {
      if (q.isGK || q.isDown() || U.dist(q.x, q.y, ball.x, ball.y) > 30) return;
      q.hurt(match, 14, 0); q.flashT = 3;
    });
  }

  // 3. A scooter: drifts wide along the edge of the box at a slow pace, then kicks its tail out and turbo-boosts for
  //    the far corner. A quick full-back who steps in during the drift wins it.
  SKL.SPECIALS.VESPA = {
    name: 'VESPA DRIFT', speed: 6.8, power: 8, cost: 22, color: '#80e0c0', trail: 'vespa', blockText: ' STEPS IN AND WINS IT!',
    aim: function (s) { s.out = s.y0 < goalMid() ? -1 : 1; },
    path: function (p, t, side, s) { return { dy: s.boosted ? 0 : s.out * 22 * snap01(kKeeper(s, 30) / 0.5), z: 4 }; },
    speedMul: function (s) { return s.boosted ? Math.min(1.6, 1 + (s.t - s.boostT) * 0.12) : 0.72; },
    fly: function (ball, s, match) {
      if (s.boosted || boxDist(s, ball.x) > 80) return;
      s.boosted = true; s.boostT = s.t;                  // the tail kicks out: turbo for the corner away from the keeper
      var gk = keeperOf(match, s);
      reline(s, ball, gk.y < goalMid() ? SKL.GOAL_BOTTOM - 5 : SKL.GOAL_TOP + 5);
      match.particles.push({ x: ball.x, y: ball.y, z: ball.z + 8, vx: 0, vy: 0, vz: 0.4, float: true, text: 'VROOM!', life: 20, fade: true, color: '#a0ffe0' });
      for (var i = 0; i < 8; i++) match.particles.push({ x: ball.x, y: ball.y, z: 1, vx: U.rand(-1.2, 1.2), vy: U.rand(-0.8, 0.8), vz: U.rand(0.3, 1.2), life: 10, star: true, color: i % 2 ? '#ffffff' : '#ffd040' });
    },
    hitDefender: function (match, p, ball, s) {
      if (!s.boosted) return p.st.speed >= 14 && U.chance(0.5) ? 'block' : false;   // caught in the slow drift
      match.textPop(p, 'FLAT-FOOTED!', '#a0ffe0'); return true;                      // the snap leaves him standing
    },
    keeperMod: function () { return -0.12; }             // relaxed during the drift, beaten by the burst
  };

  // 4. A gondola: a low, graceful S-curve that slips through gaps and tucks in at the far post. A keeper who dives
  //    to match the opening line is wrong-footed; a patient one gathers it.
  SKL.SPECIALS.GONDOLA = {
    name: 'GONDOLA SLICE', speed: 7.0, power: 7, cost: 20, color: '#40d0d0', trail: 'gondola',
    aim: function (s) {
      var top = s.y0 < goalMid();
      s.wave = top ? -1 : 1;
      s.targetY = top ? SKL.GOAL_BOTTOM - 5 : SKL.GOAL_TOP + 5;   // inside the far post
    },
    path: function (p, t, side, s) { return { dy: Math.sin(kKeeper(s, 34) * Math.PI * 2) * 14 * s.wave, z: 3 }; },
    fly: function (ball, s, match) {
      if (s.readT || kKeeper(s, 30) < 0.5) return;
      s.readT = true;                                    // crossing the arc: the second bend starts
      var gk = keeperOf(match, s);
      if (U.chance(U.clamp(0.38 - (gk.st.tackle - 10) * 0.04, 0.12, 0.5))) { s.committed = true; gk.keeperDive(match, s.wave, 'side', 1); }
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },     // reaching back against his own weight
    keeperMod: function () { return 0.22; },
    hitDefender: function (match, p, ball, s) {
      if (p.state === 'slide' || p.state === 'charge' || U.chance(0.5)) { match.textPop(p, 'SLIPS PAST!', '#80f0f0'); return true; }
      return false;
    },
    onParry: function () { return 'held'; }              // gathered into the gloves
  };


  // ---------------------------------------------------------------- Spain's signature shots
  function textAt(match, ball, text, color) {
    match.particles.push({ x: ball.x, y: ball.y, z: ball.z + 8, vx: 0, vy: 0, vz: 0.4, float: true, text: text, life: 20, fade: true, color: color });
  }

  // 1. A fighting bull: a dead-straight, ground-hugging charge. Anyone standing in its lane is tossed sideways in a
  //    cloud of dust (a short stun); a nimble man already stepping out of the lane avoids it. Heavy on the keeper:
  //    from inside the D a weak parry is bulldozed, but a strong keeper square on braces and stops it.
  SKL.SPECIALS.TORO = {
    name: 'EL TORO CHARGE', speed: 7.6, power: 10, cost: 24, color: '#d02018', trail: 'toro', heavy: true,
    path: function () { return { z: 3 }; },
    hitDefender: function (match, p, ball, s) {
      if (p.st.speed >= 14 && Math.abs(p.vy) > 0.4 && Math.abs(p.y - ball.y) > 3) {   // stepped out of the lane in time
        match.textPop(p, 'SIDESTEP!', '#ffd0a0'); return true;
      }
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      p.takeDamage(s.def.power); p.hurt(match, 11, s.dir * 0.6); p.vy = side * 2.4; p.flashT = 4;   // tossed aside, ~0.35 s
      s.gored = (s.gored || 0) + 1;
      match.textPop(p, 'GORED!', '#ff8060'); match.shake(3);
      for (var i = 0; i < 8; i++) match.particles.push({ x: p.x, y: p.y, z: 1, vx: U.rand(-1, 1), vy: side * U.rand(0.2, 1), vz: U.rand(0.3, 1.4),
        life: 16, float: true, fade: true, size: 2, color: i % 2 ? '#a07850' : '#c09868' });   // dust cloud
      return true;
    },
    keeperMod: function (match, gk, s) {
      if (Math.abs(gk.y - match.ball.y) < 4 && gk.st.strength >= 13) return 0.12;   // takes it dead centre, high brace
      return boxDist(s, s.x0) < 100 ? -0.12 : 0.1;       // from inside the D a one-handed parry is bulldozed; from range it is dead straight, so readable
    }
  };

  // 2. A matador's cape: flies straight at the keeper's chest (the bait), then whips round him late to the other side.
  //    Lunging defenders whiff; a patient one can clip the cape mid-whip. Keepers often dive the wrong way.
  SKL.SPECIALS.CAPE = {
    name: 'MATADOR CAPE', speed: 6.8, power: 6, cost: 20, color: '#e01830', trail: 'cape', blockText: ' CLIPS THE CAPE!',
    path: function () { return { z: 5 }; },
    speedMul: function (s) { return s.whipped ? 1.3 : 1; },
    fly: function (ball, s, match) {
      var gk = keeperOf(match, s);
      if (!s.baited) { s.baited = true; reline(s, ball, U.clamp(gk.y, SKL.GOAL_TOP + 6, SKL.GOAL_BOTTOM - 6)); }   // the bait
      if (s.whipped || kKeeper(s, 30) < 0.62) return;
      s.whipped = true; s.whipT = s.t;
      var dir = gk.y < goalMid() ? 1 : -1;               // round him, to the side he isn't covering
      reline(s, ball, dir > 0 ? SKL.GOAL_BOTTOM - 4 : SKL.GOAL_TOP + 4);
      textAt(match, ball, 'OLE!', '#ffd060');
      if (U.chance(U.clamp(0.4 - (gk.st.tackle - 10) * 0.04, 0.14, 0.5))) { s.committed = true; gk.keeperDive(match, -dir, 'side', 1); }   // went for the cape
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },
    keeperMod: function () { return 0.1; },              // a keeper who waited reads the whip
    hitDefender: function (match, p, ball, s) {
      var calm = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.6;
      if (s.whipped && s.t - s.whipT < 8 && calm && U.chance(0.45)) return 'block';   // held his ground: clips it mid-whip
      if (!calm) { p.hurt(match, 14, 0); match.textPop(p, 'WHIFF!', '#ff8090'); return true; }   // lunged at the bait
      p.hurt(match, 8, s.dir * 0.4); match.textPop(p, 'OLE!', '#ffd060'); return true;   // low knockback: brushed aside
    }
  };

  // 3. Castanets: a brisk volley that stops dead mid-flight, spins in place clacking out a heel rhythm, then fires on
  //    the last beat, faster. Early blocks and jumps miss the beat; a defender who reaches the stalled ball clears it.
  SKL.SPECIALS.FLAMENCO = {
    name: 'FLAMENCO HEEL', speed: 7.2, power: 8, cost: 22, color: '#e04020', trail: 'flamenco', blockText: ' CLEARS IT BEFORE THE BEAT!',
    path: function (p, t, side, s) { return { z: s.stallT > 0 ? 7 + Math.sin(s.stallT * 0.9) * 1.5 : 5 }; },
    speedMul: function (s) { return s.stallT > 0 ? 0 : s.stalled ? 1.5 : 1; },
    fly: function (ball, s, match) {
      if (s.stallT > 0) {
        s.stallT--;
        if (s.stallT % 4 === 0) { textAt(match, ball, s.stallT ? 'CLACK!' : 'OLE!', s.stallT ? '#ffffff' : '#ffd060'); if (!match.silent) match.sfx(s.stallT ? 'menuMove' : 'special'); }
        return;
      }
      if (!s.stalled && kKeeper(s, 30) >= 0.42) { s.stalled = true; s.stallT = 12; }   // the pause: spins in place
    },
    hitDefender: function (match, p, ball, s) {
      if (s.stallT > 0) {                                // reaching the stalled ball before the final clack
        if (p.st.speed >= 13 && U.chance(0.5)) return 'block';   // a fast-closing centre-back clears it
        match.textPop(p, 'TOO LATE!', '#ffb080'); p.hurt(match, 10, 0); return true;   // it spins out of his reach
      }
      if (!s.stalled && (p.z > 1 || p.state === 'slide')) { match.textPop(p, 'MISSED THE BEAT!', '#ffb080'); return true; }
      return false;
    },
    onParry: function (match, gk, ball, D) {             // the twist: it skids wildly off the gloves toward the far post
      var far = ball.y < goalMid() ? 1 : -1;
      ball.kick(gk, -D.goalDir * U.rand(0.8, 1.4), far * U.rand(2.2, 3), 1.8);
      match.notice('TWISTS OFF THE GLOVES!', '#ffb060', 70);
    }
  };

  // 4. A stained-glass spire: a pinpoint drive into the far top corner. It glints past defenders it only brushes, but a
  //    man squarely in its narrow path shatters it. Often tipped onto the underside of the bar and in.
  SKL.SPECIALS.SPIRE = {
    name: 'SAGRADA SPIRE', speed: 7.8, power: 8, cost: 22, color: '#ffc040', trail: 'spire', reach: 7, blockText: ' SHATTERS IT!',
    aim: function (s) { s.targetY = s.y0 < goalMid() ? SKL.GOAL_BOTTOM - 4 : SKL.GOAL_TOP + 4; },
    path: function (p) { return { z: 6 + p * (SKL.GOAL_HEIGHT - 10) }; },   // rises to just under the bar
    hitDefender: function (match, p, ball, s) {
      if (U.dist(p.x, p.y, ball.x, ball.y) > 4) {        // only brushed: the prism sparkles, the line holds
        s.glints = (s.glints || 0) + 1; match.textPop(p, 'GLINT!', '#ffe0a0'); return true;
      }
      return p.z < 1 && p.state !== 'slide' ? 'block' : false;   // squarely in its path: no armour at all
    },
    keeperMod: function (match, gk, s) { return boxDist(s, s.x0) > 76 ? -0.1 : 0; },   // a clean look from outside the box
    onParry: function (match, gk, ball, D) {
      if (!U.chance(0.45)) return;
      ball.z = SKL.GOAL_HEIGHT - 4; ball.vx = D.goalDir * 3; ball.vy = 0; ball.vz = -1.2;   // tipped onto the underside of the bar
      match.woodwork = { side: D.goalDir > 0 ? 1 : 0, post: 'bar', t: 16 };
      match.sfx('ting'); match.notice('OFF THE BAR... AND IN!', '#ffe080', 80);
      match.spireIn = (match.spireIn || 0) + 1;
      return 'in';
    }
  };


  // ---------------------------------------------------------------- Japan's signature shots
  // 1. A katana: the fastest shot in the game, flat and straight on a thin line. Lunges and late blocks swing at empty
  //    air; only a man already planted square in its lane stops it on his chest. Off-centre keepers are beaten.
  SKL.SPECIALS.KATANA = {
    name: 'KATANA FLASH', speed: 8.8, power: 7, cost: 22, color: '#80e8ff', trail: 'katana', reach: 6, blockText: ' TAKES IT ON THE CHEST!',
    path: function () { return { z: 5 }; },
    hitDefender: function (match, p, ball, s) {
      var planted = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.4 && Math.abs(p.y - ball.y) < 3;
      if (planted && U.chance(0.5)) return 'block';     // stood in the exact lane before the strike
      s.slices = (s.slices || 0) + 1;
      match.textPop(p, 'SLICED AIR!', '#c0f4ff'); return true;   // too fast: he swings at nothing, no knockback
    },
    keeperMod: function (match, gk) { return Math.abs(gk.y - match.ball.y) > 5 ? -0.1 : 0.05; },   // even slightly off-centre: too late
    onParry: function (match, gk, ball, D) {             // a tip still sends it skipping toward the corner flag
      var out = ball.y < goalMid() ? -1 : 1;
      ball.kick(gk, -D.goalDir * U.rand(0.8, 1.4), out * U.rand(3.4, 4.4), 1.2);
    }
  };

  // 2. A koi leaping a waterfall: skims low past standing blocks and slides, then curls steeply up over the keeper's
  //    hands and drops under the bar. Keepers glued to the line are caught; one who steps out and punches early takes it.
  SKL.SPECIALS.KOI = {
    name: 'KOI CASCADE', speed: 7.0, power: 8, cost: 22, color: '#ff7040', trail: 'koi',
    path: function (p) {
      if (p < 0.35) return { z: 2 };                     // the low skim
      var f = (p - 0.35) / 0.65;
      return { z: 2 + 26 * snap01(f / 0.7) - 6 * snap01((f - 0.7) / 0.3) };   // the leap, then the drop under the bar
    },
    fly: function (ball, s) { if (!s.climbed && prog(s) >= 0.35) s.climbed = true; },
    hitDefender: function (match, p, ball, s) {
      if (!s.climbed) { match.textPop(p, 'SLIPS UNDER!', '#80f0e0'); return true; }   // under standing blocks and slides
      return true;                                       // and over the headers once it climbs
    },
    keeperMod: function (match, gk, s) {
      gk.metApex = Math.abs(gk.x - goalLine(s)) > 10 && gk.st.strength >= 12;   // stepped off his line to punch it early
      return gk.metApex ? 0.18 : -0.1;                   // glued to the line: an awkward backward leap
    },
    onParry: function (match, gk, ball, D) {
      if (gk.metApex) { gk.metApex = false; return 'held'; }
      if (!U.chance(0.4)) return;
      ball.z = SKL.GOAL_HEIGHT - 4; ball.vx = D.goalDir * 3; ball.vy = 0; ball.vz = -1.2;   // clipped the underside of the bar
      match.woodwork = { side: D.goalDir > 0 ? 1 : 0, post: 'bar', t: 16 };
      match.sfx('ting'); match.notice('OFF THE BAR... AND IN!', '#ffb080', 80);
      return 'in';
    }
  };

  // 3. Twin shuriken: halfway down the lane it splits into the real star and a flickering decoy that fan out toward
  //    opposite corners and converge again in front of the keeper. Blockers and keepers must guess which one is real.
  SKL.SPECIALS.SHURIKEN = {
    name: 'SHURIKEN TWIN', speed: 6.8, power: 6, cost: 20, color: '#40b0ff', trail: 'shuriken',
    aim: function (s) { s.fan = U.pick([-1, 1]); s.targetY = goalMid() + s.fan * 8; },
    path: function (p, t, side, s) {
      var k = kKeeper(s, 26), f = k < 0.4 ? 0 : Math.sin((k - 0.4) / 0.6 * Math.PI);
      s.off = s.fan * 11 * f;                            // the decoy sits at the mirror of this offset
      return { dy: s.off, z: 6 };
    },
    fly: function (ball, s, match) {
      if (s.split || kKeeper(s, 26) < 0.4) return;
      s.split = true;                                    // clink: the decoy peels off
      if (!match.silent) match.sfx('ting');
      textAt(match, ball, 'CLINK!', '#c0e0ff');
      var gk = keeperOf(match, s);                       // the keeper must pick one; a sharp one spots the flicker
      if (U.chance(U.clamp(0.36 - (gk.st.tackle - 10) * 0.04, 0.14, 0.46))) { s.committed = true; gk.keeperDive(match, -s.fan, 'side', 1); }
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },
    keeperMod: function () { return 0.15; },
    hitDefender: function (match, p, ball, s) {
      if (!s.split) return false;
      if (U.chance(0.5)) { match.textPop(p, 'WRONG STAR!', '#a0a8b0'); return true; }   // lunged through the decoy
      if (p.st.tackle >= 12 && U.chance(0.5)) return 'block';                       // read the flicker, stepped into the real one
      p.hurt(match, 8, s.dir * 0.4); return true;        // low knockback
    }
  };

  // 4. A kitsune mask: flies normally, vanishes in blue smoke just ahead of the defence and reappears half a step to
  //    one side on a new line. Committed defenders block empty turf; a keeper anchored centrally absorbs it.
  SKL.SPECIALS.KITSUNE = {
    name: 'KITSUNE MIRAGE', speed: 7.2, power: 7, cost: 22, color: '#5080ff', trail: 'kitsune',
    path: function () { return { z: 6 }; },
    fly: function (ball, s, match) {
      if (s.blinkT > 0) { if (--s.blinkT === 0) textAt(match, ball, 'MIRAGE!', '#80a0ff'); return; }
      if (s.warped) return;
      var ahead = match.otherTeam(s.by.team).onField.some(function (q) {
        var dx = (q.x - ball.x) * s.dir; return !q.isGK && !q.isDown() && dx > 8 && dx < 16 && Math.abs(q.y - ball.y) < 10;
      });
      if (!ahead && kKeeper(s, 30) < 0.62) return;
      s.warped = true; s.warpT = s.t; s.blinkT = 7;                  // poof: gone for a moment, back half a step to the side
      var gk = keeperOf(match, s);
      s.shift = gk.y < ball.y ? 1 : gk.y > ball.y ? -1 : U.pick([-1, 1]);   // reappears away from the keeper
      var pr = prog(s), ny = U.clamp(s.targetY + s.shift * 6, SKL.GOAL_TOP + 4, SKL.GOAL_BOTTOM - 4);
      s.targetY = ny; s.y0 = pr < 1 ? (ball.y + s.shift * 5 - pr * ny) / (1 - pr) : ball.y;
      for (var i = 0; i < 10; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-0.8, 0.8), vy: U.rand(-0.5, 0.5), vz: U.rand(0, 0.6),
        life: 16, float: true, fade: true, size: 2.5, color: i % 2 ? '#4060d0' : '#8090c0' });   // blue smoke
      if (U.chance(U.clamp(0.3 - (gk.st.tackle - 10) * 0.04, 0.1, 0.4))) { s.committed = true; gk.keeperDive(match, -s.shift, 'side', 1); }   // dived opposite
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },
    keeperMod: function (match, gk) {
      gk.anchored = Math.abs(gk.y - goalMid()) < 4;      // stayed central: watched for the ember
      return gk.anchored ? 0.2 : 0.05;
    },
    onParry: function (match, gk) { if (gk.anchored) { gk.anchored = false; return 'held'; } },
    hitDefender: function (match, p, ball, s) {
      if (s.blinkT > 0 || (s.warped && s.t - (s.warpT || 0) < 20)) { match.textPop(p, 'EMPTY TURF!', '#80a0ff'); return true; }
      return false;
    }
  };

  // ---------------------------------------------------------------- Morocco's signature shots (one per forward)
  // All four are "mosaic morphs": the ball shatters along grout lines and locks into a zellige-tiled shape.
  // onStop(match, gk, ball, D): after a keeper stops it (the ball has dropped in front of the goal) the shot may redirect the rebound.

  // 1. The Atlas lion: a ground-hugging heavyweight ram straight down the spine of the box. Slow to get going, no curve.
  //    Standing blocks are shoved aside (~0.35 s), opening the lane; a defender who sidesteps early, or a strong one
  //    planted on his own line, absorbs it. Heavy: a tired keeper is carried back, and a stop spills into the six-yard box.
  SKL.SPECIALS.ATLAS = {
    name: 'ATLAS LION ROAR', speed: 7.0, power: 10, cost: 24, color: '#d8a020', trail: 'atlas', heavy: true, blockText: ' ABSORBS THE LION!',
    aim: function (s) { s.targetY = goalMid() + U.rand(-4, 4); },          // the spine of the box
    path: function () { return { z: 3 }; },
    speedMul: function (s) { return Math.min(1, 0.55 + s.t * 0.03); },   // the slowest start of the four
    hitDefender: function (match, p, ball, s) {
      if (p.st.speed >= 13 && Math.abs(p.vy) > 0.4 && Math.abs(p.y - ball.y) > 3) {   // stepped out of its way early
        match.textPop(p, 'SIDESTEP!', '#ffe0a0'); return true;
      }
      if (boxDist(s, ball.x) < 22 && p.st.strength >= 13 && U.chance(0.5)) return 'block';   // covering the line, braced
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      p.takeDamage(s.def.power); p.hurt(match, 11, s.dir * 0.4); p.vy = side * 2.6; p.flashT = 4;   // shoved sideways, ~0.35 s
      s.mauled = (s.mauled || 0) + 1;
      match.textPop(p, 'MAULED!', '#ffc040'); match.shake(3);
      for (var i = 0; i < 8; i++) match.particles.push({ x: p.x, y: p.y, z: 4, vx: U.rand(-1, 1), vy: side * U.rand(0.2, 1), vz: U.rand(0.3, 1.4),
        life: 16, float: true, fade: true, size: 2, color: i % 2 ? '#e0b030' : '#c07818' });   // golden ceramic dust
      return true;
    },
    keeperMod: function (match, gk) {
      return Math.abs(gk.y - match.ball.y) < 4 && gk.st.strength >= 13 ? 0.1 : -0.05;   // braced, square on
    },
    onStop: function (match, gk, ball, D) {              // the weight carries through: a heavy spill into the six-yard box
      ball.kick(gk, -D.goalDir * U.rand(1.2, 1.7), U.rand(-0.8, 0.8), 1.4);
      gk.x += D.goalDir * 3;
      if (D.s) D.s.spilled = true;
      match.notice('HEAVY SPILL!', '#ffc040', 60);
    }
  };

  // 2. A berrad pouring mint tea: a steep lob that climbs over everything, hangs at its apex, then drops straight into the
  //    far corner under the bar. Untouchable on the way up; defenders under the splash flinch (~0.2 s), but a fast
  //    full-back who got back can head it clear. Punishes a keeper off his line; a stop pops up awkwardly into the box.
  SKL.SPECIALS.BERRAD = {
    name: 'BERRAD POUR', speed: 6.4, power: 7, cost: 22, color: '#30b0a0', trail: 'berrad', blockText: ' HEADS IT CLEAR!',
    aim: function (s) {
      var far = s.y0 < goalMid() ? 1 : -1;
      s.targetY = goalMid() + far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.36;   // the far corner
    },
    path: function (p) {
      var z = p < 0.45 ? 4 + 48 * Math.sin(p / 0.45 * Math.PI / 2) : p < 0.62 ? 52 : 52 - 40 * snap01((p - 0.62) / 0.38);
      return { z: z };                                   // climb, hang, pour down under the bar
    },
    speedMul: function (s) { var p = prog(s); return p > 0.4 && p < 0.65 ? 0.7 : 1; },   // generous hang time at the apex
    fly: function (ball, s, match) {
      if (s.poured || prog(s) < 0.62) return;
      s.poured = true; textAt(match, ball, 'POUR!', '#80f0d0');
      if (s.gkX0 === undefined) s.gkX0 = keeperOf(match, s).x;
    },
    hitDefender: function (match, p, ball, s) {
      if (!s.poured) { match.textPop(p, 'OVER!', '#a0f0e0'); return true; }
      if (p.st.speed >= 14 && Math.abs(p.x - goalLine(s)) < 40 && U.chance(0.5)) return 'block';   // sprinted back in time
      p.hurt(match, 6, 0); p.flashT = 6; s.steamed = (s.steamed || 0) + 1;
      match.textPop(p, 'STEAM!', '#e0fff4'); return true;
    },
    keeperMod: function (match, gk, s) {
      var off = Math.abs(gk.x - goalLine(s)) > 10;     // rushed off his line
      return off ? -0.15 : 0.05;
    },
    onStop: function (match, gk, ball, D) {              // an awkward upward parry that drops back into the six-yard box
      ball.kick(gk, -D.goalDir * U.rand(0.5, 0.9), U.rand(-0.6, 0.6), 3.2);
      if (D.s) D.s.splashed = true;
    }
  };

  // 3. A koummya dagger: fast and flat on a diagonal that bows outward, then snaps inward along the J-curve as it nears
  //    the keeper. Slips past late blocks (a graze, no stall); a keeper who dives early for the first line is beaten,
  //    a patient one holding the centre catches it. Low knockback.
  SKL.SPECIALS.KOUMMYA = {
    name: 'KOUMMYA SLASH', speed: 8.4, power: 6, cost: 22, color: '#c8d0d8', trail: 'koummya', reach: 7,
    aim: function (s) {
      s.hook = s.y0 < goalMid() ? -1 : 1;               // bows out toward the shooter's wing first
      s.targetY = goalMid() - s.hook * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.3;
    },
    path: function (p, t, side, s) {
      var k = kKeeper(s, 24);
      var off = k < 0.55 ? 18 * Math.sin(k / 0.55 * Math.PI / 2) : 18 * (1 - snap01((k - 0.55) / 0.3));
      return { dy: s.hook * off, z: 4 };
    },
    fly: function (ball, s, match) {
      if (s.hooked || kKeeper(s, 24) < 0.55) return;
      s.hooked = true; textAt(match, ball, 'J-HOOK!', '#e0e8f0');
      var gk = keeperOf(match, s);
      gk.heldCentre = Math.abs(gk.y - goalMid()) < 4;
      if (!gk.heldCentre && U.chance(U.clamp(0.28 - (gk.st.tackle - 10) * 0.04, 0.08, 0.4))) {
        s.committed = true; gk.keeperDive(match, s.hook, 'side', 1);   // dived for the first, outward line
      }
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },
    keeperMod: function (match, gk) { return gk.heldCentre ? 0.3 : 0.1; },   // waited out the curve / stayed on his feet
    hitDefender: function (match, p, ball, s) {
      p.hurt(match, 5, 0); p.flashT = 4; s.slashes = (s.slashes || 0) + 1;    // grazed by the flat of the blade
      match.textPop(p, 'GRAZED!', '#d8e0e8'); return true;
    }
  };

  // 4. A zellige star disc: a spinning saw-drive at waist-to-chest height with a slight drift. A late touch on its edge
  //    shears off tiles (a clack) and it keeps going; only a defender planted in the core lane stops it. Lighter than the
  //    lion. A keeper set in the centre reads it; one who lunges early is beaten. Stops rebound on crisp geometric angles.
  SKL.SPECIALS.ZELLIGE = {
    name: 'ZELLIGE STAR DISC', speed: 7.4, power: 7, cost: 22, color: '#2860d0', trail: 'zellige', reach: 12,
    aim: function (s) { s.drift = U.pick([-1, 1]); },
    path: function (p, t, side, s) { return { dy: Math.sin(p * Math.PI) * 6 * s.drift, z: 12 }; },
    hitDefender: function (match, p, ball, s) {
      var core = Math.abs(p.y - ball.y) < 2.5 && p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.5;
      if (core && U.chance(0.6)) return 'block';        // planted squarely in its lane
      s.sheared = (s.sheared || 0) + 1;
      p.hurt(match, 5, s.dir * 0.3); p.flashT = 3; match.hitStop(2);
      match.textPop(p, 'CLACK!', '#a0c0ff');
      for (var i = 0; i < 6; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-1.2, 1.2), vy: U.rand(-0.8, 0.8), vz: U.rand(0.4, 1.6),
        life: 14, size: 1.5, color: ['#2860d0', '#1e8a46', '#d8a020', '#f4efe0'][i % 4] });   // tile chips
      return true;
    },
    keeperMod: function (match, gk) {
      if (gk.dive > 0 || gk.state === 'dive') return -0.1;   // lunged early
      return Math.abs(gk.y - match.ball.y) < 5 ? 0.15 : 0;    // stayed centred: a readable window
    },
    onStop: function (match, gk, ball, D) {              // faceted geometry: it kicks off on a sharp 45-degree line
      var up = U.pick([-1, 1]);
      ball.kick(gk, -D.goalDir * 1.9, up * 1.9, 1.0);
      if (D.s) D.s.geoBounce = true;
      textAt(match, ball, 'RICOCHET!', '#a0c0ff');
    }
  };


  // ---------------------------------------------------------------- Egypt's signature shots (Salah, Marmoush, Mostafa, Ashour)
  // Mosaic morphs like Morocco's: the ball breaks along tile lines and locks into a shape (drawings in specialfx.js).

  // 1. The Eagle of Saladin: a diagonal swoop into the far corner. Climbs just above the boots (slides pass under it),
  //    then plunges inside the far post. Wingtip grazes are a light wind flinch. Beats keepers camped centrally or on the
  //    near post; a keeper who tracked the far side, or a quick full-back covering the far post, gets to it.
  SKL.SPECIALS.EAGLE = {
    name: 'EAGLE OF SALADIN DIVE', speed: 8.0, power: 6, cost: 22, color: '#e0b020', trail: 'eagle', blockText: ' COVERS THE FAR POST!',
    aim: function (s) {
      s.far = s.y0 < goalMid() ? 1 : -1;
      s.targetY = goalMid() + s.far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.38;   // inside the far woodwork
      s.high = U.chance(0.5);                            // top or bottom corner
    },
    path: function (p, t, side, s) {
      var top = s.high ? 22 : 20, end = s.high ? 20 : 3;
      var z = p < 0.4 ? 6 + (top - 6) * snap01(p / 0.4) : p < 0.6 ? top : top + (end - top) * snap01((p - 0.6) / 0.4);
      return { z: z };
    },
    fly: function (ball, s, match) {
      if (s.swooped || prog(s) < 0.6) return;
      s.swooped = true; textAt(match, ball, 'SWOOP!', '#ffe080');
    },
    hitDefender: function (match, p, ball, s) {
      if (p.state === 'slide') { match.textPop(p, 'UNDER IT!', '#ffe080'); return true; }   // the slide passes underneath
      if (s.swooped && p.st.speed >= 14 && Math.abs(p.y - s.targetY) < 10 && boxDist(s, p.x) < 18 && U.chance(0.5)) return 'block';
      p.hurt(match, 5, 0); p.flashT = 3; s.wingtips = (s.wingtips || 0) + 1;    // wingtip wind flinch, ~0.15 s
      match.textPop(p, 'WINGTIP!', '#ffe080');
      for (var i = 0; i < 4; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-0.8, 0.8), vy: U.rand(-0.6, 0.6), vz: U.rand(0, 0.8),
        life: 12, float: true, fade: true, size: 1.5, color: i % 2 ? '#ffd040' : '#e8d8a8' });   // gold feathers, sand
      return true;
    },
    keeperMod: function (match, gk, s) {
      var off = (gk.y - goalMid()) * s.far;               // > 0: he has shifted toward the far post
      if (off > 5) return 0.15;                          // tracked the wing angle early
      return -0.2;                                      // camped in the centre or on the near post
    }
  };

  // 2. The Great Pyramid: the heavyweight ram, slower than any other Egyptian shot, dead straight down the spine of the
  //    box. Standing tackles and chest blocks are ploughed aside (~0.35 s); an agile defender who sidesteps the lane
  //    early escapes. Even a stop is carried back half a step for a tired keeper, spilling into the six-yard box.
  SKL.SPECIALS.PYRAMID = {
    name: 'GREAT PYRAMID RAM', speed: 6.6, power: 10, cost: 24, color: '#e0c068', trail: 'pyramid', heavy: true, blockText: ' SIDESTEPS EARLY!',
    aim: function (s) { s.targetY = goalMid() + U.rand(-4, 4); },
    path: function () { return { z: 4 }; },
    speedMul: function (s) { return Math.min(1, 0.5 + s.t * 0.025); },   // the slowest, most deliberate start
    hitDefender: function (match, p, ball, s) {
      if (boxDist(s, ball.x) > 30 && p.st.speed >= 13 && Math.abs(p.vy) > 0.4 && Math.abs(p.y - ball.y) > 2) {
        match.textPop(p, 'SIDESTEP!', '#fff0c0'); return true;            // out of the lane before it reached the box
      }
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      p.takeDamage(s.def.power); p.hurt(match, 11, s.dir * 0.4); p.vy = side * 2.6; p.flashT = 4;   // ploughed sideways
      s.ploughed = (s.ploughed || 0) + 1;
      match.textPop(p, 'PLOUGHED!', '#f0d070'); match.shake(3);
      for (var i = 0; i < 9; i++) match.particles.push({ x: p.x, y: p.y, z: 2, vx: U.rand(-1, 1), vy: side * U.rand(0.2, 1), vz: U.rand(0.3, 1.2),
        life: 18, float: true, fade: true, size: 2.5, color: i % 3 ? '#d8b878' : '#a88848' });   // chunky desert dust
      return true;
    },
    keeperMod: function (match, gk) { return Math.abs(gk.y - match.ball.y) < 4 ? 0.05 : -0.05; },
    onStop: function (match, gk, ball, D) {
      if (gk.stamina < gk.maxStamina * 0.5 || U.chance(0.5)) {   // carried back toward the line, a heavy spill
        gk.x += D.goalDir * 3;
        ball.kick(gk, -D.goalDir * U.rand(1.1, 1.5), U.rand(-0.7, 0.7), 1.2);
        if (D.s) D.s.carried = true;
        match.notice('CARRIED BACK!', '#f0d070', 60);
      }
    }
  };

  // 3. The golden scarab: a calm ankle-high roll, then its wing-cases open at the edge of the box for a low burst under
  //    the keeper's dive. Ducks under standing blocks, and early slides whiff over its shell; only a defender planted
  //    flat-footed in the central lane before the burst stops it. Keepers caught upright are beaten in the bottom corner.
  SKL.SPECIALS.SCARAB = {
    name: 'GOLDEN SCARAB ROLL', speed: 7.4, power: 6, cost: 22, color: '#2a58c8', trail: 'scarab', blockText: ' STANDS IN ITS PATH!',
    aim: function (s) { s.targetY = goalMid() + U.pick([-1, 1]) * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.34; },   // a bottom corner
    path: function () { return { z: 1 }; },
    speedMul: function (s) { return s.burst ? 1.45 : 0.72; },
    fly: function (ball, s, match) {
      if (s.burst || boxDist(s, ball.x) > 48) return;
      s.burst = true; textAt(match, ball, 'WING BURST!', '#80c8ff'); match.sfx('kick');
      for (var i = 0; i < 6; i++) match.particles.push({ x: ball.x, y: ball.y, z: 2, vx: -s.dir * U.rand(0.4, 1.2), vy: U.rand(-0.8, 0.8), vz: U.rand(0.2, 0.9),
        life: 12, star: true, color: i % 2 ? '#ffd040' : '#40c8d0' });
    },
    hitDefender: function (match, p, ball, s) {
      var planted = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.4 && Math.abs(p.y - ball.y) < 3 && Math.abs(p.y - goalMid()) < 12;
      if (!s.burst && planted && U.chance(0.7)) return 'block';
      s.ducked = (s.ducked || 0) + 1;
      match.textPop(p, p.state === 'slide' ? 'WHIFF!' : 'DUCKED!', '#80c8ff'); return true;   // under the high block, past the slide
    },
    keeperMod: function (match, gk, s) {
      if (!s.burst) return 0;
      return gk.state === 'dive' || gk.dive > 0 ? 0.05 : -0.15;      // caught upright by the burst
    }
  };

  // 4. The khopesh: a brisk line at the near post that whips inward along the blade's sickle curve as it clears the
  //    arc, toward the inside of the far post. Slices between shoulders (a tiny clink, no stall, low knockback). A keeper
  //    who commits to the near post is beaten; a patient one holding the centre smothers it.
  SKL.SPECIALS.KHOPESH = {
    name: 'KHOPESH HOOK', speed: 8.2, power: 5, cost: 22, color: '#d89040', trail: 'khopesh', reach: 6,
    aim: function (s) {
      s.near = s.y0 < goalMid() ? -1 : 1;                // the shooter's side = the near post
      s.targetY = goalMid() - s.near * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.32;   // finishes inside the far post
    },
    path: function (p, t, side, s) {
      var k = kKeeper(s, 22), nearOff = Math.abs(s.targetY - goalMid()) + (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.3;
      var off = k < 0.6 ? nearOff * k / 0.6 * (1 - k * 0.3) : nearOff * 0.82 * (1 - snap01((k - 0.6) / 0.28));
      return { dy: s.near * off * 0.55, z: 6 };          // looks bound for the near post, then the sickle whip
    },
    fly: function (ball, s, match) {
      if (s.sickle || kKeeper(s, 22) < 0.6) return;
      s.sickle = true; textAt(match, ball, 'SICKLE WHIP!', '#ffc060');
      var gk = keeperOf(match, s);
      gk.heldCentre = Math.abs(gk.y - goalMid()) < 4;
      if (!gk.heldCentre && U.chance(U.clamp(0.28 - (gk.st.tackle - 10) * 0.04, 0.08, 0.4))) {
        s.committed = true; gk.keeperDive(match, s.near, 'side', 1);       // went for the near post
      }
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },
    keeperMod: function (match, gk) { return gk.heldCentre ? 0.22 : 0.02; },
    hitDefender: function (match, p, ball, s) {
      p.hurt(match, 3, 0); p.flashT = 3; s.clinks = (s.clinks || 0) + 1;   // a tiny clink flinch, no hit-stop
      match.textPop(p, 'CLINK!', '#ffd890'); return true;
    }
  };


  // ---------------------------------------------------------------- Iran's signature shots (Ghayedi, Hosseinzadeh, Torabi, Taremi)
  // Mosaic morphs in moarraq tile work (drawings in specialfx.js).

  // 1. The Asiatic cheetah: a flat, dead-straight sprint at waist-to-knee height, at top speed almost at once. Late
  //    defenders only clip its tail (a dust puff, no stall); a centre-back already planted in the lane stops it cold.
  //    Keepers with slow reactions are beaten in the corner before they can stretch.
  SKL.SPECIALS.CHEETAH = {
    name: 'ASIATIC CHEETAH DASH', speed: 8.4, power: 6, cost: 22, color: '#e8c050', trail: 'cheetah', reach: 5, blockText: ' PLANTED IN ITS LANE!',
    aim: function (s) { s.targetY = goalMid() + U.pick([-1, 1]) * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.38; },   // near or far corner
    path: function () { return { z: 6 }; },
    speedMul: function (s) { return Math.min(1.04, 0.92 + s.t * 0.02); },   // minimal wind-up, flat out by the arc
    hitDefender: function (match, p, ball, s) {
      var planted = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.4 && Math.abs(p.y - ball.y) < 2.2;
      if (planted && U.chance(0.7)) return 'block';
      s.tails = (s.tails || 0) + 1; p.flashT = 2;        // only the tail: a dust puff
      match.textPop(p, 'TOO SLOW!', '#ffe090');
      for (var i = 0; i < 4; i++) match.particles.push({ x: ball.x, y: ball.y, z: 1, vx: U.rand(-0.6, 0.6), vy: U.rand(-0.5, 0.5), vz: U.rand(0.3, 0.9),
        life: 12, float: true, fade: true, size: 1.5, color: '#e0b060' });
      return true;
    },
    keeperMod: function (match, gk) { return U.clamp((gk.st.tackle - 14) * 0.04, -0.2, 0.1); }   // a reaction test
  };

  // 2. The Persian carpet: a rippling lob that climbs over presses and walls on a wavy line, hovers over the penalty
  //    spot, then dips under the bar inside the far post. Punishes a keeper glued to his line; a late tip spills softly
  //    into the six-yard box. The hover gives a fast full-back time to get back and head it clear.
  SKL.SPECIALS.CARPET = {
    name: 'PERSIAN CARPET GLIDE', speed: 6.6, power: 6, cost: 22, color: '#c02040', trail: 'carpet', blockText: ' HEADS IT CLEAR!',
    aim: function (s) {
      var far = s.y0 < goalMid() ? 1 : -1;
      s.targetY = goalMid() + far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.34;
    },
    path: function (p, t) {
      var base = p < 0.4 ? 4 + 36 * snap01(p / 0.4) : p < 0.66 ? 40 : 40 - 30 * snap01((p - 0.66) / 0.34);
      return { z: base + Math.sin(t * 0.35) * (p < 0.66 ? 3 : 0.5) };   // ripples on the warm breeze
    },
    speedMul: function (s) { var p = prog(s); return p > 0.42 && p < 0.66 ? 0.65 : 1; },   // the hover
    fly: function (ball, s, match) {
      if (s.dipped || prog(s) < 0.66) return;
      s.dipped = true; textAt(match, ball, 'DIP!', '#ff90b0');
    },
    hitDefender: function (match, p, ball, s) {
      if (!s.dipped) { match.textPop(p, 'OVER!', '#ffb0c8'); return true; }
      if (p.st.speed >= 14 && Math.abs(p.x - goalLine(s)) < 40 && U.chance(0.5)) return 'block';   // sprinted back in time
      match.textPop(p, 'FLUTTER!', '#ffb0c8'); return true;
    },
    keeperMod: function (match, gk, s) { return Math.abs(gk.x - goalLine(s)) < 6 ? -0.15 : 0.05; },   // glued to his line
    onStop: function (match, gk, ball, D) {             // a late upward tip: a soft rebound into the six-yard box
      ball.kick(gk, -D.goalDir * U.rand(0.5, 0.8), U.rand(-0.5, 0.5), 2.6);
      if (D.s) D.s.tipped = true;
    }
  };

  // 3. The samovar: a calm ground roller that rattles harder as it goes, then vents a steam blast just outside the
  //    six-yard box for a surge into the bottom corner. The blast's steam ring stumbles nearby defenders (~0.25 s).
  //    Keepers lulled by the calm roll are caught flat. Pressing it before the arc kills it before it can blow.
  var SAMOVAR_RING = 18, SAMOVAR_STUN = 8;
  SKL.SPECIALS.SAMOVAR = {
    name: 'SAMOVAR STEAM BLAST', speed: 7.2, power: 6, cost: 22, color: '#d8a030', trail: 'samovar', blockText: ' PRESSES IT EARLY!',
    aim: function (s) { s.targetY = goalMid() + U.pick([-1, 1]) * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.36; },   // a bottom corner
    path: function () { return { z: 1 }; },
    speedMul: function (s) { return s.blown ? 1.5 : 0.72; },
    fly: function (ball, s, match) {
      if (s.blown || boxDist(s, ball.x) > 46) return;
      s.blown = true; textAt(match, ball, 'STEAM BLAST!', '#ffffff'); match.sfx('kick'); match.shake(2);
      match.particles.push({ blast: true, float: true, x: ball.x, y: ball.y, z: 0, r0: 4, r1: SAMOVAR_RING + 2, life: 16, color: '#ffffff' });
      for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2;
        match.particles.push({ x: ball.x, y: ball.y, z: 3, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 0.8, vz: U.rand(0.2, 0.8),
          life: 16, float: true, fade: true, size: 2.5, color: i % 2 ? '#ffffff' : '#e8eef4' }); }   // the steam ring
      if (match.state !== 'play') return;
      match.otherTeam(s.by.team).onField.forEach(function (p) {
        if (p.isGK || p.isDown() || p.state === 'hurt') return;
        if (U.dist(p.x, p.y, ball.x, ball.y) > SAMOVAR_RING) return;
        p.hurt(match, SAMOVAR_STUN, U.sign(p.x - ball.x) * 0.8); p.flashT = 4;
        s.scalded = (s.scalded || 0) + 1; match.textPop(p, 'SCALDED!', '#ffffff');
      });
    },
    hitDefender: function (match, p, ball, s) {
      if (!s.blown && boxDist(s, ball.x) > 48 && p.state === 'normal' && Math.abs(p.y - ball.y) < 3 && U.chance(0.5)) return 'block';   // pressed square in its path before the arc
      match.textPop(p, s.blown ? 'STEAMED PAST!' : 'RATTLE!', '#ffe0a0'); return true;
    },
    keeperMod: function (match, gk, s) {
      if (!s.blown) return 0;
      return gk.state === 'dive' || gk.dive > 0 ? 0.05 : -0.15;      // caught flat-footed by the surge
    }
  };

  // 4. A loitering drone: an elevated mid-line launch, a short hover with a micro-orbit over the edge of the box (a
  //    buzzing telegraph), then a steep locked dive into the lower far corner. Late jumpers get a buzz flinch (~0.2 s);
  //    a firm body block on the nose stops it. Keepers who dive at the launch angle are finished before it comes;
  //    one holding the centre through the hover reads it. A late stop pops a lively rebound into the six-yard box.
  SKL.SPECIALS.SHAHED = {
    name: 'SHAHED SWARM STRIKE', speed: 7.0, power: 7, cost: 22, color: '#a8a070', trail: 'shahed', reach: 9, blockText: ' BODY-BLOCKS THE NOSE!',
    aim: function (s) { s.far = s.y0 < goalMid() ? 1 : -1; s.targetY = goalMid() + s.far * 4; },   // launched at the middle first
    path: function (p, t, side, s) {
      var z = s.dived ? 16 - 13 * snap01((p - s.diveP) / Math.max(0.05, 1 - s.diveP)) : p < 0.25 ? 4 + 12 * snap01(p / 0.25) : 16;
      return { dy: s.loiterT > 0 ? Math.sin(t * 0.9) * 3 : 0, z: z };   // tight micro-orbit while it hovers
    },
    speedMul: function (s) { return s.loiterT > 0 ? 0.08 : s.dived ? 1.25 : 1; },
    fly: function (ball, s, match) {
      if (s.loiterT > 0) {
        if (s.loiterT % 4 === 0) textAt(match, ball, 'BZZ', '#d0c890');
        if (--s.loiterT === 0) {                         // the dive: locked onto the lower far corner
          s.dived = true; s.diveP = prog(s);
          var gk = keeperOf(match, s);
          gk.heldCentre = Math.abs(gk.y - goalMid()) < 4;
          reline(s, ball, goalMid() + s.far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.38);
          textAt(match, ball, 'DIVE!', '#ffd080');
        }
        return;
      }
      if (!s.launchRead && s.t > 3) {                    // does the keeper go early at the launch angle?
        s.launchRead = true;
        var g0 = keeperOf(match, s);
        if (U.chance(U.clamp(0.28 - (g0.st.tackle - 10) * 0.04, 0.08, 0.4))) { s.committed = true; g0.keeperDive(match, -s.far, 'side', 1); }
      }
      if (s.loitered || boxDist(s, ball.x) > 52) return;
      s.loitered = true; s.loiterT = 12;                 // hovers about 0.4 s over the edge of the box
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },
    keeperMod: function (match, gk) { return gk.heldCentre ? 0.25 : 0.02; },
    hitDefender: function (match, p, ball, s) {
      if (s.t < 10 && U.chance(0.3)) return 'block';     // pressed at the launch
      var nose = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.4 && Math.abs(p.y - ball.y) < 2.5;
      if (nose && U.chance(0.45)) return 'block';
      p.hurt(match, 6, 0); p.flashT = 4; s.buzzed = (s.buzzed || 0) + 1;   // buzz flinch
      match.textPop(p, 'BUZZED!', '#d0c890'); return true;
    },
    onStop: function (match, gk, ball, D) {              // a heavy, buzzing impact: a lively rebound
      ball.kick(gk, -D.goalDir * U.rand(1.2, 1.6), U.rand(-0.9, 0.9), 2.0);
      if (D.s) D.s.lively = true;
    }
  };


  // ---------------------------------------------------------------- Germany's signature shots (Gnabry, Musiala, Wirtz, Havertz)
  // Mosaic morphs (drawings in specialfx.js).

  // 1. The Bundesadler: a diagonal swoop into the far corner. Climbs over late slides, then plunges inside the far post.
  //    Wingtip grazes are a brief gust flinch. Beats keepers camped centrally or on the near post; a keeper who tracked
  //    the wing early, or a quick full-back covering the far post, gets to it.
  SKL.SPECIALS.ADLER = {
    name: 'BUNDESADLER DIVE', speed: 8.0, power: 6, cost: 22, color: '#e8c030', trail: 'adler', blockText: ' COVERS THE FAR POST!',
    aim: function (s) {
      s.far = s.y0 < goalMid() ? 1 : -1;
      s.targetY = goalMid() + s.far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.38;
      s.high = U.chance(0.5);
    },
    path: function (p, t, side, s) {
      var top = s.high ? 22 : 20, end = s.high ? 20 : 3;
      var z = p < 0.4 ? 6 + (top - 6) * snap01(p / 0.4) : p < 0.6 ? top : top + (end - top) * snap01((p - 0.6) / 0.4);
      return { z: z };
    },
    fly: function (ball, s, match) {
      if (s.swooped || prog(s) < 0.6) return;
      s.swooped = true; textAt(match, ball, 'PLUNGE!', '#ffe070');
    },
    hitDefender: function (match, p, ball, s) {
      if (p.state === 'slide') { match.textPop(p, 'OVER IT!', '#ffe070'); return true; }
      if (s.swooped && p.st.speed >= 14 && Math.abs(p.y - s.targetY) < 10 && boxDist(s, p.x) < 18 && U.chance(0.5)) return 'block';
      p.hurt(match, 5, 0); p.flashT = 3; s.wingtips = (s.wingtips || 0) + 1;    // gust flinch, ~0.15 s
      match.textPop(p, 'GUST!', '#ffe070');
      for (var i = 0; i < 4; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-0.8, 0.8), vy: U.rand(-0.6, 0.6), vz: U.rand(0, 0.8),
        life: 12, float: true, fade: true, size: 1.5, color: i % 2 ? '#ffd040' : '#d8dce4' });   // gold and silver feather shards
      return true;
    },
    keeperMod: function (match, gk, s) {
      var off = (gk.y - goalMid()) * s.far;
      return off > 5 ? 0.15 : -0.2;                      // tracked the wing / camped in the centre or near post
    }
  };

  // 2. The Autobahn: a brisk, dead-straight laser that hits a second-gear overdrive halfway. Defenders sprinting just
  //    outside the lane are tugged sideways by its slipstream. Keepers who dive on the first speed are a beat late; a
  //    centre-back planted squarely in the lane early kills it.
  SKL.SPECIALS.AUTOBAHN = {
    name: 'AUTOBAHN BLITZ', speed: 7.2, power: 6, cost: 22, color: '#f0f0f0', trail: 'autobahn', reach: 5, blockText: ' PLANTED IN THE LANE!',
    aim: function (s) { s.targetY = goalMid() + U.pick([-1, 1]) * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.36; },
    path: function () { return { z: 5 }; },
    speedMul: function (s) { return s.overdrive ? 1.3 : 0.95; },
    fly: function (ball, s, match) {
      if (!s.overdrive && prog(s) >= 0.5) { s.overdrive = true; textAt(match, ball, 'OVERDRIVE!', '#ff4040'); match.sfx('kick'); }
      if (match.state !== 'play') return;
      s.tugIds = s.tugIds || {};
      match.otherTeam(s.by.team).onField.forEach(function (p, i) {   // slipstream: runners beside the lane get tugged aside
        if (p.isGK || s.tugIds[i] || p.state !== 'normal') return;
        var dy = p.y - ball.y;
        if (Math.abs(p.x - ball.x) > 8 || Math.abs(dy) < 4 || Math.abs(dy) > 14 || Math.abs(p.vx) + Math.abs(p.vy) < 0.8) return;
        s.tugIds[i] = true; p.vy += U.sign(dy) * 1.2; s.tugged = (s.tugged || 0) + 1;
        match.textPop(p, 'SLIPSTREAM!', '#e0e0e0');
      });
    },
    hitDefender: function (match, p, ball, s) {
      var planted = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.4 && Math.abs(p.y - ball.y) < 2.2;
      if (planted && U.chance(0.7)) return 'block';
      p.flashT = 2; match.textPop(p, 'TOO LATE!', '#e0e0e0'); return true;
    },
    keeperMod: function (match, gk, s) {
      if (!s.overdrive) return 0;
      return U.clamp((gk.st.tackle - 15) * 0.04, -0.2, 0);   // the late surge tests his reactions
    }
  };

  // 3. The Masskrug: a heavy lob that climbs over presses and walls, hangs at the top, then slams down just in front of
  //    the goal line, its foam splash ring stumbling defenders close by (~0.25 s). Punishes keepers glued to their line or
  //    rushing out; a stop spills softly into the six-yard box. The hang time lets a fast full-back head it clear.
  var KRUG_RING = 16, KRUG_STUN = 8;
  SKL.SPECIALS.MASSKRUG = {
    name: 'MASSKRUG SLAM', speed: 6.4, power: 8, cost: 22, color: '#f0b030', trail: 'masskrug', heavy: true, blockText: ' HEADS IT CLEAR!',
    aim: function (s) { s.targetY = goalMid() + U.rand(-0.3, 0.3) * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP); },
    path: function (p, t, side, s) {                   // timed by distance to the goal line, so the slam lands just in front of it
      var g = kKeeper(s, 0);
      var z = g < 0.42 ? 4 + 44 * Math.sin(g / 0.42 * Math.PI / 2) : g < 0.62 ? 48 : 48 - 44 * Math.pow(U.clamp((g - 0.62) / 0.3, 0, 1), 1.6);
      return { z: Math.max(4, z) };                      // a heavy, accelerating slam at the end
    },
    speedMul: function (s) { var g = kKeeper(s, 0); return g > 0.4 && g < 0.64 ? 0.65 : 1; },
    fly: function (ball, s, match) {
      if (s.slammed || kKeeper(s, 0) < 0.9) return;
      s.slammed = true; textAt(match, ball, 'SLAM!', '#fff4d0'); match.shake(2); match.sfx('knock');
      match.particles.push({ blast: true, float: true, x: ball.x, y: ball.y, z: 0, r0: 4, r1: KRUG_RING + 2, life: 16, color: '#fffaf0' });
      for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2;
        match.particles.push({ x: ball.x, y: ball.y, z: 2, vx: Math.cos(a) * 1.3, vy: Math.sin(a) * 0.8, vz: U.rand(0.4, 1.2),
          life: 16, float: true, fade: true, size: 2.5, color: i % 3 ? '#ffffff' : '#f0c040' }); }   // the foam splash
      if (match.state !== 'play') return;
      match.otherTeam(s.by.team).onField.forEach(function (p) {
        if (p.isGK || p.isDown() || p.state === 'hurt') return;
        if (U.dist(p.x, p.y, ball.x, ball.y) > KRUG_RING) return;
        p.hurt(match, KRUG_STUN, U.sign(p.x - ball.x) * 0.6); p.flashT = 4;
        s.foamed = (s.foamed || 0) + 1; match.textPop(p, 'FOAMED!', '#ffffff');
      });
    },
    hitDefender: function (match, p, ball, s) {
      if (kKeeper(s, 0) < 0.62) { match.textPop(p, 'OVER!', '#fff0c0'); return true; }
      if (p.st.speed >= 14 && Math.abs(p.x - goalLine(s)) < 40 && U.chance(0.5)) return 'block';   // sprinted back in time
      match.textPop(p, 'SPLASH!', '#fff0c0'); return true;
    },
    keeperMod: function (match, gk, s) {
      var d = Math.abs(gk.x - goalLine(s));
      return d < 6 || d > 18 ? -0.15 : 0.05;             // glued to his line, or rushed out
    },
    onStop: function (match, gk, ball, D) {
      ball.kick(gk, -D.goalDir * U.rand(0.5, 0.8), U.rand(-0.6, 0.6), 1.6);
      if (D.s) D.s.spilled = true;
    }
  };

  // 4. The tank: a ground-hugging armoured ram down the spine of the box, the slowest of Germany's four. Standing
  //    tackles bounce off its armour and are shoved aside (~0.35 s); agile defenders who step out of the lane before the
  //    box escape. Its gun flashes at the arc. Even a stop can carry a tired keeper back and spill into the danger zone.
  SKL.SPECIALS.TANK = {
    name: 'TIGER TANK CHARGE', speed: 6.6, power: 10, cost: 24, color: '#8a9080', trail: 'tank', heavy: true, blockText: ' SIDESTEPS EARLY!',
    aim: function (s) { s.targetY = goalMid() + U.rand(-4, 4); },
    path: function () { return { z: 4 }; },
    speedMul: function (s) { return Math.min(1, 0.45 + s.t * 0.025); },   // the slowest start
    fly: function (ball, s, match) {
      if (s.fired || boxDist(s, ball.x) > 60) return;
      s.fired = true; textAt(match, ball, 'BOOM!', '#ffa040'); match.shake(2);   // the gun flash at the arc (a look only)
      match.particles.push({ impact: true, float: true, x: ball.x + s.dir * 10, y: ball.y, z: ball.z + 4, life: 8, color: '#ffa040', size: 7 });
    },
    hitDefender: function (match, p, ball, s) {
      if (boxDist(s, ball.x) > 30 && p.st.speed >= 13 && Math.abs(p.vy) > 0.4 && Math.abs(p.y - ball.y) > 2) {
        match.textPop(p, 'SIDESTEP!', '#d0d8c0'); return true;
      }
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      p.takeDamage(s.def.power); p.hurt(match, 11, s.dir * 0.4); p.vy = side * 2.6; p.flashT = 4;   // bounced off the armour
      s.armour = (s.armour || 0) + 1;
      match.textPop(p, 'CLANK!', '#d0d8c0'); match.shake(3);
      for (var i = 0; i < 8; i++) match.particles.push({ x: p.x, y: p.y, z: 2, vx: U.rand(-1, 1), vy: side * U.rand(0.2, 1), vz: U.rand(0.3, 1.2),
        life: 14, size: 2, color: i % 3 ? '#7a6a50' : '#ffd060' });   // dirt and sparks
      return true;
    },
    keeperMod: function (match, gk) { return Math.abs(gk.y - match.ball.y) < 4 ? 0.05 : -0.05; },
    onStop: function (match, gk, ball, D) {
      if (gk.stamina < gk.maxStamina * 0.5 || U.chance(0.5)) {
        gk.x += D.goalDir * 3;
        ball.kick(gk, -D.goalDir * U.rand(1.1, 1.5), U.rand(-0.7, 0.7), 1.2);
        if (D.s) D.s.carried = true;
        match.notice('CARRIED BACK!', '#d0d8c0', 60);
      }
    }
  };


  // ---------------------------------------------------------------- Greece's signature shots (Tzolis, Pavlidis, Konstantelias, Karetsas)
  // Mosaic morphs in tesserae (drawings in specialfx.js).

  // 1. The Aegean dolphin: two low, rhythmic skips just above the turf, then a final leap over the keeper's dive into
  //    the upper corner. Slides whiff under it; flank grazes rarely matter. A keeper who dives for the first skip is
  //    stranded; a tall centre-back timing a standing header at the top of the second skip kills it.
  SKL.SPECIALS.DOLPHIN = {
    name: 'AEGEAN DOLPHIN LEAP', speed: 7.0, power: 6, cost: 22, color: '#40c0e0', trail: 'dolphin', blockText: ' HEADS IT AT THE APEX!',
    aim: function (s) { s.targetY = goalMid() + U.pick([-1, 1]) * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.34; },
    path: function (p, t, side, s) {                   // timed by distance to the goal line: skip, skip, leap
      var g = kKeeper(s, 0), z;
      if (g < 0.25) z = 1 + 9 * Math.sin(g / 0.25 * Math.PI);
      else if (g < 0.52) z = 1 + 13 * Math.sin((g - 0.25) / 0.27 * Math.PI);
      else { var f = (g - 0.52) / 0.48; z = 1 + 33 * Math.sin(f * Math.PI * 0.62) - (f > 0.8 ? (f - 0.8) * 10 : 0); }   // ends under the bar
      return { z: Math.max(1, z) };
    },
    fly: function (ball, s, match) {
      var g = kKeeper(s, 0), touch = g >= 0.25 ? (g >= 0.52 ? 2 : 1) : 0;
      if (touch > (s.skips || 0)) {                     // a breach: spray, and does the keeper go for the low ball?
        s.skips = touch; textAt(match, ball, touch === 1 ? 'SKIP!' : 'LEAP!', '#a0f0ff');
        for (var i = 0; i < 8; i++) match.particles.push({ x: ball.x, y: ball.y + U.rand(-2, 2), z: 0.5, vx: U.rand(-0.8, 0.8), vy: U.rand(-0.6, 0.6), vz: U.rand(0.8, 1.8),
          life: 14, size: 1.5, star: i % 2 === 0, color: i % 2 ? '#ffffff' : '#80e0f0' });   // diamond spray
        if (touch === 1) {
          var gk = keeperOf(match, s);
          if (U.chance(U.clamp(0.3 - (gk.st.tackle - 10) * 0.04, 0.08, 0.42))) { s.committed = true; gk.keeperDive(match, U.sign(s.targetY - gk.y) || 1, 'side', 1); }
        }
      }
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },     // stranded by the low skip
    keeperMod: function () { return 0.04; },             // stayed up and read the leap
    hitDefender: function (match, p, ball, s) {
      if (p.state === 'slide') { match.textPop(p, 'WHIFF!', '#a0f0ff'); return true; }
      var g = kKeeper(s, 0);
      if (g > 0.34 && g < 0.46 && p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.5 && p.st.strength >= 12 && U.chance(0.6)) return 'block';
      s.slick = (s.slick || 0) + 1; match.textPop(p, 'SLICK!', '#a0f0ff'); return true;
    }
  };

  // 2. The Doric column: the heavyweight ram, the slowest of Greece's shots, dead straight down the spine of the box.
  //    Standing tackles are bowled aside (~0.35 s); an agile defender who sidesteps before the box escapes. Even a stop
  //    can carry a tired keeper back half a step and spill into the six-yard box.
  SKL.SPECIALS.DORIC = {
    name: 'DORIC COLUMN RAM', speed: 6.6, power: 10, cost: 24, color: '#e8dcc0', trail: 'doric', heavy: true, blockText: ' SIDESTEPS EARLY!',
    aim: function (s) { s.targetY = goalMid() + U.rand(-4, 4); },
    path: function () { return { z: 4 }; },
    speedMul: function (s) { return Math.min(1, 0.5 + s.t * 0.025); },
    hitDefender: function (match, p, ball, s) {
      if (boxDist(s, ball.x) > 30 && p.st.speed >= 13 && Math.abs(p.vy) > 0.4 && Math.abs(p.y - ball.y) > 2) {
        match.textPop(p, 'SIDESTEP!', '#f4ecd8'); return true;
      }
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      p.takeDamage(s.def.power); p.hurt(match, 11, s.dir * 0.4); p.vy = side * 2.6; p.flashT = 4;
      s.bowled = (s.bowled || 0) + 1;
      match.textPop(p, 'BOWLED!', '#f4ecd8'); match.shake(3);
      for (var i = 0; i < 8; i++) match.particles.push({ x: p.x, y: p.y, z: 2, vx: U.rand(-1, 1), vy: side * U.rand(0.2, 1), vz: U.rand(0.3, 1.2),
        life: 16, float: true, fade: true, size: 2.2, color: i % 3 ? '#e8e0d0' : '#ffd040' });   // marble dust, laurel sparks
      return true;
    },
    keeperMod: function (match, gk) { return Math.abs(gk.y - match.ball.y) < 4 ? 0.05 : -0.05; },
    onStop: function (match, gk, ball, D) {
      if (gk.stamina < gk.maxStamina * 0.5 || U.chance(0.5)) {
        gk.x += D.goalDir * 3;
        ball.kick(gk, -D.goalDir * U.rand(1.1, 1.5), U.rand(-0.7, 0.7), 1.2);
        if (D.s) D.s.carried = true;
        match.notice('CARRIED BACK!', '#f4ecd8', 60);
      }
    }
  };

  // 3. The hoplite shield: a flat, brisk drive at mid height down a tight diagonal, with a wide round hitbox. Grazing
  //    tackles bounce off the bronze rim (~0.25 s stumble) and it carries on; a centre-back planted dead in the lane
  //    stops it cold. Its breadth beats a late one-handed lunge; a solid parry kicks a lively, high rebound into the box.
  SKL.SPECIALS.HOPLITE = {
    name: 'HOPLITE SHIELD PHALANX', speed: 7.6, power: 8, cost: 22, color: '#d89a40', trail: 'hoplite', reach: 9, blockText: ' PLANTED IN THE LANE!',
    aim: function (s) { var far = s.y0 < goalMid() ? 1 : -1; s.targetY = goalMid() + far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.32; },
    path: function () { return { z: 9 }; },
    hitDefender: function (match, p, ball, s) {
      var planted = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.4 && Math.abs(p.y - ball.y) < 2;
      if (planted && U.chance(0.7)) return 'block';
      p.hurt(match, 7, s.dir * 1.2); p.flashT = 4; s.bounced = (s.bounced || 0) + 1;   // bounced off the rim
      match.textPop(p, 'CLANG!', '#ffd890');
      return true;
    },
    keeperMod: function (match, gk) { return Math.abs(gk.y - match.ball.y) > 6 ? -0.15 : 0.05; },   // its breadth beats a late reach
    onStop: function (match, gk, ball, D) {
      ball.kick(gk, -D.goalDir * U.rand(1.1, 1.5), U.pick([-1, 1]) * U.rand(1, 1.6), 2.8);
      if (D.s) D.s.ricochet = true;
      textAt(match, ball, 'RICOCHET!', '#ffd890');
    }
  };

  // 4. Greek fire: a fast, turf-skimming flame laser that leaves a narrow ember trail (~1.5 s) along its path.
  //    Defenders crossing the burning trail flinch and slow. Keepers a beat slow are beaten under their gloves into the
  //    bottom corner. A defender stepping into the lane early blocks the nozzle before it reaches the box.
  var FIRE_LIFE = 45;
  SKL.SPECIALS.SIPHON = {
    name: 'GREEK FIRE SIPHON', speed: 8.2, power: 6, cost: 22, color: '#ff8020', trail: 'siphon', reach: 5, blockText: ' STEPS IN EARLY!',
    aim: function (s) { s.targetY = goalMid() + U.pick([-1, 1]) * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.36; },
    path: function () { return { z: 1 }; },
    fly: function (ball, s, match) {
      s.embers = s.embers || []; s.burnt = s.burnt || {};
      if (s.t % 2 === 0) {
        s.embers.push({ x: ball.x, y: ball.y, t: s.t });
        match.particles.push({ x: ball.x, y: ball.y, z: 0.2, vx: 0, vy: 0, vz: 0, life: FIRE_LIFE, fade: true, float: true, size: 1.6,
          color: U.chance(0.5) ? '#ffc030' : '#ff6a10' });   // liquid fire that won't go out at once
      }
      if (match.state !== 'play') return;
      match.otherTeam(s.by.team).onField.forEach(function (p, i) {
        if (p.isGK || s.burnt[i] || p.isDown() || p.state === 'hurt') return;
        for (var k = s.embers.length - 1; k >= 0; k--) {
          var e = s.embers[k]; if (s.t - e.t > FIRE_LIFE) break;
          if (Math.abs(p.x - e.x) < 3 && Math.abs(p.y - e.y) < 2.5) {
            s.burnt[i] = true; s.heat = (s.heat || 0) + 1;
            p.hurt(match, 5, 0); p.vx *= 0.4; p.vy *= 0.4; p.flashT = 4;   // heat flinch
            match.textPop(p, 'HOT!', '#ffa040'); break;
          }
        }
      });
    },
    hitDefender: function (match, p, ball, s) {
      if (boxDist(s, ball.x) > 48 && p.state === 'normal' && Math.abs(p.y - ball.y) < 3 && U.chance(0.6)) return 'block';
      match.textPop(p, 'SCORCHED!', '#ffa040'); return true;
    },
    keeperMod: function (match, gk) { return U.clamp((gk.st.tackle - 15) * 0.04, -0.2, 0); }
  };


  // ---------------------------------------------------------------- Portugal's signature shots (Ramos, Bruno, Guedes, Trincão)
  // Azulejo-tile mosaic morphs (drawings in specialfx.js).

  // 1. The Iberian wolf: a ground-hugging pack ram straight down the spine of the box, with a moderate start and no
  //    curve. Standing tackles are shoved aside (~0.35 s); an early sidestepper escapes, and a strong defender covering
  //    the line, or a braced keeper, absorbs it. A stop carries a tired keeper back and spills into the six-yard box.
  SKL.SPECIALS.IBWOLF = {
    name: 'IBERIAN WOLF PROWL', speed: 7.0, power: 9, cost: 24, color: '#4a70c0', trail: 'ibwolf', heavy: true, blockText: ' ABSORBS THE WOLF!',
    aim: function (s) { s.targetY = goalMid() + U.rand(-4, 4); },
    path: function () { return { z: 3 }; },
    speedMul: function (s) { return Math.min(1, 0.62 + s.t * 0.03); },   // a moderate start
    hitDefender: function (match, p, ball, s) {
      if (p.st.speed >= 13 && Math.abs(p.vy) > 0.4 && Math.abs(p.y - ball.y) > 3) { match.textPop(p, 'SIDESTEP!', '#c0d0ff'); return true; }
      if (boxDist(s, ball.x) < 22 && p.st.strength >= 13 && U.chance(0.5)) return 'block';
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      p.takeDamage(s.def.power); p.hurt(match, 11, s.dir * 0.4); p.vy = side * 2.6; p.flashT = 4;
      s.prowled = (s.prowled || 0) + 1;
      match.textPop(p, 'SHOVED!', '#c0d0ff'); match.shake(3);
      for (var i = 0; i < 8; i++) match.particles.push({ x: p.x, y: p.y, z: 4, vx: U.rand(-1, 1), vy: side * U.rand(0.2, 1), vz: U.rand(0.3, 1.4),
        life: 16, float: true, fade: true, size: 2, color: i % 2 ? '#e8eef8' : '#4a70c0' });   // mist and blue ceramic dust
      return true;
    },
    keeperMod: function (match, gk) { return Math.abs(gk.y - match.ball.y) < 4 && gk.st.strength >= 13 ? 0.1 : -0.05; },
    onStop: function (match, gk, ball, D) {
      if (gk.stamina < gk.maxStamina * 0.5 || U.chance(0.5)) {
        gk.x += D.goalDir * 3;
        ball.kick(gk, -D.goalDir * U.rand(1.1, 1.6), U.rand(-0.8, 0.8), 1.3);
        if (D.s) D.s.carried = true;
        match.notice('HEAVY SPILL!', '#c0d0ff', 60);
      }
    }
  };

  // 2. The Barcelos rooster: a steep lob that climbs over presses and walls (crowing at the top), hangs, then drops
  //    inside the far corner under the bar; the landing pulse makes defenders underneath flinch (~0.2 s). Punishes a
  //    keeper off his line; an awkward tip pops into the six-yard box. A fast full-back can head it off the line.
  SKL.SPECIALS.GALO = {
    name: 'GALO CROW LOB', speed: 6.4, power: 6, cost: 22, color: '#e8b020', trail: 'galo', blockText: ' HEADS IT OFF THE LINE!',
    aim: function (s) { var far = s.y0 < goalMid() ? 1 : -1; s.targetY = goalMid() + far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.36; },
    path: function (p, t, side, s) {
      var g = kKeeper(s, 0);
      var z = g < 0.42 ? 4 + 46 * Math.sin(g / 0.42 * Math.PI / 2) : g < 0.62 ? 50 : 50 - 38 * snap01((g - 0.62) / 0.33);
      return { z: Math.max(8, z) };
    },
    speedMul: function (s) { var g = kKeeper(s, 0); return g > 0.4 && g < 0.64 ? 0.68 : 1; },
    fly: function (ball, s, match) {
      var g = kKeeper(s, 0);
      if (!s.crowed && g >= 0.42) { s.crowed = true; textAt(match, ball, 'COCK-A-DOODLE!', '#ffd860');
        match.particles.push({ blast: true, float: true, x: ball.x, y: ball.y, z: ball.z, r0: 3, r1: 16, life: 14, color: '#ffd860' }); }
      if (s.landed || g < 0.9) return;
      s.landed = true;
      if (match.state !== 'play') return;
      match.otherTeam(s.by.team).onField.forEach(function (p) {
        if (p.isGK || p.isDown() || p.state === 'hurt') return;
        if (U.dist(p.x, p.y, ball.x, ball.y) > 14) return;
        p.hurt(match, 6, 0); p.flashT = 4; s.pulsed = (s.pulsed || 0) + 1; match.textPop(p, 'PULSE!', '#ffd860');
      });
    },
    hitDefender: function (match, p, ball, s) {
      if (kKeeper(s, 0) < 0.62) { match.textPop(p, 'OVER!', '#ffe090'); return true; }
      if (p.st.speed >= 14 && Math.abs(p.x - goalLine(s)) < 40 && U.chance(0.5)) return 'block';
      match.textPop(p, 'FLINCH!', '#ffe090'); return true;
    },
    keeperMod: function (match, gk, s) { return Math.abs(gk.x - goalLine(s)) > 14 ? -0.15 : 0.05; },   // rushed off his line
    onStop: function (match, gk, ball, D) {             // an awkward backpedalling tip, straight back into the six-yard box
      ball.kick(gk, -D.goalDir * U.rand(0.5, 0.9), U.rand(-0.6, 0.6), 2.8);
      if (D.s) D.s.tipped = true;
    }
  };

  // 3. The azulejo star: a spinning tile medallion at waist-to-chest height with a slight drift. Late edge contacts shear
  //    off tiles (a clack) and it keeps going; only a defender planted in the core lane stops it. Stops and woodwork send
  //    it off on crisp geometric angles. A patient keeper holding the centre reads it; one who dives early is beaten.
  SKL.SPECIALS.AZULEJO = {
    name: 'AZULEJO STAR DISC', speed: 7.4, power: 7, cost: 22, color: '#3060d0', trail: 'azulejo', reach: 12,
    aim: function (s) { s.drift = U.pick([-1, 1]); },
    path: function (p, t, side, s) { return { dy: Math.sin(p * Math.PI) * 6 * s.drift, z: 12 }; },
    hitDefender: function (match, p, ball, s) {
      var core = Math.abs(p.y - ball.y) < 2.5 && p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.5;
      if (core && U.chance(0.6)) return 'block';
      s.chipped = (s.chipped || 0) + 1;
      p.hurt(match, 5, s.dir * 0.3); p.flashT = 3; match.hitStop(2);
      match.textPop(p, 'CLACK!', '#a0c0ff');
      for (var i = 0; i < 6; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-1.2, 1.2), vy: U.rand(-0.8, 0.8), vz: U.rand(0.4, 1.6),
        life: 14, size: 1.5, color: i % 2 ? '#2848b0' : '#f4f6f8' });   // blue-and-white chips
      return true;
    },
    keeperMod: function (match, gk) {
      if (gk.dive > 0 || gk.state === 'dive') return -0.1;
      return Math.abs(gk.y - match.ball.y) < 5 ? 0.15 : 0;
    },
    onStop: function (match, gk, ball, D) {
      ball.kick(gk, -D.goalDir * 1.9, U.pick([-1, 1]) * 1.9, 1.0);
      if (D.s) D.s.geoBounce = true;
      textAt(match, ball, 'RICOCHET!', '#a0c0ff');
    }
  };

  // 4. The espada preta: a fast, flat diagonal from the wing that snaps inward past the spot toward the inside corner.
  //    Threads tight gaps; grazing tackles get caught in the guard rings for a brief stumble (~0.25 s) without stalling
  //    it. A keeper who dives early for the first line is beaten; a calm one holding the centre smothers it.
  SKL.SPECIALS.ESPADA = {
    name: 'ESPADA PRETA SLASH', speed: 8.4, power: 7, cost: 22, color: '#a0a8b0', trail: 'espada', reach: 6,
    aim: function (s) {
      s.hook = s.y0 < goalMid() ? -1 : 1;
      s.targetY = goalMid() - s.hook * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.3;
    },
    path: function (p, t, side, s) {
      var k = kKeeper(s, 24);
      var off = k < 0.55 ? 18 * Math.sin(k / 0.55 * Math.PI / 2) : 18 * (1 - snap01((k - 0.55) / 0.3));
      return { dy: s.hook * off, z: 4 };
    },
    fly: function (ball, s, match) {
      if (s.snapped2 || kKeeper(s, 24) < 0.55) return;
      s.snapped2 = true; textAt(match, ball, 'SNAP INSIDE!', '#d0d8e0');
      var gk = keeperOf(match, s);
      gk.heldCentre = Math.abs(gk.y - goalMid()) < 4;
      if (!gk.heldCentre && U.chance(U.clamp(0.28 - (gk.st.tackle - 10) * 0.04, 0.08, 0.4))) {
        s.committed = true; gk.keeperDive(match, s.hook, 'side', 1);
      }
    },
    skipKeeper: function (match, gk, s) { return !!s.committed; },
    keeperMod: function (match, gk) { return gk.heldCentre ? 0.3 : 0.1; },
    hitDefender: function (match, p, ball, s) {
      p.hurt(match, 7, 0); p.flashT = 4; s.ringed = (s.ringed || 0) + 1;    // caught in the guard rings
      match.textPop(p, 'TRAPPED!', '#d0d8e0'); return true;
    }
  };


  // ---------------------------------------------------------------- USA's signature shots (Pulisic, Tillman, Wright, Balogun)
  // Mosaic morphs (drawings in specialfx.js).

  // 1. The bald eagle: a fast diagonal from the flank that launches at mid height, climbs over late lunges, then
  //    plunges inside the far post. Slides go under it; wingtip grazes are a light gust flinch (~0.15 s). Beats keepers
  //    camped in the centre or on the near post; one who tracks the wing early, or a fast full-back on the far post, gets it.
  SKL.SPECIALS.BALDEAGLE = {
    name: 'BALD EAGLE DIVE', speed: 8.2, power: 6, cost: 22, color: '#f0c040', trail: 'baldeagle', blockText: ' COVERS THE FAR POST!',
    aim: function (s) {
      s.far = s.y0 < goalMid() ? 1 : -1;
      s.targetY = goalMid() + s.far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.38;
    },
    path: function (p, t, side, s) {
      var z = p < 0.45 ? 10 + 14 * snap01(p / 0.45) : p < 0.62 ? 24 : 24 - 18 * snap01((p - 0.62) / 0.38);
      return { z: z };
    },
    fly: function (ball, s, match) {
      if (s.dived || prog(s) < 0.62) return;
      s.dived = true; textAt(match, ball, 'TALONS OUT!', '#ffe070');
    },
    hitDefender: function (match, p, ball, s) {
      if (p.state === 'slide') { match.textPop(p, 'OVER IT!', '#ffe070'); return true; }
      if (s.dived && p.st.speed >= 14 && Math.abs(p.y - s.targetY) < 10 && boxDist(s, p.x) < 18 && U.chance(0.5)) return 'block';
      p.hurt(match, 5, 0); p.flashT = 3; s.gusted = (s.gusted || 0) + 1;     // gust flinch
      match.textPop(p, 'GUST!', '#ffe070');
      for (var i = 0; i < 4; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-0.8, 0.8), vy: U.rand(-0.6, 0.6), vz: U.rand(0, 0.8),
        life: 12, float: true, fade: true, size: 1.5, color: i % 2 ? '#f4f0e4' : '#5a3a20' });   // ivory and umber feathers
      return true;
    },
    keeperMod: function (match, gk, s) {
      var off = (gk.y - goalMid()) * s.far;
      return off > 5 ? 0.18 : -0.18;                     // tracked the wing / camped centrally or on the near post
    }
  };

  // 2. The Liberty torch: a steep lob that clears presses and walls, flares at the top ("BEACON!"), hangs, then drops
  //    into the far corner under the bar; defenders under the landing flare are dazzled (~0.2 s). Punishes a keeper off
  //    his line; a backpedalling tip pops into the six-yard box. A fast full-back near the line can head it clear.
  SKL.SPECIALS.TORCH = {
    name: 'LIBERTY TORCH LOB', speed: 6.4, power: 6, cost: 22, color: '#60d0a8', trail: 'torch', blockText: ' HEADS IT OFF THE LINE!',
    aim: function (s) { var far = s.y0 < goalMid() ? 1 : -1; s.targetY = goalMid() + far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.36; },
    path: function (p, t, side, s) {
      var g = kKeeper(s, 0);
      var z = g < 0.42 ? 4 + 46 * Math.sin(g / 0.42 * Math.PI / 2) : g < 0.62 ? 50 : 50 - 38 * snap01((g - 0.62) / 0.33);
      return { z: Math.max(8, z) };
    },
    speedMul: function (s) { var g = kKeeper(s, 0); return g > 0.4 && g < 0.64 ? 0.68 : 1; },
    fly: function (ball, s, match) {
      var g = kKeeper(s, 0);
      if (!s.beacon && g >= 0.42) { s.beacon = true; textAt(match, ball, 'BEACON!', '#ffe070');
        match.particles.push({ blast: true, float: true, x: ball.x, y: ball.y, z: ball.z, r0: 3, r1: 16, life: 14, color: '#80f0c0' }); }
      if (s.flared || g < 0.9) return;
      s.flared = true;
      if (match.state !== 'play') return;
      match.otherTeam(s.by.team).onField.forEach(function (p) {
        if (p.isGK || p.isDown() || p.state === 'hurt') return;
        if (U.dist(p.x, p.y, ball.x, ball.y) > 14) return;
        p.hurt(match, 6, 0); p.flashT = 4; s.glared = (s.glared || 0) + 1; match.textPop(p, 'GLARE!', '#ffe070');
      });
    },
    hitDefender: function (match, p, ball, s) {
      if (kKeeper(s, 0) < 0.62) { match.textPop(p, 'OVER!', '#a0f0d0'); return true; }
      if (p.st.speed >= 14 && Math.abs(p.x - goalLine(s)) < 40 && U.chance(0.5)) return 'block';
      match.textPop(p, 'DAZZLED!', '#ffe070'); return true;
    },
    keeperMod: function (match, gk, s) { return Math.abs(gk.x - goalLine(s)) > 14 ? -0.15 : 0.05; },
    onStop: function (match, gk, ball, D) {
      ball.kick(gk, -D.goalDir * U.rand(0.5, 0.9), U.rand(-0.6, 0.6), 2.8);
      if (D.s) D.s.tipped = true;
    }
  };

  // 3. The star quilt: a spinning sawtooth quilt medallion at waist-to-chest height with a slight drift. Late edge
  //    contacts shear off a couple of fabric tiles (a clack) and it keeps going; only a defender planted in the core lane
  //    stops it. Gloves and woodwork send it off on crisp geometric angles. A patient keeper holding the centre reads it.
  SKL.SPECIALS.QUILT = {
    name: 'STAR QUILT DISC', speed: 7.4, power: 6, cost: 22, color: '#c83040', trail: 'quilt', reach: 12,
    aim: function (s) { s.drift = U.pick([-1, 1]); },
    path: function (p, t, side, s) { return { dy: Math.sin(p * Math.PI) * 6 * s.drift, z: 12 }; },
    hitDefender: function (match, p, ball, s) {
      var core = Math.abs(p.y - ball.y) < 2.5 && p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.5;
      if (core && U.chance(0.6)) return 'block';
      s.frayed = (s.frayed || 0) + 1;
      p.hurt(match, 4, s.dir * 0.2); p.flashT = 3; match.hitStop(2);
      match.textPop(p, 'CLACK!', '#f0d8a0');
      for (var i = 0; i < 6; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-1.2, 1.2), vy: U.rand(-0.8, 0.8), vz: U.rand(0.4, 1.6),
        life: 14, size: 1.5, color: ['#c83040', '#1c2c6c', '#f4ecd4', '#d89a30'][i % 4] });   // fabric diamonds
      return true;
    },
    keeperMod: function (match, gk) {
      if (gk.dive > 0 || gk.state === 'dive') return -0.1;
      return Math.abs(gk.y - match.ball.y) < 5 ? 0.15 : 0;
    },
    onStop: function (match, gk, ball, D) {
      ball.kick(gk, -D.goalDir * 1.9, U.pick([-1, 1]) * 1.9, 1.0);
      if (D.s) D.s.geoBounce = true;
      textAt(match, ball, 'RICOCHET!', '#f0d8a0');
    }
  };

  // 4. The Raptor: a flat, dead-straight supersonic drive with almost no wind-up that hits full speed halfway across.
  //    A shock cone just ahead of the nose staggers opponents in its lane (~0.25 s) without touching them. Tests the
  //    keeper's reactions; a solid parry blasts out toward the wing. A centre-back planted in the lane early stops it.
  SKL.SPECIALS.RAPTOR = {
    name: 'RAPTOR STEALTH STRIKE', speed: 7.4, power: 7, cost: 22, color: '#c0c8d0', trail: 'raptor', reach: 4, blockText: ' HOLDS THE LANE!',
    aim: function (s) { s.targetY = goalMid() + U.pick([-1, 1]) * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.38; },
    path: function () { return { z: 6 }; },
    speedMul: function (s) { var p = prog(s); return p < 0.5 ? 0.9 + p * 0.7 : 1.25; },
    fly: function (ball, s, match) {
      if (!s.supersonic && prog(s) >= 0.5) { s.supersonic = true; textAt(match, ball, 'MACH 1!', '#ffffff'); match.sfx('kick'); }
      if (match.state !== 'play') return;
      s.boomIds = s.boomIds || {};
      match.otherTeam(s.by.team).onField.forEach(function (p, i) {   // the shock cone ahead of the nose
        if (p.isGK || s.boomIds[i] || p.state !== 'normal') return;
        var ahead = (p.x - ball.x) * s.dir;
        if (ahead < 3 || ahead > 16 || Math.abs(p.y - ball.y) > 2 + ahead * 0.3) return;
        s.boomIds[i] = true; s.boomed = (s.boomed || 0) + 1;
        p.hurt(match, 7, s.dir * 0.3); p.flashT = 3; match.textPop(p, 'BOOM!', '#ffffff');
      });
    },
    hitDefender: function (match, p, ball, s) {
      var planted = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.5 && Math.abs(p.y - ball.y) < 3;
      if (planted && U.chance(0.6)) return 'block';
      p.hurt(match, 7, s.dir * 0.3); p.flashT = 3; match.textPop(p, 'STAGGER!', '#ffffff'); return true;
    },
    keeperMod: function (match, gk) { return U.clamp((gk.st.speed - 13) * 0.03, -0.15, 0.1); },   // quick feet react in time
    onStop: function (match, gk, ball, D) {
      ball.kick(gk, -D.goalDir * 1.2, (ball.y < goalMid() ? -1 : 1) * 2.6, 0.8);   // blasted off the gloves toward the wing
      if (D.s) D.s.blasted = true;
    }
  };


  // ---------------------------------------------------------------- Mexico's signature shots (Vega, Alvarado, Mora, Quiñones)
  // Mosaic morphs (drawings in specialfx.js).

  // 1. The golden eagle: a fast diagonal from the flank, launched at mid height, that clears low lunges and plunges
  //    inside the far post. Slides go under it; wingtip grazes are a light gust flinch (~0.15 s). Beats keepers camped
  //    centrally or on the near post; one who tracks the wing early, or a fast full-back on the far post, gets it.
  SKL.SPECIALS.GOLDEAGLE = {
    name: 'GOLDEN EAGLE DIVE', speed: 8.2, power: 6, cost: 22, color: '#e0a030', trail: 'goldeagle', blockText: ' COVERS THE FAR POST!',
    aim: function (s) {
      s.far = s.y0 < goalMid() ? 1 : -1;
      s.targetY = goalMid() + s.far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.38;
    },
    path: function (p, t, side, s) {
      var z = p < 0.45 ? 10 + 14 * snap01(p / 0.45) : p < 0.62 ? 24 : 24 - 18 * snap01((p - 0.62) / 0.38);
      return { z: z };
    },
    fly: function (ball, s, match) {
      if (s.stooped || prog(s) < 0.62) return;
      s.stooped = true; textAt(match, ball, 'STOOP!', '#ffd060');
    },
    hitDefender: function (match, p, ball, s) {
      if (p.state === 'slide') { match.textPop(p, 'OVER IT!', '#ffd060'); return true; }
      if (s.stooped && p.st.speed >= 14 && Math.abs(p.y - s.targetY) < 10 && boxDist(s, p.x) < 18 && U.chance(0.5)) return 'block';
      p.hurt(match, 5, 0); p.flashT = 3; s.dusted = (s.dusted || 0) + 1;     // gust flinch
      match.textPop(p, 'GUST!', '#ffd060');
      for (var i = 0; i < 4; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-0.8, 0.8), vy: U.rand(-0.6, 0.6), vz: U.rand(0, 0.8),
        life: 12, float: true, fade: true, size: 1.5, color: i % 2 ? '#e8c890' : '#5a3418' });   // desert dust and feathers
      return true;
    },
    keeperMod: function (match, gk, s) {
      var off = (gk.y - goalMid()) * s.far;
      return off > 5 ? 0.18 : -0.18;
    }
  };

  // 2. The Talavera sun: a spinning glazed star medallion at waist-to-chest height with a slight drift. Late edge
  //    contacts shear off outer tiles (a clack) and it keeps going; only a defender planted in the core lane stops it.
  //    Gloves and woodwork send it off on crisp geometric angles. A patient keeper holding the centre reads it.
  SKL.SPECIALS.TALAVERA = {
    name: 'TALAVERA SUN DISC', speed: 7.4, power: 6, cost: 22, color: '#2c5cd0', trail: 'talavera', reach: 12,
    aim: function (s) { s.drift = U.pick([-1, 1]); },
    path: function (p, t, side, s) { return { dy: Math.sin(p * Math.PI) * 6 * s.drift, z: 12 }; },
    hitDefender: function (match, p, ball, s) {
      var core = Math.abs(p.y - ball.y) < 2.5 && p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.5;
      if (core && U.chance(0.6)) return 'block';
      s.glazed = (s.glazed || 0) + 1;
      p.hurt(match, 4, s.dir * 0.2); p.flashT = 3; match.hitStop(2);
      match.textPop(p, 'CLACK!', '#ffd040');
      for (var i = 0; i < 6; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-1.2, 1.2), vy: U.rand(-0.8, 0.8), vz: U.rand(0.4, 1.6),
        life: 14, size: 1.5, color: ['#2c5cd0', '#f4b820', '#c8603a', '#f6f2e8'][i % 4] });   // glaze chips
      return true;
    },
    keeperMod: function (match, gk) {
      if (gk.dive > 0 || gk.state === 'dive') return -0.1;
      return Math.abs(gk.y - match.ball.y) < 5 ? 0.15 : 0;
    },
    onStop: function (match, gk, ball, D) {
      ball.kick(gk, -D.goalDir * 1.9, U.pick([-1, 1]) * 1.9, 1.0);
      if (D.s) D.s.geoBounce = true;
      textAt(match, ball, 'RICOCHET!', '#ffd040');
    }
  };

  // 3. The sombrero: a steep lob that clears presses and walls, spins at the top ("OLE!"), hangs, then drops into the far
  //    corner under the bar; defenders under the landing rim flinch (~0.2 s). Punishes a keeper off his line; tips pop
  //    back into the six-yard box. A fast full-back near the line can head it clear.
  SKL.SPECIALS.SOMBRERO = {
    name: 'SOMBRERO LOB', speed: 6.4, power: 6, cost: 22, color: '#e03030', trail: 'sombrero', blockText: ' HEADS IT OFF THE LINE!',
    aim: function (s) { var far = s.y0 < goalMid() ? 1 : -1; s.targetY = goalMid() + far * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.36; },
    path: function (p, t, side, s) {
      var g = kKeeper(s, 0);
      var z = g < 0.42 ? 4 + 46 * Math.sin(g / 0.42 * Math.PI / 2) : g < 0.62 ? 50 : 50 - 38 * snap01((g - 0.62) / 0.33);
      return { z: Math.max(8, z) };
    },
    speedMul: function (s) { var g = kKeeper(s, 0); return g > 0.4 && g < 0.64 ? 0.68 : 1; },
    fly: function (ball, s, match) {
      var g = kKeeper(s, 0);
      if (!s.ole && g >= 0.42) { s.ole = true; textAt(match, ball, 'OLE!', '#ffd040');
        match.particles.push({ blast: true, float: true, x: ball.x, y: ball.y, z: ball.z, r0: 3, r1: 16, life: 14, color: '#ffc040' }); }
      if (s.rimmed || g < 0.9) return;
      s.rimmed = true;
      if (match.state !== 'play') return;
      match.otherTeam(s.by.team).onField.forEach(function (p) {
        if (p.isGK || p.isDown() || p.state === 'hurt') return;
        if (U.dist(p.x, p.y, ball.x, ball.y) > 14) return;
        p.hurt(match, 6, 0); p.flashT = 4; s.brimmed = (s.brimmed || 0) + 1; match.textPop(p, 'FLINCH!', '#ffd040');
      });
    },
    hitDefender: function (match, p, ball, s) {
      if (kKeeper(s, 0) < 0.62) { match.textPop(p, 'OVER!', '#ffe090'); return true; }
      if (p.st.speed >= 14 && Math.abs(p.x - goalLine(s)) < 40 && U.chance(0.5)) return 'block';
      match.textPop(p, 'FLINCH!', '#ffe090'); return true;
    },
    keeperMod: function (match, gk, s) { return Math.abs(gk.x - goalLine(s)) > 14 ? -0.15 : 0.05; },
    onStop: function (match, gk, ball, D) {
      ball.kick(gk, -D.goalDir * U.rand(0.5, 0.9), U.rand(-0.6, 0.6), 2.8);
      if (D.s) D.s.tipped = true;
    }
  };

  // 4. The macuahuitl: a heavy angled slash-drive across the box with a slight late inward snap and a slower start.
  //    Standing tackles take an obsidian chop-stun (~0.3 s) and it keeps going; a strong defender planted in the lane
  //    absorbs it. A tired keeper is knocked off balance and pops a lively rebound into the six-yard box; a braced keeper
  //    holding the centre absorbs it.
  SKL.SPECIALS.MACUAHUITL = {
    name: 'MACUAHUITL CLEAVE', speed: 7.6, power: 9, cost: 24, color: '#30c080', trail: 'macuahuitl', heavy: true, reach: 6, blockText: ' ABSORBS THE CLEAVE!',
    aim: function (s) {
      s.hook = s.y0 < goalMid() ? -1 : 1;
      s.targetY = goalMid() - s.hook * (SKL.GOAL_BOTTOM - SKL.GOAL_TOP) * 0.3;
    },
    path: function (p, t, side, s) {
      var k = kKeeper(s, 24);
      var off = k < 0.7 ? 8 * Math.sin(k / 0.7 * Math.PI / 2) : 8 * (1 - snap01((k - 0.7) / 0.25));
      return { dy: s.hook * off, z: 6 };
    },
    speedMul: function (s) { return Math.min(1, 0.7 + s.t * 0.03); },
    fly: function (ball, s, match) {
      if (s.cleaved || kKeeper(s, 24) < 0.7) return;
      s.cleaved = true; textAt(match, ball, 'CLEAVE!', '#60f0a0');
    },
    hitDefender: function (match, p, ball, s) {
      var planted = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.5 && Math.abs(p.y - ball.y) < 3;
      if (planted && p.st.strength >= 13 && U.chance(0.55)) return 'block';
      p.takeDamage(s.def.power); p.hurt(match, 9, s.dir * 0.3); p.flashT = 4; s.chopped = (s.chopped || 0) + 1;
      match.textPop(p, 'CHOP!', '#60f0a0'); match.shake(2);
      for (var i = 0; i < 6; i++) match.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: U.rand(-1.2, 1.2), vy: U.rand(-0.8, 0.8), vz: U.rand(0.4, 1.6),
        life: 14, size: 1.5, color: i % 2 ? '#101014' : '#40d090' });   // obsidian and jade shards
      return true;
    },
    keeperMod: function (match, gk) { return Math.abs(gk.y - goalMid()) < 4 && gk.stamina >= gk.maxStamina * 0.5 ? 0.15 : -0.05; },
    onStop: function (match, gk, ball, D) {
      if (gk.stamina < gk.maxStamina * 0.5 || U.chance(0.4)) {
        ball.kick(gk, -D.goalDir * U.rand(1.2, 1.7), U.rand(-1, 1), 1.6);   // a lively rebound into the six-yard box
        if (D.s) D.s.lively = true;
        textAt(match, ball, 'REBOUND!', '#60f0a0');
      }
    }
  };


  // ---------------------------------------------------------------- Turkey: Kökçü's SIPAHI CHARGE
  // An armoured Ottoman cavalryman in İznik mosaic tiles (drawing in specialfx.js). A mid-speed cavalry ram: a short
  // hoof-beat wind-up (the telegraph), then a straight, ground-hugging gallop down the spine of the box that gains
  // weight once it crosses the arc. No curve at all. Standing tackles are bowled aside (~0.35 s); defenders right beside
  // the lane get a short tremor flinch (~0.15 s). An agile defender who sidesteps early escapes; a strong centre-back
  // planted dead-centre near goal can absorb it, and a braced keeper backed by one does better. A stop by a tired keeper
  // slides him back half a step and spills a fast, heavy rebound into the six-yard box.
  var SIP_WIND = 10, SIP_ARC = 76;
  SKL.SPECIALS.SIPAHI = {
    name: 'SIPAHI CHARGE', speed: 7.2, power: 10, cost: 24, color: '#d02838', trail: 'sipahi', heavy: true, reach: 7,
    blockText: ' HOLDS OFF THE CHARGE!',
    aim: function (s) { s.targetY = goalMid() + U.rand(-3, 3); s.trem = {}; },          // the central spine, no curve
    path: function () { return { z: 4 }; },
    speedMul: function (s) {
      if (s.t < SIP_WIND) return 0.45;                                                  // hooves pawing at the turf
      return Math.min(s.armed ? 1.1 : 1, 0.6 + (s.t - SIP_WIND) * 0.05);
    },
    fly: function (ball, s, match) {
      if (s.t < SIP_WIND && s.t % 3 === 0 && !match.silent) { match.sfx('bounce'); match.shake(1); }   // the hoof-beat cue
      if (s.t === 1) textAt(match, ball, 'HOOVES!', '#ffb0a0');
      if (!s.armed && boxDist(s, ball.x) < SIP_ARC) { s.armed = true; s.charged = 1; textAt(match, ball, 'CHARGE!', '#ff5060'); match.shake(2); }
      if (s.t < SIP_WIND || match.state !== 'play') return;
      match.otherTeam(s.by.team).onField.forEach(function (p) {                         // tremor beside the lane
        if (p.isGK || p.isDown() || p.state === 'hurt' || s.trem[p.id]) return;
        var dy = p.y - ball.y;
        if (Math.abs(p.x - ball.x) > 6 || Math.abs(dy) < 3.5 || Math.abs(dy) > 11) return;
        s.trem[p.id] = true; s.trembled = (s.trembled || 0) + 1;
        p.hurt(match, 5, 0); p.vy = U.sign(dy) * 1.2; p.flashT = 2;
        match.textPop(p, 'TREMOR!', '#ffc070');
      });
    },
    hitDefender: function (match, p, ball, s) {
      if (p.st.speed >= 13 && Math.abs(p.vy) > 0.4 && Math.abs(p.y - ball.y) > 2.5) { match.textPop(p, 'SIDESTEP!', '#c0f0ff'); return true; }
      var planted = p.state === 'normal' && Math.abs(p.vx) + Math.abs(p.vy) < 0.5 && Math.abs(p.y - ball.y) < 2.5;
      if (planted && p.data.pos === 'DF' && p.st.strength >= 13 && boxDist(s, ball.x) < 34 && U.chance(s.armed ? 0.4 : 0.55)) return 'block';
      var side = p.y === ball.y ? U.pick([-1, 1]) : U.sign(p.y - ball.y);
      p.takeDamage(s.def.power); p.hurt(match, 11, s.dir * 0.4); p.vy = side * 2.8; p.flashT = 4;
      s.cavalry = (s.cavalry || 0) + 1;
      match.textPop(p, 'BOWLED!', '#ff8080'); match.shake(3);
      var cols = ['#1aa8a0', '#b8742c', '#a8182c', '#e8c040'];                         // turquoise, bronze, crimson, gold tiles
      for (var i = 0; i < 8; i++) match.particles.push({ x: p.x, y: p.y, z: 4, vx: U.rand(-1, 1), vy: side * U.rand(0.2, 1.1), vz: U.rand(0.4, 1.6),
        life: 16, size: 1.6, color: cols[i % 4] });
      return true;
    },
    keeperMod: function (match, gk) {
      var braced = Math.abs(gk.y - goalMid()) < 4 && gk.stamina >= gk.maxStamina * 0.5;
      var cb = gk.team.onField.some(function (q) {                                     // a centre-back holding dead-centre in front of him
        return q !== gk && q.data.pos === 'DF' && !q.isDown() && Math.abs(q.x - gk.x) < 30 && Math.abs(q.y - goalMid()) < 5;
      });
      return (braced ? 0.08 : -0.08) + (braced && cb ? 0.1 : 0);
    },
    onStop: function (match, gk, ball, D) {
      var tired = gk.stamina < gk.maxStamina * 0.5;
      if (tired) gk.x += D.goalDir * 3;                                                 // carried back half a step toward his line
      if (tired || U.chance(0.35)) {
        ball.kick(gk, -D.goalDir * U.rand(1.5, 2), U.rand(-0.8, 0.8), 1.2);             // a heavy, fast rebound into the six-yard box
        if (D.s) D.s.sipSpill = 1;
        match.notice('HEAVY SPILL!', '#ff8080', 60);
      }
    }
  };

})();

for (var _id in SKL.SPECIALS) { SKL.SPECIALS[_id].id = _id; SKL.SPECIALS[_id].cost = SKL.SUPER_COST; }   // every super shot costs the same
