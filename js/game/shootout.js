// Penalty shootout for drawn matches: best of 5 kicks each, then sudden death.
// Every kick goes at the LEFT goal. The ball starts in the middle of the left half and the kicker has
// 9 seconds to dribble in and shoot (specials allowed). When the human team defends, the player controls the keeper
// (arrows move along the line, A / S / D dive).
(function () {
  var U = SKL.util, FW = SKL.FIELD_W, FH = SKL.FIELD_H;
  var M = SKL.Match.prototype;
  var KICK_TICKS = Math.round(9 * 60 * SKL.GAME_SPEED);   // 9 real seconds of sim ticks
  var SPOT = FW / 4;                                      // the ball starts in the middle of the left half (160 from the line)

  function kickOrder(team) {
    var outfield = team.onField.filter(function (p) { return p.slot > 0; });
    outfield.sort(function (a, b) {
      if (a === team.captain) return -1;
      if (b === team.captain) return 1;
      return b.st.shoot - a.st.shoot;
    });
    return outfield;
  }

  M.startShootout = function () {
    this.state = 'pk';
    this.teams.forEach(function (t) { t.roster.forEach(function (p) { p.ssDone = null; }); });   // fresh super saves for the shootout
    this.ball.special = null;
    this.pk = { kicks: [[], []], turn: this.firstKickoff || 0, phase: 'intro', t: 100,
      order: [kickOrder(this.teams[0]), kickOrder(this.teams[1])] };
    this.duel = null;
    this.ball.owner = null; this.ball.vx = this.ball.vy = this.ball.vz = 0; this.ball.shot = null;
    this.allPlayers().forEach(function (p) {
      p.stamina = Math.max(p.stamina, p.maxStamina * 0.6);         // fresh legs for the kicks
      if (!p.isDown()) p.setState('wait');
      p.vx = p.vy = 0; p.input.mx = p.input.my = 0;
    });
    this.showBanner('PENALTY SHOOTOUT', '#ffff40', 100, 'BEST OF 5 KICKS');
    this.sfx('longWhistle');
  };

  M.pkSetup = function () {
    var P = this.pk, att = this.teams[P.turn], def = this.otherTeam(att), self = this;
    var order = P.order[P.turn];
    var kicker = order[P.kicks[P.turn].length % order.length];
    if (att.onField.indexOf(kicker) < 0) kicker = att.captain;    // subbed off meanwhile
    var gk = def.gk();
    att.attackDir = -1; def.attackDir = 1;                       // everyone shoots at the left goal (the save code reads these)
    var gx = def.ownGoalX(), dir = att.attackDir;                // dir points at the goal being attacked
    this.duel = null;
    this.netTear = null;
    this.ball.reset(gx - dir * SPOT, FH / 2);
    var others = this.allPlayers().filter(function (p) { return p !== kicker && p !== gk; });
    others.sort(function (a, b) { return a.team.index - b.team.index; });
    others.forEach(function (p, i) {                             // everybody else watches from the touchline
      p.setState('wait');
      p.x = gx - dir * (96 + i * 17 + (p.team === others[0].team ? 0 : 10));
      p.y = 3;
      p.z = 0; p.vx = p.vy = p.vz = 0; p.facing = dir;
      p.blockPose = 0; p.flashT = 0; p.ai.cmd = null;
    });
    [kicker, gk].forEach(function (p) {
      p.setState('normal'); p.z = 0; p.vx = p.vy = p.vz = 0; p.invuln = 0;
      p.blockPose = 0; p.punchPose = 0; p.dive = 0; p.dejected = null; p.ai.plan = null; p.ai.cmd = null; p.mustPass = false; p.holdT = 0;
    });
    kicker.x = gx - dir * (SPOT + 7); kicker.y = FH / 2; kicker.facing = dir;
    gk.x = gx - dir * 5; gk.y = FH / 2; gk.facing = -dir; gk.ai.actCool = 20;
    this.ball.setOwner(kicker);
    this.camX = U.clamp(gx - dir * 60 - SKL.VIEW_W / 2, -56, FW + 56 - SKL.VIEW_W);
    P.kicker = kicker; P.gk = gk; P.gx = gx; P.dir = dir;
    P.t = KICK_TICKS; P.phase = 'kick'; P.shot = false; P.cpu = null;
    this.notice(att.data.shortName + ' KICK ' + (P.kicks[P.turn].length + 1) + ': ' + kicker.data.short, '#ffffff', 80);
    this.sfx('whistle');
  };

  // Runs inside Match.update while state === 'pk' (before the players move).
  M.pkUpdate = function () {
    var P = this.pk;
    if (P.phase === 'intro') { if (--P.t <= 0) this.pkSetup(); return; }
    if (P.phase === 'result') { if (--P.t <= 0) this.pkNext(); return; }
    var k = P.kicker, gk = P.gk, ball = this.ball;
    var kc = this.pkCtrlFor(k.team, 'kicker'), gc = this.pkCtrlFor(gk.team, 'keeper');
    if (kc) this.pkHumanKicker(k, kc); else this.pkCpuKicker(k);
    if (gc) this.pkHumanKeeper(gk, gc);
    else if (!P.shot && ball.owner !== gk) {
      SKL.AI.keeper(this, gk, gk.team);
      if (ball.owner === k) { gk.x = U.clamp(gk.x, Math.min(P.gx, P.gx - P.dir * 10), Math.max(P.gx, P.gx - P.dir * 10)); }   // stays on his line
    }
    if (ball.owner === k) {
      if (--P.t <= 0) { this.pkResult(false, 'TIME UP!'); return; }
    } else if (!P.shot && !ball.owner) {
      P.shot = true;
      ball.ignore[k.id] = 9999;                                  // no second touch for the kicker
      if (!gc && gk.free() && !ball.special) {      // CPU keeper guesses a side
        var guess = U.pick([-1, 0, 1]);
        var aimed = ball.vy > 0.25 ? 1 : ball.vy < -0.25 ? -1 : 0;
        if (U.chance(0.15 + gk.st.tackle * 0.015)) guess = aimed;   // good keepers read it
        gk.keeperDive(this, guess, guess ? 'side' : 'block', 1); gk.vx = 0;
      }
    }
  };

  // Keep the kicker in the box and the keeper on his line (after the players moved).
  M.pkConstrain = function () {
    var P = this.pk;
    if (!P || P.phase !== 'kick') return;
    var k = P.kicker, gk = P.gk, d = P.dir;
    var kd = (P.gx - k.x) * d;                                    // distance from the goal line
    if (kd > SPOT + 8) k.x = P.gx - d * (SPOT + 8);
    if (kd < 6) k.x = P.gx - d * 6;
    k.y = U.clamp(k.y, SKL.GOAL_TOP - 36, SKL.GOAL_BOTTOM + 36);
    if (this.pkCtrlFor(gk.team, 'keeper')) {
      var gd = (P.gx - gk.x) * d;
      if (gd > 22) gk.x = P.gx - d * 22;
      if (gd < 2) gk.x = P.gx - d * 2;
      gk.y = U.clamp(gk.y, SKL.GOAL_TOP - 10, SKL.GOAL_BOTTOM + 10);
    }
  };

  M.pkCpuKicker = function (k) {
    var P = this.pk, ai = k.ai;
    if (k.state === 'jump') {
      if (ai.plan === 'special' && k.inSpecialWindow()) { ai.plan = null; k.shoot(this, P.cpu ? P.cpu.aim : 0); }
      return;
    }
    if (!k.free() || this.ball.owner !== k) { SKL.AI.idle(k); return; }
    if (!P.cpu) {
      var def = k.superDef(this);
      P.cpu = { t: U.randInt(15, 110), ty: FH / 2 + U.rand(-28, 28), dist: U.rand(28, 50),
        special: !!def && k.stamina >= def.cost && SKL.AI.tuneFor(this, k.team).specialChance > 0 && U.chance(0.4 + k.tr.selfish * 0.02), aim: U.pick([-1, 0, 1]) };
    }
    var c = P.cpu;
    c.t--;
    SKL.AI.steer(k, P.gx - P.dir * c.dist, c.ty, false, 3, this);
    k.facing = P.dir;
    var close = (P.gx - k.x) * P.dir < c.dist + 4;
    var keeperNear = U.dist(k.x, k.y, P.gk.x, P.gk.y) < 30;
    if ((close && c.t <= 0) || P.t < 25 || keeperNear) {           // dribble in from the half first, then shoot
      if (c.special && k.jump(this)) { ai.plan = 'special'; return; }
      k.shoot(this, c.aim);
    }
  };

  // Which controller (if any) takes this role for this team in the shootout.
  M.pkCtrlFor = function (team, role) {
    return this.humanTeam() === team ? this.ctrl1 : null;
  };

  M.pkHumanKicker = function (k, I) {
    var d = I.dir();
    k.input.mx = d.x; k.input.my = d.y; k.input.run = I.held('run');
    if (this.ball.owner !== k) return;
    this.specialCue(k);
    if (I.pressed('shoot')) k.shoot(this, d.y);
    else if (I.pressed('jump')) k.jump(this);
  };

  M.pkHumanKeeper = function (gk, I) {
    var d = I.dir();
    gk.input.mx = d.x; gk.input.my = d.y; gk.input.run = true;
    if (gk.free() && (I.pressed('shoot') || I.pressed('shortPass') || I.pressed('longPass'))) {
      gk.keeperDive(this, d.y ? U.sign(d.y) : 0, d.y ? 'side' : 'jump', 1);
      gk.vx = (d.x || 0) * 1.2;
      this.sfx('jump');
    }
  };

  // Ball checks while a kick is live (instead of the normal boundary rules).
  M.pkCheckBall = function () {
    var P = this.pk, b = this.ball;
    if (!P || P.phase !== 'kick') return;
    if (b.owner === P.gk) { this.pkResult(false, 'SAVED!'); return; }
    if (b.owner) return;
    if (b.x < 0 || b.x > FW) {
      if (b.y > SKL.GOAL_TOP && b.y < SKL.GOAL_BOTTOM && b.z < SKL.GOAL_HEIGHT) this.pkResult(true);
      else this.pkResult(false, 'MISSED!');
      return;
    }
    if (b.y < -1 || b.y > FH + 1) { this.pkResult(false, 'MISSED!'); return; }
    if (!P.shot || b.special || this.duel) return;
    var toGoal = (P.gx - b.x) * P.dir;
    if ((b.speed() < 0.4 && b.z < 1) || (b.vx * P.dir < 0 && toGoal > 40)) this.pkResult(false, 'SAVED!');
  };

  M.pkResult = function (scored, text) {
    var P = this.pk, b = this.ball, k = P.kicker;
    P.kicks[P.turn].push(scored);
    var sp = !!(this.ball.special || (this.ball.shot && (this.ball.shot.special || this.ball.shot.duelGoal)));
    SKL.pkLog = SKL.pkLog || { normal: [0, 0], special: [0, 0] };
    var lg = SKL.pkLog[sp ? 'special' : 'normal']; lg[1]++; if (scored) lg[0]++;
    P.phase = 'result'; P.t = 80;
    this.allPlayers().forEach(function (p) { p.input.mx = p.input.my = 0; p.input.run = false; p.vx *= 0.3; p.vy *= 0.3; });
    if (!scored && (b.x < 0 || b.x > FW || b.y < 0 || b.y > FH)) { b.vx = b.vy = 0; b.vz = 0; b.z = 0; b.special = null; }
    if (scored) {
      var sup = !!b.special || !!(b.shot && b.shot.duelGoal);
      b.special = null; b.inNet = true;
      this.netBulge = { side: b.x < FW / 2 ? 0 : 1, t: sup ? 40 : 20 };
      if (sup) this.netTear = { side: this.netBulge.side, y: b.y, z: U.clamp(b.z, 6, SKL.GOAL_HEIGHT - 6) };
      this.showBanner(sup ? 'SUPER GOAL!!' : 'GOAL!', sup ? '#ff8040' : '#ffff40', 70, SKL.displayName(k.data));
      this.sfx('goal');
      if (k.free() || k.state === 'land' || k.state === 'kick') k.setState('celebrate');
      P.gk.dejected = 'gkslump';                                 // shows once his dive is over
    } else {
      k.dejected = 'headhands';
      if (text === 'SAVED!') P.gk.dejected = 'cheer';           // the keeper pumps his arms once he is back on his feet
      this.showBanner(text || 'MISSED!', '#80ffff', 70, SKL.displayName(text === 'SAVED!' ? P.gk.data : k.data));
      this.sfx('save');
    }
  };

  M.pkNext = function () {
    var P = this.pk;
    var a = P.kicks[0], b = P.kicks[1];
    var sa = count(a), sb = count(b), na = a.length, nb = b.length;
    var done = false;
    if (na <= 5 && nb <= 5 && (na < 5 || nb < 5)) {
      if (sa + (5 - na) < sb || sb + (5 - nb) < sa) done = true;  // can't catch up any more
    } else if (na === nb && sa !== sb) done = true;               // after 5 each, or sudden death
    if (done) { this.pkFinish(sa, sb); return; }
    P.turn = 1 - P.turn;
    this.pkSetup();
  };

  function count(arr) { var n = 0; arr.forEach(function (x) { if (x) n++; }); return n; }

  M.pkFinish = function (sa, sb) {
    var P = this.pk;
    P.phase = 'done';
    this.pkScore = [sa, sb];
    var win = this.teams[sa > sb ? 0 : 1];
    this.state = 'fulltime';
    this.allPlayers().forEach(function (p) { p.setState(p.team === win ? 'celebrate' : 'normal'); p.celeb = null; });
    this.dejectTeam(this.otherTeam(win));
    this.showBanner(win.data.shortName + ' WIN ON PENALTIES', '#ffff40', 160, sa + ' - ' + sb);
    this.sfx('longWhistle');
  };

  // Marker row for the HUD: [[true,false,...],[...]]
  M.pkMarkers = function () { return this.pk ? this.pk.kicks : null; };
})();
