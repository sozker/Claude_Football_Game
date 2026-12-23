// AI for teammates, the CPU team and goalkeepers.
// Tuning knobs live in SKL.AI.TUNE (Normal) and SKL.AI.PRESETS (Easy / Normal / Hard).
// CPU-controlled teams use the chosen difficulty; the human's teammates always play at Normal.
(function () {
  var U = SKL.util;

  var TUNE = {
    reactMin: 34, reactMax: 80,      // ticks between tackle/punch attempts
    shootRange: 100,                 // always shoot inside this distance (x)
    longShotRange: 160,
    specialChance: 0.15,             // per decision, scaled by selfishness
    specialCooldown: 300,            // sim ticks between one player's specials
    passToCaptainBias: 1.4,          // human team AI loves feeding the captain
    keeperHold: 50,                  // ticks the keeper holds before distributing
    keeperBonus: 0                   // added to the keeper's save chance
  };
  function preset(over) { var o = {}; for (var k in TUNE) o[k] = TUNE[k]; for (var j in over) o[j] = over[j]; return o; }
  var PRESETS = {
    EASY: preset({ reactMin: 52, reactMax: 115, shootRange: 80, longShotRange: 120, specialChance: 0, specialCooldown: 1e9, keeperBonus: -0.08 }),
    NORMAL: TUNE,
    HARD: preset({ reactMin: 22, reactMax: 58, shootRange: 110, longShotRange: 175, specialChance: 0.22, specialCooldown: 220, keeperBonus: 0.04 })
  };
  var EASY_MATES = preset({ specialChance: 0, specialCooldown: 1e9 });
  function tuneFor(match, team) {
    if (team.human) return match && match.difficulty === 'EASY' ? EASY_MATES : TUNE;   // Easy: nobody uses specials
    return PRESETS[(match && match.difficulty) || 'NORMAL'] || TUNE;
  }

  function steer(p, tx, ty, run, tol, match) {
    var dx = tx - p.x, dy = ty - p.y, d = Math.sqrt(dx * dx + dy * dy);
    tol = tol || 4;
    if (d < tol) {
      p.input.mx = 0; p.input.my = 0; p.input.run = false;
      if (match) p.facing = match.ball.x >= p.x ? 1 : -1;
    } else {
      p.input.mx = dx / d; p.input.my = dy / d;
      if (Math.abs(p.input.mx) < 0.2 && match) { p.facing = match.ball.x >= p.x ? 1 : -1; }
      p.input.run = !!run && p.staminaPct() > 0.18;
    }
    return d;
  }

  function idle(p) { p.input.mx = 0; p.input.my = 0; p.input.run = false; }

  function nearestOpponent(match, p, filterFn) {
    var best = null, bd = 1e9;
    match.otherTeam(p.team).onField.forEach(function (q) {
      if (q.isDown()) return;
      if (filterFn && !filterFn(q)) return;
      var d = U.dist(p.x, p.y, q.x, q.y);
      if (d < bd) { bd = d; best = q; }
    });
    return { p: best, d: bd };
  }

  // ------------------------------------------------------------- team level
  // true when none of the team's forwards on the pitch can still hit a super shot (used up or too tired)
  function fwSupersSpent(match, team) {
    var fws = team.onField.filter(function (q) { return !q.isGK && team.role(q) === 'FW'; });
    if (!fws.length) return true;
    return fws.every(function (q) { var d = q.superDef(match); return !d || q.stamina < d.cost + 2; });
  }
  function updateTeam(match, team) {
    team.tickOrders(match);
    if (!team.human) { cpuCaptainOrders(match, team); cpuFormation(match, team); }
    var chasers = pickChasers(match, team);
    var markTargets = {};
    team.onField.forEach(function (p) {
      var cmd = p.ai.cmd;
      if (cmd && (--cmd.t <= 0 || ((cmd.kind === 'pass' || cmd.kind === 'cross' || cmd.kind === 'shoot') && match.ball.owner !== p))) p.ai.cmd = null;
      if (!team.isAIControlled(p)) return;
      if (p.slot === 0) keeper(match, p, team);
      else fieldPlayer(match, p, team, chasers.indexOf(p) >= 0, markTargets);
    });
  }

  function pickChasers(match, team) {
    var ball = match.ball, owner = ball.owner;
    if (match.restartRun) return [];
    if (owner && owner.team === team) return [];
    if (owner && owner.isGK && match.inBox(owner.team, owner.x, owner.y)) return [];  // leave the keeper alone
    if (!owner && ball.passTo && ball.passTo.team === team) {
      return team.isAIControlled(ball.passTo) ? [ball.passTo] : [];
    }
    var target;
    if (owner) target = { x: owner.x, y: owner.y };
    else if (ball.z > 12) { target = ball.predict(Math.min(60, ball.timeToHeight(10))); }
    else target = ball.predict(10);
    var cands = team.onField.filter(function (p) {
      return p.slot > 0 && team.isAIControlled(p) && !p.isDown();
    });
    cands.sort(function (a, b) {
      return U.dist(a.x, a.y, target.x, target.y) - U.dist(b.x, b.y, target.x, target.y);
    });
    var n = 1;
    if (team.order === 'PRESS') n = 2;
    if (owner && team.xToFx(owner.x) < 0.45) n = 2;          // danger in our half
    return cands.slice(0, n);
  }

  // CPU team "captain" gives orders based on the score and time.
  function cpuCaptainOrders(match, team) {
    if (match.state !== 'play') return;
    team.cpuOrderT = (team.cpuOrderT || 200) - 1;
    if (team.cpuOrderT > 0) return;
    team.cpuOrderT = U.randInt(420, 720);
    var diff = team.score - match.otherTeam(team).score;
    var late = match.half === 2 && match.clock < 70;
    var o;
    if (late && diff < 0) o = 'ATTACK';
    else if (late && diff > 0) o = 'DEFEND';
    else {
      var r = Math.random();
      o = r < 0.55 ? 'NORMAL' : r < 0.75 ? 'PRESS' : r < 0.88 ? 'ATTACK' : 'DEFEND';
    }
    if (o !== team.order) team.setOrder(o, match);
  }

  // ------------------------------------------------------------ CPU formation
  // Before kickoff: a much stronger opponent -> 2-2-1 (an extra midfielder to hold the middle);
  // a clearly weaker one -> 1-2-2 now and then; otherwise the usual 2-1-2.
  function cpuStartFormation(match, team) {
    var mine = SKL.groupRating(team.onField.map(function (p) { return p.data; })).ovr;
    var theirs = SKL.groupRating(match.otherTeam(team).onField.map(function (p) { return p.data; })).ovr;
    var gap = theirs - mine, f = team.data.defaultFormation || '2-1-2';
    if (gap >= 4 || (gap >= 2 && U.chance(0.5))) f = '2-2-1';
    else if (gap <= -5 && U.chance(0.5)) f = '1-2-2';
    team.startFormation = f;
    team.formation = f;
    team.formT = 0;
  }
  // During the match: chasing a goal late on -> 1-2-2 (two strikers, one defender); protecting a lead
  // late on -> 2-2-1; back to the starting shape when level again.
  function cpuFormation(match, team) {
    if (match.state !== 'play' && match.state !== 'restart') return;
    if ((team.formT = (team.formT || 0) - 1) > 0) return;
    team.formT = 150;                                        // think about it every ~5 seconds
    var diff = team.score - match.otherTeam(team).score, half2 = match.half === 2;
    var left = match.clock / match.halfSeconds;              // share of this half still to play
    var start = team.startFormation || '2-1-2', want = start;
    if (diff <= -2) want = '1-2-2';                                         // well behind: all in
    else if (diff === -1 && half2) want = left < 0.6 ? '1-2-2' : (start === '2-2-1' ? '2-1-2' : start);
    else if (diff > 0 && half2 && left < 0.45) want = '2-2-1';              // hold on to the lead
    if (want !== team.formation) {
      team.formation = want;
      team.formT = 600;                                      // settle into it before changing again
      match.formationChanges = (match.formationChanges || 0) + 1;
      if (!match.silent || match.logForm) (match.formLog = match.formLog || []).push(team.data.id + ' ' + want + ' @' + match.half + ':' + Math.round(match.clock));
      match.notice(team.data.shortName + ' SWITCH TO ' + want, '#c0e0ff', 90);
    }
  }

  // ------------------------------------------------------------ field player
  function fieldPlayer(match, p, team, isChaser, markTargets) {
    var ball = match.ball;
    if (ball.owner === p) return carrier(match, p, team);
    if (match.state !== 'play' && match.state !== 'restart') { idle(p); return; }
    var ai = p.ai;
    if (ai.actCool > 0) ai.actCool--;

    // airborne: try to meet the ball with a header / volley
    if (p.state === 'jump') {
      if (!ball.owner && U.dist(p.x, p.y, ball.x, ball.y) < 16) {
        var nearGoal = Math.abs(team.oppGoalX() - p.x) < 140;
        if (nearGoal) p.strikeLooseBall(match);
      }
      return;
    }
    if (!p.free()) return;

    var owner = ball.owner;
    var restart = match.state === 'restart';

    // captain's direct order: go and hit the ball carrier
    if (ai.cmd && (ai.cmd.kind === 'slide' || ai.cmd.kind === 'charge')) {
      if (!owner || owner.team === team || restart || (owner.isGK && match.inBox(owner.team, owner.x, owner.y))) ai.cmd = null;
      else {
        var lt = 5, dto = steer(p, owner.x + owner.vx * lt, owner.y + owner.vy * lt, true, 2, match);
        if (dto < (ai.cmd.kind === 'slide' ? 26 : 15) && !owner.airborne()) {
          var ddx = owner.x - p.x, ddy = owner.y - p.y;
          if (ai.cmd.kind === 'slide') p.slideTackle(match, ddx, ddy); else p.attack(match, ddx, ddy);
          ai.cmd = null; ai.actCool = 30;
        }
        return;
      }
    }

    if (isChaser && !restart) {
      if (owner && owner.team !== team) {
        var lead = 6;
        var tx = owner.x + owner.vx * lead, ty = owner.y + owner.vy * lead;
        var d = steer(p, tx, ty, true, 2, match);
        tryAttack(match, p, owner, d);
      } else if (!owner) {
        var t = ball.z > 12 ? Math.min(60, ball.timeToHeight(10)) : 8;
        var pr = ball.predict(t);
        var dd = steer(p, pr.x, pr.y, U.dist(p.x, p.y, pr.x, pr.y) > 24, 2, match);
        // high ball arriving: jump for it
        var bd = U.dist(p.x, p.y, ball.x, ball.y);
        if (ball.z > 16 && ball.z < 40 && ball.vz < 0 && bd < 20 && U.chance(0.25)) p.jump(match);
        // first-time shot when the ball rolls to us near goal
        if (bd < 12 && ball.z < 12 && Math.abs(team.oppGoalX() - p.x) < 110 && U.chance(0.3)) p.strikeLooseBall(match);
      } else {
        idle(p);
      }
      return;
    }

    // PRESS order: mark the nearest free opponent and rough them up
    if (team.order === 'PRESS' && ai.obeys && !restart && team.role(p) !== 'DF') {
      var opp = nearestOpponent(match, p, function (q) { return !q.isGK && !markTargets[q.id]; });
      if (opp.p) {
        markTargets[opp.p.id] = true;
        var gx = opp.p.x - team.attackDir * 8;
        var dm = steer(p, gx, opp.p.y, opp.d > 40, 3, match);
        if (opp.p === owner) tryAttack(match, p, owner, U.dist(p.x, p.y, owner.x, owner.y));
        else if (dm < 14 && U.chance(0.004 * p.tr.aggro)) tryAttack(match, p, opp.p, dm);
        return;
      }
    }

    // default: hold formation position
    var home = team.homePos(p, match);
    // defenders stay goal-side of a dangerous carrier
    if (owner && owner.team !== team && team.role(p) === 'DF' && team.xToFx(owner.x) < 0.45) {
      home.x = owner.x - team.attackDir * 26;
      home.y = U.lerp(home.y, owner.y, 0.5);
    }
    var dh = U.dist(p.x, p.y, home.x, home.y);
    steer(p, home.x, home.y, dh > 60, 6, match);

    // opportunistic: an opponent carrier walks right past us
    if (owner && owner.team !== team && !restart) {
      var dOwn = U.dist(p.x, p.y, owner.x, owner.y);
      if (dOwn < 18 && U.chance(0.01 + p.tr.aggro * 0.002)) tryAttack(match, p, owner, dOwn);
    }
  }

  function tryAttack(match, p, target, d) {
    var ai = p.ai;
    if (ai.actCool > 0 || d > 24 || target.airborne() || target.invuln > 0) return;
    if (target.isGK && match.ball.owner === target) return;
    var punchP = 0.2 + p.tr.aggro * 0.035;
    var dx = target.x - p.x, dy = target.y - p.y;
    if (d < 15 && U.chance(punchP)) p.attack(match, dx, dy);
    else if (U.chance(0.55)) p.slideTackle(match, dx, dy);
    var T = tuneFor(match, p.team);
    ai.actCool = U.randInt(T.reactMin, T.reactMax) - p.tr.aggro;
  }

  // ------------------------------------------------------------- ball carrier
  // In shooting range of the goal with no team-mate nearer to it.
  function lastManInRange(match, p, team) {
    if (p.isGK || match.state !== 'play') return false;
    var gx = team.oppGoalX(), gy = SKL.FIELD_H / 2, dGoal = U.dist(p.x, p.y, gx, gy);
    if (Math.abs(gx - p.x) > tuneFor(match, team).longShotRange || Math.abs(p.y - gy) > 70) return false;
    return team.onField.every(function (q) { return q === p || q.isGK || q.isDown() || U.dist(q.x, q.y, gx, gy) >= dGoal; });
  }

  // In the opponents' half with no team-mate ahead of him: he must never pass (back) - he goes at goal alone.
  function aloneAhead(match, p, team) {
    if (p.isGK || match.state !== 'play' || team.xToFx(p.x) < 0.5) return false;
    var dir = team.attackDir;
    return team.onField.every(function (q) { return q === p || q.isGK || q.isDown() || (q.x - p.x) * dir <= 8; });
  }
  // Outfield opponents standing in his path to goal.
  function defendersAhead(match, p, team) {
    var dir = team.attackDir;
    return match.otherTeam(team).onField.filter(function (q) {
      var ax = (q.x - p.x) * dir;
      return !q.isGK && !q.isDown() && ax > -4 && ax < 110 && Math.abs(q.y - p.y) < 36;
    }).sort(function (a, b) { return Math.abs(a.x - p.x) - Math.abs(b.x - p.x); });
  }

  // Alone in the opponents' half: run on until a good shooting spot; with defenders in the way, hop over them
  // (a running jump keeps the ball) or try a long-range super shot. Never passes.
  function goAlone(match, p, team, TUNE) {
    var ai = p.ai, dir = team.attackDir, gx = team.oppGoalX(), gy = SKL.FIELD_H / 2;
    var dx = Math.abs(gx - p.x), dy = Math.abs(p.y - gy);
    var sdef = p.superDef(match);
    var canSuper = !!sdef && TUNE.specialChance > 0 && p.stamina > sdef.cost + 2;
    var marker = nearestOpponent(match, p, function (q) { return !q.isGK; });
    var gk = match.otherTeam(team).gk();
    var lane = defendersAhead(match, p, team);
    // midfielders go for the super shot more readily, above all once their forwards have none left
    var mfS = team.role(p) === 'MF' ? (fwSupersSpent(match, team) ? 2 : 1) : 0;
    match.aloneStats = match.aloneStats || { runs: 0, shots: 0, supers: 0, longSupers: 0, hops: 0 };
    if (ai.aloneRun !== match.tick - 1) { match.aloneStats.runs++; ai.aloneChoice = null; }
    ai.aloneRun = match.tick;
    var spot = dx < TUNE.shootRange && dy < 48;                 // a good shooting position
    var keeperClose = gk && !gk.isDown() && U.dist(p.x, p.y, gk.x, gk.y) < 36;
    if (spot || keeperClose) {
      if (canSuper && marker.d > [32, 24, 16][mfS] && dx > 40 && p.jump(match)) {
        ai.plan = 'special'; ai.lastSpecial = match.tick; match.aloneStats.supers++; return;
      }
      match.aloneStats.shots++;
      p.shoot(match, 0); return;
    }
    var ty = U.lerp(p.y, gy, 0.12);
    if (lane.length) {
      var d0 = lane[0], ax = (d0.x - p.x) * dir;
      // decide once per run: shoot over them with a super shot from distance, or take them on with a hop
      if (!ai.aloneChoice) ai.aloneChoice = canSuper && U.chance([0.5, 0.75, 0.9][mfS]) ? 'super' : 'hop';
      if (ai.aloneChoice === 'super' && !canSuper) ai.aloneChoice = 'hop';
      if (ai.aloneChoice === 'super' && dx < TUNE.longShotRange && dy < 70 && p.jump(match)) {
        ai.plan = 'special'; ai.lastSpecial = match.tick; match.aloneStats.longSupers++; return;
      }
      if (ax > 6 && ax < 30 && Math.abs(d0.y - p.y) < 16 && p.running && p.jump(match)) {
        ai.plan = 'hop'; match.aloneStats.hops++; return;
      }
      if (ax > 30) ty = p.y + (d0.y > p.y ? -1 : 1) * 10;    // drift off his line on the way in
    }
    steer(p, p.x + dir * 40, ty, p.staminaPct() > 0.15, 1, match);
  }

  function carrier(match, p, team) {
    var ai = p.ai, ball = match.ball, TUNE = tuneFor(match, team);
    if (ai.plan === 'hop' && p.state !== 'jump') ai.plan = null;   // landed after hopping a defender
    if (p.state === 'jump') {
      if (ai.plan === 'special' && !p.shoulderUsed && p.vz < 1.5 && p.vz > 0 && U.chance(0.4) && p.shoulderJump(match)) return;
      if (ai.plan === 'hop') return;                               // keep the ball over the defender
      if (ai.plan === 'special' && p.inSpecialWindow()) { ai.plan = null; p.shoot(match, 0); }
      else if (ai.plan !== 'special' && p.vz <= 0) {
        if (aloneAhead(match, p, team)) {                          // alone: no pass back; shoot only from a good spot
          if (Math.abs(team.oppGoalX() - p.x) < TUNE.shootRange && Math.abs(p.y - SKL.FIELD_H / 2) < 48) p.shoot(match, 0);
        } else if (!lastManInRange(match, p, team)) p.shortPass(match, team.attackDir, 0);
        else if (TUNE.specialChance > 0 || !p.inSpecialWindow()) p.shoot(match, 0);   // Easy: no super shot for the CPU
      }
      return;
    }
    if (!p.free()) return;
    if (ai.cmd && obeyCarrierOrder(match, p, team)) return;
    if (match.state === 'restart') { idle(p); return; }
    if (match.state !== 'play') { idle(p); return; }

    var gx = team.oppGoalX(), gy = SKL.FIELD_H / 2;
    var dx = Math.abs(gx - p.x);
    var dGoal = U.dist(p.x, p.y, gx, gy);
    var dir = team.attackDir;

    if (p.mustPass) {
      idle(p);
      if (p.holdT > 30) passBest(match, p, team);
      return;
    }

    var opp = nearestOpponent(match, p);
    var oppFront = opp.p && (opp.p.x - p.x) * dir > -8;

    // evade a sliding tackle by jumping over it
    if (opp.p && opp.p.state === 'slide' && opp.d < 30 && U.chance(0.1 + p.st.speed * 0.02)) {
      p.jump(match); return;
    }

    // captain ordered "pass to me"
    if (team.user && team.order === 'PASSME' && ai.obeys && !team.user.isDown() && safeTarget(team, team.user)) {
      var dc = U.dist(p.x, p.y, team.user.x, team.user.y);
      if (dc < 120) p.shortPass(match, 0, 0, team.user); else p.longPass(match, 0, 0, team.user);
      team.order = team.prevOrder || 'NORMAL';
      return;
    }

    // play style set by the manager: pass first / shoot on sight
    var styleShoot = p.style === 'SHOOT' ? 3 : p.style === 'PASS' ? 0.3 : 1;
    var stylePass = p.style === 'PASS' ? 0.35 : p.style === 'SHOOT' ? -0.25 : 0;
    var styleRange = p.style === 'SHOOT' ? 45 : p.style === 'PASS' ? -30 : 0;
    var isFW = p.slot > 0 && team.role(p) === 'FW' && p.style !== 'PASS';
    if (aloneAhead(match, p, team)) { goAlone(match, p, team, TUNE); return; }
    // last man: no team-mate is nearer the goal, so no passing back - he shoots, and with nobody marking him
    // it is a super shot (from a jump, struck at its peak)
    if (lastManInRange(match, p, team)) {
      var sdef = p.superDef(match);
      var marker = nearestOpponent(match, p, function (q) { return !q.isGK; });
      match.lastManStats = match.lastManStats || { shots: 0, supers: 0 };
      if (sdef && marker.d > 32 && TUNE.specialChance > 0 && p.stamina > sdef.cost + 2 && dx > 40 && p.jump(match)) {
        ai.plan = 'special'; ai.lastSpecial = match.tick; match.lastManStats.supers++;
        return;
      }
      match.lastManStats.shots++;
      p.shoot(match, 0); return;
    }
    ai.thinkT--;
    if (ai.thinkT <= 0) {
      ai.thinkT = U.randInt(6, 12);
      // close range – shoot!
      if (dx < TUNE.shootRange + Math.min(0, styleRange) && Math.abs(p.y - gy) < 48) { p.shoot(match, 0); return; }
      // special shot attempt (midfielders more keen, and much more once their forwards have no super shots left)
      var def = p.superDef(match);
      var mfK = team.role(p) === 'MF' ? (fwSupersSpent(match, team) ? 4 : 2) : 1;
      if (def && p.stamina > def.cost + 15 && dx > 55 && dx < 180 && match.tick - (ai.lastSpecial || -9999) > TUNE.specialCooldown / (mfK > 2 ? 2 : 1) &&
          U.chance((TUNE.specialChance + p.tr.selfish * 0.004) * (p.style === 'SHOOT' ? 1.5 : p.style === 'PASS' ? 0.5 : 1) * mfK)) {
        if (p.jump(match)) { ai.plan = 'special'; ai.lastSpecial = match.tick; return; }
      }
      // midfielders in range: a jumping super shot now and then - much more often once their forwards have none left
      if (mfK > 1 && def && dx > 55 && dx < TUNE.longShotRange + (mfK > 2 ? 25 : 0) && Math.abs(p.y - gy) < 64 && p.stamina > def.cost + (mfK > 2 ? 4 : 10) &&
          match.tick - (ai.lastSpecial || -9999) > TUNE.specialCooldown * (mfK > 2 ? 0.4 : 0.6) &&
          U.chance(TUNE.specialChance * (mfK > 2 ? 4 : 1.5)) && p.jump(match)) { ai.plan = 'special'; ai.lastSpecial = match.tick; return; }
      // forwards: shoot whenever the goal is in range (no passing back) - often with a jumping super shot
      if (isFW && dx < TUNE.longShotRange + Math.max(0, styleRange) && Math.abs(p.y - gy) < 64) {
        if (def && p.stamina > def.cost + 15 && dx > 55 && match.tick - (ai.lastSpecial || -9999) > TUNE.specialCooldown * 0.6 &&
            U.chance(TUNE.specialChance * 1.4) && p.jump(match)) { ai.plan = 'special'; ai.lastSpecial = match.tick; return; }
        p.shoot(match, 0); return;
      }
      // long shot
      if (dx < TUNE.longShotRange + styleRange && p.holdT > 15 && U.chance((0.012 + p.tr.selfish * 0.003) * styleShoot)) { p.shoot(match, 0); return; }
      // under pressure: pass or dodge
      if (opp.p && opp.d < 34 && oppFront) {
        var passP = 0.25 + (16 - p.tr.selfish) * 0.035 + stylePass;
        if (isFW) passP *= 0.35;                       // forwards keep going at goal
        if (U.chance(passP) && passBest(match, p, team)) return;
        ai.dodgeY = opp.p.y > p.y ? -1 : 1;
        if (p.y < 15) ai.dodgeY = 1; else if (p.y > SKL.FIELD_H - 15) ai.dodgeY = -1;
      } else if (U.chance(0.3)) ai.dodgeY = 0;
      // human team (only the co-op keeper carries for it): feed the player the human controls
      if (team.user && p !== team.user && !team.user.isDown() && !isFW) {
        var c = team.user;
        var ahead = (c.x - p.x) * dir;
        var cOpen = nearestOpponent(match, c).d > 28;
        var feed = (0.03 + p.tr.obey * 0.004) * TUNE.passToCaptainBias;
        if (cOpen && ahead > -40 && safeTarget(team, c) && U.chance(feed)) {
          var dcap = U.dist(p.x, p.y, c.x, c.y);
          if (dcap < 120) p.shortPass(match, 0, 0, c); else p.longPass(match, 0, 0, c);
          return;
        }
      }
      // keep the ball moving
      if (!isFW && p.holdT > (p.style === 'PASS' ? 35 : 80 + p.tr.selfish * 8) && U.chance(0.4) && passBest(match, p, team)) return;
    }

    // dribble towards goal
    var ty = U.lerp(p.y, gy, 0.02) + ai.dodgeY * 30;
    var tx = p.x + dir * 40;
    steer(p, tx, ty, p.staminaPct() > 0.35 && (opp.d < 60 || dx < 200), 1, match);
  }

  // The captain told the ball carrier to pass / cross / shoot.
  function obeyCarrierOrder(match, p, team) {
    var cmd = p.ai.cmd, c = team.user || team.captain;
    if (match.state !== 'play' && match.state !== 'restart') return false;
    if (cmd.kind === 'pass' || cmd.kind === 'cross') {
      p.ai.cmd = null;
      if (c.isDown()) return false;
      var d = U.dist(p.x, p.y, c.x, c.y);
      if (cmd.kind === 'pass' && d < 150) p.shortPass(match, 0, 0, c); else p.longPass(match, 0, 0, c);
      p.mustPass = false;
      return true;
    }
    if (cmd.kind === 'shoot') {
      if (match.state !== 'play' || p.mustPass) return false;
      p.ai.cmd = null;
      var dx = Math.abs(team.oppGoalX() - p.x);
      var def = p.superDef(match);
      if (def && p.stamina >= def.cost && dx > 40 && dx < 210 && tuneFor(match, team).specialChance > 0 && p.jump(match)) {
        p.ai.plan = 'special'; p.ai.lastSpecial = match.tick;
        return true;
      }
      p.shoot(match, 0);
      return true;
    }
    return false;
  }

  // Don't pass to someone standing in front of our own goal mouth.
  function safeTarget(team, q) { return team.xToFx(q.x) >= 0.09; }

  function passBest(match, p, team) {
    var t = match.findPassTarget(p, team.attackDir, 0, 'auto');
    if (!t) return false;
    var d = U.dist(p.x, p.y, t.x, t.y);
    if (d < 120) return p.shortPass(match, 0, 0, t);
    return p.longPass(match, 0, 0, t);
  }

  // ---------------------------------------------------------------- keeper
  function keeper(match, p, team) {
    var ball = match.ball, TUNE = tuneFor(match, team);
    var ownX = team.ownGoalX(), dir = team.attackDir;
    var ai = p.ai;
    if (ai.actCool > 0) ai.actCool--;
    if (!p.free()) return;

    if (ball.owner === p) {
      idle(p);
      p.facing = dir;
      if (match.state === 'pk') return;
      var pressed = nearestOpponent(match, p).d < 45;
      if (match.state === 'play' && p.holdT > (pressed ? 20 : TUNE.keeperHold)) {
        var c = team.user || team.captain;
        var target = null;
        if (team.user && !c.isDown() && (c.x - p.x) * dir > 10 && safeTarget(team, c) && (team.order === 'PASSME' || U.chance(0.5))) target = c;
        if (!target) target = match.findPassTarget(p, dir, 0, 'auto');
        if (target) {
          var d = U.dist(p.x, p.y, target.x, target.y);
          if (d < 110 && !pressed && !match.laneBlocked(p, target, match.otherTeam(team).onField)) p.shortPass(match, 0, 0, target);
          else p.longPass(match, 0, 0, target);
        } else p.longPass(match, dir, 0);
        p.mustPass = false;
        if (team.order === 'PASSME') team.order = team.prevOrder || 'NORMAL';
      }
      return;
    }
    if (match.state !== 'play' && match.state !== 'restart' && match.state !== 'pk') { idle(p); return; }

    // crosses / high balls dropping into the box: come out and punch them clear
    if (match.state === 'play' && !ball.owner && !ball.special && ball.z > 13 && ball.z < 40 && ai.actCool <= 0 &&
        ball.lastTouch && ball.lastTouch.team !== team && match.inBox(team, ball.x, ball.y) &&
        U.dist(p.x, p.y, ball.x, ball.y) < 15) {
      ai.actCool = 40;
      if (U.chance(0.5 + p.st.tackle * 0.02)) { match.keeperPunch(p); return; }
    }

    var lineX = ownX + dir * 8;
    var tx = lineX, ty, run = false;
    var cy = (SKL.GOAL_TOP + SKL.GOAL_BOTTOM) / 2;
    var incoming = ball.shot && ball.shot.team !== team && (ball.vx * dir < 0);
    if (incoming) {
      var t = (p.x - ball.x) / (ball.vx || 0.001);
      if (t > 0) {
        if (ball.special) ty = ball.special.targetY;
        else ty = ball.y + ball.vy * t;
      } else ty = ball.y;
      ty = U.clamp(ty, SKL.GOAL_TOP - 4, SKL.GOAL_BOTTOM + 4);
      tx = p.x;
      run = true;
    } else {
      ty = U.lerp(cy, U.clamp(ball.y, SKL.GOAL_TOP + 3, SKL.GOAL_BOTTOM - 3), 0.7);
      var bdx = Math.abs(ball.x - ownX);
      var inBox = bdx < 72 && ball.y > SKL.GOAL_TOP - 36 && ball.y < SKL.GOAL_BOTTOM + 36;
      if (inBox && !ball.owner && ball.z < 26) {
        var mine = U.dist(p.x, p.y, ball.x, ball.y);
        var oppN = nearestOpponentToPoint(match, team, ball.x, ball.y);
        if (mine < oppN + 20 || ball.speed() < 1.5) { tx = ball.x; ty = ball.y; run = true; }
      } else if (ball.owner && ball.owner.team !== team && bdx < 110) {
        // narrow the angle and try to smother the ball
        tx = ownX + dir * U.clamp(20 - (bdx - 60) * 0.2, 8, 26);
        ty = U.lerp(cy, ball.owner.y, 0.6);
        var dOwn = U.dist(p.x, p.y, ball.owner.x, ball.owner.y);
        if (dOwn < 26 && bdx < 70) { tx = ball.owner.x; ty = ball.owner.y; run = true; }
        if (dOwn < 12 && ai.actCool <= 0) {
          ai.actCool = 60;
          if (!(p.saveCoolT > 0) && U.chance(0.25 + p.st.tackle * 0.02)) match.keeperGrab(p, ball.owner);
        }
      }
    }
    // stay in the box
    var maxOut = 74;
    if ((tx - ownX) * dir > maxOut) tx = ownX + dir * maxOut;
    if ((tx - ownX) * dir < 2) tx = ownX + dir * 2;
    ty = U.clamp(ty, SKL.GOAL_TOP - 40, SKL.GOAL_BOTTOM + 40);
    steer(p, tx, ty, run, 2, match);
    if (!incoming && !run) p.facing = dir;
  }

  function nearestOpponentToPoint(match, team, x, y) {
    var bd = 1e9;
    match.otherTeam(team).onField.forEach(function (q) {
      if (q.isDown()) return;
      var d = U.dist(q.x, q.y, x, y); if (d < bd) bd = d;
    });
    return bd;
  }

  SKL.AI = { TUNE: TUNE, fwSupersSpent: fwSupersSpent, PRESETS: PRESETS, tuneFor: tuneFor, updateTeam: updateTeam, steer: steer, idle: idle, keeper: keeper,
    startFormation: cpuStartFormation, lastManInRange: lastManInRange, aloneAhead: aloneAhead };
})();
