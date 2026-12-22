// Keeper's RISING FIST: an attacker who carries the ball into the six-yard box is met by the keeper's
// rising uppercut before he can shoot. A frozen-time sequence like the super save: the keeper dashes in
// from a crouch, drives his fist up through the attacker and rises with it; the attacker and the ball fly
// out to the middle of the keeper's half, where the attacker lands knocked down.
(function () {
  var U = SKL.util, M = SKL.Match.prototype;
  var FW = SKL.FIELD_W, FH = SKL.FIELD_H;
  var INTRO = 30,                   // the close-up: the keeper in his crouch, then the fist going up (1 s)
      DASH = 8,                     // crouch and dash in
      HIT = DASH + 1,               // contact
      RISE = 14,                    // the keeper's climb, fist up
      FALL = 10,                    // ...and back down
      FLY = 44,                     // the attacker's flight to the middle of the keeper's half
      END = HIT + FLY + 6;
  var REACH = 34;                   // the keeper must be this close to the attacker
  var COOL = 150;                   // ticks before the same keeper can do it again
  SKL.UPPERCUT = { REACH: REACH, COOL: COOL, BOX_X: 27, BOX_Y: 12, INTRO: INTRO };

  // the six-yard box in front of a team's own goal
  M.inSixYard = function (team, x, y) {
    return Math.abs(x - team.ownGoalX()) < SKL.UPPERCUT.BOX_X &&
      y > SKL.GOAL_TOP - SKL.UPPERCUT.BOX_Y && y < SKL.GOAL_BOTTOM + SKL.UPPERCUT.BOX_Y;
  };

  // Called at the start of every play tick, before anyone moves: an attacker with the ball in the six-yard box
  // and a keeper within reach -> the keeper strikes first.
  M.uppercutCheck = function () {
    if (this.state !== 'play' || this.uppercut || this.superSave || this.duel || this.cutin || this.subShow) return false;
    var b = this.ball, c = b.owner;
    if (!c || c.isGK || c.isDown()) return false;
    var def = this.otherTeam(c.team), gk = def.gk();
    if (!gk || gk.isDown() || gk.state === 'hurt' || gk.saveCoolT > 0) return false;
    if ((gk.upNext || 0) > this.tick) return false;
    if (!this.inSixYard(def, c.x, c.y)) return false;
    if (U.dist(gk.x, gk.y, c.x, c.y) > REACH) return false;
    this.startUppercut(gk, def, c);
    return true;
  };

  M.startUppercut = function (gk, team, vic) {
    var out = team.attackDir;                                // away from his own goal, toward the pitch
    var b = this.ball;
    var lx = team.ownGoalX() + out * FW / 4;                 // the middle of the keeper's half
    var ly = U.clamp(U.lerp(vic.y, FH / 2, 0.4), 16, FH - 16);
    this.uppercut = {
      gk: gk, team: team, vic: vic, t: 0, out: out,
      g0: { x: gk.x, y: gk.y }, k: { x: vic.x - out * 8, y: vic.y },     // where he strikes from: just goal-side of the attacker
      v0: { x: vic.x, y: vic.y, z: vic.z }, vl: { x: lx, y: ly },
      bl: { x: lx + out * 14, y: U.clamp(ly + 6, 8, FH - 8) }, trail: []
    };
    gk.setState('wait'); gk.vx = gk.vy = gk.vz = 0; gk.blockPose = 0; gk.dive = 0; gk.punchPose = 0;
    gk.facing = out; gk.ssPose = ['uppercut', 0];
    vic.setState('wait'); vic.vx = vic.vy = vic.vz = 0; vic.mustPass = false;
    gk.upNext = this.tick + COOL;
    this.uppercutStats = this.uppercutStats || { n: 0, landedHalf: 0, downAfter: 0 };
    this.uppercutStats.n++;
    if (!this.silent) { this.sfx('ting'); if (SKL.touch) SKL.touch.buzz(30); }
  };

  function ease(f) { return 1 - (1 - f) * (1 - f); }

  // Runs instead of the normal tick while the sequence plays (nobody else moves).
  M.uppercutTick = function () {
    var S = this.uppercut, gk = S.gk, vic = S.vic, b = this.ball, out = S.out;
    var t0 = ++S.t;
    // the attacker keeps the ball at his feet until the fist lands
    if (t0 <= INTRO + HIT - 1) { b.x = vic.x + vic.facing * 5; b.y = vic.y + 0.5; b.z = 0; }
    if (t0 <= INTRO) {                                       // close-up: the world waits, the camera settles on them
      var tgt = U.clamp((S.k.x + S.vl.x) / 2 - SKL.VIEW_W / 2 + out * 40, -56, FW + 56 - SKL.VIEW_W);
      this.camX = t0 >= INTRO - 1 ? tgt : this.camX;
      return;
    }
    var t = t0 - INTRO;
    if (t < HIT) {                                           // crouch, then a low dash in
      var e = ease(t / DASH);
      gk.x = U.lerp(S.g0.x, S.k.x, e); gk.y = U.lerp(S.g0.y, S.k.y, e); gk.z = 0;
      gk.ssPose = ['uppercut', 0];
      vic.ssPose = null;
      if (!this.silent && t % 2 === 0) this.particles.push({ x: gk.x - out * 3, y: gk.y, z: 0.5, vx: -out * 0.4, vy: 0, vz: U.rand(0.3, 0.7), life: 10, color: this.dustColor(), size: 2 });
    } else if (t === HIT) {
      b.owner = null; b.special = null; b.shot = null; b.passTo = null;
      b.lastTouch = gk;
      vic.ssPose = ['hurt', 0];
      gk.ssPose = ['uppercut', 1];
      this.shake(8); this.flashT = 4;
      if (!this.silent) {
        this.sfx('knock');
        this.particles.push({ impact: true, float: true, x: vic.x, y: vic.y + 0.5, z: vic.z + 16, life: 12, color: '#ffffff', size: 12 });
        this.particles.push({ ring: true, x: vic.x, y: vic.y, z: vic.z + 16, r: 3, dr: 2.6, life: 14, color: '#ffc040' });
        this.burst(vic.x, vic.y, vic.z + 16, '#ffe070', 14);
        this.notice('RISING FIST! ' + gk.data.short, '#ffc040', 90);
      }
    }
    if (t >= HIT) {
      var k = t - HIT;
      // the keeper: climbs with his fist up, a quarter turn at the top, then drops back down
      if (k <= RISE) {
        var r = ease(k / RISE);
        gk.z = r * 38; gk.x = S.k.x + out * r * 6;
        gk.ssPose = ['uppercut', k < RISE - 3 ? 1 : 2];
        S.trail.push({ x: gk.x + out * 3, y: gk.y, z: gk.z + 31 });
        if (S.trail.length > 9) S.trail.shift();
      } else if (k <= RISE + FALL) {
        var d = (k - RISE) / FALL;
        gk.z = 38 * (1 - d * d);
        gk.ssPose = ['jump', 1];
        if (S.trail.length) S.trail.shift();
      } else {
        gk.z = 0; gk.ssPose = ['land', 0];
        if (S.trail.length) S.trail.shift();
      }
      // the attacker: flung up and out, tumbling, to the middle of the keeper's half
      var f = Math.min(1, k / FLY);
      vic.x = U.lerp(S.v0.x, S.vl.x, f); vic.y = U.lerp(S.v0.y, S.vl.y, f);
      vic.z = Math.max(0, S.v0.z * (1 - f) + 4 * 48 * f * (1 - f));
      vic.ssPose = k < 5 ? ['hurt', 0] : f < 0.85 ? ['flip', (k >> 2) & 3] : ['tumble', 1];
      // the ball: knocked loose and higher, landing a little beyond him
      var fb = Math.min(1, k / (FLY + 4));
      b.x = U.lerp(S.v0.x, S.bl.x, fb); b.y = U.lerp(S.v0.y, S.bl.y, fb);
      b.z = Math.max(0, 4 * 58 * fb * (1 - fb) + 4 * (1 - fb));
      b.vx = 0; b.vy = 0; b.vz = 0; b.spin += 0.9;
      if (!this.silent && k < FLY - 6 && k % 2 === 0) this.particles.push({ x: vic.x, y: vic.y, z: vic.z + 10, vx: -out * 0.3, vy: 0, vz: 0, life: 10, color: '#ffe070', size: 2, float: true });
      if (k === FLY) {                                       // he lands: knocked down
        vic.ssPose = null; vic.z = 0;
        vic.knockDown(this, SKL.KO_TICKS, out * 0.6);
        vic.z = 0; vic.vz = 0;
        this.shake(6);
        if (!this.silent) this.burst(vic.x, vic.y, 1, this.dustColor(), 12);
      }
    }
    if (t >= END) { this.finishUppercut(); this.updateCamera(); return; }
    // the camera rides along with the flying attacker
    var ct = U.clamp(vic.x - SKL.VIEW_W / 2 + out * 30, -56, FW + 56 - SKL.VIEW_W);
    this.camX += (ct - this.camX) * 0.18;
  };

  M.finishUppercut = function () {
    var S = this.uppercut, gk = S.gk, vic = S.vic, b = this.ball;
    gk.ssPose = null; gk.z = 0; gk.vx = gk.vy = gk.vz = 0;
    gk.setState('normal'); gk.facing = S.out;
    vic.ssPose = null;
    if (vic.state !== 'down') { vic.z = 0; vic.knockDown(this, SKL.KO_TICKS, S.out * 0.6); }
    b.x = S.bl.x; b.y = S.bl.y; b.z = Math.max(b.z, 2);
    b.vx = S.out * 0.9; b.vy = U.rand(-0.4, 0.4); b.vz = 1.6;          // a last bounce, then it is loose
    b.lastTouch = gk;
    b.ignore[vic.id] = 30;
    var st = this.uppercutStats;
    if (Math.abs(vic.x - S.team.ownGoalX()) > FW / 4 - 20 && Math.abs(vic.x - S.team.ownGoalX()) < FW / 4 + 20) st.landedHalf++;
    if (vic.state === 'down') st.downAfter++;
    this.uppercut = null;
  };

  // ------------------------------------------------------------------ drawing
  // The fist's rising arc: a fiery crescent of glow, hot core and sparks, drawn over the players.
  var VW = SKL.VIEW_W, VH = SKL.VIEW_H, R = SKL.render;
  var GOLD = '#ffb020';
  SKL.Uppercut = {
    INTRO: INTRO,
    // the close-up: the keeper crouches, then the fist goes up through the band in a fiery arc
    drawOverlay: function (ctx, m, alpha) {
      var S = m.uppercut; if (!S || S.t > INTRO + 1) return;
      var gk = S.gk, t = S.t + (alpha === undefined ? 1 : alpha);
      SKL.Draw.nesDim(ctx, t < 3 ? 1 : 2);
      var bandH = 110 * Math.min(1, t / 5), by = 112 - bandH / 2;
      SKL.Draw.nesBand(ctx, by, bandH, GOLD);
      for (var i = 0; i < 24; i++) {                    // speed lines rising up the band
        var seed = (i * 7919) % 97, lx = Math.round(8 + (seed / 97) * (VW - 16));
        var ly = ((seed * 11 - t * 9) % bandH + bandH) % bandH;
        ctx.fillStyle = i % 3 ? GOLD : '#fff0c0';
        if (bandH > 14) ctx.fillRect(lx, Math.round(by + ly), 1, 6 + (i % 4) * 3);
      }
      if (bandH < 60) return;
      var e = Math.min(1, (t - 3) / 6); e = 1 - (1 - e) * (1 - e);
      var fx = VW + 60 - 150 * Math.max(0, e);
      var up = t > INTRO - 14, rise = up ? Math.min(1, (t - (INTRO - 14)) / 6) : 0;
      var fy = by + bandH - 8 - rise * 10;
      if (up) {                                         // the fist's arc behind him
        ctx.save(); ctx.beginPath(); ctx.rect(0, by + 2, VW, bandH - 4); ctx.clip();
        ctx.lineCap = 'round';
        [[14, 'rgba(255,120,20,0.45)'], [8, 'rgba(255,200,70,0.8)'], [3, 'rgba(255,250,220,1)']].forEach(function (L) {
          ctx.strokeStyle = L[1]; ctx.lineWidth = L[0];
          ctx.beginPath(); ctx.arc(fx + 14, fy - 30, 44, Math.PI * 0.72, Math.PI * (0.72 + 0.62 * rise)); ctx.stroke();   // sweeps up to the fist
        });
        ctx.restore();
      }
      var keep = gk.facing; gk.facing = -1;
      ctx.save(); ctx.beginPath(); ctx.rect(0, by + 2, VW, bandH - 4); ctx.clip();
      SKL.Draw.player(ctx, gk, fx, fy, null, { pose: 'uppercut', frame: up ? (rise < 1 ? 1 : 2) : 0, scale: 3 });
      ctx.restore();
      gk.facing = keep;
      var tx = -120 + 200 * Math.min(1, Math.max(0, (t - 5) / 6));
      R.text('KEEPER SPECIAL', Math.max(tx, 8), by + 14, '#ffffff', { scale: 1, shadow: '#000' });
      R.text('RISING FIST', Math.max(tx, 8), by + 26, GOLD, { scale: 2, shadow: '#000' });
      R.nameText(gk.data.name, Math.max(tx, 8), by + 48, '#ffffff');
      R.text(gk.team.data.name, Math.max(tx, 8), by + 60, SKL.UI.teamColor(gk.team.data));
      if (t > INTRO - 3) { ctx.globalAlpha = Math.min(1, (t - (INTRO - 3)) / 3) * 0.9; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
    },
    drawWorld: function (ctx, m, camX, ox, oy, PT) {
      var S = m.uppercut; if (!S || S.trail.length < 2) return;
      var tr = S.trail, n = tr.length;
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      [[7, 'rgba(255,120,20,0.35)'], [4.5, 'rgba(255,190,60,0.7)'], [2, 'rgba(255,250,210,0.95)']].forEach(function (L, li) {
        for (var i = 1; i < n; i++) {
          var a = tr[i - 1], c = tr[i], w = L[0] * (0.35 + 0.65 * i / (n - 1));
          ctx.strokeStyle = L[1]; ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(a.x - camX + ox, PT + a.y + oy - a.z);
          ctx.lineTo(c.x - camX + ox, PT + c.y + oy - c.z);
          ctx.stroke();
        }
      });
      var top = tr[n - 1], fx = top.x - camX + ox, fy = PT + top.y + oy - top.z;
      ctx.fillStyle = 'rgba(255,240,180,0.9)';
      ctx.beginPath(); ctx.arc(fx, fy, 3.5, 0, Math.PI * 2); ctx.fill();
      for (var s = 0; s < 6; s++) {                                         // sparks off the fist
        var ang = (m.tick * 0.7 + s * 1.05) % (Math.PI * 2), rr = 5 + (s % 3) * 2;
        ctx.fillStyle = s % 2 ? '#ffd040' : '#ffffff';
        ctx.fillRect(Math.round((fx + Math.cos(ang) * rr) * 4) / 4, Math.round((fy + Math.sin(ang) * rr * 0.7) * 4) / 4, 1, 1);
      }
      ctx.restore();
    }
  };
})();
