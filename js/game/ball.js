// Ball with height: x (length), y (depth), z (height above grass).
(function () {
  var U = SKL.util;
  SKL.PHYS = {
    GRAV: 0.2,
    GROUND_FRICTION: 0.968,
    AIR_DRAG: 0.996
  };
  var P = SKL.PHYS;

  function Ball() {
    this.reset(SKL.FIELD_W / 2, SKL.FIELD_H / 2);
  }

  Ball.prototype.reset = function (x, y) {
    this.x = x; this.y = y; this.z = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.owner = null;
    this.lastTouch = null;      // player
    this.shot = null;           // { by, team, power, special, fromX, saved }
    this.special = null;        // active special trajectory
    this.passTo = null;         // intended receiver
    this.passT = 0;
    this.ignore = {};           // playerId -> ticks the ball can't be touched by them
    this.inNet = false;
    this.spin = 0;
    this.trail = [];
  };

  Ball.prototype.speed = function () {
    return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
  };

  Ball.prototype.setOwner = function (p) {
    this.owner = p;
    this.lastTouch = p;
    this.shot = null;
    this.special = null;
    this.passTo = null;
    this.vx = this.vy = this.vz = 0;
  };

  // Release the ball with a velocity.
  Ball.prototype.kick = function (by, vx, vy, vz) {
    this.owner = null;
    this.lastTouch = by;
    this.vx = vx; this.vy = vy; this.vz = vz;
    this.special = null;
    this.shot = null;
    this.passTo = null;
    if (by) this.ignore[by.id] = 14;
  };

  Ball.prototype.startSpecial = function (by, def, targetX, targetY) {
    this.owner = null;
    this.lastTouch = by;
    this.passTo = null;
    // never start behind a line: by the byline the ball would be out (goal kick) before the shot even began
    this.x = U.clamp(this.x, 3, SKL.FIELD_W - 3);
    this.y = U.clamp(this.y, 2, SKL.FIELD_H - 2);
    var dist = Math.abs(targetX - this.x);
    this.special = {
      def: def, id: def.id, by: by, t: 0,
      dir: U.sign(targetX - this.x) || 1,
      x0: this.x, y0: this.y, z0: this.z,
      targetX: targetX, targetY: targetY,
      travel: Math.max(1, dist / def.speed),
      side: this.y < targetY ? 1 : -1
    };
    if (def.aim) { def.aim(this.special, by); this.special.side = this.y < this.special.targetY ? 1 : -1; }
    this.tightAngle(this.special);
    this.shot = { by: by, team: by.team, power: def.power, special: def, fromX: this.x };
    this.vx = this.special.dir * def.speed;
    this.vy = 0; this.vz = 0;
    this.ignore[by.id] = 40;
  };

  // From a tight angle by the byline a straight line to the goal crosses the line outside the posts.
  // Then the shot bends in: it slows along x, reaches its target height just before the line, and
  // slides along the line (never over it) until it is in front of the goal mouth.
  Ball.prototype.tightAngle = function (s) {
    var lineX = s.dir > 0 ? SKL.FIELD_W : 0, toLine = Math.abs(lineX - s.x0);
    var dist = Math.max(1, Math.abs(s.targetX - s.x0));
    var crossY = s.y0 + (s.targetY - s.y0) * Math.min(1, toLine / dist);
    if (crossY > SKL.GOAL_TOP + 4 && crossY < SKL.GOAL_BOTTOM - 4) return;
    var dy = Math.abs(s.targetY - s.y0), ticks = dy / 4.5 + 6;           // the y step is capped at 6 a tick
    s.tight = { lineX: lineX, yDist: Math.max(1, toLine - 2), xs: U.clamp(toLine / (ticks * s.def.speed), 0.05, 1), dyK: U.clamp(toLine / 80, 0.15, 1) };
  };

  // End a special and turn the ball back into a normal, physical ball.
  Ball.prototype.endSpecial = function () {
    if (!this.special) return;
    var s = this.special;
    this.vx = s.dir * s.def.speed * 0.8;
    this.special = null;
  };

  Ball.prototype.update = function (match) {
    for (var k in this.ignore) { if (--this.ignore[k] <= 0) delete this.ignore[k]; }
    if (this.passTo) { if (--this.passT <= 0) this.passTo = null; }

    // trail for effects
    if (this.special || (this.shot && this.speed() > 5)) {
      this.trail.push({ x: this.x, y: this.y, z: this.z });
      if (this.trail.length > 10) this.trail.shift();
    } else if (this.trail.length) this.trail.shift();

    if (this.owner) return;   // carried – positioned by the owner

    if (this.special) {
      var s = this.special, def = s.def;
      s.t++;
      var prevX = this.x, prevY = this.y;
      var tg = s.tight;
      // power fades with distance: past SUPER_FULL_RANGE of travel the shot slows down, up to SUPER_FADE_SLOW at the halfway line
      var fadeK = 1 - SKL.SUPER_FADE_SLOW * U.clamp(((s.dist || 0) - SKL.SUPER_FULL_RANGE) / (SKL.SUPER_MAX_RANGE - SKL.SUPER_FULL_RANGE), 0, 1);
      s.dist = (s.dist || 0) + def.speed * (def.speedMul ? def.speedMul(s) : 1) * (tg ? tg.xs : 1) * fadeK;   // some shots start slow or lose pace
      this.x = s.x0 + s.dir * s.dist;
      s.cx = this.x;
      var prog = Math.min(1, s.dist / (def.speed * s.travel));
      var off = def.path(prog, s.t, s.side, s) || {};
      var baseY = U.lerp(s.y0, s.targetY, tg ? Math.min(1, s.dist / tg.yDist) : prog);
      if (tg) off.dy = (off.dy || 0) * tg.dyK;          // no wide swerve off the line
      var baseZ = U.lerp(s.z0, 10, prog);
      var ramp = Math.min(1, s.t / 6);                // ease the curve in: no sideways jump on the first frames
      var ny = baseY + (off.dy || 0) * ramp;
      this.y = prevY + U.clamp(ny - prevY, -6, 6);
      if (tg && (this.y <= SKL.GOAL_TOP + 2 || this.y >= SKL.GOAL_BOTTOM - 2) && (this.x - tg.lineX) * s.dir > -1) {
        this.x = tg.lineX - s.dir; s.dist = Math.abs(this.x - s.x0);    // hug the line until it is in front of the goal
      }
      this.y = U.clamp(this.y, 0, SKL.FIELD_H);       // a super shot never curls out for a throw-in
      var nz = off.z !== undefined ? U.lerp(baseZ, off.z, ramp) : baseZ + (off.dz || 0) * ramp;
      this.z = Math.max(0, nz);
      this.vx = this.x - prevX; this.vy = this.y - prevY; this.vz = 0;
      this.spin += 0.6;
      if (def.fly && match) def.fly(this, s, match);       // phases: a pop-up lob, a snap off the post...
      if (this.special && s.t > s.travel + 60) this.endSpecial();
      return;
    }

    if (match) SKL.Env.windOn(match, this);
    if (this.charged > 0) {                        // struck by lightning: crackles
      this.charged--;
      if (match && this.charged % 3 === 0) match.particles.push({ star: true, x: this.x + U.rand(-5, 5), y: this.y, z: this.z + U.rand(2, 10), life: 6, color: '#ffff60' });
    }
    this.vz -= P.GRAV;
    this.x += this.vx; this.y += this.vy; this.z += this.vz;
    if (this.z <= 0) {
      this.z = 0;
      if (this.vz < -1.3) {
        if (match && !match.silent && this.vz < -1.8) {                 // a puff where it lands
          for (var i = 0; i < 3; i++) match.particles.push({ x: this.x + U.rand(-2, 2), y: this.y, z: 0.5, vx: U.rand(-0.5, 0.5), vy: U.rand(-0.2, 0.2), vz: U.rand(0.3, 0.8), life: 10, color: match.dustColor(), size: 1 });
        }
        this.vz = -this.vz * (match ? SKL.Env.ballBounce(match) : 0.45);
        if (match) match.sfx('bounce');
      } else this.vz = 0;
    }
    var f = this.z > 0.5 ? P.AIR_DRAG : (match ? SKL.Env.ballFriction(match, this) : P.GROUND_FRICTION);
    this.vx *= f; this.vy *= f;
    if (Math.abs(this.vx) < 0.02) this.vx = 0;
    if (Math.abs(this.vy) < 0.02) this.vy = 0;
    this.spin += this.speed() * 0.15;

    if (this.shot && this.speed() < 2.2 && this.z < 2) this.shot = null;
  };

  // Where the ball will be after n ticks (ignores players; rough).
  Ball.prototype.predict = function (n) {
    if (this.owner) return { x: this.owner.x, y: this.owner.y };
    if (this.special) return { x: this.x + this.vx * n, y: this.y + this.vy * n };
    var f = this.z > 0.5 ? P.AIR_DRAG : P.GROUND_FRICTION;
    var k = (1 - Math.pow(f, n)) / (1 - f);
    return { x: this.x + this.vx * k, y: this.y + this.vy * k };
  };

  // Ticks until a lofted ball drops below height h.
  Ball.prototype.timeToHeight = function (h) {
    if (this.z <= h && this.vz <= 0) return 0;
    var a = -P.GRAV / 2, b = this.vz, c = this.z - h;
    var disc = b * b - 4 * a * c;
    if (disc < 0) return 0;
    return Math.max(0, (-b - Math.sqrt(disc)) / (2 * a));
  };

  SKL.Ball = Ball;
})();
