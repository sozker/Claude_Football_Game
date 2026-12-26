// Keeper SUPER SAVES: a scripted, frozen-time sequence where the keeper stops a special shot with his
// own signature move (js/data/supersaves.js). Timeline (sim ticks): a cut-in panel, a slow-motion
// approach to the meeting point, the contact, then the keeper's follow-through and the ball going away.
(function () {
  var U = SKL.util, M = SKL.Match, R = SKL.render;
  var VW = SKL.VIEW_W, VH = SKL.VIEW_H;
  var INTRO = 56, APPROACH = 16, RESOLVE = 24;
  var CONTACT = INTRO + APPROACH, T = CONTACT + RESOLVE;
  var CATCH = { grip: 1, blink: 1 };

  function smooth(f) { f = U.clamp(f, 0, 1); return f * f * (3 - 2 * f); }

  M.prototype.canSuperSave = function (team) {
    if (SKL.devSuperSave) return !this.superSave;
    return (this.state === 'play' || this.state === 'pk') && !this.superSave && !this.duel && !this.cutin && !!this.ball.special &&
      (team.superSaves || 0) < SKL.MAX_SUPER_SAVES && !this.superSavedBefore(team.gk(), this.ball.special);
  };
  // A keeper super saves each super shot at most once a half (once in a shootout): the second time it is a normal duel.
  // gk.ssDone = { shotId: true }, cleared in startSecondHalf and startShootout.
  M.prototype.superSavedBefore = function (gk, sp) {
    return !!(gk && sp && sp.def && gk.ssDone && gk.ssDone[sp.def.id]);
  };

  // A special heading for goal with the keeper out of the way: he may still get there with his super save.
  M.prototype.superSaveScan = function () {
    var b = this.ball;
    if (!b.special || !b.shot || this.superSave || this.duel || this.cutin || (this.state !== 'play' && this.state !== 'pk')) return;
    for (var i = 0; i < 2; i++) {
      var team = this.teams[i];
      if (b.shot.team === team) continue;
      this.superFade(team);
      if (b.special.spent) continue;                                     // out of power: he will hold it without one
      if (b.special.def.skipKeeper && b.special.def.skipKeeper(this, team.gk(), b.special)) continue;
      var gx = team.ownGoalX(), dist = Math.abs(gx - b.x);
      if ((gx - b.x) * b.vx <= 0 || dist > 72 || dist < 6) continue;
      b.special.ssScan = b.special.ssScan || {};
      if (b.special.ssScan[i]) continue;
      b.special.ssScan[i] = true;
      var tt = dist / Math.max(0.5, Math.abs(b.vx)), py = b.y + b.vy * tt;
      if (py < SKL.GOAL_TOP - 8 || py > SKL.GOAL_BOTTOM + 8) continue;      // going wide anyway
      var gk = team.gk();
      if (!gk || gk.isDown() || gk.state === 'hurt' || gk.saveCoolT > 0) continue;
      var p = U.clamp(0.3 + (gk.st.tackle + gk.st.strength - 22) * 0.012, 0.2, 0.5) + SKL.AI.tuneFor(this, team).keeperBonus;
      if (this.canSuperSave(team) && (SKL.devSuperSave || U.chance(p))) { this.startSuperSave(gk, team); return; }
    }
  };

  M.prototype.startSuperSave = function (gk, team) {
    if (!this.silent && SKL.touch) SKL.touch.buzz(40);   // phones: a short buzz for a super save
    var b = this.ball, def = SKL.devSuperSave ? SKL.SUPER_SAVES[SKL.devSuperSave] : SKL.superSaveFor(gk.data);
    var goalDir = -team.attackDir, gx = team.ownGoalX();
    var cx = b.x + (gx - b.x) * 0.3;                                   // meet it a little nearer the goal
    if (Math.abs(gx - cx) < 10) cx = gx + team.attackDir * 10;
    var tt = Math.abs((cx - b.x) / (b.vx || 1));
    var cy = U.clamp(b.y + b.vy * tt, SKL.GOAL_TOP + 2, SKL.GOAL_BOTTOM - 2);
    var cz = U.clamp(b.z, 3, 24);
    if (def.variant === 'pounce' || def.variant === 'heel') cz = Math.min(cz, 6);
    if (b.special && b.special.def) {                                  // he has seen this shot now: not again this half
      gk.ssDone = gk.ssDone || {};
      if (gk.ssDone[b.special.def.id]) this.ssRepeat = (this.ssRepeat || 0) + 1;   // self-test: must stay 0
      gk.ssDone[b.special.def.id] = true;
    }
    this.superSave = {
      gk: gk, team: team, def: def, t: 0, goalDir: goalDir, shotDef: b.special.def,
      gk0: { x: gk.x, y: gk.y, z: gk.z }, b0: { x: b.x, y: b.y, z: b.z }, c: { x: cx, y: cy, z: cz },
      k: { x: cx + goalDir * 6, y: cy, z: Math.max(0, cz - 12) },      // where the keeper's body ends up
      side: U.sign(cy - gk.y) || (U.chance(0.5) ? 1 : -1), trail: []
    };
    if (def.variant === 'matador') { this.superSave.k.y = U.clamp(cy - this.superSave.side * 10, 2, SKL.FIELD_H - 2); this.superSave.k.z = 0; }
    gk.setState('wait');
    gk.blockPose = 0; gk.dive = 0; gk.punchPose = 0;
    gk.facing = team.attackDir;
    gk.vx = gk.vy = gk.vz = 0;
    b.vx = b.vy = b.vz = 0;
    team.superSaves = (team.superSaves || 0) + 1;
    this.saveStats = this.saveStats || { checks: 0, saves: 0 };
    this.saveStats.superSaves = (this.saveStats.superSaves || 0) + 1;
    if (this.pst && this.state !== 'pk') this.pst(gk).saves++;
    this.sfx('ting');
  };

  // Called from update() instead of the normal tick while the sequence runs.
  M.prototype.superSaveTick = function () {
    var S = this.superSave, gk = S.gk, b = this.ball, d = S.def, kind = d.kind, t = ++S.t;
    var gd = S.goalDir, out = -gd;
    if (t <= INTRO) { this.updateCamera(); return; }
    if (t <= CONTACT) {
      var f = (t - INTRO) / APPROACH, e = smooth(f);
      if (kind === 'glide') e = f;                                   // the slow-motion glide is even
      b.x = U.lerp(S.b0.x, S.c.x, f); b.y = U.lerp(S.b0.y, S.c.y, f); b.z = U.lerp(S.b0.z, S.c.z, f);
      b.spin += 0.6;
      approach(this, S, gk, e, t);
      S.trail.push({ x: gk.x, y: gk.y, z: gk.z, pose: gk.ssPose });
      if (S.trail.length > 7) S.trail.shift();
      if (t % 2 === 0) this.particles.push({ x: b.x, y: b.y, z: b.z + 4, vx: out * U.rand(0.2, 0.8), vy: U.rand(-0.4, 0.4), vz: U.rand(-0.3, 0.6),
        life: 12, color: S.shotDef.color, size: 2, float: true });
      if (t === CONTACT) contact(this, S, gk, b);
    } else {
      var g = (t - CONTACT) / RESOLVE;
      resolve(this, S, gk, b, g, t);
    }
    gk.vx = gk.vy = 0;
    this.updateCamera();
    if (t >= T) finish(this, S, gk, b);
  };

  function approach(m, S, gk, e, t) {
    var kind = S.def.kind, k = S.k, g0 = S.gk0;
    var up = S.side < 0;
    gk.x = U.lerp(g0.x, k.x, e); gk.y = U.lerp(g0.y, k.y, e);
    gk.ssHidden = false;
    var v = S.def.variant;
    if (v === 'pounce') { gk.z = Math.sin(e * Math.PI) * 4 + U.lerp(0, k.z, e); gk.ssPose = [up ? 'gkdiveup' : 'gkdivedown', e < 0.3 ? 0 : 1]; return; }
    if (v === 'heel') {                     // spins on the spot as the ball arrives
      gk.z = 0; gk.facing = ((t >> 1) & 1) ? 1 : -1; gk.ssPose = ['kick', 1];
      if (e > 0.8) { gk.facing = -S.goalDir; gk.ssPose = ['kick', 0]; }
      return;
    }
    if (v === 'rebound') { gk.z = 0; gk.ssPose = ['gkready', 0]; return; }
    if (v === 'lance') { gk.z = Math.max(0, U.lerp(0, S.c.z - 9, e)); gk.facing = -S.goalDir; gk.ssPose = ['charge', 0]; return; }
    if (v === 'giant') {                    // grows, then leaps
      gk.ssScale = 1 + 0.7 * smooth(e * 1.5);
      gk.z = e > 0.6 ? (e - 0.6) / 0.4 * Math.max(0, k.z - 6) : 0;
      gk.ssPose = e < 0.6 ? ['gkready', 0] : ['gkpunch', 0];
      return;
    }
    if (v === 'double') {
      gk.z = (k.z + 14) * Math.sin(Math.min(1, e * 1.05) * Math.PI / 2);
      gk.ssPose = e < 0.7 ? ['flip', (t >> 0) % 4] : ['overhead', 0];
      return;
    }
    if (v === 'matador') { gk.z = 0; gk.facing = -S.goalDir; gk.ssPose = e < 0.85 ? ['gkready', 0] : ['hips', 0]; return; }
    switch (kind) {
      case 'grip':
        gk.z = U.lerp(0, k.z, e) + Math.sin(e * Math.PI) * 8;
        gk.ssPose = [up ? 'gkdiveup' : 'gkdivedown', e < 0.35 ? 0 : 1];
        break;
      case 'glide':
        gk.z = U.lerp(0, k.z, e) + Math.sin(e * Math.PI) * 14;
        gk.ssPose = [up ? 'gkdiveup' : 'gkdivedown', e < 0.2 ? 0 : 1];
        break;
      case 'fists':
        gk.z = Math.max(k.z, 6) * Math.sin(Math.min(1, e * 1.1) * Math.PI / 2);
        gk.ssPose = [e < 0.75 ? 'gkjump' : 'gkpunch', 0];
        break;
      case 'scissor':
        gk.z = (k.z + 8) * Math.sin(Math.min(1, e * 1.05) * Math.PI / 2);
        gk.ssPose = e < 0.55 ? ['gkjump', 0] : ['overhead', 0];
        break;
      case 'cyclone':
        gk.z = U.lerp(0, k.z, e) + Math.sin(e * Math.PI) * 10;
        gk.ssPose = e < 0.85 ? ['flip', (t >> 1) % 4] : [up ? 'gkdiveup' : 'gkdivedown', 1];
        break;
      case 'wall':
        gk.z = 0;
        gk.ssPose = ['gkblock', (t >> 1) & 1];
        break;
      case 'header':
        gk.z = U.lerp(0, Math.max(0, S.c.z - 6), e) + Math.sin(e * Math.PI) * 4;
        gk.ssPose = [e < 0.25 ? 'gkready' : 'gkdivedown', 1];
        break;
      case 'blink':                         // gone in a puff, back in the ball's path
        if (e < 0.5) { gk.x = g0.x; gk.y = g0.y; gk.z = 0; gk.ssHidden = e > 0.12; gk.ssPose = ['gkready', 0]; }
        else { gk.x = k.x; gk.y = k.y; gk.z = k.z * 0.6; gk.ssPose = ['gkready', 0]; }
        if (Math.abs(e - 0.12) < 0.07 || Math.abs(e - 0.5) < 0.07) smokePuff(m, gk, S.def);
        break;
    }
  }

  function contact(m, S, gk, b) {
    var d = S.def, kind = d.kind;
    if (kind === 'grip' || kind === 'blink') gk.ssPose = ['gkhold', 0];
    if (kind === 'fists') gk.ssPose = ['gkpunch', 0];
    if (kind === 'header' || kind === 'glide') gk.ssPose = [S.side < 0 ? 'gkdiveup' : 'gkdivedown', 1];
    var v = d.variant;
    if (v === 'pounce') gk.ssPose = ['gkhold', 0];
    if (v === 'rebound') gk.ssPose = ['gkblock', 1];
    if (v === 'heel') gk.ssPose = ['kick', 1];
    if (v === 'lance') gk.ssPose = ['charge', 0];
    if (v === 'matador') gk.ssPose = ['hips', 0];
    if (v === 'double') for (var i = 0; i < 14; i++) m.particles.push({ x: b.x + U.rand(-8, 8), y: b.y + U.rand(-3, 3), z: 0,
      vx: U.rand(-0.3, 0.3), vy: 0, vz: U.rand(1.5, 3.2), life: U.randInt(14, 24), color: i % 3 ? d.color : d.color2, size: 2 });
    m.particles.push({ impact: true, float: true, x: b.x, y: b.y + 0.5, z: b.z + 4, life: 12, color: d.color, size: 11 });
    m.particles.push({ ring: true, x: b.x, y: b.y, z: b.z + 4, r: 3, dr: 2.4, life: 12, color: d.color2 });
    m.particles.push({ ring: true, x: b.x, y: b.y, z: b.z + 4, r: 2, dr: 1.4, life: 14, color: d.color });
    themeBurst(m, b.x, b.y, b.z + 4, d, 18);
    b.special = null;                       // the shot is dead: its trail and glow go
    m.shake(7);
    m.flashT = 5;
    m.sfx('knock');
    m.particles.push({ text: 'SUPER SAVE!', x: gk.x, y: gk.y, z: gk.z + 34, vx: 0, vy: 0, vz: 0.25, life: 50, max: 50, color: d.color2, float: true });
  }

  function resolve(m, S, gk, b, g, t) {
    var kind = S.def.kind, gd = S.goalDir, out = -gd, k = S.k;
    var fall = Math.max(0, 1 - g * 1.6), v = S.def.variant;
    if (v === 'pounce') {                   // rolls back over with the ball tucked in
      gk.x = k.x + gd * 14 * smooth(g); gk.z = k.z * fall;
      gk.ssPose = g < 0.75 ? ['flip', ((g * 10) | 0) % 4] : ['gkhold', 0];
      b.x = gk.x + out * 3; b.y = gk.y + 1; b.z = gk.z + 8;
      if (t % 3 === 0) skid(m, gk, S.def);
      return;
    }
    if (v === 'rebound') {                  // bounces straight back off the gate
      b.x = S.c.x + out * 56 * g; b.z = S.c.z * (1 - g) + Math.abs(Math.sin(g * 7)) * 7 * (1 - g);
      gk.ssPose = g < 0.4 ? ['gkblock', 1] : ['hips', 0];
      return;
    }
    if (v === 'heel') {
      b.y = S.c.y + S.side * 34 * g; b.z = 4 + 8 * Math.sin(g * Math.PI * 0.8);
      gk.ssPose = g < 0.4 ? ['kick', 2] : ['gkready', 0];
      return;
    }
    if (v === 'giant') {
      gk.ssScale = 1.7 - 0.7 * smooth(g);
    }
    if (v === 'matador') {                  // the ball follows the cape away from goal
      b.y = S.c.y - S.side * 36 * g; b.x = S.c.x + gd * 4 * g; b.z = S.c.z * (1 - g * 0.6);
      gk.ssPose = ['hips', 0];
      return;
    }
    if (v === 'lance') {
      gk.ssPose = gk.z > 1 ? ['charge', 0] : ['gkready', 0];
    }
    switch (kind) {
      case 'grip': case 'blink':            // ball held to the chest; the grip skids back toward the line
        if (kind === 'grip') { gk.x = k.x + gd * 10 * smooth(g); if (t % 2 === 0) skid(m, gk, S.def); }
        gk.z = k.z * (kind === 'grip' ? fall : 1 - smooth(g));
        gk.ssPose = ['gkhold', 0];
        b.x = gk.x + out * 5; b.y = gk.y + 1; b.z = gk.z + 10;
        break;
      case 'fists':                         // punched up and out
        b.x = S.c.x + out * 26 * g; b.y = S.c.y + S.side * 4 * g; b.z = S.c.z + 30 * Math.sin(g * Math.PI * 0.6);
        gk.z = Math.max(0, gk.z - 0.7);
        gk.ssPose = gk.z > 0.5 ? ['gkjump', 0] : ['gkready', 0];
        break;
      case 'scissor': case 'header':       // cleared long up the pitch
        b.x = S.c.x + out * 70 * g; b.z = S.c.z + 16 * Math.sin(g * Math.PI * 0.7); b.y = S.c.y + S.side * 6 * g;
        gk.z = Math.max(0, gk.z - (kind === 'scissor' ? 0.9 : 0.6));
        if (v === 'lance') { /* keeps the charge pose */ }
        else if (kind === 'scissor') gk.ssPose = gk.z > 1 ? ['flip', Math.min(3, (g * 6) | 0)] : ['gkland', 0];
        else gk.ssPose = gk.z > 1 ? ['gkdivedown', 1] : ['gkland', 0];
        gk.x += out * 0.25;
        break;
      case 'cyclone': case 'glide':        // swatted out wide
        b.y = S.c.y + S.side * 34 * g; b.x = S.c.x + gd * 6 * g; b.z = S.c.z + 10 * Math.sin(g * Math.PI * 0.8);
        gk.z = Math.max(0, gk.z - 0.8);
        gk.y += S.side * 0.25;
        gk.ssPose = gk.z > 1 ? [S.side < 0 ? 'gkdiveup' : 'gkdivedown', 1] : ['gkland', 0];
        break;
      case 'wall':                          // stopped dead, drops at his feet
        b.x = S.c.x + out * 6 * g; b.z = Math.max(0, S.c.z * (1 - g * 1.4)) + Math.abs(Math.sin(g * 9)) * 3 * (1 - g);
        gk.ssPose = g < 0.5 ? ['gkblock', 1] : ['gkready', 0];
        break;
    }
    b.spin += 0.4;
    b.y = U.clamp(b.y, 1, SKL.FIELD_H - 1);
    if (t % 3 === 0 && kind !== 'grip' && kind !== 'blink') m.particles.push({ x: b.x, y: b.y, z: b.z + 4, vx: 0, vy: 0, vz: 0.2, life: 10, color: S.def.color2, size: 2, float: true });
  }

  function finish(m, S, gk, b) {
    var kind = S.def.kind, out = -S.goalDir;
    gk.ssPose = null; gk.ssHidden = false; gk.ssScale = 0;
    gk.facing = -S.goalDir;
    b.special = null; b.shot = null;
    gk.y = U.clamp(gk.y, 2, SKL.FIELD_H - 2);
    if (CATCH[kind]) {
      gk.z = 0; gk.setState('normal');
      m.gainBall(gk);
      gk.mustPass = false; gk.holdT = 0;
      if (m.updateControl) m.updateControl();
    } else {
      gk.z = 0;
      var vx, vy, vz;
      var v = S.def.variant;
      if (v === 'rebound') { vx = out * 3.4; vy = U.rand(-0.6, 0.6); vz = 1.2; }
      else if (v === 'heel') { vx = -out * 0.3; vy = S.side * 3.4; vz = 1.6; }
      else if (v === 'matador') { vx = -out * 0.3; vy = -S.side * 3.6; vz = 0.8; }
      else if (kind === 'fists') { vx = out * 2.4; vy = S.side * 0.6; vz = 3.6; }
      else if (kind === 'scissor' || kind === 'header') { vx = out * 6; vy = U.rand(-1, 1); vz = 2.2; }
      else if (kind === 'cyclone' || kind === 'glide') { vx = -out * 0.4; vy = S.side * 3.4; vz = 2.2; }
      else { vx = out * 0.6; vy = 0; vz = 0.6; }
      b.kick(gk, vx, vy, vz);
      b.lastTouch = gk;
      b.ignore[gk.id] = 20;
      if (kind === 'wall' || kind === 'fists' || v === 'heel' || v === 'matador') gk.setState('normal');
      else gk.setState('getup', 12);
    }
    m.notice('SUPER SAVE! ' + S.def.name, S.def.color, 90);
    m.superSave = null;
    if (!CATCH[kind] && m.updateControl) m.updateControl();
  }

  function themeBurst(m, x, y, z, d, n) {
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2;
      m.particles.push({ x: x, y: y, z: z, vx: Math.cos(a) * U.rand(0.8, 2.2), vy: Math.sin(a) * U.rand(0.3, 0.9), vz: U.rand(-0.6, 1.8),
        life: U.randInt(14, 26), color: i % 2 ? d.color : d.color2, size: d.fx === 'star' || d.fx === 'gold' || d.fx === 'sun' || d.fx === 'shamseh' || d.fx === 'oak' || d.fx === 'meander' || d.fx === 'azulejo' || d.fx === 'spangled' || d.fx === 'sunstone' ? 1 : 2, float: true,
        star: d.fx === 'star' || d.fx === 'gold' || d.fx === 'sun' || d.fx === 'shamseh' || d.fx === 'oak' || d.fx === 'meander' || d.fx === 'azulejo' || d.fx === 'spangled' || d.fx === 'sunstone' || d.fx === 'sparks' });
    }
  }
  function smokePuff(m, gk, d) {
    for (var i = 0; i < 10; i++) m.particles.push({ x: gk.x + U.rand(-5, 5), y: gk.y + U.rand(-2, 2), z: U.rand(2, 20),
      vx: U.rand(-0.6, 0.6), vy: U.rand(-0.3, 0.3), vz: U.rand(0, 0.6), life: 18, color: i % 2 ? d.color : d.color2, size: 3, float: true });
  }
  function skid(m, gk, d) {
    m.particles.push({ x: gk.x - S_out(gk) * 4, y: gk.y + U.rand(-2, 2), z: 0.5, vx: U.rand(-0.3, 0.3), vy: U.rand(-0.3, 0.3), vz: U.rand(0.5, 1.2),
      life: 16, color: d.fx === 'flame' ? (U.chance(0.5) ? d.color : '#ffd040') : '#d8d0a0', size: 2, float: true });
  }
  function S_out(gk) { return gk.facing || 1; }

  // ----------------------------------------------------------------- element emblems
  // A big themed motif for each move's element, drawn with smooth paths at the full buffer
  // resolution: behind the keeper in the cut-in (r ~ 50) and around him on the pitch (r ~ 20).
  // ring: leave the middle open (on the pitch, so the keeper stays visible).
  function emblem(ctx, d, x, y, r, t, ring) {
    var c1 = d.color, c2 = d.color2, k = r / 50, i, a;
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function tongue(ax, ay, h, w, col) {            // a flame tongue rising from (ax, ay)
      ctx.beginPath(); ctx.moveTo(ax - w, ay);
      ctx.quadraticCurveTo(ax - w * 1.1, ay - h * 0.55, ax + w * 0.3, ay - h);
      ctx.quadraticCurveTo(ax + w * 0.2, ay - h * 0.5, ax + w, ay);
      ctx.quadraticCurveTo(ax, ay + w * 0.6, ax - w, ay); ctx.fillStyle = col; ctx.fill();
    }
    function star(cx, cy, ro, ri, rot, col) {
      ctx.beginPath();
      for (var j = 0; j < 10; j++) { var rr = j % 2 ? ri : ro, aa = rot + j * Math.PI / 5; ctx.lineTo(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr); }
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    }
    function bolt(x0, y0, ang, len, col, w) {
      ctx.beginPath(); ctx.moveTo(x0, y0);
      var px = x0, py = y0, n = 5;
      for (var j = 1; j <= n; j++) {
        var f = j / n, off = (j % 2 ? 1 : -1) * len * 0.12;
        px = x0 + Math.cos(ang) * len * f - Math.sin(ang) * off; py = y0 + Math.sin(ang) * len * f + Math.cos(ang) * off;
        ctx.lineTo(px, py);
      }
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    }
    var r0 = ring ? r * 0.55 : 0;
    switch (d.fx) {
      case 'flame': case 'lava':
        for (i = 0; i < 9; i++) {
          a = (i - 4) * 0.36; var fl = 1 + 0.18 * Math.sin(t * 0.8 + i * 1.7);
          var fx0 = Math.sin(a) * (r0 + r * 0.5), fy0 = r * 0.55 - Math.abs(a) * r * 0.25;
          tongue(fx0, fy0, r * 1.1 * fl * (1 - Math.abs(a) * 0.35), r * 0.2, c1);
          tongue(fx0, fy0, r * 0.75 * fl * (1 - Math.abs(a) * 0.35), r * 0.12, c2);
          if (!ring) tongue(fx0, fy0, r * 0.4 * fl, r * 0.06, '#fff4b0');
        }
        if (d.fx === 'lava') for (i = 0; i < 6; i++) {
          a = t * 0.3 + i * 1.05; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.9, -r * 0.2 + Math.sin(a) * r * 0.5, r * 0.07, 0, 7);
          ctx.fillStyle = '#ffd040'; ctx.fill();
        }
        break;
      case 'water':
        for (i = 0; i < 3; i++) {
          var wr = r * (0.6 + i * 0.22) + (t * 1.5 % 8) * k;
          ctx.beginPath(); ctx.arc(0, 0, wr, Math.PI * 0.15, Math.PI * 0.85, true);
          ctx.strokeStyle = i % 2 ? c2 : c1; ctx.lineWidth = r * 0.09; ctx.stroke();
        }
        for (i = 0; i < 7; i++) {                       // droplets
          a = -Math.PI / 2 + (i - 3) * 0.42; var dr = r * (0.95 + 0.1 * Math.sin(t * 0.6 + i));
          var dx = Math.cos(a) * dr, dy = Math.sin(a) * dr;
          ctx.beginPath(); ctx.moveTo(dx, dy - r * 0.14); ctx.quadraticCurveTo(dx + r * 0.08, dy, dx, dy + r * 0.07);
          ctx.quadraticCurveTo(dx - r * 0.08, dy, dx, dy - r * 0.14); ctx.fillStyle = i % 2 ? '#ffffff' : c2; ctx.fill();
        }
        break;
      case 'wind':
        for (i = 0; i < 4; i++) {
          a = t * 0.25 + i * Math.PI / 2;
          ctx.beginPath();
          for (var j = 0; j <= 20; j++) { var f = j / 20, rr = r0 + r * (0.25 + 0.8 * f); ctx.lineTo(Math.cos(a + f * 2.6) * rr, Math.sin(a + f * 2.6) * rr * 0.75); }
          ctx.strokeStyle = i % 2 ? c2 : c1; ctx.lineWidth = r * 0.08; ctx.stroke();
        }
        break;
      case 'sparks': case 'bolt':
        for (i = 0; i < 8; i++) {
          a = i * Math.PI / 4 + (t >> 1) * 0.3;
          bolt(Math.cos(a) * (r0 + r * 0.25), Math.sin(a) * (r0 + r * 0.25), a, r * 0.85, i % 2 ? c2 : c1, r * 0.07);
          if (!ring) bolt(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25, a, r * 0.85, '#ffffff', r * 0.025);
        }
        break;
      case 'gold': case 'star':
        for (i = 0; i < 12; i++) {                      // rays
          a = i * Math.PI / 6 + t * 0.05;
          ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.08) * (r0 + r * 0.3), Math.sin(a - 0.08) * (r0 + r * 0.3));
          ctx.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15);
          ctx.lineTo(Math.cos(a + 0.08) * (r0 + r * 0.3), Math.sin(a + 0.08) * (r0 + r * 0.3)); ctx.closePath();
          ctx.fillStyle = i % 2 ? c2 : c1; ctx.fill();
        }
        if (!ring) star(0, 0, r * 0.55, r * 0.24, -Math.PI / 2 + t * 0.04, c1);
        for (i = 0; i < 5; i++) { a = t * 0.15 + i * 1.26; star(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.7, r * 0.12, r * 0.05, a, '#ffffff'); }
        break;
      case 'sun':                                       // a winged sun disc: gold disc, spread turquoise-and-gold wings
        for (i = 0; i < 16; i++) {                      // thin sun rays turning slowly
          a = i * Math.PI / 8 + t * 0.03;
          ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.05) * (r0 + r * 0.35), Math.sin(a - 0.05) * (r0 + r * 0.35));
          ctx.lineTo(Math.cos(a) * r * (i % 2 ? 0.95 : 1.2), Math.sin(a) * r * (i % 2 ? 0.95 : 1.2));
          ctx.lineTo(Math.cos(a + 0.05) * (r0 + r * 0.35), Math.sin(a + 0.05) * (r0 + r * 0.35)); ctx.closePath();
          ctx.globalAlpha *= 0.7; ctx.fillStyle = '#ffe9a0'; ctx.fill(); ctx.globalAlpha /= 0.7;
        }
        var flap = 0.08 * Math.sin(t * 0.35);
        [-1, 1].forEach(function (sd) {                 // three rows of feathers per wing, long on the outside
          for (var row = 0; row < 3; row++) {
            var wl = r * (1.35 - row * 0.28), wy = -r * 0.12 + row * r * 0.13, n = 7 - row;
            for (var q = 0; q < n; q++) {
              var f = (q + 1) / n, fx = sd * (r0 + r * 0.32 + (wl - r * 0.32) * f), fy = wy - Math.sin(f * Math.PI * 0.55) * r * (0.32 + flap) + f * r * 0.06;
              ctx.beginPath(); ctx.moveTo(fx - sd * r * 0.1, fy - r * 0.04); ctx.lineTo(fx + sd * r * 0.06, fy - r * 0.02);
              ctx.lineTo(fx + sd * r * 0.02, fy + r * (0.2 - row * 0.03) * (1 - f * 0.4)); ctx.lineTo(fx - sd * r * 0.12, fy + r * 0.1);
              ctx.closePath(); ctx.fillStyle = (q + row) % 2 ? c2 : c1; ctx.fill();
              ctx.strokeStyle = 'rgba(40,20,0,0.55)'; ctx.lineWidth = r * 0.015; ctx.stroke();
            }
          }
        });
        if (!ring) {
          ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.34, 0, 7); ctx.fillStyle = c1; ctx.fill();          // the disc
          ctx.strokeStyle = '#7a4a08'; ctx.lineWidth = r * 0.04; ctx.stroke();
          ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.22, 0, 7); ctx.fillStyle = '#d02a20'; ctx.fill();
          ctx.beginPath(); ctx.arc(-r * 0.06, -r * 0.15, r * 0.07, 0, 7); ctx.fillStyle = '#ffe9a0'; ctx.fill();
          [-1, 1].forEach(function (sd) {               // two rearing cobras either side of the disc
            ctx.beginPath(); ctx.moveTo(sd * r * 0.3, r * 0.22);
            ctx.quadraticCurveTo(sd * r * 0.5, r * 0.05, sd * r * 0.38, -r * 0.28);
            ctx.strokeStyle = c2; ctx.lineWidth = r * 0.07; ctx.stroke();
            ctx.beginPath(); ctx.ellipse(sd * r * 0.38, -r * 0.32, r * 0.07, r * 0.1, 0, 0, 7); ctx.fillStyle = c2; ctx.fill();
          });
        }
        for (i = 0; i < 4; i++) { a = t * 0.12 + i * 1.57; star(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.6, r * 0.1, r * 0.04, a, '#ffffff'); }
        break;
      case 'shamseh':                                   // a Persian sunburst medallion: interlaced star, turquoise and gold petals
        for (i = 0; i < 24; i++) {                      // the outer sunburst of petals
          a = i * Math.PI / 12 + t * 0.02;
          var pr0 = r0 + r * 0.55, pr1 = r * (i % 2 ? 1.0 : 1.18);
          ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.12) * pr0, Math.sin(a - 0.12) * pr0);
          ctx.quadraticCurveTo(Math.cos(a) * (pr1 + r * 0.1), Math.sin(a) * (pr1 + r * 0.1), Math.cos(a + 0.12) * pr0, Math.sin(a + 0.12) * pr0);
          ctx.closePath(); ctx.fillStyle = i % 2 ? c2 : c1; ctx.fill();
          ctx.strokeStyle = 'rgba(20,30,60,0.5)'; ctx.lineWidth = r * 0.015; ctx.stroke();
        }
        if (!ring) {
          ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, 7); ctx.fillStyle = '#1a2a6a'; ctx.fill();   // the lapis field
          ctx.strokeStyle = c1; ctx.lineWidth = r * 0.05; ctx.stroke();
          for (var q = 0; q < 2; q++) {                 // two interlaced squares = an eight-point star
            ctx.save(); ctx.rotate(q * Math.PI / 4 - t * 0.03);
            ctx.strokeStyle = q ? c2 : c1; ctx.lineWidth = r * 0.06; ctx.strokeRect(-r * 0.34, -r * 0.34, r * 0.68, r * 0.68);
            ctx.restore();
          }
          ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, 7); ctx.fillStyle = c1; ctx.fill();
          ctx.beginPath(); ctx.arc(0, 0, r * 0.07, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill();
        }
        for (i = 0; i < 4; i++) { a = t * 0.1 + i * 1.57; star(Math.cos(a) * r * 1.0, Math.sin(a) * r * 0.65, r * 0.1, r * 0.04, a, '#ffffff'); }
        break;
      case 'oak':                                       // an oak-leaf wreath round a black, red and gold medallion
        for (i = 0; i < 14; i++) {                      // lobed oak leaves round the ring, with acorns between
          a = i * Math.PI * 2 / 14 + t * 0.02; var lr = r0 + r * 0.78;
          ctx.save(); ctx.translate(Math.cos(a) * lr, Math.sin(a) * lr); ctx.rotate(a + Math.PI / 2);
          ctx.fillStyle = i % 2 ? c2 : c1;               // a rounded, lobed oak leaf: pairs of lobes along a midrib
          for (var lb = 0; lb < 3; lb++) {
            var ly = -r * 0.15 + lb * r * 0.1, lr2 = r * (0.075 - lb * 0.008);
            ctx.beginPath(); ctx.arc(-r * 0.055, ly, lr2, 0, 7); ctx.arc(r * 0.055, ly, lr2, 0, 7); ctx.fill();
          }
          ctx.beginPath(); ctx.ellipse(0, -r * 0.05, r * 0.07, r * 0.2, 0, 0, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(30,20,0,0.45)'; ctx.lineWidth = r * 0.015;
          ctx.beginPath(); ctx.moveTo(0, -r * 0.22); ctx.lineTo(0, r * 0.14); ctx.stroke();   // midrib and stem
          ctx.restore();
          if (i % 2) {                                  // an acorn
            var ax = Math.cos(a + 0.22) * (lr - r * 0.06), ay = Math.sin(a + 0.22) * (lr - r * 0.06);
            ctx.beginPath(); ctx.ellipse(ax, ay, r * 0.05, r * 0.07, a, 0, 7); ctx.fillStyle = '#a06a28'; ctx.fill();
            ctx.beginPath(); ctx.ellipse(ax - Math.cos(a) * r * 0.04, ay - Math.sin(a) * r * 0.04, r * 0.06, r * 0.035, a + Math.PI / 2, 0, 7); ctx.fillStyle = '#5a3a18'; ctx.fill();
          }
        }
        if (!ring) {
          ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, 7); ctx.clip();
          ctx.fillStyle = '#16161a'; ctx.fillRect(-r, -r * 0.5, 2 * r, r / 3);
          ctx.fillStyle = '#dd0000'; ctx.fillRect(-r, -r * 0.5 + r / 3, 2 * r, r / 3);
          ctx.fillStyle = '#ffce00'; ctx.fillRect(-r, -r * 0.5 + 2 * r / 3, 2 * r, r / 3);
          ctx.restore();
          ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, 7); ctx.strokeStyle = c1; ctx.lineWidth = r * 0.06; ctx.stroke();
        }
        for (i = 0; i < 4; i++) { a = t * 0.1 + i * 1.57; star(Math.cos(a) * r * 1.05, Math.sin(a) * r * 0.65, r * 0.1, r * 0.04, a, '#ffffff'); }
        break;
      case 'meander':                                   // a Greek-key band in a laurel wreath round a blue-and-white disc
        for (i = 0; i < 20; i++) {                      // laurel leaves on the outside, gently turning
          a = i * Math.PI / 10 + t * 0.02; var lr = r0 + r * 0.95;
          ctx.save(); ctx.translate(Math.cos(a) * lr, Math.sin(a) * lr); ctx.rotate(a + Math.PI / 2 + 0.5);
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.06, r * 0.16, 0, 0, 7); ctx.fillStyle = i % 2 ? '#e8c040' : '#a8901c'; ctx.fill();
          ctx.restore();
        }
        var kr = r0 + r * 0.7, kw = r * 0.16, n8 = 16;  // the key band: a ring of little square spirals
        ctx.beginPath(); ctx.arc(0, 0, kr + kw * 0.6, 0, 7); ctx.arc(0, 0, kr - kw * 0.6, 0, 7, true); ctx.fillStyle = c2; ctx.fill('evenodd');
        for (i = 0; i < n8; i++) {
          a = i * Math.PI * 2 / n8 - t * 0.03;
          ctx.save(); ctx.translate(Math.cos(a) * kr, Math.sin(a) * kr); ctx.rotate(a + Math.PI / 2);
          var u = kw * 0.42;
          ctx.beginPath(); ctx.moveTo(-u * 1.2, u); ctx.lineTo(-u * 1.2, -u); ctx.lineTo(u, -u); ctx.lineTo(u, u * 0.4); ctx.lineTo(-u * 0.4, u * 0.4); ctx.lineTo(-u * 0.4, -u * 0.2);
          ctx.strokeStyle = c1; ctx.lineWidth = r * 0.03; ctx.stroke();
          ctx.restore();
        }
        if (!ring) {
          ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, 7); ctx.clip();
          for (var st9 = 0; st9 < 9; st9++) { ctx.fillStyle = st9 % 2 ? '#ffffff' : '#1460c0'; ctx.fillRect(-r, -r * 0.5 + st9 * r / 9, 2 * r, r / 9 + 0.5); }
          ctx.fillStyle = '#1460c0'; ctx.fillRect(-r * 0.5, -r * 0.5, r * 0.5, r * 0.5);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 0.5, -r * 0.3, r * 0.5, r * 0.1); ctx.fillRect(-r * 0.3, -r * 0.5, r * 0.1, r * 0.5);
          ctx.restore();
          ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, 7); ctx.strokeStyle = c1; ctx.lineWidth = r * 0.05; ctx.stroke();
        }
        for (i = 0; i < 4; i++) { a = t * 0.1 + i * 1.57; star(Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.7, r * 0.1, r * 0.04, a, '#ffffff'); }
        break;
      case 'azulejo':                                   // a ring of blue-and-white tiles round a gold armillary sphere
        var tn = 14, tr0 = r0 + r * 0.82, ts = r * 0.26;
        for (i = 0; i < tn; i++) {
          a = i * Math.PI * 2 / tn + t * 0.02;
          ctx.save(); ctx.translate(Math.cos(a) * tr0, Math.sin(a) * tr0); ctx.rotate(a);
          ctx.fillStyle = '#f4f6f8'; ctx.fillRect(-ts / 2, -ts / 2, ts, ts);
          ctx.fillStyle = i % 2 ? c1 : c2;            // a little quatrefoil on each tile
          for (var q = 0; q < 4; q++) { var qa = q * Math.PI / 2; ctx.beginPath(); ctx.arc(Math.cos(qa) * ts * 0.18, Math.sin(qa) * ts * 0.18, ts * 0.16, 0, 7); ctx.fill(); }
          ctx.fillRect(-ts / 2, -ts / 2, ts, ts * 0.08); ctx.fillRect(-ts / 2, ts * 0.42, ts, ts * 0.08);
          ctx.strokeStyle = '#1a2a60'; ctx.lineWidth = r * 0.012; ctx.strokeRect(-ts / 2, -ts / 2, ts, ts);
          ctx.restore();
        }
        if (!ring) {
          ctx.strokeStyle = '#e8b830'; ctx.lineWidth = r * 0.045;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, 7); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.42, r * 0.14, 0.4, 0, 7); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.14 + r * 0.28 * Math.abs(Math.cos(t * 0.06)), r * 0.42, 0, 0, 7); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.32); ctx.lineTo(r * 0.5, -r * 0.32); ctx.stroke();   // the ecliptic band
          ctx.beginPath(); ctx.arc(0, 0, r * 0.07, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill();
        }
        for (i = 0; i < 4; i++) { a = t * 0.1 + i * 1.57; star(Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.7, r * 0.1, r * 0.04, a, '#ffffff'); }
        break;
      case 'spangled':                                  // red-and-white stripe rays, a navy ring of 13 white stars
        for (i = 0; i < 14; i++) {
          a = i * Math.PI / 7 + t * 0.03;
          ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.1) * (r0 + r * 0.25), Math.sin(a - 0.1) * (r0 + r * 0.25));
          ctx.lineTo(Math.cos(a - 0.07) * r * 1.12, Math.sin(a - 0.07) * r * 1.12); ctx.lineTo(Math.cos(a + 0.07) * r * 1.12, Math.sin(a + 0.07) * r * 1.12);
          ctx.lineTo(Math.cos(a + 0.1) * (r0 + r * 0.25), Math.sin(a + 0.1) * (r0 + r * 0.25)); ctx.closePath();
          ctx.fillStyle = i % 2 ? '#f4f4f4' : '#c8102e'; ctx.fill();
        }
        ctx.strokeStyle = '#1c2c6c'; ctx.lineWidth = r * 0.2;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, 7); ctx.stroke();
        for (i = 0; i < 13; i++) { a = i * Math.PI * 2 / 13 - t * 0.04; star(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.08, r * 0.033, a, '#ffffff'); }
        if (!ring) star(0, 0, r * 0.4, r * 0.17, -Math.PI / 2 + Math.sin(t * 0.08) * 0.15, c1);
        break;
      case 'sunstone':                                  // an Aztec sun-stone: pointed rays, rings of glyph blocks, a carved face
        for (i = 0; i < 8; i++) {
          a = i * Math.PI / 4 + t * 0.02;
          ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.22) * r * 0.86, Math.sin(a - 0.22) * r * 0.86);
          ctx.lineTo(Math.cos(a) * r * 1.16, Math.sin(a) * r * 1.16); ctx.lineTo(Math.cos(a + 0.22) * r * 0.86, Math.sin(a + 0.22) * r * 0.86); ctx.closePath();
          ctx.fillStyle = i % 2 ? c2 : c1; ctx.fill();
        }
        ctx.fillStyle = '#b89868'; ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, 7); ctx.fill();
        ctx.strokeStyle = '#5a4428'; ctx.lineWidth = r * 0.03;
        for (var rr = 0; rr < 2; rr++) {
          var rad = r * (0.8 - rr * 0.22), nb = 20 - rr * 6;
          ctx.beginPath(); ctx.arc(0, 0, rad, 0, 7); ctx.stroke();
          for (i = 0; i < nb; i++) {                    // the glyph blocks
            a = i * Math.PI * 2 / nb + (rr ? -1 : 1) * t * 0.015;
            ctx.save(); ctx.translate(Math.cos(a) * (rad - r * 0.09), Math.sin(a) * (rad - r * 0.09)); ctx.rotate(a);
            ctx.fillStyle = (i + rr) % 3 ? '#d8c090' : '#30a080'; ctx.fillRect(-r * 0.05, -r * 0.05, r * 0.1, r * 0.1);
            ctx.strokeRect(-r * 0.05, -r * 0.05, r * 0.1, r * 0.1); ctx.restore();
          }
        }
        if (!ring) {
          ctx.fillStyle = '#e8c060'; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#3a2814'; ctx.fillRect(-r * 0.14, -r * 0.08, r * 0.08, r * 0.06); ctx.fillRect(r * 0.06, -r * 0.08, r * 0.08, r * 0.06);   // eyes
          ctx.fillStyle = '#c83020'; ctx.beginPath(); ctx.moveTo(-r * 0.06, r * 0.08); ctx.lineTo(r * 0.06, r * 0.08); ctx.lineTo(0, r * 0.24); ctx.closePath(); ctx.fill();   // tongue
        }
        break;
      case 'steel':
        ctx.beginPath();
        for (i = 0; i < 6; i++) { a = i * Math.PI / 3 + Math.PI / 6; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.strokeStyle = c1; ctx.lineWidth = r * 0.16; ctx.stroke();
        ctx.strokeStyle = c2; ctx.lineWidth = r * 0.05; ctx.stroke();
        for (i = 0; i < 6; i++) { a = i * Math.PI / 3 + Math.PI / 6; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, r * 0.08, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); }
        var sh = (t * 3 % 40) / 40;                    // a glint running across
        ctx.beginPath(); ctx.moveTo(-r + sh * 2 * r, -r); ctx.lineTo(-r + sh * 2 * r + r * 0.2, -r);
        ctx.lineTo(-r + sh * 2 * r - r * 0.3, r); ctx.lineTo(-r + sh * 2 * r - r * 0.5, r); ctx.closePath();
        ctx.globalAlpha *= 0.5; ctx.fillStyle = '#ffffff'; ctx.fill();
        break;
      case 'smoke':
        for (i = 0; i < 9; i++) {
          a = i * 0.7 + t * 0.08; var sr = r * (0.22 + 0.06 * Math.sin(t * 0.3 + i));
          ctx.beginPath(); ctx.arc(Math.cos(a) * (r0 + r * 0.6), Math.sin(a) * r * 0.65, sr, 0, 7);
          ctx.fillStyle = i % 2 ? c1 : c2; ctx.fill();
        }
        break;
      case 'leaf':
        for (i = 0; i < 10; i++) {
          a = t * 0.12 + i * 0.63; var lr = r0 + r * (0.45 + 0.45 * ((i * 37) % 10) / 10);
          ctx.save(); ctx.translate(Math.cos(a) * lr, Math.sin(a) * lr * 0.8); ctx.rotate(a + 1.2);
          ctx.beginPath(); ctx.moveTo(-r * 0.16, 0); ctx.quadraticCurveTo(0, -r * 0.1, r * 0.16, 0); ctx.quadraticCurveTo(0, r * 0.1, -r * 0.16, 0);
          ctx.fillStyle = i % 2 ? c1 : c2; ctx.fill();
          ctx.beginPath(); ctx.moveTo(-r * 0.14, 0); ctx.lineTo(r * 0.14, 0); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = r * 0.015; ctx.stroke();
          ctx.restore();
        }
        break;
      case 'cape':
        if (ring) break;                              // on the pitch the move draws its own cape
        for (i = 0; i < 2; i++) {
          var sw = Math.sin(t * 0.3 + i * 1.5) * 0.4, cr = r * (1 - i * 0.3);
          ctx.beginPath(); ctx.moveTo(-cr * 0.2, -cr);
          ctx.quadraticCurveTo(cr * (1 + sw), -cr * 0.4, cr * (0.7 + sw), cr * 0.9);
          ctx.quadraticCurveTo(0, cr * 0.6, -cr * (0.8 - sw), cr * 0.8);
          ctx.quadraticCurveTo(-cr * 0.5, 0, -cr * 0.2, -cr); ctx.fillStyle = i ? c2 : c1; ctx.fill();
        }
        break;
    }
    ctx.restore();
  }

  // ----------------------------------------------------------------- drawing
  SKL.SuperSave = {
    // world-space effects (shields, afterimages, spin streaks, lightning), drawn over the players
    drawWorld: function (ctx, m, camX, ox, oy, PT) {
      var S = m.superSave; if (!S || S.t <= INTRO) return;
      var d = S.def, gk = S.gk, t = S.t, fxk = d.kind;
      var sx = gk.x - camX + ox, sy = PT + gk.y + oy - gk.z;
      var bx = m.ball.x - camX + ox, by = PT + m.ball.y + oy - m.ball.z - 5;
      // afterimages for the fast movers
      if ((fxk === 'glide' || fxk === 'grip' || fxk === 'header' || fxk === 'cyclone') && t <= CONTACT + 4) {
        S.trail.forEach(function (q, i) {
          if (!q.pose || i === S.trail.length - 1) return;
          ctx.globalAlpha = 0.12 + i * 0.05;
          SKL.Draw.player(ctx, gk, q.x - camX + ox, PT + q.y + oy - q.z, null, { pose: q.pose[0], frame: q.pose[1] });
        });
        ctx.globalAlpha = 1;
      }
      if (t <= CONTACT + 8) {                         // the element swirling around him (open in the middle)
        ctx.globalAlpha = 0.6 * Math.min(1, (t - INTRO) / 6);
        emblem(ctx, d, sx, sy - 10, 20, t, true);
        ctx.globalAlpha = 1;
      }
      var v = d.variant;
      if (v === 'rebound' && t < T - 6) {          // an iron portcullis in front of him
        var ga = Math.min(1, (t - INTRO) / 5), gx0 = sx - S.goalDir * 8, hit = t >= CONTACT && t < CONTACT + 6 ? (t & 1) : 0;
        ctx.globalAlpha = 0.85 * ga; ctx.fillStyle = hit ? '#ffffff' : d.color;
        var rise = Math.min(1, (t - INTRO) / 8) * 30;        // the gate drops down from above
        ctx.globalAlpha = 0.3 * ga; ctx.fillStyle = d.color2; ctx.fillRect(gx0 - 2, sy + 8 - rise - 14, 4, rise + 6);
        ctx.globalAlpha = 0.9 * ga; ctx.fillStyle = hit ? '#ffffff' : d.color;
        for (var gb = 0; gb < rise + 6; gb += 3) ctx.fillRect(gx0 - 2, sy + 8 - rise - 14 + gb, 4, 1);
        ctx.fillRect(gx0 - 2.5, sy + 8 - rise - 14, 1, rise + 6); ctx.fillRect(gx0 + 1.5, sy + 8 - rise - 14, 1, rise + 6);
        ctx.globalAlpha = 1;
      }
      if (v === 'clones' && t > INTRO + APPROACH * 0.5 && t < CONTACT + 3) {   // shadow copies above and below
        [-15, 15].forEach(function (dy) {
          ctx.globalAlpha = 0.45 + 0.15 * Math.sin(t);
          SKL.Draw.player(ctx, gk, sx + U.rand(-0.5, 0.5), sy + dy, null, { pose: 'gkready', frame: 0, white: true });
          ctx.globalAlpha = 0.5; ctx.fillStyle = d.color; ctx.fillRect(sx - 6, sy + dy + 13, 12, 1);
        });
        ctx.globalAlpha = 1;
      }
      if (v === 'lance' && t <= CONTACT + 2) {      // a lance of light out in front
        var lf = -S.goalDir, ly = sy - 10;
        ctx.fillStyle = d.color2; ctx.fillRect(Math.min(sx + lf * 6, sx + lf * 34), ly - 0.5, 28, 2);
        ctx.fillStyle = d.color; ctx.fillRect(Math.min(sx + lf * 6, sx + lf * 32), ly - 1.5, 26, 0.75); ctx.fillRect(Math.min(sx + lf * 6, sx + lf * 32), ly + 1.75, 26, 0.75);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(sx + lf * 40, ly + 0.5); ctx.lineTo(sx + lf * 33, ly - 3); ctx.lineTo(sx + lf * 33, ly + 4); ctx.closePath(); ctx.fill();
      }
      if (v === 'matador' && t > INTRO + APPROACH * 0.4 && t < CONTACT + 10) {   // the cape sweeps through the ball's path
        var cf = U.clamp((t - INTRO - APPROACH * 0.4) / (APPROACH * 0.6 + 10), 0, 1), cw = 26;
        var ang = (-0.9 + 1.8 * cf) * S.side;
        var hx = sx - S.goalDir * 3, hy = sy - 14;
        ctx.fillStyle = d.color; ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.moveTo(hx, hy);
        ctx.lineTo(hx - S.goalDir * cw * Math.cos(ang) , hy + cw * 0.8 * Math.sin(ang) + 2);
        ctx.lineTo(hx - S.goalDir * cw * 0.7 * Math.cos(ang + 0.5 * S.side), hy + cw * 0.8 * Math.sin(ang + 0.5 * S.side) + 10);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = d.color2; ctx.fillRect(hx - 1, hy - 1, 2, 2);
        ctx.globalAlpha = 1;
      }
      if (fxk === 'wall' && v !== 'rebound' && t < T - 4) {            // a shimmering shield in front of him
        var a = Math.min(1, (t - INTRO) / 6) * (t > CONTACT + 14 ? (T - t) / 10 : 1);
        var cx = sx - S.goalDir * 9, cy = sy - 12, pulse = t >= CONTACT && t < CONTACT + 8 ? (t - CONTACT) : 0;
        ctx.globalAlpha = 0.25 * a; ctx.fillStyle = d.color;
        ctx.beginPath(); ctx.ellipse(cx, cy, 8 + pulse * 0.6, 24 + pulse * 1.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.9 * a; ctx.strokeStyle = d.color2; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(cx, cy, 8 + pulse * 0.6, 24 + pulse * 1.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.ellipse(cx, cy, 6 + pulse * 0.6, 21 + pulse * 1.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = d.color2; ctx.lineWidth = 1;
        for (var h = -18; h <= 18; h += 6) { ctx.beginPath(); ctx.moveTo(cx - 4, cy + h); ctx.lineTo(cx + 4, cy + h + 3); ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
      if (fxk === 'cyclone' && v !== 'heel' && t <= CONTACT + 6) {     // wind spiral around him
        ctx.lineWidth = 1.5; ctx.lineCap = 'round';
        for (var i = 0; i < 3; i++) {
          var a0 = t * 0.7 + i * 2.1;
          ctx.globalAlpha = 0.85; ctx.strokeStyle = i % 2 ? d.color : d.color2;
          ctx.beginPath(); ctx.ellipse(sx, sy - 10 - i * 4, 18, 7, 0, a0, a0 + 1.9); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      if (fxk === 'fists' && t >= CONTACT && t < CONTACT + 10) {   // shockwave lines off the fists
        ctx.strokeStyle = d.color2; ctx.lineWidth = 1.75; ctx.lineCap = 'round';
        for (var j = 0; j < 8; j++) {
          var aa = -Math.PI / 2 + (j - 3.5) * 0.3 + (S.goalDir > 0 ? Math.PI * 0.15 : -Math.PI * 0.15), r0 = 6 + (t - CONTACT) * 2;
          ctx.beginPath(); ctx.moveTo(bx + Math.cos(aa) * r0, by + Math.sin(aa) * r0); ctx.lineTo(bx + Math.cos(aa) * (r0 + 10), by + Math.sin(aa) * (r0 + 10)); ctx.stroke();
        }
      }
      if (fxk === 'scissor' && t > INTRO + APPROACH * 0.5 && t < CONTACT + 8) {   // the boot's arc
        ctx.strokeStyle = d.color; ctx.lineWidth = 3; ctx.globalAlpha = 0.85; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(sx, sy - 12, 19, -Math.PI * 0.9, -Math.PI * 0.1); ctx.stroke();
        ctx.strokeStyle = d.color2; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(sx, sy - 12, 22, -Math.PI * 0.85, -Math.PI * 0.15); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.arc(sx, sy - 12, 19, -Math.PI * 0.8, -Math.PI * 0.2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (d.fx === 'bolt' && t >= CONTACT - 6 && t < CONTACT + 10) {   // crackling lightning off the head
        ctx.strokeStyle = (t & 1) ? d.color2 : d.color; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
        for (var q = 0; q < 4; q++) {
          var x = bx, y = by; ctx.beginPath(); ctx.moveTo(x, y);
          for (var s = 0; s < 5; s++) { x += U.rand(-9, 9); y += U.rand(-10, 3); ctx.lineTo(x, y); }
          ctx.stroke();
        }
      }
      if (d.fx === 'cape' && v !== 'matador' && t > INTRO && t < CONTACT + 6) {            // a red cape sweeping behind
        ctx.fillStyle = d.color; ctx.globalAlpha = 0.8;
        var w = Math.sin((t - INTRO) / APPROACH * Math.PI) * 18;
        ctx.beginPath(); ctx.moveTo(sx, sy - 20); ctx.quadraticCurveTo(sx + S.goalDir * w, sy - 12, sx + S.goalDir * (w + 6), sy);
        ctx.lineTo(sx, sy - 6); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (t >= CONTACT && t < CONTACT + 3) {                            // contact flash on the ball
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(bx, by, 13 - (t - CONTACT) * 3, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = d.color; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(bx, by, 10 + (t - CONTACT) * 6, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    },

    // the cut-in: the keeper's move announced on a band before the action plays
    drawOverlay: function (ctx, m, alpha) {
      var S = m.superSave; if (!S || S.t > INTRO + 2) return;
      var d = S.def, gk = S.gk, t = S.t + (alpha === undefined ? 1 : alpha);
      var fadeIn = Math.min(1, t / 4);
      SKL.Draw.nesDim(ctx, fadeIn < 0.6 ? 1 : 2);
      var bandH = 110 * Math.min(1, t / 5), by = 112 - bandH / 2;
      SKL.Draw.nesBand(ctx, by, bandH, d.color);
      for (var i = 0; i < 24; i++) {                    // speed lines running the other way to the shooter's cut-in
        var seed = (i * 7919) % 97, ly = Math.round(by + 6 + (seed / 97) * (bandH - 12));
        var lx = ((seed * 11 + t * 26) % 460 + 460) % 460 - 60;
        ctx.fillStyle = i % 2 ? d.color : d.color2;
        if (bandH > 14) ctx.fillRect(Math.round(lx), ly, 18 + (i % 4) * 10, 1);
      }
      if (bandH < 60) return;
      var e = Math.min(1, (t - 3) / 7); e = 1 - (1 - e) * (1 - e);
      var fx = VW + 60 - 118 * Math.max(0, e);
      ctx.globalAlpha = 0.9; emblem(ctx, d, fx, by + bandH / 2 - 2, 60, t, false); ctx.globalAlpha = 1;
      var keep = gk.facing; gk.facing = -1;
      var hidden = gk.ssHidden; gk.ssHidden = false;
      SKL.Draw.player(ctx, gk, fx, by + bandH - 8, null, { pose: t < INTRO - 12 ? 'gkready' : 'gkjump', scale: 3 });
      gk.facing = keep; gk.ssHidden = hidden;
      var tx = -120 + 200 * Math.min(1, Math.max(0, (t - 5) / 6));
      R.text('SUPER SAVE', Math.max(tx, 8), by + 14, '#ffffff', { scale: 1, shadow: '#000' });
      R.text(d.name, Math.max(tx, 8), by + 26, d.color, { scale: 2, shadow: '#000' });
      R.nameText(gk.data.name, Math.max(tx, 8), by + 48, '#ffffff');
      R.text(gk.team.data.name, Math.max(tx, 8), by + 60, SKL.UI.teamColor(gk.team.data));
      if (t > INTRO - 4) { ctx.globalAlpha = Math.min(1, (t - (INTRO - 4)) / 4) * 0.9; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
    },
    emblem: emblem,
    INTRO: INTRO, T: T
  };
})();
