// A footballer on the pitch: movement, stamina, states and actions.
(function () {
  var U = SKL.util, P = SKL.PHYS;
  var nextId = 1;

  function Player(data, team) {
    this.id = nextId++;
    this.data = data;
    this.team = team;
    this.st = data.stats;
    this.tr = data.traits;
    this.isGK = false;       // decided by the lineup slot
    this.slot = -1;          // 0 = goalkeeper, 1..5 = formation slot, -1 = bench
    this.isCaptain = false;
    this.maxStamina = 50 + this.st.stamina * 5;
    this.stamina = this.maxStamina;
    this.ap = SKL.Sprites.appearance(data, team.data);    // hair, beard, face...
    this.goals = 0;
    this.style = 'FREE';     // FREE | PASS | SHOOT (set on the lineup / half-time screens)
    this.resetState(0, 0);
  }

  Player.prototype.resetState = function (x, y) {
    this.x = x; this.y = y; this.z = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.facing = 1;
    this.state = 'normal'; this.stateT = 0;
    this.animT = 0;
    this.kickCool = 0;
    this.invuln = 0;
    this.input = { mx: 0, my: 0, run: false };
    this.hitDone = false;
    this.mustPass = false;
    this.holdT = 0;
    this.bubble = null;
    this.ai = { thinkT: 0, tx: x, ty: y, actCool: 30, obeys: false, plan: null, dodgeY: 0 };
  };

  Player.prototype.staminaPct = function () { return this.stamina / this.maxStamina; };

  Player.prototype.speed = function (hasBall) {
    var s = 0.95 + this.st.speed * 0.055;
    if (this.staminaPct() < 0.25) s *= 0.78;
    if (hasBall) s *= 0.92;
    return s;
  };

  Player.prototype.shotPower = function () {
    var p = 4.8 + this.st.shoot * 0.19;
    if (this.staminaPct() < 0.25) p *= 0.82;
    return p;
  };

  Player.prototype.setState = function (s, t) { if (s !== 'celebrate') this.celeb = null; this.state = s; this.stateT = t || 0; this.hitDone = false; };

  // Can start a new action this tick?
  Player.prototype.free = function () { return this.state === 'normal'; };
  Player.prototype.airborne = function () { return this.state === 'jump' || this.z > 0.5; };
  Player.prototype.isDown = function () { return this.state === 'down' || this.state === 'getup'; };
  Player.prototype.canTouchBall = function () {
    return (this.state === 'normal' || this.state === 'jump' || this.state === 'charge') && this.kickCool <= 0;
  };

  Player.prototype.say = function (text, color) { this.bubble = { text: text, t: 70, color: color || '#fff' }; };

  Player.prototype.useStamina = function (n) { this.stamina = Math.max(0, this.stamina - n); };

  // ---------------------------------------------------------------- physics
  Player.prototype.update = function (match) {
    this.animT++;
    if (this.kickCool > 0) this.kickCool--;
    if (this.saveCoolT > 0) this.saveCoolT--;
    if (this.invuln > 0) this.invuln--;
    if (this.kickPose > 0) this.kickPose--;
    if (this.dive > 0) this.dive--;
    if (this.switchFlash > 0) this.switchFlash--;
    if (this.skidT > 0) this.skidT--;
    if (this.catchT > 0) this.catchT--;
    if (this.trapT > 0) this.trapT--;
    if (this.turnT > 0) this.turnT--;
    if (this.turnCool > 0) this.turnCool--;
    if (this.flashT > 0) this.flashT--;
    if (this.punchPose > 0) this.punchPose--;
    if (this.boostPose > 0) this.boostPose--;
    if (this.specialPose > 0) this.specialPose--;
    if (this.bubble && --this.bubble.t <= 0) this.bubble = null;
    if (this.stateT > 0) this.stateT--;
    var hasBall = match.ball.owner === this;
    if (hasBall) this.holdT++; else this.holdT = 0;

    switch (this.state) {
      case 'normal': {
        var mx = this.input.mx, my = this.input.my;
        var len = Math.sqrt(mx * mx + my * my);
        var spd = this.speed(hasBall) * SKL.Env.playerSpeedMul(match, this);
        var running = this.input.run && len > 0 && this.stamina > 1;
        if (running) { spd *= 1.5; this.useStamina(0.07 * SKL.STAMINA_DRAIN); }
        else this.stamina = Math.min(this.maxStamina, this.stamina + (len > 0 ? 0.03 : 0.06));
        if (len > 0) {
          this.vx = mx / len * spd;
          this.vy = my / len * spd * 0.85;
          var pvx = this.vx;
          this.vx = mx / len * spd;
          this.vy = my / len * spd * 0.85;
          if (mx !== 0) {
            var nf = mx > 0 ? 1 : -1;
            // turning hard at speed: a quick skid with a spray of turf
            if (nf !== this.facing && !(this.turnCool > 0)) { this.turnT = 3; this.turnCool = 14; }   // a front-on frame mid-turn
            if (nf !== this.facing && pvx * nf < -1.3 && !hasBall && !(this.skidT > 0)) {
              this.skidT = 6;
              if (!match.silent) match.burst(this.x - nf * 2, this.y, 1, '#d8d0a0', 5);
            }
            this.facing = nf;
          }
        } else { this.vx *= 0.6; this.vy *= 0.6; }
        this.running = running;
        break;
      }
      case 'jump':
        this.vz -= P.GRAV;
        this.z += this.vz;
        if (this.input.mx) this.vx += this.input.mx * 0.04;
        if (this.z <= 0) {
          this.z = 0; this.vz = 0; this.shoulderUsed = false; this.setState('land', 5); this.vx *= 0.4; this.vy *= 0.4;
          if (!match.silent) match.burst(this.x, this.y, 0.5, '#d8d0a0', 4);           // a puff of dust on landing
        }
        break;
      case 'land': case 'kick': case 'punch':
        this.vx *= 0.7; this.vy *= 0.7;
        if (this.state === 'punch' && this.stateT === 11 && !this.hitDone) { this.hitDone = true; match.resolvePunch(this); }
        if (this.stateT <= 0) this.setState('normal');
        break;
      case 'slide':
        var sg = Math.min(0.985, 0.955 * SKL.Env.slideGrip(match, this));   // slides further on wet grass
        this.vx *= sg; this.vy *= sg;
        if (this.stateT % 3 === 0 && Math.abs(this.vx) + Math.abs(this.vy) > 0.8 && !match.silent) {   // turf kicked up
          var fs = this.facing || 1;
          match.particles.push({ x: this.x + fs * 7, y: this.y + U.rand(-1, 1), z: 1, vx: -this.vx * 0.25 + U.rand(-0.3, 0.3),
            vy: U.rand(-0.3, 0.3), vz: U.rand(0.6, 1.4), life: 14, color: U.chance(0.5) ? '#d8d0a0' : '#7cc060', size: 2 });
        }
        if (this.stateT > 6) match.resolveSlide(this);
        if (this.stateT <= 0) this.setState('normal');
        break;
      case 'charge':
        if (this.stateT > 6) match.resolveCharge(this); else { this.vx *= 0.8; this.vy *= 0.8; }
        if (this.stateT <= 0) this.setState('normal');
        break;
      case 'dive':                 // keeper's dive: a leap toward a post (or straight up), then a short landing
        if (this.z > 0 || this.vz > 0) {
          this.vz -= P.GRAV; this.z = Math.max(0, this.z + this.vz);
          this.vx *= 0.9; this.vy *= 0.9;
          if (this.isGK) this.y = Math.max(SKL.GOAL_TOP - 8, Math.min(SKL.GOAL_BOTTOM + 8, this.y));   // stays near the goal mouth
          if (this.z === 0) {
            this.vz = 0; this.diveLanded = true;
            if (this.diveKind !== 'jump') match.burst(this.x, this.y, 1, '#d8d0a0', 6);   // thud on the turf
          }
        } else { this.vx *= 0.7; this.vy *= 0.7; }
        if (this.stateT <= 0 && this.z <= 0) { this.setState('normal'); this.diveKind = null; }
        break;
      case 'hurt':
        this.vx *= 0.85; this.vy *= 0.85;
        if (this.stateT <= 0) this.setState('normal');
        break;
      case 'down':
        var dr = this.z > 0.5 ? 0.9 : 0.85;          // tumble through the air, then skid
        this.vx *= dr; this.vy *= dr;
        if (this.z > 0) { this.vz -= P.GRAV; this.z = Math.max(0, this.z + this.vz); }
        if (this.stateT <= 0) this.setState('getup', 16);
        break;
      case 'getup':
        this.vx = 0; this.vy = 0;
        if (this.stateT <= 0) {
          this.setState('normal');
          this.invuln = 30;                     // 1 s of protection after getting up (no blink)
          this.stamina = Math.max(this.stamina, this.maxStamina * 0.35);
        }
        break;
      case 'celebrate': {
        var cb = this.celeb;
        if (cb) cb.t++;
        if (cb && cb.style === 'kneeslide' && cb.t < 46) {            // slide on the knees, arms up
          if (cb.t === 1) { this.vx = this.facing * 3.4; this.vy = 0; }
          this.vx *= 0.95; this.vy = 0; this.z = 0;
          break;
        }
        if (cb && cb.style === 'airplane' && cb.t < 70) {             // arms out, swooping run
          this.vx = this.facing * 1.6; this.vy = Math.sin(cb.t * 0.09) * 1.2; this.z = 0;
          break;
        }
        if (cb && cb.style === 'join' && cb.target && cb.t < 90) {    // run to the scorer and jump on him
          var dx = cb.target.x - this.x, dy = cb.target.y - this.y, dd = Math.sqrt(dx * dx + dy * dy);
          if (dd > 12 && this.z <= 0) {
            this.vx = dx / dd * 2.2; this.vy = dy / dd * 1.8; this.facing = dx > 0 ? 1 : -1; this.running = true;
            break;
          }
        }
        this.vx *= 0.8; this.vy *= 0.8;
        if (this.z <= 0 && this.animT % 30 === 0) this.vz = cb && cb.style === 'backflip' ? 4.2 : 2.6;
        this.vz -= P.GRAV; this.z = Math.max(0, this.z + this.vz); if (this.z === 0) this.vz = 0;
        break;
      }
      case 'wait':
        this.vx = 0; this.vy = 0;
        break;
    }

    // anything that ended a jump in mid-air (a kick, a hit, a restart) must not leave him hanging there:
    // states without their own fall code still come down (he used to glide along frozen in the jump pose)
    if (this.z > 0 && this.state !== 'jump' && this.state !== 'dive' && this.state !== 'down' && this.state !== 'celebrate' && !this.ssPose) {
      this.vz = Math.min(this.vz, 0) - P.GRAV; this.z = Math.max(0, this.z + this.vz);
      if (this.z === 0) { this.vz = 0; this.shoulderUsed = false; }
    }
    this.x += this.vx;
    this.y += this.vy;
    this.animDist = (this.animDist || 0) + Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (!match.silent) {
      if (this.running && this.state === 'normal' && this.z <= 0) {           // footstep dust when sprinting
        var stp = Math.floor(this.animDist / 18);
        if (stp !== this.stepN) {
          this.stepN = stp;
          match.particles.push({ x: this.x - this.facing * 3, y: this.y + U.rand(-1, 1), z: 0.5, vx: -this.vx * 0.15, vy: 0, vz: U.rand(0.3, 0.7),
            life: 10, color: match.dustColor(), size: 1 });
        }
      }
      if (this.staminaPct() < 0.22 && this.animT % 26 === 0 && this.state !== 'down') {   // sweat when exhausted
        match.particles.push({ x: this.x + U.rand(-3, 3), y: this.y, z: this.z + 25, vx: U.rand(-0.5, 0.5), vy: 0, vz: U.rand(0.6, 1.0),
          life: 16, color: '#a8dcff', size: 1 });
      }
    }
    // keep players near the pitch
    this.x = U.clamp(this.x, -30, SKL.FIELD_W + 30);
    this.y = U.clamp(this.y, -6, SKL.FIELD_H + 8);
  };

  // ---------------------------------------------------------------- actions
  // Keeper dive. dirY: -1 = toward the top of the screen, +1 = toward the bottom, 0 = straight up.
  // kind: 'side' (full stretch toward a post), 'jump' (leap for a high ball), 'block' (stay big, no leap).
  Player.prototype.keeperDive = function (match, dirY, kind, power) {
    power = power == null ? 1 : power;
    kind = kind || (dirY ? 'side' : 'jump');
    this.setState('dive', kind === 'block' ? 8 : kind === 'jump' ? 22 : 14);
    this.diveKind = kind; this.diveDir = dirY || 0; this.diveLanded = false;
    this.dive = this.stateT;
    if (kind === 'side') { this.vz = 1.05 + 0.25 * power; this.vy = (dirY || 0) * (1.1 + 0.7 * power); }
    else if (kind === 'jump') { this.vz = 2.2; this.vy = (dirY || 0) * 0.5; }
    else { this.vz = 0; this.vy = 0; }
    if (kind !== 'block') this.z = Math.max(this.z, 0.6);
    if (match && kind === 'side') match.burst(this.x, this.y, 1, '#d8d0a0', 4);
  };

  Player.prototype.jump = function (match) {
    if (!this.free()) return false;
    var dash = this.running && (Math.abs(this.vx) + Math.abs(this.vy)) > 1;
    this.setState('jump');
    if (dash) {                       // running jump: higher and longer (clears slide tackles)
      this.vz = 4.0;
      this.vx = this.vx * 1.3; this.vy = this.vy * 1.1;
      this.useStamina(2 * SKL.STAMINA_DRAIN);
      match.burst(this.x, this.y, 1, '#d8d0a0', 5);
    } else {
      this.vz = 3.5;
      this.vx = this.vx * 1.05; this.vy = this.vy * 0.9;
    }
    this.dashJump = dash;
    match.sfx('jump');
    return true;
  };

  // In the air above a teammate: push off his shoulders for a second, higher jump.
  Player.prototype.shoulderJump = function (match) {
    if (this.state !== 'jump' || this.shoulderUsed || this.z < 6 || this.z > 34) return false;
    var self = this, mate = null;
    this.team.onField.forEach(function (q) {
      if (q === self || q.isDown() || q.airborne() || q.state === 'slide') return;
      if (Math.abs(q.x - self.x) < 10 && Math.abs(q.y - self.y) < 7) mate = q;
    });
    if (!mate) return false;
    this.shoulderUsed = true;
    this.windowCue = false;
    this.vz = 4.6;
    this.vx = this.vx * 0.8 + this.facing * 0.6;
    mate.boostPose = 12;
    if (mate.free()) { mate.setState('land', 10); mate.vx = mate.vy = 0; }
    match.sfx('jump');
    match.textPop(this, 'HOP!', '#80ffff');
    match.burst(this.x, this.y, this.z, '#ffffff', 5);
    return true;
  };

  Player.prototype.shortPass = function (match, dx, dy, target) {
    var ball = match.ball;
    if (ball.owner !== this) return false;
    target = target || match.findPassTarget(this, dx, dy, 'short');
    var vx, vy, d;
    if (target) {
      var tx = target.x + target.vx * 10, ty = target.y + target.vy * 10;
      d = U.dist(this.x, this.y, tx, ty) || 1;
      var spd = U.clamp(d * 0.032 + 1.9, 3, 7);
      vx = (tx - ball.x) / d * spd; vy = (ty - ball.y) / d * spd;
      ball.kick(this, vx, vy, 0.4);
      ball.passTo = target; ball.passT = 80;
    } else {
      var ax = dx || this.facing, ay = dy || 0, l = Math.sqrt(ax * ax + ay * ay) || 1;
      ball.kick(this, ax / l * 4.5, ay / l * 4.5 * 0.8, 0.4);
    }
    this.afterKick(match, 'pass');
    return true;
  };

  Player.prototype.longPass = function (match, dx, dy, target) {
    var ball = match.ball;
    if (ball.owner !== this) return false;
    target = target || match.findPassTarget(this, dx, dy, 'long');
    var tx, ty;
    if (target) {
      tx = target.x + target.vx * 30; ty = target.y + target.vy * 30;
    } else {
      var ax = dx || this.facing, ay = dy || 0, l = Math.sqrt(ax * ax + ay * ay) || 1;
      tx = this.x + ax / l * 140; ty = this.y + ay / l * 90;
    }
    ty = U.clamp(ty, 4, SKL.FIELD_H - 4);
    var d = U.dist(ball.x, ball.y, tx, ty) || 1;
    var T = U.clamp(d / 5, 22, 48);
    var vh = d / T * 1.04;
    ball.kick(this, (tx - ball.x) / d * vh, (ty - ball.y) / d * vh, P.GRAV * T / 2 - (ball.z > 0 ? ball.z / T : 0));
    if (target) { ball.passTo = target; ball.passT = Math.round(T + 40); }
    this.afterKick(match, 'pass');
    this.kickKind = 'long';                     // long ball: the big swing, not the side-foot
    return true;
  };

  // aimY: -1 aim far post side (up), 1 near side (down), 0 auto
  Player.prototype.shoot = function (match, aimY) {
    var ball = match.ball;
    if (ball.owner !== this) return false;
    if (this.airborne()) {
      // perfect timing (top of the jump) is always a super shot; otherwise a 40% chance, else a mistimed volley
      if (this.inSpecialWindow()) return this.specialShot(match, aimY);
      if ((this.team.human || SKL.AI.tuneFor(match, this.team).specialChance > 0) && U.chance(SKL.JUMP_SUPER_CHANCE) && this.specialShot(match, aimY)) return true;   // Easy: not for the CPU side
      this.normalShot(match, aimY, 1.1);
      if (ball.z > 6) ball.vz = Math.min(ball.vz, -0.8);          // scuffed into the ground, it bounces
      match.textPop(this, 'MISTIMED', '#c0c0c0');
      return true;
    }
    this.normalShot(match, aimY, 1);
    return true;
  };

  // Near the peak of a jump: the moment a special shot can be struck.
  Player.prototype.inSpecialWindow = function () {
    return this.state === 'jump' && Math.abs(this.vz) < SKL.SPECIAL_WINDOW_VZ;
  };

  Player.prototype.goalTargetY = function (match, aimY) {
    var gt = SKL.GOAL_TOP + 5, gb = SKL.GOAL_BOTTOM - 5;
    if (aimY < 0) return U.rand(gt, gt + 9);
    if (aimY > 0) return U.rand(gb - 9, gb);
    // auto: aim away from the keeper
    var gk = match.otherTeam(this.team).gk();
    if (gk) return gk.y < (gt + gb) / 2 ? U.rand(gb - 12, gb) : U.rand(gt, gt + 12);
    return U.rand(gt, gb);
  };

  Player.prototype.normalShot = function (match, aimY, mult) {
    var ball = match.ball;
    var gx = this.team.oppGoalX(), gy = this.goalTargetY(match, aimY);
    var power = this.shotPower() * (mult || 1);
    var d = U.dist(ball.x, ball.y, gx, gy) || 1;
    // accuracy: worse from distance, for weak shooters and when tired
    var miss = d * 0.11 * (1.35 - this.st.shoot / 16) * (this.staminaPct() < 0.25 ? 1.5 : 1);
    gy += U.rand(-1, 1) * miss;
    var T = d / power, vz;
    if (T <= 32) vz = Math.min(4.2, (U.rand(3, 20) - ball.z + 0.5 * P.GRAV * T * T) / T);
    else vz = U.rand(1.2, 2.6);
    ball.kick(this, (gx - ball.x) / d * power, (gy - ball.y) / d * power, Math.max(0.3, vz));
    ball.shot = { by: this, team: this.team, power: power, special: null, fromX: ball.x };
    this.afterKick(match, 'shoot');
  };

  // His super shot, if he may still use it: at most SKL.MAX_SUPERS_PER_HALF a half (not counted in shootouts).
  Player.prototype.superDef = function (match) {
    var def = SKL.SPECIALS[this.data.special];
    if (!def) return null;
    if (match && match.state !== 'pk' && (this.supersHalf || 0) >= SKL.MAX_SUPERS_PER_HALF) return null;
    return def;
  };

  Player.prototype.specialShot = function (match, aimY) {
    var ball = match.ball;
    var def = this.superDef(match);
    if (!def && SKL.SPECIALS[this.data.special]) match.textPop(this, 'NO SUPERS LEFT', '#a0a0a0');
    if (!def || this.stamina < def.cost) {
      // not enough energy: a hard jumping volley instead
      this.normalShot(match, aimY, 1.1);
      return true;
    }
    this.useStamina(def.cost);
    if (match.state !== 'pk') this.supersHalf = (this.supersHalf || 0) + 1;
    var gx = this.team.oppGoalX() + this.team.attackDir * 12;
    var gy = this.goalTargetY(match, aimY);
    ball.x = this.x + this.facing * 8; ball.z = this.z + 8;
    ball.startSpecial(this, def, gx, gy);
    this.kickCool = 20;
    this.setStateKeepAir();
    match.onSpecial(this, def);
    if (match.state !== 'pk') {                            // self-test: who takes super shots, and from how far
      var sr = match.superRoles = match.superRoles || { FW: 0, MF: 0, DF: 0, GK: 0, near: 0, mid: 0, far: 0 };
      sr[this.team.role(this)]++;
      if (!this.team.human) { var rl = this.team.role(this); sr['cpu' + rl] = (sr['cpu' + rl] || 0) + 1;
        if (rl === 'MF' && SKL.AI.fwSupersSpent && SKL.AI.fwSupersSpent(match, this.team)) sr.mfAfterFw = (sr.mfAfterFw || 0) + 1; }
      var fd = Math.abs(this.team.oppGoalX() - this.x);
      sr[fd <= SKL.SUPER_FULL_RANGE ? 'near' : fd < SKL.SUPER_MAX_RANGE ? 'mid' : 'far']++;
    }
    return true;
  };

  Player.prototype.setStateKeepAir = function () {
    // stay airborne in the overhead-kick pose
    this.specialPose = 22;
  };

  Player.prototype.afterKick = function (match, kind) {
    this.kickCool = 14;
    var throwIn = this.mustPass && !this.isGK && (this.y <= 2 || this.y >= SKL.FIELD_H - 2);
    this.mustPass = false;
    this.kickPose = 12;
    this.kickKind = throwIn ? 'throw' : (this.isGK && kind === 'pass' && match.inBox(this.team, this.x, this.y)) ? 'gkroll' : kind;
    if (this.state === 'normal') this.setState('kick', 8);
    match.sfx(kind === 'shoot' ? 'shoot' : 'pass');
    var b = match.ball, f = this.facing || 1;
    if (kind === 'shoot') {           // boot meets ball: a white flash and a puff of turf
      match.particles.push({ impact: true, float: true, x: b.x, y: b.y + 0.5, z: b.z + 4, life: 8, color: '#ffffff', size: 6 });
      match.burst(b.x - f * 3, b.y, 1, '#d8e0a0', 4);
    } else {                          // pass: a small ring off the foot
      match.particles.push({ ring: true, x: b.x, y: b.y, z: b.z + 3, r: 2, dr: 0.9, life: 9, color: '#ffffff' });
    }
    match.onBallKicked(this, kind);
  };

  // Header / volley / first-time shot when the player doesn't hold the ball.
  Player.prototype.strikeLooseBall = function (match) {
    var ball = match.ball;
    if (ball.owner || ball.special || !this.canTouchBall()) return false;
    var d = U.dist(this.x, this.y, ball.x, ball.y);
    var rel = ball.z - this.z;
    if (d < 16 && rel > -4 && rel < 34) {
      ball.lastTouch = this;
      var gx = this.team.oppGoalX(), gy = this.goalTargetY(match, 0);
      var power = this.shotPower() * (rel > 14 ? 0.9 : 1.0);
      var dd = U.dist(ball.x, ball.y, gx, gy) || 1;
      ball.kick(this, (gx - ball.x) / dd * power, (gy - ball.y) / dd * power, rel > 14 ? -0.5 : 1.2);
      ball.shot = { by: this, team: this.team, power: power, special: null, fromX: ball.x };
      this.kickCool = 14;
      this.kickPose = 12;
      this.kickKind = rel > 14 ? 'header' : 'shoot';
      if (this.state === 'normal') this.setState('kick', 8);
      match.sfx('shoot');
      match.particles.push({ impact: true, float: true, x: ball.x, y: ball.y + 0.5, z: ball.z + 4, life: 8, color: '#ffffff', size: 6 });
      match.onBallKicked(this, 'shoot');
      return true;
    }
    return false;
  };

  Player.prototype.slideTackle = function (match, dx, dy) {
    if (!this.free() || match.ball.owner === this) return false;
    var ax = dx, ay = dy;
    if (!ax && !ay) ax = this.facing;
    var l = Math.sqrt(ax * ax + ay * ay) || 1;
    var spd = this.speed(false) * 2.3;
    if (ax) this.facing = ax > 0 ? 1 : -1;
    this.setState('slide', 30);
    this.vx = ax / l * spd; this.vy = ay / l * spd * 0.8;
    this.useStamina(3 * SKL.STAMINA_DRAIN);
    match.sfx('tackle');
    return true;
  };

  Player.prototype.attack = function (match, dx, dy) {
    if (!this.free() || match.ball.owner === this) return false;
    if (dx) this.facing = dx > 0 ? 1 : -1;
    var t = match.findPunchTarget(this);
    if (t) {
      this.facing = t.x >= this.x ? 1 : -1;
      this.setState('punch', 18);
      this.punchTarget = t;
    } else {
      var ax = dx || this.facing, ay = dy || 0, l = Math.sqrt(ax * ax + ay * ay) || 1;
      var spd = this.speed(false) * 2.0;
      this.setState('charge', 22);
      this.vx = ax / l * spd; this.vy = ay / l * spd * 0.7;
    }
    this.useStamina(2 * SKL.STAMINA_DRAIN);
    return true;
  };

  // ---------------------------------------------------------------- damage
  Player.prototype.knockDown = function (match, ticks, pushX, short) {   // short: a quick fall (no 5 s knockout)
    if (match.pst && match.state !== 'pk' && !short) match.pst(this).downs++;
    if (match.ball.owner === this) match.looseBall(this, pushX * 0.6, U.rand(-1, 1), 1.5);
    this.setState('down', short ? ticks : Math.max(ticks, SKL.KO_TICKS));
    this.vx = pushX; this.vy = 0;
    this.vz = this.z > 0 ? 0 : 2.4; this.z = Math.max(this.z, 0.1);
    this.mustPass = false;
    match.sfx('knock');
    match.shake(4);
  };

  Player.prototype.hurt = function (match, ticks, pushX) {
    this.setState('hurt', ticks);
    this.hurtT0 = ticks;
    this.vx = pushX; this.vy = 0;
    match.sfx('hit');
  };

  // returns true if this knocks the player out
  Player.prototype.takeDamage = function (n) {
    this.useStamina(n);
    return this.stamina <= 0;
  };

  SKL.Player = Player;
})();
