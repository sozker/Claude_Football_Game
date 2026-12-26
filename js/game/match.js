// Match: rules, clock, possession, combat, goals, restarts and effects.
// new SKL.Match({ home: 'JPN', away: 'TUR', humanTeam: 0|1|null,
//                 homeOpts: {lineup, captain, formation}, awayOpts: {...} })
// When finished, match.result() gives a summary (used by tournaments later).
(function () {
  var U = SKL.util;
  var FW = SKL.FIELD_W, FH = SKL.FIELD_H;

  // Kit clash: if the away shirt looks too much like the home shirt (or the home
  // keeper's shirt), the away side wears its 'away' kit for this match.
  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function kitDist(a, b) {
    var x = hexRgb(a), y = hexRgb(b);
    return Math.sqrt((x[0] - y[0]) * (x[0] - y[0]) + (x[1] - y[1]) * (x[1] - y[1]) + (x[2] - y[2]) * (x[2] - y[2]));
  }
  function kitsClash(h, a) {
    return kitDist(h.shirt, a.shirt) < 110 || kitDist(h.gkShirt, a.shirt) < 70 || kitDist(h.shirt, a.gkShirt) < 70;
  }
  Match.kitsClash = kitsClash;
  // Home side wears its dark home kit, the away side always its light away kit, so the two teams never look alike.
  Match.awayKitFor = function (hd, ad) {
    if (!ad.away) return ad;
    var alt = Object.create(ad);          // same team, other kit
    alt.kit = ad.away; alt.kitTag = 'A';
    return alt;
  };

  function Match(cfg) {
    this.cfg = cfg;
    var hd = SKL.teamById(cfg.home), ad = SKL.teamById(cfg.away);
    ad = Match.awayKitFor(hd, ad);
    var hOpts = cfg.homeOpts || {}, aOpts = cfg.awayOpts || {};
    hOpts.human = cfg.humanTeam === 0; aOpts.human = cfg.humanTeam === 1;
    this.teams = [new SKL.Team(hd, 0, hOpts), new SKL.Team(ad, 1, aOpts)];
    this.watchMode = cfg.humanTeam === null || cfg.humanTeam === undefined;
    this.ball = new SKL.Ball();
    this.half = 1;
    this.clock = cfg.halfSeconds || SKL.HALF_SECONDS;
    this.halfSeconds = this.clock;
    this.firstKickoff = 0;
    this.events = [];
    this.particles = [];
    this.notices = [];
    this.banner = null;
    this.shakeT = 0; this.flashT = 0; this.freezeT = 0;
    this.tick = 0;
    this.camX = FW / 2 - SKL.VIEW_W / 2;
    this.silent = !!cfg.silent;
    this.ctrl1 = SKL.input.ctrl(1);
    this.teams.forEach(function (t) { t.user = t.human ? t.captain : null; });   // controlled player starts as the captain
    var selfM = this;
    this.teams.forEach(function (t) {
      if (t.human) return;
      SKL.AI.startFormation(selfM, t);
      if (t.startFormation !== '2-1-2' && selfM.notices) selfM.notice(t.data.shortName + ' LINE UP ' + t.startFormation, '#c0e0ff', 150);
    });   // CPU picks its shape for this opponent
    this.lastOwner = null;
    this.difficulty = cfg.difficulty || (SKL.session && SKL.session.difficulty) || 'NORMAL';
    this.teams.forEach(function (t) { t.shots = 0; t.roster.forEach(function (p) { p.ms = null; p.msX = null; }); });
    SKL.Env.init(this, cfg);
    this.setupKickoff(0, true);
  }

  Match.prototype.sfx = function (n) { if (!this.silent) SKL.audio.play(n); };
  Match.prototype.otherTeam = function (t) { return t === this.teams[0] ? this.teams[1] : this.teams[0]; };
  Match.prototype.humanTeam = function () {
    return this.teams[0].human ? this.teams[0] : (this.teams[1].human ? this.teams[1] : null);
  };
  Match.prototype.allPlayers = function () { return this.teams[0].onField.concat(this.teams[1].onField); };
  Match.prototype.possessionTeam = function () {
    var b = this.ball;
    if (b.owner) return b.owner.team;
    return b.lastTouch ? b.lastTouch.team : null;
  };

  // ------------------------------------------------------------------ setup
  Match.prototype.placeTeam = function (team) {
    team.onField.forEach(function (p) {
      var pos = team.kickoffPos(p);
      p.x = pos.x; p.y = pos.y; p.z = 0; p.vx = p.vy = p.vz = 0;
      p.state = 'normal'; p.stateT = 0; p.facing = team.attackDir;
      p.mustPass = false; p.kickCool = 0; p.input.mx = p.input.my = 0; p.input.run = false;
      p.ai.plan = null; p.ai.dodgeY = 0;
    });
  };

  Match.prototype.setupKickoff = function (teamIdx, first) {
    this.duel = null;
    this.restartRun = null;
    this.allPlayers().forEach(function (p) { p.dejected = null; });
    this.netTear = null;
    var kt = this.teams[teamIdx];
    if (!first) this.cpuSubsAtStoppage();            // after a goal
    var was = this.allPlayers().map(function (p) { return { p: p, x: p.x, y: p.y }; });
    this.placeTeam(this.teams[0]);
    this.placeTeam(this.teams[1]);
    this.ball.reset(FW / 2, FH / 2);
    var taker = kt.captain.isDown() ? kt.onField[kt.onField.length - 1] : kt.captain;
    taker.x = FW / 2 - kt.attackDir * 7; taker.y = FH / 2;
    taker.facing = kt.attackDir;
    // a second player stands next to the taker
    var mate = kt.onField[kt.onField.length - 1] === taker ? kt.onField[kt.onField.length - 2] : kt.onField[kt.onField.length - 1];
    mate.x = FW / 2 - kt.attackDir * 16; mate.y = FH / 2 + 24;
    this.ball.setOwner(taker);
    this.ball.lastTouch = taker;
    this.state = 'kickoff';
    this.stateT = first ? 80 : 60;
    if (!first) {                                     // after a goal everyone jogs back to his spot instead of popping there
      this.stateT = 72;
      was.forEach(function (w) {
        var p = w.p;
        if (!isFinite(w.x) || !isFinite(w.y)) return;
        p.koTo = { x: p.x, y: p.y };
        p.x = U.clamp(w.x, 4, FW - 4); p.y = U.clamp(w.y, 2, FH - 2);
      });
    }
    this.kickoffTeam = teamIdx;
    this.showBanner(this.half === 2 && first ? 'SECOND HALF' : 'KICK OFF', '#ffffff', this.stateT);
  };

  Match.prototype.setupRestart = function (type, team, x, y) {
    var ball = this.ball;
    this.cpuSubsAtStoppage();
    ball.reset(x, y);
    var taker;
    if (type === 'goalkick') {
      taker = team.gk();
      x = team.ownGoalX() + team.attackDir * 20; y = FH / 2;
    } else {
      var cands = team.onField.filter(function (p) { return p.slot > 0 && !p.isDown(); });
      if (!cands.length) cands = team.onField.slice(1);
      cands.sort(function (a, b) { return U.dist(a.x, a.y, x, y) - U.dist(b.x, b.y, x, y); });
      taker = cands[0];
      var me = team.user;
      if (me && !me.isGK && !me.isDown() && U.dist(me.x, me.y, x, y) < 120) taker = me;
    }
    if (taker.isDown()) { taker.setState('normal'); }
    taker.z = 0; taker.vx = taker.vy = 0;
    taker.state = 'normal'; taker.stateT = 0;
    ball.x = x; ball.y = y; ball.z = 0; ball.vx = ball.vy = ball.vz = 0;
    ball.owner = null; ball.special = null; ball.shot = null;
    // the ball waits on the spot while the taker sprints over to it (nobody else may touch it)
    this.restartRun = { taker: taker, x: x, y: y, facing: type === 'goalkick' ? team.attackDir : (x < FW / 2 ? 1 : -1) };
    if (U.dist(taker.x, taker.y, x, y) < 2) this.restartArrive();
    // opponents back off
    this.otherTeam(team).onField.forEach(function (q) {
      var d = U.dist(q.x, q.y, x, y);
      if (d < 36) {
        var a = Math.atan2(q.y - y, q.x - x);
        if (d < 1) a = Math.random() * Math.PI * 2;
        q.x = x + Math.cos(a) * 36; q.y = U.clamp(y + Math.sin(a) * 36, 4, FH - 4);
      }
    });
    this.state = 'restart';
    this.stateT = 30;
    var label = type === 'throw' ? 'THROW-IN' : type === 'corner' ? 'CORNER KICK' : 'GOAL KICK';
    this.notice(label + ' - ' + team.data.shortName, '#ffffff', 70);
    this.sfx('whistle');
  };

  // The restart taker has reached the ball: he picks it up and the restart countdown begins.
  Match.prototype.restartArrive = function () {
    var R = this.restartRun; if (!R) return;
    var t = R.taker;
    t.x = R.x; t.y = R.y; t.vx = t.vy = 0; t.facing = R.facing; t.running = false;
    if (t.isDown()) t.setState('normal');
    this.ball.x = R.x; this.ball.y = R.y;
    this.ball.setOwner(t);
    t.mustPass = true; t.holdT = 0;
    this.restartRun = null;
    this.stateT = 30;
  };

  // Remember positions before a simulation tick (for smooth drawing).
  Match.prototype.savePrev = function () {
    this.allPlayers().forEach(function (p) { p.px = p.x; p.py = p.y; p.pz = p.z; });
    var b = this.ball; b.px = b.x; b.py = b.y; b.pz = b.z;
    this.prevCamX = this.camX;
  };

  // ----------------------------------------------------------------- update
  Match.prototype.update = function () {
    this.updateEffects();
    if (this.subShow && this.subShowTick()) { this.frozenTick = true; return; }
    if (this.superSave) { this.superSaveTick(); this.frozenTick = true; return; }
    this.frozenTick = this.freezeT > 0;
    if (this.freezeT > 0) {
      this.freezeT--;
      this.allPlayers().forEach(function (q) { if (q.flashT > 0) q.flashT--; });
      if (this.cutin) { this.cutin.t++; if (this.freezeT <= 0) { this.cutin = null; this.flashT = 10; this.shake(5); } }
      return;
    }
    this.tick++;
    var self = this;
    // an attacker with the ball in the six-yard box: the keeper's rising fist comes before anything else he can do
    if (this.state === 'play' && this.uppercutCheck) this.uppercutCheck();

    switch (this.state) {
      case 'kickoff':
        if (--this.stateT <= 0) {
          this.state = 'play'; this.sfx('whistle');
          this.allPlayers().forEach(function (p) { if (p.koTo) { p.x = p.koTo.x; p.y = p.koTo.y; p.koTo = null; } });
        }
        break;
      case 'play':
        this.clock -= 1 / (60 * SKL.GAME_SPEED);   // sim runs slower than real time
        var dSec = 1 / (60 * SKL.GAME_SPEED), selfT = this;
        this.allPlayers().forEach(function (p) { selfT.pst(p).secs += dSec; });   // time on the pitch, in match-clock seconds
        if (this.clock <= 0) { this.clock = 0; this.endHalf(); return; }
        break;
      case 'restart':
        if (!this.restartRun && --this.stateT <= 0) this.state = 'play';
        break;
      case 'goal':
        if (--this.stateT <= 0) this.setupKickoff(this.nextKickoff);
        break;
      case 'pk':
        this.pkUpdate();
        break;
      case 'fulltime':                    // winners keep celebrating
        this.allPlayers().forEach(function (p) { if (p.state === 'celebrate') p.update(self); });
        return;
      case 'halftime':
        return;
    }

    var active = this.state === 'play' || this.state === 'restart';
    if (active || this.state === 'kickoff') {
      var ht = this.humanTeam();
      this.updateControl();
      if (ht && active) this.humanControl(ht.user, this.ctrl1);
      else if (ht && this.state === 'kickoff') this.humanOrderKeys(ht);
      SKL.AI.updateTeam(this, this.teams[0]);
      SKL.AI.updateTeam(this, this.teams[1]);
      if (this.state === 'kickoff') this.allPlayers().forEach(function (p) {
        if (!p.team.isAIControlled(p)) { p.input.mx = p.input.my = 0; }
        if (self.ball.owner !== p) { p.input.mx = p.input.my = 0; }
      });
    }

    this.allPlayers().forEach(function (p) {
      if (self.cutin) return;
      if (self.uppercut && self.inUppercut(p)) return;   // the keeper's rising fist: he and the attacker are scripted               // a super shot was just fired this tick: everyone else holds for the cut-in
      // after a goal nobody takes orders: without this the last key/AI input kept them running off the screen
      if (self.state === 'goal' && p.state !== 'celebrate') { p.input.mx = 0; p.input.my = 0; p.input.run = false; }
      // the taker of a restart can't wander off with the ball (once he has lost it, he is free again)
      if (p.mustPass && self.ball.owner !== p) p.mustPass = false;
      if (p.mustPass) { p.input.mx = 0; p.input.my = 0; }
      if (self.state === 'kickoff' && self.ball.owner !== p) { p.input.mx = 0; p.input.my = 0; }
      if (self.state === 'kickoff' && self.ball.owner === p) { p.input.mx = 0; p.input.my = 0; }
      if (self.restartRun && self.restartRun.taker === p) {   // restart taker sprinting to the ball
        var RR = self.restartRun, rx = RR.x - p.x, ry = RR.y - p.y, rd = Math.sqrt(rx * rx + ry * ry);
        if (rd > 2 && !p.isDown()) {
          var rs = Math.min(rd, Math.max(3.2, rd / 16));
          p.vx = rx / rd * rs; p.vy = ry / rd * rs; p.running = true; p.state = 'normal'; p.z = 0;
          if (Math.abs(rx) > 2) p.facing = rx > 0 ? 1 : -1;
          p.x += p.vx; p.y += p.vy; p.animDist = (p.animDist || 0) + rs; p.animT++;
          if (!self.silent && p.animT % 3 === 0) self.particles.push({ x: p.x - p.facing * 3, y: p.y, z: 0.5, vx: -p.vx * 0.15, vy: 0, vz: U.rand(0.3, 0.7), life: 10, color: self.dustColor(), size: 1 });
          return;
        }
        self.restartArrive();
      }
      if (self.state === 'kickoff' && p.koTo) {        // jogging back into position for the kickoff
        var kx = p.koTo.x - p.x, ky = p.koTo.y - p.y, kd = Math.sqrt(kx * kx + ky * ky);
        if (kd > 0.8) {
          var sp = Math.min(kd, Math.max(1.1, kd / Math.max(1, self.stateT - 14)));
          p.vx = kx / kd * sp; p.vy = ky / kd * sp; p.running = sp > 1.7;
          if (Math.abs(kx) > 2) p.facing = kx > 0 ? 1 : -1;
          p.x += p.vx; p.y += p.vy; p.animDist = (p.animDist || 0) + sp; p.animT++;
          return;
        }
        p.x = p.koTo.x; p.y = p.koTo.y; p.vx = p.vy = 0; p.koTo = null; p.facing = p.team.attackDir; p.running = false;
      }
      p.update(self);
    });
    // A super shot was fired this tick: its cut-in starts now. Nothing else may happen before it ends: no ball
    // step, no keeper save (a super save hidden behind the cut-in), no goal or goal kick off the line.
    if (this.cutin) { this.updateCamera(); return; }
    this.separate();
    this.teams.forEach(function (t) { if (t.user && t.user.isGK && self.state !== 'pk') self.clampKeeper(t.user); });
    SKL.Env.tick(this);
    if (this.uppercut) {
      var uc = this.uppercut;
      this.uppercutTick();                              // places the ball while it flies, if he had it
      if (!uc.hasBall) {                                // hit in the air without the ball: it plays on, but not for these two
        this.ball.ignore[uc.gk.id] = Math.max(this.ball.ignore[uc.gk.id] || 0, 2);
        this.ball.ignore[uc.vic.id] = Math.max(this.ball.ignore[uc.vic.id] || 0, 2);
        if (this.uppercut) uc.gk.saveCoolT = Math.max(uc.gk.saveCoolT || 0, 2);
        this.ball.update(this);
        this.resolveBall();
      }
    }
    else if (this.duel) this.duelTick();
    else {
      this.ball.update(this);
      this.resolveBall();
    }
    if (this.state === 'play') this.checkBoundaries();
    else if (this.state === 'pk') { this.pkConstrain(); this.pkCheckBall(); }
    else if (this.state === 'goal') this.ballInNet();
    if (this.state === 'play' || this.state === 'restart' || this.state === 'kickoff') this.updateControl();   // switch the same tick
    this.trackDistance();
    this.updateCamera();
  };

  // ------------------------------------------------------------ player match stats (result screen: STATISTICS)
  // goals, shots, passes, tackles, distance (world px; 10 px = 1 m), plus saves / conceded / knockdowns for the rating
  Match.prototype.pst = function (p) {
    return p.ms || (p.ms = { goals: 0, shots: 0, passes: 0, tackles: 0, dist: 0, saves: 0, conceded: 0, downs: 0, secs: 0 });
  };
  Match.prototype.trackDistance = function () {
    var live = this.state === 'play' || this.state === 'restart';   // not celebrations, walk-offs or kickoff jog-backs
    if (!live) { this.allPlayers().forEach(function (p) { p.msX = null; }); return; }
    var self = this;
    this.allPlayers().forEach(function (p) {
      if (p.msX) {
        var d = U.dist(p.x, p.y, p.msX.x, p.msX.y);
        if (d < 12) self.pst(p).dist += d;               // bigger jumps are teleports (kickoff, subs), not running
        p.msX.x = p.x; p.msX.y = p.y;
      } else p.msX = { x: p.x, y: p.y };
    });
  };
  SKL.M_PER_PX = 0.1;
  // match rating 3.0-10.0: start at 6.0
  SKL.playerRating = function (s, isGK, teamConceded) {
    var r = 6 + s.goals * 1.0 + s.shots * 0.1 + s.passes * 0.03 + s.tackles * 0.2 - s.downs * 0.1;
    r += Math.min(0.5, s.dist * SKL.M_PER_PX / 100 * 0.1);
    if (isGK) r += s.saves * 0.3 - s.conceded * 0.3 + (teamConceded === 0 ? 0.5 : 0);
    return Math.round(U.clamp(r, 3, 10) * 10) / 10;
  };
  // everyone who played, starters first then subs: [{ name, pos, gk, subOn, subOff, goals, shots, passes, tackles, metres, rating }]
  Match.prototype.playerStats = function () {
    var self = this;
    return this.teams.map(function (t) {
      var conceded = self.otherTeam(t).score;
      var played = t.roster.filter(function (p) { return t.onField.indexOf(p) >= 0 || p.subbedOff; });
      played.sort(function (a, b) { return (a.subbedOn ? 1 : 0) - (b.subbedOn ? 1 : 0) || t.roster.indexOf(a) - t.roster.indexOf(b); });
      return played.map(function (p) {
        var s = self.pst(p), gk = p.data.pos === 'GK';
        return { name: SKL.displayName(p.data), pos: p.data.pos, gk: gk, subOn: !!p.subbedOn, subOff: !!p.subbedOff,
          goals: s.goals, shots: s.shots, passes: s.passes, tackles: s.tackles, metres: Math.round(s.dist * SKL.M_PER_PX), secs: Math.round(s.secs),
          rating: SKL.playerRating(s, gk, gk ? s.conceded : null) };
      });
    });
  };

  Match.prototype.humanOrderKeys = function (team) {
    var I = SKL.input;
    if (I.pressed('order1')) team.setOrder('ATTACK', this);
    else if (I.pressed('order2')) team.setOrder('DEFEND', this);
    else if (I.pressed('order3')) team.setOrder('PRESS', this);
  };

  // ---------------------------------------------------------------- who the human controls
  // Each human side controls one player (team.user): the one on the ball; when the other team wins it,
  // the outfield player closest to the ball; Q (gamepad LB) switches to the closest other teammate.
  Match.prototype.closestOutfield = function (team, exclude) {
    var b = this.ball, best = null, bd = 1e9;
    team.onField.forEach(function (q) {
      if (q === exclude || q.slot <= 0) return;
      var d = U.dist(q.x, q.y, b.x, b.y) + (q.isDown() ? 400 : 0);     // a floored player only as a last resort
      if (d < bd) { bd = d; best = q; }
    });
    return best;
  };
  Match.prototype.setUser = function (team, p) {
    if (!p || team.user === p) return;
    var old = team.user;
    if (old) { old.input.mx = old.input.my = 0; old.input.run = false; }
    p.ai.plan = null; p.ai.cmd = null;
    team.user = p;
    p.switchFlash = 14;
    this.switchStats = (this.switchStats || 0) + 1;
  };
  Match.prototype.updateControl = function () {
    var o = this.ball.owner, self = this;
    if (o && o !== this.lastOwner) {
      var ot = o.team;
      if (ot.user) this.setUser(ot, o);          // you play whoever has the ball
      if (this.possTeam && this.possTeam !== ot) {                                       // the ball changed sides
        var lt = this.otherTeam(ot);
        if (lt.user) this.setUser(lt, this.closestOutfield(lt));
      }
      this.possTeam = ot;
    }
    this.lastOwner = o;
    this.teams.forEach(function (t) {           // the keeper is only yours while he holds the ball
      if (t.user && t.user.isGK && o !== t.user) self.setUser(t, self.closestOutfield(t));
      if (t.user && t.onField.indexOf(t.user) < 0) t.user = self.closestOutfield(t);
    });
  };

  Match.prototype.humanControl = function (p, ctrl) {
    var I = ctrl || this.ctrl1 || SKL.input.ctrl(1), d = I.dir();
    if (!p) return;
    this.humanOrderKeys(p.team);
    var hasBall = this.ball.owner === p;
    if (!hasBall && I.pressed('switchPlayer')) {
      var nxt = this.closestOutfield(p.team, p);
      if (nxt) { this.setUser(p.team, nxt); this.sfx('menuMove'); p.input.mx = p.input.my = 0; return; }
    }
    p.input.mx = d.x; p.input.my = d.y; p.input.run = I.held('run');
    if (hasBall && p.isGK && this.state === 'play') {      // your keeper has it: throw or kick it out
      p.facing = p.team.attackDir;
      if (I.pressed('shortPass')) p.shortPass(this, d.x || p.team.attackDir, d.y);
      else if (I.pressed('longPass') || I.pressed('shoot') || p.holdT > 240) p.longPass(this, d.x || p.team.attackDir, d.y);
      p.mustPass = false;
      return;
    }
    if (this.state === 'restart') {
      p.input.mx = 0; p.input.my = 0;
      var rOwner = this.ball.owner;                    // a teammate takes the restart: ask for it
      if (rOwner && rOwner !== p && rOwner.team === p.team && !hasBall) {
        if (I.pressed('shortPass')) this.teamCommand(p.team, rOwner, 'pass');
        else if (I.pressed('longPass')) this.teamCommand(p.team, rOwner, 'cross');
      }
      return;
    }
    if (hasBall) this.specialCue(p); else if (p.state !== 'jump') p.windowCue = false;
    if (hasBall && p.mustPass && p.holdT > 150) { p.shortPass(this, d.x, d.y); return; }   // a restart can't be held forever
    if (hasBall) {
      if (I.pressed('shortPass')) p.shortPass(this, d.x, d.y);
      else if (I.pressed('longPass')) p.longPass(this, d.x, d.y);
      else if (!p.mustPass && I.pressed('shoot')) p.shoot(this, d.y);
      else if (!p.mustPass && I.pressed('jump')) this.tryJump(p);
    } else {
      var owner = this.ball.owner;
      if (owner && owner.team === p.team) {             // a teammate has the ball: tell him what to do
        if (I.pressed('shortPass')) this.teamCommand(p.team, owner, 'pass');
        else if (I.pressed('longPass')) this.teamCommand(p.team, owner, 'cross');
        else if (I.pressed('shoot')) this.teamCommand(p.team, owner, 'shoot');
        else if (I.pressed('jump')) this.tryJump(p);
        return;
      }
      if (owner && U.dist(p.x, p.y, owner.x, owner.y) > 40 && (I.pressed('longPass') || I.pressed('shortPass'))) {
        var mate = this.nearestMate(p.team, owner, p);   // too far away: send a teammate in
        if (mate) { this.teamCommand(p.team, mate, I.pressed('longPass') ? 'slide' : 'charge'); return; }
      }
      if (I.pressed('longPass')) p.slideTackle(this, d.x, d.y);
      else if (I.pressed('shortPass')) p.attack(this, d.x, d.y);
      else if (I.pressed('shoot')) p.strikeLooseBall(this);
      else if (I.pressed('jump')) this.tryJump(p);
    }
  };

  // "ting!" + sparkle the moment a special can be struck (top of the jump).
  Match.prototype.specialCue = function (p) {
    if (p.inSpecialWindow()) {
      if (p.windowCue) return;
      p.windowCue = true;
      this.sfx('ting');
      var def = p.superDef(this), col = def && p.stamina >= def.cost ? def.color : '#a0a0a0';
      for (var k = 0; k < 6; k++) this.particles.push({ star: true, float: true, x: this.ball.x, y: this.ball.y, z: this.ball.z + 4,
        vx: Math.cos(k) * 1.2, vy: Math.sin(k) * 0.5, vz: Math.sin(k * 2.1) * 1.2, life: 12, color: col });
    } else if (p.state !== 'jump') p.windowCue = false;
  };

  // Keep a human keeper inside his penalty box.
  Match.prototype.clampKeeper = function (gk) {
    var team = gk.team, ownX = team.ownGoalX(), dir = team.attackDir;
    if ((gk.x - ownX) * dir > 74) gk.x = ownX + dir * 74;
    if ((gk.x - ownX) * dir < 2) gk.x = ownX + dir * 2;
    gk.y = U.clamp(gk.y, SKL.GOAL_TOP - 40, SKL.GOAL_BOTTOM + 40);
  };

  // E: jump, or in the air: spring off a teammate's shoulders.
  Match.prototype.tryJump = function (p) {
    if (p.state === 'jump') return p.shoulderJump(this);
    return p.jump(this);
  };

  // Nearest outfield teammate (not the captain) to an opponent.
  Match.prototype.nearestMate = function (team, target, captain) {
    var best = null, bd = 1e9;
    team.onField.forEach(function (q) {
      if (q === captain || q.slot <= 0 || q.isDown()) return;
      var d = U.dist(q.x, q.y, target.x, target.y);
      if (d < bd) { bd = d; best = q; }
    });
    return best;
  };

  // The captain gives a direct order to one teammate. He may refuse (traits, tiredness).
  Match.prototype.teamCommand = function (team, mate, kind) {
    if (!mate || mate === team.user || (!team.user && mate === team.captain)) return false;
    if (team.cmdCool > 0) { this.sfx('refuse'); return false; }     // still waiting on the last order
    var chance = team.obeyChance(mate);
    if (kind === 'shoot') chance = Math.max(chance, 0.35 + mate.tr.selfish * 0.04);    // selfish players love to shoot
    if (kind === 'pass' || kind === 'cross') chance = U.clamp(chance - mate.tr.selfish * 0.01, 0.05, 0.98);
    if (kind === 'slide' || kind === 'charge') chance = U.clamp(chance + (mate.tr.aggro - 8) * 0.02, 0.05, 0.98);
    var ok = U.chance(chance);
    var words = { pass: 'OK!', cross: 'OK!', shoot: 'YEAH!', slide: 'GO!', charge: 'GO!' };
    mate.say(ok ? words[kind] : 'NO!', ok ? '#80ff80' : '#ff6060');
    this.sfx('order');
    team.cmdCool = ok ? 12 : 45;
    mate.ai.cmd = ok ? { kind: kind, t: (kind === 'slide' || kind === 'charge') ? 100 : 40 } : null;
    this.cmdStats = this.cmdStats || { given: 0, obeyed: 0 };
    this.cmdStats.given++; if (ok) this.cmdStats.obeyed++;
    return ok;
  };

  // Short freeze on impact so hits feel heavy.
  Match.prototype.hitStop = function (n) {
    if (!this.cutin && !SKL.devNoHitStop) this.freezeT = Math.max(this.freezeT || 0, n);
  };

  // Push overlapping players apart so they don't stack.
  Match.prototype.separate = function () {
    var ps = this.allPlayers();
    for (var i = 0; i < ps.length; i++) {
      for (var j = i + 1; j < ps.length; j++) {
        var a = ps[i], b = ps[j];
        if (a.isDown() || b.isDown()) continue;
        var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 9 && d > 0.01) {
          var push = (9 - d) * 0.25;
          a.x -= dx / d * push; a.y -= dy / d * push;
          b.x += dx / d * push; b.y += dy / d * push;
        }
      }
    }
  };

  // ------------------------------------------------------------ ball control
  Match.prototype.resolveBall = function () {
    var ball = this.ball, self = this;
    if (ball.owner) {
      var o = ball.owner;
      if (this.state === 'play') {
        o.x = U.clamp(o.x, 3, FW - 3);
        o.y = U.clamp(o.y, 2, FH - 2);
      }
      var wob = (o.vx || o.vy) ? Math.sin(o.animT * 0.4) * 1.5 : 0;
      ball.x = U.clamp(o.x + o.facing * (8 + wob), 1, FW - 1);   // never behind the goal line
      ball.y = o.y + 1;
      ball.z = o.z + (o.z > 0.5 ? 5 : 0);
      if (o.isGK && this.inBox(o.team, o.x, o.y)) { ball.x = o.x + o.facing * 6; ball.z = o.z + 9; }      // in the gloves
      else if (o.mustPass && (o.y <= 2 || o.y >= FH - 2)) { ball.x = o.x; ball.z = o.z + 23; }          // throw-in, overhead
      ball.vx = o.vx; ball.vy = o.vy; ball.vz = 0;
      if (o.vx || o.vy) ball.spin += 0.3;
      return;
    }
    if (this.state === 'goal' || this.state === 'halftime' || this.state === 'fulltime') return;
    if (this.restartRun) return;                      // the ball waits for the restart taker

    this.superSaveScan();
    if (this.superSave) return;
    this.keeperCheck();
    if (this.superSave || ball.owner) return;
    if (ball.special) { this.specialCollisions(); return; }

    var best = null, bestD = 1e9;
    var ps = this.allPlayers();
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      if (!p.canTouchBall() || ball.ignore[p.id]) continue;
      var inOwnBox = p.isGK && this.inBox(p.team, ball.x, ball.y);
      var reachZ = inOwnBox ? 30 : 15;
      var rel = ball.z - p.z;
      if (rel < -6 || rel > reachZ) continue;
      var d = U.dist(p.x, p.y, ball.x, ball.y);
      var reach = inOwnBox ? 13 : 10;
      if (d > reach) continue;
      if (ball.shot && ball.shot.team !== p.team) {
        if (p.isGK && inOwnBox) continue;               // keeperCheck handles saves
        if (ball.speed() > 4.5) {
          // fast shot flying past: a block, or it whizzes by
          if (U.chance(0.25 + p.st.tackle * 0.015)) {
            ball.vx *= -0.3; ball.vy = U.rand(-2, 2); ball.vz = 2.2;
            ball.shot = null; ball.lastTouch = p; ball.ignore[p.id] = 12;
            this.sfx('hit'); this.burst(ball.x, ball.y, ball.z, '#ffffff', 6);
            return;
          }
          ball.ignore[p.id] = 25;
          continue;
        }
      }
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) this.gainBall(best);
  };

  Match.prototype.gainBall = function (p) {
    var ball = this.ball;
    if (!p.isGK && ball.speed() > 2.5) p.trapT = 7;          // cushions a hard ball
    var wasHigh = ball.z > 8;
    ball.setOwner(p);
    p.holdT = 0;
    if (p.isGK) p.catchT = 8;
    p.ai.thinkT = U.randInt(4, 10);
    if (p.isGK && this.inBox(p.team, p.x, p.y)) this.sfx('catch');
    else if (wasHigh) this.sfx('catch');
    // the PASS-ME order is fulfilled when the captain gets the ball
    if (p.team.order === 'PASSME' && p === p.team.captain) p.team.order = p.team.prevOrder || 'NORMAL';
  };

  Match.prototype.looseBall = function (from, vx, vy, vz) {
    this.ball.kick(from, vx, vy, vz);
  };

  Match.prototype.inBox = function (team, x, y) {
    var ownX = team.ownGoalX();
    return Math.abs(x - ownX) < 76 && y > SKL.GOAL_TOP - 40 && y < SKL.GOAL_BOTTOM + 40;
  };

  // A super shot's power fades with the distance it was struck from: full inside SUPER_FULL_RANGE of the defending
  // team's goal line, gone at SUPER_MAX_RANGE (the halfway line). Rolled once per shot: a 'spent' shot is read early by
  // the keeper (more reach), needs no super save and is always stopped in the duel. Penalties never fade.
  Match.prototype.superFade = function (team) {
    var b = this.ball, sp = b.special;
    if (!sp) return 0;
    if (sp.spent === undefined) {
      sp.fade = this.state === 'pk' || !b.shot ? 0 :
        U.clamp((Math.abs(b.shot.fromX - team.ownGoalX()) - SKL.SUPER_FULL_RANGE) / (SKL.SUPER_MAX_RANGE - SKL.SUPER_FULL_RANGE), 0, 1);
      sp.spent = sp.fade >= 1 || U.chance(sp.fade);
    }
    return sp.fade;
  };

  // Goalkeepers try to save shots aimed at their goal.
  Match.prototype.keeperCheck = function () {
    var ball = this.ball;
    if (!ball.shot) return;
    for (var i = 0; i < 2; i++) {
      var team = this.teams[i], gk = team.gk();
      if (ball.shot.team === team || ball.shot.checked === gk) continue;
      if (gk.isDown() || gk.state === 'hurt' || gk.saveCoolT > 0) continue;   // just saved: rebounds can be scored
      if (!this.inBox(team, ball.x, ball.y)) continue;
      var pkKick = this.state === 'pk';
      // a super shot's power fades with the distance it was struck from (full inside SUPER_FULL_RANGE, gone at the halfway
      // line): rolled once per shot, a spent shot is read early (more reach) and always stopped in the duel
      var sp = ball.special;
      if (sp) this.superFade(team);
      var fade = sp ? sp.fade : 0;
      if (sp && !sp.spent && sp.def.skipKeeper && sp.def.skipKeeper(this, gk, sp)) continue;
      var dx = Math.abs(ball.x - gk.x), dy = Math.abs(ball.y - gk.y);
      var rel = ball.z - gk.z;
      var reachY = pkKick ? (gk.dive > 0 ? 20 : 7) : 16 + fade * 26;   // penalties: guess the side and dive!
      var tight = ball.special && ball.special.tight;                // a shot bending in along the byline: the keeper is on his line
      if (dx > (tight ? 22 : 7) + fade * 8 + Math.abs(ball.vx) * 0.6 || dy > reachY || rel > 32 + fade * 16 || rel < -4) continue;
      ball.shot.checked = gk;
      this.saveStats = this.saveStats || { checks: 0, saves: 0 };
      this.saveStats.checks++;
      var st = gk.st, chanceSave;
      var fromDist = Math.abs(ball.shot.fromX - team.ownGoalX());
      var skill = (st.tackle + st.strength - 24) * 0.015;   // keeper quality
      if (ball.special) {
        // super shots: the keeper gets a hand to it and a push-back duel starts
        var by = ball.special.by;
        chanceSave = 0.08 + Math.max(0, st.tackle + st.strength - 22) * 0.011 + Math.max(0, fromDist - 110) / 600;
        chanceSave -= Math.max(0, by.st.shoot - 10) * 0.008;
        var sdf = ball.special.def;
        if (sdf.keeperMod) chanceSave += sdf.keeperMod(this, gk, ball.special);
        if (sdf.onKeeper) sdf.onKeeper(this, gk, ball.special);
        if (gk.staminaPct() < 0.25) chanceSave -= 0.05;
        if (pkKick) chanceSave += 0.15;                      // the keeper is set and waiting
        if (tight) chanceSave += 0.2;                         // from that angle he has the near post covered
        chanceSave = U.clamp(chanceSave, 0.03, 0.5);
        this.fadeStats = this.fadeStats || { shots: 0, spent: 0, far: 0 };
        this.fadeStats.shots++;
        if (sp.fade >= 1) this.fadeStats.far++;
        if (sp.spent) {                                       // struck from too far out: it has lost its power, he holds it
          this.fadeStats.spent++;
          this.notice('OUT OF POWER!', '#a0c8ff', 60);
          this.superStops = this.superStops || { tries: 0, stops: 0 };
          this.startDuel(gk, team, true, true);
          return;
        }
        var saved = U.chance(chanceSave);
        // a keeper with a super save left turns most of his saves into one (and finds a few more)
        if (this.canSuperSave(team) && (saved || U.chance(0.15))) { this.startSuperSave(gk, team); return; }
        // otherwise he stops 20-30% of super shots (keeper quality and the shot's own rules move it inside that band)
        // penalties: a set keeper does a little better (30-40%)
        if (!pkKick) saved = U.chance(U.clamp(0.25 + (chanceSave - 0.2) * 0.5, SKL.SUPER_STOP_MIN, SKL.SUPER_STOP_MAX));
        else saved = U.chance(U.clamp(0.35 + (chanceSave - 0.35) * 0.5, SKL.PK_SUPER_STOP_MIN, SKL.PK_SUPER_STOP_MAX));
        this.superStops = this.superStops || { tries: 0, stops: 0 };
        this.superStops.tries++; if (saved) this.superStops.stops++;
        this.startDuel(gk, team, saved);
        return;
      } else if (pkKick) {
        chanceSave = 0.55 + skill - (dy / reachY) * 0.2;
        chanceSave = U.clamp(chanceSave, 0.2, 0.85);
      } else {
        chanceSave = 1.12 + skill;
        chanceSave -= Math.max(0, ball.speed() - 5) * 0.07;   // power
        chanceSave -= (dy / 16) * 0.25;                       // placement / full-stretch dive
        if (fromDist < 50) chanceSave -= 0.12;                // point blank
        if (fromDist > 100) chanceSave += (fromDist - 100) / 200;
        chanceSave = U.clamp(chanceSave, 0.08, 0.97);
      }
      if (gk.staminaPct() < 0.25) chanceSave -= 0.15;
      chanceSave += SKL.AI.tuneFor(this, team).keeperBonus;
      var dirOut = team.attackDir;
      // how the keeper goes for it: leap for a high ball he is under, full-stretch dive toward the ball's side,
      // or stand big when it comes straight at him
      var sideY = ball.y - gk.y + ball.vy * 5, reachDir = Math.abs(sideY) < 4 ? 0 : U.sign(sideY);   // where it is going
      var diveKind = rel > 12 && !reachDir ? 'jump' : reachDir ? 'side' : 'block';
      var alreadyDiving = gk.state === 'dive';                     // penalty: he guessed already
      if (U.chance(chanceSave)) {
        this.saveStats.saves++;
        if (this.state !== 'pk') this.pst(gk).saves++;
        this.sfx('save');
        if (rel > 17) { if (!alreadyDiving) gk.keeperDive(this, reachDir, 'jump'); this.keeperPunch(gk); this.saveCooldown(gk); return; }   // high ball: fist it away
        if (ball.speed() < 6.6 && U.chance(0.7)) {
          if (!alreadyDiving && diveKind === 'side') gk.keeperDive(this, reachDir, 'side', Math.min(1, Math.abs(sideY) / 14));
          else if (!alreadyDiving && diveKind === 'jump') gk.keeperDive(this, 0, 'jump');
          this.gainBall(gk);
          gk.mustPass = false;
          this.notice('SAVED BY ' + gk.data.short, '#80ffff', 70);
        } else if (ball.speed() > 6 && U.chance(0.3)) {
          // fingertips: pushed wide of the post, behind for a corner
          var cy = (SKL.GOAL_TOP + SKL.GOAL_BOTTOM) / 2, sd = ball.y === cy ? U.pick([-1, 1]) : U.sign(ball.y - cy);
          ball.kick(gk, -dirOut * 0.6, sd * U.rand(3.2, 3.8), 2.4);
          ball.lastTouch = gk; this.saveCooldown(gk);
          this.notice('TIPPED WIDE!', '#80ffff', 60);
        } else {
          ball.kick(gk, dirOut * U.rand(1.5, 3), U.rand(-2.5, 2.5), 2.5);
          ball.lastTouch = gk; this.saveCooldown(gk);
          this.notice('PARRIED!', '#80ffff', 60);
        }
        if (!alreadyDiving && !gk.hasBallFlag && this.ball.owner !== gk) gk.keeperDive(this, reachDir, diveKind, Math.min(1, Math.abs(sideY) / 12));
        return;
      } else {
        // beaten: he still goes full stretch, just too late
        if (!alreadyDiving) gk.keeperDive(this, reachDir || U.pick([-1, 1]), diveKind === 'jump' ? 'jump' : 'side', 1);
        ball.ignore[gk.id] = 40;
      }
    }
  };

  // Keeper punches a high ball clear (and may uppercut an attacker who is too close).
  // after a save that does not end in his hands the keeper needs a moment: rebounds can be scored
  Match.prototype.saveCooldown = function (gk) {
    gk.saveCoolT = SKL.KEEPER_SAVE_COOL;
    this.ball.ignore[gk.id] = Math.max(this.ball.ignore[gk.id] || 0, SKL.KEEPER_SAVE_COOL);
  };

  Match.prototype.keeperPunch = function (gk) {
    var team = gk.team, dir = team.attackDir, b = this.ball, self = this;
    this.saveStats = this.saveStats || { checks: 0, saves: 0 };
    var side = b.y < SKL.FIELD_H / 2 ? -1 : 1;
    b.kick(gk, dir * U.rand(2.2, 3.4), side * U.rand(1.0, 2.2), U.rand(3, 4));
    b.lastTouch = gk;
    gk.punchPose = 10; gk.facing = dir; gk.dive = 0;
    this.sfx('hit');
    this.particles.push({ impact: true, float: true, x: b.x, y: b.y + 0.5, z: b.z, life: 9, color: '#ffffff', size: 7 });
    this.notice('PUNCHED CLEAR! ' + gk.data.short, '#80ffff', 60);
    this.otherTeam(team).onField.forEach(function (q) {
      if (q.isDown() || q.invuln > 0 || U.dist(q.x, q.y, gk.x, gk.y) > 22) return;
      if (!q.airborne() && !U.chance(0.5)) return;              // an attacker jumping for the same ball always gets it
      self.hit(gk, q, 'punch');
      self.textPop(q, 'UPPERCUT!', '#ffd040');
      self.saveStats.uppercuts = (self.saveStats.uppercuts || 0) + 1;
    });
    this.saveStats.punches = (this.saveStats.punches || 0) + 1;
  };

  // ---------------------------------------------------- keeper vs super shot
  Match.prototype.startDuel = function (gk, team, saved, spent) {   // spent: a shot out of power, he holds it
    var ball = this.ball;
    var goalDir = -team.attackDir;                           // towards the keeper's own net
    var lineX = team.ownGoalX(), heavy = ball.special && ball.special.def.heavy;
    if (heavy && saved && !spent && gk.staminaPct() < 0.35) { saved = false; this.notice('CARRIED OVER THE LINE!', '#ff6070', 90); }   // a tired keeper is driven back into the net
    this.duel = { gk: gk, team: team, saved: saved, spent: !!spent, t: 0, T: heavy ? 32 : 26, goalDir: goalDir, heavy: heavy, by: ball.special && ball.special.by, s: ball.special,
      startX: gk.x, endX: saved ? gk.x + goalDir * Math.max(4, Math.abs(lineX - gk.x) * (heavy ? 0.85 : 0.55)) : lineX + goalDir * 3,
      z: U.clamp(ball.z, 4, 20), y: U.clamp(U.clamp(ball.y, gk.y - 8, gk.y + 8), SKL.GOAL_TOP + 5, SKL.GOAL_BOTTOM - 5) };
    gk.setState('wait');
    gk.facing = team.attackDir;
    gk.blockPose = 1;
    gk.y = this.duel.y - 1;
    ball.vx = ball.vy = ball.vz = 0;
    this.saveStats.duels = (this.saveStats.duels || 0) + 1;
    this.hitStop(4);
    this.shake(5);
    this.sfx('save');
    this.particles.push({ ring: true, x: gk.x - goalDir * 6, y: gk.y, z: this.duel.z, r: 3, dr: 1.6, life: 14, color: ball.special.def.color });
  };

  Match.prototype.duelTick = function () {
    var D = this.duel, gk = D.gk, ball = this.ball, def = ball.special ? ball.special.def : null;
    D.t++;
    var f = D.t / D.T;
    // the keeper slides back; if he wins he digs in and stops
    var ease = D.saved ? Math.sin(Math.min(1, f * 1.25) * Math.PI / 2) : f * f * 0.4 + f * 0.6;
    gk.x = U.lerp(D.startX, D.endX, ease);
    gk.vx = 0; gk.vy = 0; gk.z = 0;
    gk.blockPose = 1;
    gk.blockShake = (D.t & 1) ? 1 : -1;
    // push and shove: the shot surges at his gloves and is shoved back; whoever is winning gains ground at the end
    var surge = Math.sin(D.t * 0.55) * 2.2 * (1 - f * 0.5);
    ball.x = gk.x - D.goalDir * (7 - surge) + gk.blockShake * 0.5;
    if (D.t % 11 === 5 && !this.silent) {                                  // a thump where it meets his gloves
      this.particles.push({ impact: true, float: true, x: gk.x - D.goalDir * 4, y: gk.y + 0.5, z: D.z + 2, life: 6, color: '#ffffff', size: 5 });
      this.particles.push({ ring: true, x: gk.x - D.goalDir * 4, y: gk.y, z: D.z + 2, r: 2, dr: 1.4, life: 9, color: def ? def.color : '#ffffff' });
    }
    ball.y = gk.y + 1; ball.z = D.z;
    ball.spin += 1.2;
    var col = def ? def.color : '#ffffff';
    if (D.t % 2 === 0) {
      this.particles.push({ x: ball.x, y: ball.y, z: ball.z, vx: -D.goalDir * U.rand(0.5, 2.2), vy: U.rand(-1.2, 1.2), vz: U.rand(0.5, 2.5), life: 16, color: col, size: 2 });
      this.particles.push({ x: gk.x + D.goalDir * 4, y: gk.y + U.rand(-3, 3), z: 0, vx: -D.goalDir * U.rand(0.2, 1), vy: U.rand(-0.4, 0.4), vz: U.rand(0.4, 1.2), life: 18, color: '#a08860', size: 2 });
    }
    this.shake(2);
    if (D.t % 6 === 0) this.sfx('bounce');
    if (D.t < D.T) return;

    // result
    this.duel = null;
    gk.blockPose = 0; gk.blockShake = 0;
    gk.setState('normal');
    if (D.saved) {
      this.saveStats.saves++;
      if (this.state !== 'pk') this.pst(gk).saves++;
      this.saveStats.duelSaves = (this.saveStats.duelSaves || 0) + 1;
      ball.special = null;
      if (D.spent) {                                           // out of power: he gathers it in his arms
        ball.vx = ball.vy = ball.vz = 0; ball.z = 0;
        this.gainBall(gk); gk.mustPass = false;
        this.notice('HELD! ' + gk.data.short, '#80ffff', 80);
        this.duelShatter(D, def, false);
        this.sfx('save');
        return;
      }
      ball.kick(gk, -D.goalDir * U.rand(0.6, 1.4), U.rand(-1.5, 1.5), 4.2);
      var pr = def && def.onParry && def.onParry(this, gk, ball, D), held = pr === 'held';   // some shots decide where the parry goes
      ball.lastTouch = gk;
      if (pr === 'in' && D.by) {                               // off the woodwork and in: still the shooter's goal
        ball.lastTouch = D.by;
        this.allPlayers().forEach(function (q) { ball.ignore[q.id] = 30; });
        gk.hurt(this, (def && def.recoverT) || 30, D.goalDir * 0.8); gk.dive = 0;
        this.hitStop(5); this.shake(5);
        return;
      }
      // stopped: the ball drops dead just in front of the goal, the keeper is knocked back into his net for a second
      var lineX = D.team.ownGoalX();
      ball.x = gk.x - D.goalDir * 9; ball.z = Math.min(ball.z, 8);
      ball.kick(gk, -D.goalDir * U.rand(0.3, 0.8), U.rand(-0.6, 0.6), 1.0);
      ball.lastTouch = gk;
      gk.takeDamage(def ? def.power * 2 : 10);
      gk.x = lineX + D.goalDir * 5;
      gk.knockDown(this, SKL.SUPER_STOP_FALL, D.goalDir * 0.4, true);
      gk.dive = 0;
      this.saveCooldown(gk);
      this.notice('STOPPED! ' + gk.data.short, '#80ffff', 100);
      if (def && def.onStop) def.onStop(this, gk, ball, D);   // some shots send the rebound their own way
      this.burst(ball.x, ball.y, ball.z, '#ffffff', 16);
      this.duelShatter(D, def, false);
      this.hitStop(6);
      this.shake(6);
      this.sfx('knock');
    } else {
      this.duelShatter(D, def, true);
      ball.special = null;
      if (ball.shot) ball.shot.duelGoal = true;
      ball.vx = D.goalDir * 6; ball.vy = 0; ball.vz = 0.4;
      var self = this;
      this.allPlayers().forEach(function (q) { ball.ignore[q.id] = 30; });   // nothing stops it now
      ball.vy = (U.lerp(SKL.GOAL_TOP, SKL.GOAL_BOTTOM, 0.5) - ball.y) * 0.02;
      gk.takeDamage(def ? def.power * 2 : 10);
      gk.knockDown(this, 90, D.goalDir * 4);     // blown into the net
      gk.vz = 2.6;
      this.hitStop(5);
    }
  };

  // The end of a duel: the shot's creature breaks apart in its own colours. Beaten keeper: the pieces
  // fly on into the net; winning keeper: they burst back out toward the pitch.
  Match.prototype.duelShatter = function (D, def, goal) {
    if (this.silent || !def) return;
    var b = this.ball, cols = [def.color, '#ffffff', def.color], dir = goal ? D.goalDir : -D.goalDir;
    for (var i = 0; i < 26; i++) {
      var a = U.rand(-1.2, 1.2), sp = U.rand(1.2, 3.6);
      this.particles.push({ x: b.x, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-2, 6), vx: dir * Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5,
        vz: U.rand(0.4, 2.6), life: U.randInt(14, 26), color: cols[i % 3], size: i % 4 ? 2 : 3 });
    }
    this.particles.push({ ring: true, x: b.x, y: b.y, z: b.z + 3, r: 3, dr: 2.2, life: 14, color: def.color });
    this.particles.push({ impact: true, float: true, x: b.x, y: b.y + 0.5, z: b.z + 3, life: 10, color: def.color, size: 10 });
    if (goal) this.particles.push({ text: 'BURST THROUGH!', x: D.gk.x, y: D.gk.y, z: 40, vx: 0, vy: 0, vz: 0.25, life: 45, max: 45, color: def.color, float: true });
  };

  // A special shot knocks over opponents in its path.
  Match.prototype.specialCollisions = function () {
    var ball = this.ball, s = ball.special, self = this;
    var shooterTeam = s.by.team;
    this.otherTeam(shooterTeam).onField.forEach(function (p) {
      if (!ball.special || p.isGK || p.isDown() || ball.ignore[p.id]) return;
      if (U.dist(p.x, p.y, ball.x, ball.y) > (s.def.reach || 10)) return;
      if (Math.abs(ball.z - (p.z + 10)) > 15) return;
      ball.ignore[p.id] = 60;
      // a shot's own rule for defenders: true = handled, 'block' = stopped without knocking him over
      var r = s.def.hitDefender ? s.def.hitDefender(self, p, ball, s) : false;
      if (r === true) return;
      var blocked = r === 'block' || (!s.def.pierce && p.st.strength >= 13 && U.chance(0.1));
      if (r !== 'block') {
        p.takeDamage(s.def.power * 2);
        p.knockDown(self, 70, s.dir * 3);
        p.flashT = 4;
        self.hitStop(3);
        self.burst(p.x, p.y, 10, s.def.color, 10);
      }
      if (blocked) {
        ball.special = null;
        ball.kick(p, -s.dir * 2, U.rand(-1.5, 1.5), 3);
        self.notice(p.data.short + (s.def.blockText || ' BLOCKS IT!'), '#ffffff', 70);
      }
    });
  };

  // Keeper grabs the ball from an attacker's feet.
  Match.prototype.keeperGrab = function (gk, from) {
    if (from.airborne()) return;
    this.gainBall(gk);
    from.hurt(this, 20, -gk.team.attackDir * -1.5);
    this.notice(gk.data.short + ' SMOTHERS IT', '#80ffff', 60);
  };

  // ---------------------------------------------------------------- combat
  Match.prototype.findPunchTarget = function (p) {
    var best = null, bd = 1e9;
    this.otherTeam(p.team).onField.forEach(function (q) {
      if (q.isDown()) return;
      var dx = q.x - p.x, dy = q.y - p.y;
      if (Math.abs(dy) > 10 || Math.abs(dx) > 20) return;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 20) return;
      if (dx * p.facing < -4 && d > 10) return;   // behind us
      if (d < bd) { bd = d; best = q; }
    });
    return best;
  };

  Match.prototype.resolvePunch = function (p) {
    var q = p.punchTarget;
    if (!q || q.isDown()) return;
    var dx = q.x - p.x, dy = q.y - p.y;
    if (Math.abs(dx) > 22 || Math.abs(dy) > 11) return;
    this.hit(p, q, 'punch');
  };

  Match.prototype.resolveCharge = function (p) {
    var self = this;
    var opps = this.otherTeam(p.team).onField;
    for (var i = 0; i < opps.length; i++) {
      var q = opps[i];
      if (q.isDown() || q.invuln > 0) continue;
      if (U.dist(p.x, p.y, q.x, q.y) < 11 && Math.abs(q.z - p.z) < 12) {
        self.hit(p, q, 'charge');
        p.stateT = Math.min(p.stateT, 6);
        p.vx *= 0.3; p.vy *= 0.3;
        return;
      }
    }
    // a charge can also bump a loose ball along
    var b = this.ball;
    if (!b.owner && !b.special && b.z < 10 && !b.ignore[p.id] && U.dist(p.x, p.y, b.x, b.y) < 9) {
      this.gainBall(p);
    }
  };

  Match.prototype.hit = function (p, q, kind) {
    if (q.isDown() || q.invuln > 0) return;
    if (this.duel && this.duel.gk === q) return;
    var ball = this.ball;
    var push = p.facing * (1.8 + p.st.strength * 0.1);
    if (q.isGK && ball.owner === q) {           // keepers holding the ball are protected
      q.hurt(this, 10, push * 0.3);
      return;
    }
    var hadBall = ball.owner === q;
    var dmg = (6 + p.st.strength * 0.9 + U.rand(0, 4)) * (kind === 'charge' ? 1.1 : 1);
    dmg *= U.clamp(1.15 - q.st.strength * 0.02, 0.8, 1.2) * SKL.Env.damageMul(this);
    var out = q.takeDamage(dmg);
    this.burst(q.x, q.y, 14, '#ffffff', 6);
    this.impactStar(q, kind);
    this.shake(2);
    q.flashT = 4;
    if (out) { q.knockDown(this, 140, push * 1.3 * 1.5); this.hitStop(5); }
    else if (dmg > 18 || U.chance(0.22)) { q.knockDown(this, 60, push * 1.5); this.hitStop(4); }
    else {
      this.hitStop(2);
      q.hurt(this, 22, push * 0.7);
      if (ball.owner === q && U.chance(0.55 + (p.st.strength - q.st.strength) * 0.04)) {
        this.looseBall(q, push * 0.5, U.rand(-1, 1), 1);
      }
    }
    if (hadBall && ball.owner !== q && this.state !== 'pk') this.pst(p).tackles++;   // he won it off the carrier
  };

  Match.prototype.resolveSlide = function (p) {
    if (p.hitDone) return;
    var ball = this.ball;
    var opps = this.otherTeam(p.team).onField;
    var dirX = U.sign(p.vx) || p.facing;
    for (var i = 0; i < opps.length; i++) {
      var q = opps[i];
      if (q.isDown() || q.invuln > 0) continue;
      if (U.dist(p.x, p.y, q.x, q.y) > 11) continue;
      if (q.z > 6) continue;                          // jumped over it!
      p.hitDone = true;
      if (ball.owner === q) {
        if (q.isGK && this.inBox(q.team, q.x, q.y)) { q.hurt(this, 8, 0); return; }
        var atk = p.st.tackle + p.st.strength * 0.5 + U.rand(0, 7);
        var def = q.st.strength * 0.6 + q.st.speed * 0.4 + U.rand(0, 7);
        if (atk >= def) {
          if (this.state !== 'pk') this.pst(p).tackles++;
          var power = p.st.tackle + p.st.strength, resist = q.st.strength * 2;
          var out = q.takeDamage(6);
          this.burst(q.x, q.y, 4, '#d0ffa0', 8);
          q.flashT = 4;
          this.impactStar(q, 'slide');
          if (power - resist >= 6 || out) { q.knockDown(this, out ? 120 : 70, dirX * 3); this.hitStop(4); }
          else {
            this.hitStop(2);
            this.looseBall(q, p.vx * 0.6 + dirX, p.vy * 0.6, 1);
            q.hurt(this, 22, dirX * 1.2);
          }
          this.ball.ignore[p.id] = 0;
          delete this.ball.ignore[p.id];
        } else {
          p.setState('down', 36);                     // missed – tackler tumbles
          this.sfx('hit');
        }
      } else {
        q.takeDamage(5);
        q.flashT = 4;
        this.impactStar(q, 'slide');
        if (U.chance(0.5)) { q.knockDown(this, 50, dirX * 2.25); this.hitStop(4); } else { q.hurt(this, 18, dirX); this.hitStop(2); }
      }
      return;
    }
    // poke away a loose ball
    if (!ball.owner && !ball.special && ball.z < 6 && !ball.ignore[p.id] && U.dist(p.x, p.y, ball.x, ball.y) < 11) {
      ball.kick(p, p.vx * 0.9, p.vy * 0.9, 0.6);
      ball.ignore[p.id] = 8;
      p.hitDone = true;
    }
  };

  // ------------------------------------------------------------- passing
  // kind: 'short', 'long' or 'auto'. dx/dy: requested direction (may be 0).
  Match.prototype.findPassTarget = function (p, dx, dy, kind) {
    var team = p.team, self = this;
    var hasDir = !!(dx || dy);
    var l = Math.sqrt(dx * dx + dy * dy) || 1;
    var ndx = hasDir ? dx / l : p.facing, ndy = hasDir ? dy / l : 0;
    var best = null, bestScore = -1e9;
    var opps = this.otherTeam(team).onField;
    var humanPasser = !!team.user && p === team.user;
    team.onField.forEach(function (q) {
      if (q === p || q.isDown() || q.isGK) return;
      var vx = q.x - p.x, vy = q.y - p.y, d = Math.sqrt(vx * vx + vy * vy);
      if (d < 18) return;
      if (team.xToFx(q.x) < 0.09) return;                         // never pass across our own goal mouth
      if (p.isGK && vx * team.attackDir < 10) return;             // keeper only passes forward
      var cos = (vx * ndx + vy * ndy) / d;
      var open = 80;
      opps.forEach(function (o) { var od = U.dist(o.x, o.y, q.x, q.y); if (od < open) open = od; });
      var lane = self.laneBlocked(p, q, opps);
      var score;
      if (kind === 'auto') {
        score = open / 25 + (vx * team.attackDir) / 60 - d / 175 - (lane ? 1.5 : 0);
      } else {
        if (humanPasser && cos < 0.25) return;
        score = cos * 3 + open / 35 - (lane && kind === 'short' ? 1 : 0);
        score -= kind === 'short' ? d / 120 : Math.abs(d - 150) / 110;
      }
      if (score > bestScore) { bestScore = score; best = q; }
    });
    return best;
  };

  Match.prototype.laneBlocked = function (a, b, opps) {
    var vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy;
    for (var i = 0; i < opps.length; i++) {
      var o = opps[i];
      var t = ((o.x - a.x) * vx + (o.y - a.y) * vy) / len2;
      if (t < 0.1 || t > 0.9) continue;
      var px = a.x + vx * t, py = a.y + vy * t;
      if (U.dist(px, py, o.x, o.y) < 10) return true;
    }
    return false;
  };

  // ------------------------------------------------------------ boundaries
  Match.prototype.checkBoundaries = function () {
    var b = this.ball;
    if (b.owner) return;
    var t0 = this.teams[0], t1 = this.teams[1];
    if (b.x < 0 || b.x > FW) {
      var left = b.x < 0;
      var defTeam = t0.ownGoalX() === (left ? 0 : FW) ? t0 : t1;
      var attTeam = this.otherTeam(defTeam);
      // off the woodwork: a post (either side) or the underside of the crossbar sends it back out
      var GTp = SKL.GOAL_TOP, GBp = SKL.GOAL_BOTTOM, GHp = SKL.GOAL_HEIGHT;
      var postY = Math.abs(b.y - GTp) < 3.5 ? GTp : Math.abs(b.y - GBp) < 3.5 ? GBp : null;
      var onPost = postY !== null && b.z < GHp + 1, onBar = !onPost && b.y > GTp && b.y < GBp && b.z >= GHp - 2 && b.z < GHp + 2;
      if (!b.special && (onPost || onBar) && Math.abs(b.vx) > 1.5) {
        b.x = left ? 1 : FW - 1;
        b.vx = -b.vx * 0.5;
        if (onBar) { b.vz = -Math.abs(b.vz) * 0.4 - 0.4; b.z = GHp - 3; }
        else b.vy = (b.vy || 0) * 0.5 + (postY === GTp ? -0.9 : 0.9);          // glances away from the goal mouth
        this.woodworkHits = (this.woodworkHits || 0) + 1;
        this.woodwork = { side: left ? 0 : 1, post: onPost ? (postY === GTp ? 'far' : 'near') : 'bar', t: 16 };
        this.sfx('ting'); this.shake(4);
        this.particles.push({ impact: true, float: true, x: b.x, y: b.y + 0.5, z: b.z + 4, life: 9, color: '#ffffff', size: 7 });
        this.notice(onBar ? 'OFF THE BAR!' : 'OFF THE POST!', '#ffffff', 70);
        if (b.shot) b.shot = null;
        return;
      }
      if (b.y > SKL.GOAL_TOP && b.y < SKL.GOAL_BOTTOM && b.z < SKL.GOAL_HEIGHT) {
        this.scoreGoal(attTeam, b.lastTouch);
        return;
      }
      if (b.special) b.special = null;
      if (b.lastTouch && b.lastTouch.team === defTeam) {
        var cy = b.y < FH / 2 ? 1 : FH - 1;
        this.setupRestart('corner', attTeam, left ? 2 : FW - 2, cy);
      } else {
        this.setupRestart('goalkick', defTeam, 0, 0);
      }
      return;
    }
    if (b.y < -1 || b.y > FH + 1) {
      var lt = b.lastTouch ? b.lastTouch.team : t1;
      var throwTeam = this.otherTeam(lt);
      this.setupRestart('throw', throwTeam, U.clamp(b.x, 10, FW - 10), b.y < 0 ? 0 : FH);
    }
  };

  Match.prototype.scoreGoal = function (team, scorer) {
    team.score++;
    var own = scorer && scorer.team !== team;
    if (scorer && !own) scorer.goals++;
    if (this.state !== 'pk') {
      if (scorer && !own) this.pst(scorer).goals++;
      var cgk = this.otherTeam(team).gk(); if (cgk) this.pst(cgk).conceded++;
    }
    var minute = Math.floor((this.halfSeconds - this.clock) / 60) + (this.half === 2 ? Math.round(this.halfSeconds / 60) : 0) + 1;
    this.events.push({ team: team.index, scorer: scorer ? scorer.data.short : '?', name: scorer ? SKL.displayName(scorer.data) : '?',
      own: own, half: this.half, minute: minute });
    this.state = 'goal';
    this.stateT = 130;
    this.nextKickoff = this.otherTeam(team).index;
    this.ball.inNet = true;
    var superGoal = !!this.ball.special || !!(this.ball.shot && this.ball.shot.duelGoal);
    this.ball.special = null;
    this.ball.shot = null;
    this.netBulge = { side: this.ball.x < FW / 2 ? 0 : 1, t: superGoal ? 40 : 20 };
    this.showBanner(superGoal ? 'SUPER GOAL!!' : 'GOAL!!', superGoal ? '#ff8040' : '#ffff40', 160,
      (scorer ? SKL.displayName(scorer.data) : '') + (own ? ' (own goal)' : ''));
    if (superGoal) { this.flashT = 12; this.burst(this.ball.x, this.ball.y, this.ball.z, '#ffffff', 30); }
    this.sfx('goal');
    this.shake(6);
    this.burst(this.ball.x, this.ball.y, this.ball.z, '#ffff60', 20);
    // celebrations: the scorer does his team's routine, teammates pile on
    var style = team.data.celebration || ['backflip', 'kneeslide', 'airplane'][U.hash(team.data.id) % 3];
    team.onField.forEach(function (p) {
      if (p.isDown()) return;
      p.setState('celebrate');
      if (own || !scorer) p.celeb = null;
      else if (p === scorer) { p.celeb = { style: style, t: 0 }; p.facing = p.x < FW / 2 ? 1 : -1; if (style === 'backflip') p.animT = 29; }
      else if (!p.isGK) p.celeb = { style: 'join', target: scorer, t: 0 };
    });
    this.dejectTeam(this.otherTeam(team));
    if (superGoal) this.netTear = { side: this.netBulge.side, y: this.ball.y, z: U.clamp(this.ball.z, 6, SKL.GOAL_HEIGHT - 6) };
  };

  // The side that conceded (or lost) stops dead where it stands and cries; the keeper slumps on the turf.
  Match.prototype.dejectTeam = function (team) {
    team.onField.forEach(function (p) {
      if (p.isDown()) return;
      p.dejected = p.isGK ? 'gkslump' : 'cry';
      if (p.state === 'normal') { p.vx = 0; p.vy = 0; p.running = false; }
      p.input.mx = 0; p.input.my = 0; p.input.run = false;
    });
  };

  // Keep the ball inside the net after a goal.
  Match.prototype.ballInNet = function () {
    var b = this.ball;
    if (!b.inNet) return;
    var left = b.x < FW / 2;
    var backX = this.netTear ? 46 : 14;               // a torn net lets the ball fly out the back
    if (left) {
      if (b.x < -backX) { b.x = -backX; b.vx = -b.vx * 0.05; }
      if (b.x > -2) { b.x = -2; b.vx = 0; }           // never roll back out onto the pitch
    } else {
      if (b.x > FW + backX) { b.x = FW + backX; b.vx = -b.vx * 0.05; }
      if (b.x < FW + 2) { b.x = FW + 2; b.vx = 0; }
    }
    if (!this.netTear || Math.abs(b.x - (left ? 0 : FW)) < 14) b.y = U.clamp(b.y, SKL.GOAL_TOP + 2, SKL.GOAL_BOTTOM - 2);
    b.vy *= 0.8;
    if (b.z > SKL.GOAL_HEIGHT - 2) { b.z = SKL.GOAL_HEIGHT - 2; b.vz = 0; }
  };

  Match.prototype.endHalf = function () {
    this.duel = null;
    this.sfx('longWhistle');
    this.ball.special = null;
    if (this.half === 1) {
      this.state = 'halftime';
      this.showBanner('HALF TIME', '#ffffff', 120);
    } else if (this.teams[0].score === this.teams[1].score && !this.cfg.noShootout) {
      this.startShootout();
    } else {
      this.state = 'fulltime';
      this.showBanner('FULL TIME', '#ffffff', 120);
      var s0 = this.teams[0].score, s1 = this.teams[1].score;
      if (s0 !== s1) {                                    // winners jump for joy, losers hang their heads
        var win = this.teams[s0 > s1 ? 0 : 1];
        win.onField.forEach(function (p) { if (!p.isDown()) { p.setState('celebrate'); p.celeb = null; } });
        this.dejectTeam(this.otherTeam(win));
      }
    }
  };

  // Half time: both teams stroll off toward the tunnel in the middle of the far touchline.
  Match.prototype.walkOff = function () {
    var self = this;
    this.allPlayers().forEach(function (p) {
      if (p.state !== 'normal') { p.setState('normal'); p.z = 0; p.vz = 0; p.kickPose = 0; }
      var tx = FW / 2 + (p.team.index ? 8 : -8) + (p.slot - 2.5) * 2, ty = -10;
      var dx = tx - p.x, dy = ty - p.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1) { p.vx = p.vy = 0; return; }
      var sp = Math.min(d, 0.85);
      p.vx = dx / d * sp; p.vy = dy / d * sp; p.running = false;
      if (Math.abs(dx) > 3) p.facing = dx > 0 ? 1 : -1;
      p.x += p.vx; p.y += p.vy; p.animDist = (p.animDist || 0) + sp; p.animT++;
    });
    this.camX += ((FW - SKL.VIEW_W) / 2 - this.camX) * 0.03;
    if (this.ball.owner) this.ball.owner = null;
  };

  Match.prototype.startSecondHalf = function () {
    var self = this;
    this.half = 2;
    this.clock = this.halfSeconds;
    this.teams.forEach(function (t) {
      t.attackDir = -t.attackDir;
      t.roster.forEach(function (p) { p.stamina = Math.min(p.maxStamina, p.stamina + p.maxStamina * 0.3); p.supersHalf = 0; p.ssDone = null; });   // fresh super shots
      if (!t.human) autoSubs(t, self);
    });
    this.setupKickoff(1 - this.firstKickoff, true);
  };

  // CPU swaps up to two tired players at half time, always like for like:
  // a GK only for a GK, a DF for a DF, an MF for an MF, an FW for an FW.
  function autoSubs(team, match) {
    var made = 0;
    var tiredFirst = team.onField.map(function (p, i) { return { p: p, i: i }; })
      .filter(function (o) { return o.p.staminaPct() <= 0.6; })
      .sort(function (a, b) { return a.p.staminaPct() - b.p.staminaPct(); });
    for (var k = 0; k < tiredFirst.length && made < 2; k++) {
      var out = tiredFirst[k].p;
      var fresh = team.available().filter(function (b) { return b.data.pos === out.data.pos; })
        .sort(function (a, b) { return b.staminaPct() - a.staminaPct(); })[0];
      if (fresh && fresh.staminaPct() > out.staminaPct() + 0.2 && team.substitute(tiredFirst[k].i, fresh, match)) made++;
    }
  }
  Match.autoSubs = autoSubs;

  // During the match, at a stoppage, a CPU team makes at most one change (always like for like):
  // - first half: only a player who is nearly finished (below SUB_FIRST_HALF stamina), keeping 3 subs for later;
  // - second half: any tired player (below SUB_TIRED), and it uses all its subs on a schedule - by SUB_ALL_BY of the
  //   half every sub is used, each time replacing its most tired outfield player who has a fresher like-for-like sub.
  Match.prototype.cpuSubsAtStoppage = function () {
    var self = this;
    this.teams.forEach(function (team) {
      if (team.human || team.subsLeft() <= 0) return;
      var first = self.half === 1;
      if (first && team.subsLeft() <= 3) return;              // save changes for the second half
      var limit = first ? SKL.SUB_FIRST_HALF : SKL.SUB_TIRED;
      var progress = first ? 0 : U.clamp(1 - self.clock / self.halfSeconds, 0, 1);
      var target = first ? 0 : Math.ceil(SKL.MAX_SUBS * Math.min(1, progress / SKL.SUB_ALL_BY));
      var behind = !first && team.subsMade < target;
      var cands = team.onField.map(function (p, i) { return { p: p, i: i }; })
        .filter(function (o) { return !o.p.hasBallFlag && self.ball.owner !== o.p; })
        .sort(function (a, b) { return a.p.staminaPct() - b.p.staminaPct(); });
      for (var k = 0; k < cands.length; k++) {
        var o = cands[k], tired = o.p.staminaPct() < limit;
        // the schedule never swaps the keeper just for freshness, nor a player who came on as a sub
        if (!tired && (!behind || o.p.isGK || o.p.subbedOn)) continue;
        var fresh = team.available().filter(function (b) { return b.data.pos === o.p.data.pos; })
          .sort(function (a, b) { return b.staminaPct() - a.staminaPct(); })[0];
        // a tired player needs a much fresher replacement; the schedule only needs one at least as fresh
        // (defenders barely tire, so their bench men would otherwise never come on)
        if (fresh && fresh.staminaPct() >= o.p.staminaPct() + (tired ? 0.35 : 0)) { team.substitute(o.i, fresh, self); return; }
      }
      // behind schedule with no like-for-like change left (2 MF on the bench, 1 in the team): a spare MF comes on for the
      // most tired forward
      if (!behind) return;
      var fw = cands.filter(function (o) { return o.p.data.pos === 'FW' && !o.p.subbedOn; })[0];
      var mf = team.available().filter(function (b) { return b.data.pos === 'MF'; })
        .sort(function (a, b) { return b.staminaPct() - a.staminaPct(); })[0];
      if (fw && mf && mf.staminaPct() > fw.p.staminaPct() + 0.05) team.substitute(fw.i, mf, self);
    });
  };

  Match.prototype.result = function () {
    return {
      home: this.teams[0].data.id, away: this.teams[1].data.id,
      homeScore: this.teams[0].score, awayScore: this.teams[1].score,
      events: this.events.slice(),
      pk: this.pkScore ? this.pkScore.slice() : null,
      shots: [this.teams[0].shots, this.teams[1].shots],
      teamData: [this.teams[0].data, this.teams[1].data],                 // as worn (the away side in its away kit)
      playerStats: this.playerStats(),
      captains: [this.teams[0].captain.data, this.teams[1].captain.data]
    };
  };

  // ------------------------------------------------------------ hooks & fx
  Match.prototype.onBallKicked = function (p, kind) {
    if (kind === 'shoot' && this.state !== 'pk') p.team.shots++;      // match shots only, not shootout kicks
    if (this.state !== 'pk') { if (kind === 'shoot') this.pst(p).shots++; else if (kind === 'pass') this.pst(p).passes++; }
  };

  Match.prototype.onSpecial = function (p, def) {
    if (this.state !== 'pk') { p.team.shots++; this.pst(p).shots++; }
    this.cutin = { p: p, def: def, t: 0, dur: 64 };
    this.freezeT = 64;                    // about 2.1 real seconds of cut-in
    this.sfx('special');
    if (!this.silent && SKL.touch) SKL.touch.buzz(40);   // phones: a short buzz for a super shot
  };

  Match.prototype.showBanner = function (text, color, t, sub) {
    this.banner = { text: text, color: color, t: t, max: t, sub: sub || '' };
  };

  Match.prototype.notice = function (text, color, t) {
    this.notices.push({ text: text, color: color || '#fff', t: t || 80 });
    if (this.notices.length > 3) this.notices.shift();
  };

  // Small floating word above a player.
  Match.prototype.textPop = function (p, text, color) {
    this.particles.push({ text: text, float: true, x: p.x, y: p.y, z: p.z + 34, vz: 0.5, life: 34, color: color || '#ffffff' });
  };

  // A comic "impact" flash where a hit lands.
  Match.prototype.impactStar = function (q, kind) {
    this.particles.push({ impact: true, float: true, x: q.x, y: q.y + 0.5, z: q.z + 14, life: 9, color: kind === 'slide' ? '#d0ffa0' : '#ffffff', size: 7 });
  };

  Match.prototype.shake = function (n) { this.shakeT = Math.max(this.shakeT, n * 3); };

  // colour of dust kicked up from this pitch
  Match.prototype.dustColor = function () {
    var e = this.env || {};
    if (e.weather === 'RAIN' || e.weather === 'STORM') return '#c8e4ff';
    return e.pitch === 'SAND' ? '#ead69c' : e.pitch === 'STREET' ? '#b8b8b8' : '#cfdca0';
  };

  Match.prototype.burst = function (x, y, z, color, n) {
    for (var i = 0; i < n; i++) {
      this.particles.push({
        x: x, y: y, z: z, vx: U.rand(-1.6, 1.6), vy: U.rand(-0.8, 0.8), vz: U.rand(0.5, 2.6),
        life: U.randInt(16, 30), color: color, size: U.chance(0.3) ? 2 : 1
      });
    }
  };

  Match.prototype.updateEffects = function () {
    if (this.woodwork && --this.woodwork.t <= 0) this.woodwork = null;
    if (this.shakeT > 0) this.shakeT--;
    if (this.flashT > 0) this.flashT--;
    if (this.banner && --this.banner.t <= 0) this.banner = null;
    if (this.notices.length && --this.notices[0].t <= 0) this.notices.shift();
    var ps = this.particles;
    for (var i = ps.length - 1; i >= 0; i--) {
      var q = ps[i];
      if (q.max === undefined) q.max = q.life;
      if (q.ring) { q.r += q.dr; }
      else {
        q.x += q.vx || 0; q.y += q.vy || 0; q.z += q.vz || 0;
        if (q.float) { q.vz *= 0.92; q.vx = (q.vx || 0) * 0.94; q.vy = (q.vy || 0) * 0.94; }
        else q.vz -= q.grav || 0.12;
        if (q.z < 0) {
          q.z = 0; q.vz = 0; q.vx *= 0.7; q.vy *= 0.7;
          if (q.onLand) { var f = q.onLand; q.onLand = null; f(this, q); ps.splice(i, 1); continue; }   // a dropped bomb goes off
        }
      }
      if (--q.life <= 0) ps.splice(i, 1);
    }
    if (this.netBulge && --this.netBulge.t <= 0) this.netBulge = null;
    // special shot effects (particles, shake...) – see js/game/specialfx.js
    var b = this.ball;
    if (b.special && !this.cutin && SKL.SpecialFX && SKL.SpecialFX[b.special.id]) {
      var fx = SKL.SpecialFX[b.special.id];
      if (fx.update) fx.update(this, b, b.special);
    }
  };

  Match.prototype.updateCamera = function () {
    var b = this.ball;
    var lookAhead = b.owner ? b.owner.facing * 30 : b.vx * 8;
    var target = b.x + lookAhead - SKL.VIEW_W / 2;
    target = U.clamp(target, -56, FW + 56 - SKL.VIEW_W);
    this.camX += (target - this.camX) * 0.09;
  };

  SKL.Match = Match;
})();
