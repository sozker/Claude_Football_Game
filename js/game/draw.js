// Drawing: pitch, chibi pixel-art players, ball, effects and the match HUD.
(function () {
  var R = SKL.render, U = SKL.util;
  var FW = SKL.FIELD_W, FH = SKL.FIELD_H, PT = SKL.PITCH_TOP, VW = SKL.VIEW_W, VH = SKL.VIEW_H;
  var GT = SKL.GOAL_TOP, GB = SKL.GOAL_BOTTOM, GH = SKL.GOAL_HEIGHT;

  var ctx;
  var ox = 0, oy = 0;          // current camera/shake offset

  function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  // ------------------------------------------------------------------ pitch
  var crowdColors = ['#d04040', '#4060d0', '#e0e0e0', '#e0c040', '#40a040', '#a040a0', '#f08040'];

  function drawStands(camX, m) {
    rect(0, 0, VW, PT - 12, '#1c1c2c');
    // crowd (parallax). Fans of each side sit at their own end in their shirt colours; on a goal the
    // whole stand jumps with arms up and confetti falls, and a cut-in or super save brings them to their feet.
    var par = camX * 0.6, fr = SKL._frame || 0;
    var excite = !m ? 0 : m.state === 'goal' ? 2 : (m.cutin || m.superSave) ? 1 : 0;
    var homeC = m ? m.teams[0].data.kit.shirt : null, awayC = m ? m.teams[1].data.kit.shirt : null;   // teams[1] already wears its away kit
    var standMid = ((SKL.FIELD_W - VW) * 0.6 + VW) / 2;
    for (var row = 0; row < 6; row++) {
      var y = 14 + row * 6;
      rect(0, y + 4, VW, 2, row % 2 ? '#262636' : '#2c2c40');
      var start = Math.floor(par / 5) - 1;
      for (var i = start; i < start + VW / 5 + 3; i++) {
        var h = U.hash('c' + i + '_' + row);
        if (h % 7 === 0) continue;
        var x = i * 5 - par + (row % 2) * 2;
        var bob = (h % 3 === 0 && (fr >> 3) % 2) ? -1 : 0;
        if (excite) bob = ((fr + h) >> (excite > 1 ? 2 : 3)) % 2 ? -excite : 0;
        var col = crowdColors[h % crowdColors.length];
        if (homeC && h % 10 < 3) col = i * 5 < standMid ? homeC : awayC;   // supporters in team colours
        rect(x, y + bob, 3, 3, col);
        rect(x + 1, y - 2 + bob, 1, 2, '#e8b888');
        if (excite > 1 && h % 2) { rect(x - 1, y - 3 + bob, 1, 2, '#e8b888'); rect(x + 3, y - 3 + bob, 1, 2, '#e8b888'); }   // arms up
      }
    }
    if (excite > 1) {                                       // confetti over the stands
      for (var k = 0; k < 40; k++) {
        var hk = U.hash('cf' + k), cx = (hk % 400 + Math.sin((fr + hk) * 0.05) * 6) % VW, cy = ((hk >> 3) % 60 + fr * (0.4 + (hk % 5) * 0.1)) % (PT - 12);
        rect(cx, cy, 1.5, 1, crowdColors[(hk >> 2) % crowdColors.length]);
      }
    }
    // advertising boards (move with pitch)
    var boardY = PT - 12;
    rect(0, boardY, VW, 9, '#101018');
    var boards = ['STREET KICK', 'SKL CUP', 'GOAL!', 'FAIR PLAY?', 'KICK IT'];
    var bc = ['#e03030', '#3050e0', '#30a050', '#e0a020', '#9030c0'];
    for (var b = -1; b < 14; b++) {
      var bx = b * 96 - camX;
      if (bx < -100 || bx > VW + 4) continue;
      rect(bx + 1, boardY + 1, 94, 7, bc[(b + 20) % bc.length]);
      R.text(boards[(b + 20) % boards.length], bx + 48, boardY + 1, '#fff', { align: 'center', shadow: false });
    }
  }

  function drawPitch(camX, m) {
    var PP = m && m.env ? m.env.P : null;
    var top = PT - 3;
    // grass stripes
    for (var s = -2; s < FW / 48 + 3; s++) {
      var x = s * 48 - camX + ox;
      if (x > VW || x + 48 < 0) continue;
      rect(x, top, 48, VH - top, PP ? PP.stripes[s % 2 ? 0 : 1] : (s % 2 ? '#3d9b3d' : '#358d35'));
    }
    var L = PP ? PP.line : '#f0f0f0';
    var y0 = PT + oy, y1 = PT + FH + oy;
    var gx0 = -camX + ox, gx1 = FW - camX + ox;
    // touchlines & goal lines
    rect(gx0, y0, FW, 1, L);
    rect(gx0, y1, FW + 1, 1, L);
    rect(gx0, y0, 1, FH, L);
    rect(gx1, y0, 1, FH, L);
    // halfway & centre circle
    var hx = FW / 2 - camX + ox;
    rect(hx, y0, 1, FH, L);
    for (var a = 0; a < 64; a++) {
      var ang = a / 64 * Math.PI * 2;
      rect(hx + Math.cos(ang) * 34, y0 + FH / 2 + Math.sin(ang) * 22, 1, 1, L);
    }
    rect(hx - 1, y0 + FH / 2 - 1, 3, 2, L);
    // penalty boxes
    [0, 1].forEach(function (side) {
      var gx = side ? gx1 : gx0, d = side ? -1 : 1;
      var bx = side ? gx - 76 : gx;
      rect(bx, y0 + GT - 40, 77, 1, L);
      rect(bx, y0 + GB + 40, 77, 1, L);
      rect(gx + d * 76, y0 + GT - 40, 1, (GB - GT) + 80, L);
      var sx = side ? gx - 26 : gx;
      rect(sx, y0 + GT - 12, 27, 1, L);
      rect(sx, y0 + GB + 12, 27, 1, L);
      rect(gx + d * 26, y0 + GT - 12, 1, (GB - GT) + 24, L);
      rect(gx + d * 52, y0 + FH / 2, 2, 1, L);
    });
  }

  function goalBack(camX, side, m) {
    var gx = (side ? FW : 0) - camX + ox, d = side ? 1 : -1;
    var top = PT + GT - GH + oy, bot = PT + GB + oy;
    var bulge = m && m.netBulge && m.netBulge.side === side ? Math.round(m.netBulge.t / 4) : 0;
    var back = gx + d * (14 + bulge);
    var x0 = Math.min(gx, back);
    // net
    ctx.fillStyle = 'rgba(230,230,240,0.18)';
    var nw = 14 + bulge;
    ctx.fillRect(Math.round(x0), Math.round(top), nw, Math.round(bot - top));
    var tear = m && m.netTear && m.netTear.side === side ? m.netTear : null;
    var hx = back - d * 3, hy = tear ? PT + tear.y + oy - tear.z : 0;
    function inHole(x, y) { if (!tear) return false; var ex = (x - hx) / 6, ey = (y - hy) / 7; return ex * ex + ey * ey < 1; }
    for (var yy = top; yy < bot; yy += 3) for (var xx = 0; xx < nw; xx += 3) {
      if (!inHole(x0 + xx, yy)) rect(x0 + xx, yy, 1, 1, 'rgba(255,255,255,0.45)');
    }
    // back frame (broken where the net was torn)
    if (tear) {
      rect(back, top + 4, 1, Math.max(0, hy - 7 - top - 4), '#c8c8c8');
      rect(back, hy + 7, 1, Math.max(0, bot - hy - 7), '#c8c8c8');
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (var ty = -6; ty <= 6; ty++) { var tw = Math.round(5 * Math.sqrt(1 - ty * ty / 49)); ctx.fillRect(hx - tw, hy + ty, tw * 2, 1); }
      // loose strands flapping in the wind
      var tk = (m.tick || 0) * 0.25;
      for (var s = 0; s < 6; s++) {
        var a = s / 6 * Math.PI * 2 + 0.3, sx0 = hx + Math.cos(a) * 6, sy0 = hy + Math.sin(a) * 7;
        for (var q = 0; q < 5; q++) {
          var wob = Math.sin(tk + s * 1.7 + q * 0.8) * q * 0.5;
          rect(Math.round(sx0 + Math.cos(a) * q * 1.4 * d * d + wob * 0.3 + d * q * 0.6), Math.round(sy0 + Math.sin(a) * q * 0.8 + q * 0.7 + wob), 1, 1, '#f0f0f0');
        }
      }
    } else rect(back, top + 4, 1, bot - top - 4, '#c8c8c8');
    rect(x0, top + 4, nw, 1, '#c8c8c8');
  }

  function goalFront(camX, side, m) {
    var gx = (side ? FW : 0) - camX + ox, d = side ? 1 : -1;
    var top = PT + GT - GH + oy;
    // far post, near post, crossbar (drawn edge-on). A hit part rings: it flashes yellow and shivers.
    var ww = m && m.woodwork && m.woodwork.side === side ? m.woodwork : null;
    function part(name) { return ww && ww.post === name ? { c: (ww.t >> 1) & 1 ? '#ffff80' : '#ffffff', dx: ww.t > 4 ? ((ww.t & 1) ? 1 : -1) * (ww.t > 10 ? 1 : 0.5) : 0 } : { c: '#ffffff', dx: 0 }; }
    var pf = part('far'), pn = part('near'), pb = part('bar');
    rect(gx - 1 + pf.dx, top, 2, GH, pf.c);
    rect(gx - 1 + pn.dx, PT + GB - GH + oy, 2, GH, pn.c);
    rect(gx - 1 + pb.dx, top, 2, GB - GT, pb.c);
    rect(gx + d * 14, top + 4, 1, 1, '#ffffff');
    // roof line from crossbar back
    for (var i = 0; i < 14; i++) rect(gx + d * i, top + Math.floor(i * 4 / 14), 1, 1, '#e0e0e0');
    for (var j = 0; j < 14; j++) rect(gx + d * j, PT + GB - GH + oy + Math.floor(j * 4 / 14), 1, 1, '#e0e0e0');
  }

  // ---------------------------------------------------------------- players
  function lookOf(p) {
    var td = p.teamData || (p.team && p.team.data);
    if (!p._look || p._lookGK !== p.isGK || p._lookC !== p.isCaptain) {
      p._look = SKL.Sprites.lookFor(td, p.isGK, p.isCaptain, p.ap || SKL.Sprites.appearance(p.data || p.pData, td));
      p._lookGK = p.isGK; p._lookC = p.isCaptain;
    }
    return p._look;
  }

  // Choose the sprite pose and frame from the player's state.
  function poseOf(p) {
    if (p.ssPose) return p.ssPose;
    var st = p.state, moving = Math.abs(p.vx) + Math.abs(p.vy) > 0.25;
    switch (st) {
      case 'down': return p.z > 2 ? ['tumble', (p.animT >> 2) & 1] : ['down', 0];
      case 'getup': return ['getup', p.stateT > 10 ? 0 : p.stateT > 4 ? 1 : 2];      // sit up, kneel, rise
      case 'land': if (!p.kickPose) return ['land', 0]; break;
      case 'slide': return ['slide', p.stateT > 25 ? 0 : 1];
      case 'punch': return ['punch', p.stateT > 12 ? 0 : p.stateT > 5 ? 1 : 2];      // wind-up, jab (hits at 11), recoil
      case 'charge': return ['charge', p.stateT <= 6 ? 2 : ((p.animDist || 0) / 7 | 0) % 2];   // two-step drive, then pull up
      case 'hurt': return ['hurt', (p.hurtT0 || 0) - p.stateT < 5 ? 0 : 1];          // snap back, then double over
      case 'celebrate': {
        var cb = p.celeb;
        if (cb && cb.style === 'kneeslide' && cb.t < 46) return ['kneeslide', 0];
        if (cb && cb.style === 'airplane' && cb.t < 70) return ['airplane', 0];
        if (cb && cb.style === 'backflip' && p.z > 2) return ['flip', Math.floor(Math.max(0, 4.2 - p.vz) / 8.4 * 4.99) % 4];
        if (cb && cb.style === 'join' && cb.t < 90 && moving && p.z <= 0) return ['run', Math.floor((p.animDist || 0) / 6)];
        return ['celebrate', (p.animT >> 3) & 1];
      }
    }
    if (p.dejected && st === 'normal' && !moving && p.z < 1) return p.dejected === 'gkslump' ? ['getup', 0] : p.dejected === 'cheer' ? ['celebrate', (p.animT >> 3) & 1] : [p.dejected, (p.animT >> 5) & 1];
    if (p.blockPose) return ['gkblock', (p.animT >> 1) & 1];
    if (p.punchPose > 0) return ['gkpunch', p.punchPose > 4 ? 0 : 1];
    if (p.boostPose > 0) return ['boost', 0];
    if (p.specialPose > 0) return ['overhead', 0];
    if (p.kickPose > 0) {
      if (p.kickKind === 'pass') return ['pass', p.kickPose > 7 ? 0 : 1];
      if (p.kickKind === 'throw') return ['throw', 1];
      if (p.kickKind === 'gkroll') return ['gkroll', p.kickPose > 9 ? 0 : 1];
      if (p.kickKind === 'header') return ['header', p.kickPose > 9 ? 0 : 1];
      return ['kick', p.kickPose > 9 ? 0 : p.kickPose > 3 ? 1 : 2];                // strike, follow-through, recover
    }
    if (p.isGK && p.state === 'dive') {
      var dk = p.diveKind;
      if (dk === 'block') return ['gkblock', (p.animT >> 1) & 1];
      if (dk === 'jump') return p.z > 0.5 ? ['gkjump', 0] : ['gkready', 0];
      if (p.diveLanded || p.z <= 0) return ['gkland', 0];
      var stretch = p.vz < 0.9 ? 1 : 0;                       // take-off, then full stretch
      return [p.diveDir < 0 ? 'gkdiveup' : 'gkdivedown', stretch];
    }
    if (p.isGK && p.dive > 0) return ['gkdive', 0];
    if (st === 'jump' || p.z > 1) return ['jump', p.vz > 0.2 ? 0 : 1];               // going up, coming down
    if (p.isGK) {
      if (p.hasBallFlag) return ['gkhold', p.catchT > 0 ? 0 : 1];                  // the catch, then held
      if (!moving) return ['gkready', (p.animT >> 4) & 1];
    }
    if (p.mustPass && p.hasBallFlag && !p.isGK && (p.y <= 1 || p.y >= SKL.FIELD_H - 1)) return ['throw', 0];
    if (p.skidT > 0) return ['skid', 0];
    if (p.trapT > 0 && p.hasBallFlag) return ['trap', 0];
    if (!moving && st === 'normal' && !p.hasBallFlag && p.staminaPct && p.staminaPct() < 0.22) return ['tired', (p.animT >> 4) & 1];
    if (moving) return [p.running ? 'run' : 'walk', Math.floor((p.animDist || 0) / (p.running ? 6 : 4.5))];
    var bt = ((p.animT || 0) + (p.id || 0) * 41) % 170;                // blink now and then
    return [bt < 4 ? 'blink' : 'stand', (p.animT >> 5) & 1];
  }

  // p: a Player (or a lookalike with teamData). opts: { pose, scale }
  function drawPlayer(c, p, sx, sy, kit, opts) {
    ctx = c;
    if (!opts && p.turnT > 0 && !(p.skidT > 0) && p.state === 'normal' && p.z < 1 && !p.kickPose && !p.ssPose) {
      // turning round: one front-facing frame between left and right
      SKL.Sprites.drawCard(ctx, lookOf(p), p.isGK ? 'gk' : (Math.abs(p.vx) + Math.abs(p.vy) > 0.25 ? 'run' : 'stand'), p.facing || 1, sx, sy, 1);
      return;
    }
    var ps = opts && opts.pose ? [opts.pose, opts.frame || 0] : poseOf(p);
    SKL.Sprites.draw(ctx, lookOf(p), ps[0], ps[1], p.facing || 1, sx + (p.blockShake || 0) * 0.5, sy, opts && opts.scale,
      (opts && opts.white) || (!(opts && opts.pose) && p.flashT > 0 && (p.flashT & 2)));
  }

  // Motion lines that make a move readable at a glance: the jab, the shoulder charge, the shot's swing.
  function actionLines(p, sx, sy) {
    var f = p.facing || 1, st = p.state;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    function line(x0, x1, y) { var a = Math.min(x0, x1), b = Math.max(x0, x1); ctx.fillRect(Math.round(a * 2) / 2, Math.round(y * 2) / 2, Math.round((b - a) * 2) / 2, 0.5); }
    if (p.punchPose > 5) {                                          // keeper's punch: streaks up behind the glove
      line(sx + f * 3, sx + f * 6, sy - 30); line(sx + f * 2, sx + f * 5, sy - 26); line(sx + f * 4, sx + f * 8, sy - 34);
    } else if (st === 'punch' && p.stateT <= 12 && p.stateT > 5) {          // jab: streaks behind the fist
      line(sx + f * 2, sx + f * 7, sy - 11); line(sx + f * 1, sx + f * 6, sy - 9); line(sx + f * 3, sx + f * 7, sy - 7);
    } else if (st === 'charge' && Math.abs(p.vx) + Math.abs(p.vy) > 1) {   // shoulder charge: speed lines trailing him
      line(sx - f * 7, sx - f * 15, sy - 14); line(sx - f * 8, sx - f * 18, sy - 10); line(sx - f * 7, sx - f * 14, sy - 6);
    } else if (st === 'slide' && p.stateT > 8) {                   // slide: streaks along the ground
      line(sx - f * 10, sx - f * 20, sy - 2); line(sx - f * 9, sx - f * 16, sy - 5);
    } else if (p.kickPose > 6 && p.kickKind === 'header') {           // header: a snap arc in front of the head
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.75;
      ctx.beginPath();
      if (f > 0) ctx.arc(sx + 2, sy - 22, 9, -1.4, -0.2); else ctx.arc(sx - 2, sy - 22, 9, Math.PI + 0.2, Math.PI + 1.4);
      ctx.stroke();
    } else if (p.kickPose > 3 && p.kickKind !== 'pass' && p.kickKind !== 'throw' && p.kickKind !== 'gkroll' && p.kickKind !== 'header' && p.state !== 'jump' && p.z < 1) {   // shot: the swing of the leg
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.75;
      ctx.beginPath();
      if (f > 0) ctx.arc(sx, sy - 7, 9, -1.2, 0.4); else ctx.arc(sx, sy - 7, 9, Math.PI - 0.4, Math.PI + 1.2);
      ctx.stroke();
    }
  }

  // little stars circling a knocked-out player's head
  function dizzy(p, sx, gy, tick) {
    var hx = sx - (p.facing || 1) * 9, hy = gy - 9;
    for (var i = 0; i < 3; i++) {
      var a = tick * 0.12 + i * Math.PI * 2 / 3;
      var x = hx + Math.cos(a) * 7, y = hy + Math.sin(a) * 2.5 - 3;
      ctx.fillStyle = i === 1 ? '#ffffff' : '#ffe040';
      ctx.fillRect(Math.round(x * 2) / 2 - 1, Math.round(y * 2) / 2, 2.5, 0.5);
      ctx.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2 - 1, 0.5, 2.5);
    }
  }

  function shadow(sx, sy, w) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(Math.round(sx - w / 2) + 1, Math.round(sy - 1.5), w - 2, 3);
    ctx.fillRect(Math.round(sx - w / 2), Math.round(sy - 1), w, 2);
  }

  // ------------------------------------------------------------------ ball
  function drawBall(m) {
    var b = m.ball, camX = m.camX;
    var sx = b.x - camX + ox, gy = PT + b.y + oy;
    var o = b.owner;
    if (o && !o.isGK && o.state === 'normal' && b.z < 2 && (o.vx || o.vy)) {
      // dribbling: the ball is knocked ahead on the front foot's stride and reeled back in (drawing only)
      var ph = ((o.animDist || 0) % 36) / 36, q = (ph + 0.85) % 1;
      sx += o.facing * (Math.sin(q * Math.PI) * (o.running ? 5 : 2.5) - 1.5);
    }
    var fx = b.special && SKL.SpecialFX ? SKL.SpecialFX[b.special.id] : null;
    shadow(sx, gy, Math.max(5, 10 - Math.round(b.z / 8)));
    var sy = gy - b.z - 5;              // ball centre
    var visible0 = !(fx && fx.hidden && fx.hidden(m, b));
    if (b.special && visible0) {         // pulsing aura in the special's colour
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(m.tick * 0.9);
      ctx.fillStyle = b.special.def.color;
      for (var ay = -9; ay <= 9; ay += 0.5) {
        var aw = Math.sqrt(81 - ay * ay);
        ctx.fillRect(Math.round((sx - aw) * 2) / 2, Math.round((sy + ay) * 2) / 2, Math.round(aw * 4) / 2, 0.5);
      }
      ctx.globalAlpha = 1;
    }
    if (fx && fx.behind) fx.behind(ctx, m, b, sx, sy, camX, ox, oy);
    var visible = !(fx && fx.hidden && fx.hidden(m, b));
    var bsp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (!b.special && b.shot && bsp > 3.5 && !b.owner) {             // a struck shot: speed lines behind the ball
      var ux = -b.vx / bsp, uy = -b.vy / bsp, L = Math.min(22, bsp * 3);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.5;
      [-2.5, 0, 2.5].forEach(function (o, k) {
        var px = -uy * o, py = ux * o * 0.5, ll = L * (k === 1 ? 1 : 0.7);
        ctx.beginPath(); ctx.moveTo(sx + ux * 5 + px, sy + uy * 5 + py); ctx.lineTo(sx + ux * (5 + ll) + px, sy + uy * (5 + ll) + py); ctx.stroke();
      });
    }
    if (!b.special && b.shot && b.trail.length) {
      ctx.fillStyle = '#ffffff';
      for (var j = 0; j < b.trail.length; j++) {
        var tt = b.trail[j];
        ctx.globalAlpha = (j + 1) / b.trail.length * 0.3;
        ctx.fillRect(Math.round(tt.x - camX + ox - 2), Math.round(PT + tt.y + oy - tt.z - 7), 4, 4);
      }
      ctx.globalAlpha = 1;
    }
    if (visible) SKL.Sprites.drawBall(ctx, sx, sy, b.spin, fx && fx.tint ? fx.tint : null);
    if (fx && fx.front) fx.front(ctx, m, b, sx, sy, camX, ox, oy);
  }

  function ballSprite(sx, sy, spin, tint) {
    SKL.Sprites.drawBall(ctx, sx, sy - 3, spin, tint);
  }

  function drawParticle(q, x, y) {
    if (q.fade) ctx.globalAlpha = Math.max(0, Math.min(1, q.life / q.max));
    ctx.fillStyle = q.color;
    if (q.ring) {
      var n = Math.max(12, Math.round(q.r * 3));
      for (var i = 0; i < n; i++) {
        var a = i / n * Math.PI * 2;
        ctx.fillRect(Math.round((x + Math.cos(a) * q.r) * 2) / 2, Math.round((y + Math.sin(a) * q.r * (q.flat || 0.45)) * 2) / 2, 1, 0.5);
      }
    } else if (q.impact) {                 // comic impact burst: spiky star that shrinks
      var k = q.life / q.max, rr = q.size * (0.5 + k * 0.7);
      ctx.fillStyle = '#ffffff';
      for (var j = 0; j < 8; j++) {
        var aa = j / 8 * Math.PI * 2 + 0.2, len = (j % 2 ? 0.55 : 1) * rr;
        for (var t2 = 0; t2 <= len; t2 += 0.5) ctx.fillRect(Math.round((x + Math.cos(aa) * t2) * 2) / 2, Math.round((y + Math.sin(aa) * t2) * 2) / 2, 1, 1);
      }
      ctx.fillStyle = q.color === '#ffffff' ? '#ffe040' : q.color;
      ctx.fillRect(x - rr * 0.3, y - rr * 0.3, rr * 0.6, rr * 0.6);
    } else if (q.star) {
      ctx.fillRect(x - 1.5, y, 3.5, 0.5); ctx.fillRect(x, y - 1.5, 0.5, 3.5);
    } else if (q.text) {
      R.text(q.text, x, y, q.color, { align: 'center' });
    } else {
      var s = q.size || 1;
      ctx.fillRect(Math.round((x - s / 2) * 2) / 2, Math.round((y - s / 2) * 2) / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------- smooth (interpolated) draw
  function interpolate(m, alpha) {
    if (alpha === undefined || alpha >= 1) return null;
    var saved = [];
    function lerpObj(o) {
      if (o.px === undefined) return;
      if (Math.abs(o.px - o.x) + Math.abs(o.py - o.y) > 40) return;   // teleported
      saved.push([o, o.x, o.y, o.z]);
      o.x = o.px + (o.x - o.px) * alpha; o.y = o.py + (o.y - o.py) * alpha; o.z = o.pz + (o.z - o.pz) * alpha;
    }
    m.allPlayers().forEach(lerpObj);
    lerpObj(m.ball);
    saved.cam = m.camX;
    if (m.prevCamX !== undefined) m.camX = m.prevCamX + (m.camX - m.prevCamX) * alpha;
    return saved;
  }
  function restore(m, saved) {
    if (!saved) return;
    saved.forEach(function (s) { s[0].x = s[1]; s[0].y = s[2]; s[0].z = s[3]; });
    m.camX = saved.cam;
  }

  // --------------------------------------------------------------- the match
  function drawMatch(c, m, alpha) {
    var saved = interpolate(m, alpha);
    try { drawMatchInner(c, m, alpha === undefined ? 1 : alpha); } finally { restore(m, saved); }
  }

  function drawMatchInner(c, m, alpha) {
    ctx = c;
    SKL._frame = (SKL._frame || 0) + 1;
    ox = 0; oy = 0;
    if (m.shakeT > 0) { ox = Math.round(U.rand(-1, 1) * m.shakeT / 4); oy = Math.round(U.rand(-1, 1) * m.shakeT / 5); }
    var camX = Math.round(m.camX);
    rect(0, 0, VW, VH, '#000');
    drawStands(camX, m);
    drawPitch(camX, m);
    SKL.Env.drawGround(ctx, m, camX, ox, oy, PT, rect);
    goalBack(camX, 0, m); goalBack(camX, 1, m);

    // sort players + ball by depth
    var items = m.allPlayers().map(function (p) { return { y: p.y, p: p }; });
    items.push({ y: m.ball.y + 0.5, ball: true });
    items.sort(function (a, b) { return a.y - b.y; });
    var human = m.humanTeam();
    items.forEach(function (it) {
      if (it.ball) { drawBall(m); return; }
      var p = it.p;
      var sx = p.x - camX + ox, gy = PT + p.y + oy;
      if (sx < -30 || sx > VW + 30 || p.ssHidden) return;
      shadow(sx, gy, Math.max(8, 14 - Math.round(p.z / 4)));            // smaller the higher he is
      p.hasBallFlag = m.ball.owner === p;
      if (p.invuln > 0 && (p.invuln >> 2) % 2) return;
      drawPlayer(ctx, p, sx, gy - p.z, p.team.data.kit, p.ssScale ? { scale: p.ssScale } : undefined);
      actionLines(p, sx, gy - p.z);
      if (p.state === 'down' && p.z < 1) dizzy(p, sx, gy, m.tick);              // stars the whole time he is down
      var isP2 = m.p2 && p === m.teams[m.p2.team].p2Player();
      if (((human && p === human.user) || isP2) && !p.isDown()) {
        var blink = (m.tick >> 4) % 2, mc = isP2 ? (blink ? '#40ffff' : '#ffffff') : (blink ? '#ffff00' : '#ffffff');
        var ty = gy - p.z - 34;
        if (p.switchFlash > 0) {                       // just switched to him: a quick ring so the eye finds him
          var rr = 4 + (14 - p.switchFlash) * 0.9;
          ctx.strokeStyle = isP2 ? 'rgba(64,255,255,0.8)' : 'rgba(255,255,0,0.8)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(sx, gy, rr * 1.6, rr * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
        }
        rect(sx - 3, ty, 7, 1, mc);
        rect(sx - 2, ty + 1, 5, 1, mc);
        rect(sx - 1, ty + 2, 3, 1, mc);
        rect(sx, ty + 3, 1, 1, mc);
        if (m.p2 && m.ball.owner !== p) R.text(isP2 ? '2P' : '1P', sx, ty - 8, isP2 ? '#40ffff' : '#ffff00', { align: 'center' });
      }
    });
    goalFront(camX, 0, m); goalFront(camX, 1, m);

    // controlled player off-screen: blinking arrow at the edge
    if (human && human.user && !m.pk) {
      var cp = human.user, csx = cp.x - camX + ox, cy = U.clamp(PT + cp.y + oy - 12, PT + 6, VH - 30);
      if ((csx < -4 || csx > VW + 4) && (m.tick >> 3) % 2) {
        var right = csx > VW, ax = right ? VW - 4 : 3;
        for (var k = 0; k < 5; k++) rect(right ? ax - k : ax + k, cy - k, 1, k * 2 + 1, '#ffff00');
        R.nameText(SKL.displayName(cp.data), right ? ax - 8 : ax + 8, cy - 3, '#ffff80', { align: right ? 'right' : 'left' });
      }
    }

    // ball holder's name
    var o = m.ball.owner;
    if (o) {
      var nx = o.x - camX + ox, ny = PT + o.y + oy - o.z - 44;
      R.nameText(SKL.displayName(o.data) + (o.isCaptain ? ' (C)' : ''), nx, Math.max(PT - 6, ny) + 1, o.team === human ? '#ffff80' : '#ffffff', { align: 'center' });
    }

    // speech bubbles
    m.allPlayers().forEach(function (p) {
      if (!p.bubble) return;
      var bx = p.x - camX + ox, by = PT + p.y + oy - p.z - (m.ball.owner === p ? 54 : 42);
      var w = R.textWidth(p.bubble.text) + 4;
      rect(bx - w / 2, by - 1, w, 9, '#ffffff');
      rect(bx - w / 2 + 1, by, w - 2, 7, '#000000');
      rect(bx - 1, by + 8, 3, 1, '#ffffff'); rect(bx, by + 9, 1, 1, '#ffffff');
      R.text(p.bubble.text, bx, by, p.bubble.color, { align: 'center', shadow: false });
    });

    // particles
    m.particles.forEach(function (q) { drawParticle(q, q.x - camX + ox, PT + q.y + oy - q.z); });
    if (m.superSave && SKL.SuperSave) SKL.SuperSave.drawWorld(ctx, m, camX, ox, oy, PT);

    SKL.Env.drawSky(ctx, m, camX, ox, oy, PT, rect);
    if (SKL.debug) drawDebug(m, camX);
    if (m.cutin && SKL.SpecialFX) { SKL.SpecialFX.drawCutin(ctx, m, alpha); drawHUD(m); return; }
    if (m.superSave && m.superSave.t <= SKL.SuperSave.INTRO + 2) { SKL.SuperSave.drawOverlay(ctx, m, alpha); return; }

    drawHUD(m);
    if (m.subShow && SKL.SubShow) { SKL.SubShow.draw(ctx, m); return; }
    if (m.flashT > 0) {
      ctx.globalAlpha = m.flashT / 14;
      rect(0, 0, VW, VH, '#ffffff');
      ctx.globalAlpha = 1;
    }
    drawBanner(m);
  }

  function drawDebug(m, camX) {
    m.allPlayers().forEach(function (p) {
      var sx = p.x - camX, gy = PT + p.y;
      R.text(p.state.charAt(0) + (p.ai.obeys ? '+' : ''), sx - 3, gy + 2, '#0ff', { shadow: '#000' });
      rect(sx - 4, gy - 1, 9, 1, 'rgba(255,0,255,0.6)');
    });
    var b = m.ball;
    R.text('Z' + Math.round(b.z) + ' S' + b.speed().toFixed(1), 4, VH - 20, '#0f0');
  }

  function drawHUD(m) {
    var t0 = m.teams[0], t1 = m.teams[1];
    rect(0, 0, VW, 12, 'rgba(0,0,0,0.7)');
    var score = t0.score + ' - ' + t1.score;
    R.text(score, VW / 2, 2, '#ffffff', { align: 'center' });
    var sw = R.textWidth(score);
    R.text(t0.data.shortName, VW / 2 - sw / 2 - 8, 2, hudColor(t0.data), { align: 'right' });
    R.text(t1.data.shortName, VW / 2 + sw / 2 + 8, 2, hudColor(t1.data));
    if (m.pk) R.text('PENALTIES', 4, 2, '#ffff80');
    else R.text((m.half === 1 ? '1ST ' : '2ND ') + U.fmtClock(m.clock), 4, 2, '#ffff80');
    if (m.pk) {                                  // shootout markers: green = scored, red = missed, grey = to come
      [0, 1].forEach(function (ti) {
        var ks = m.pk.kicks[ti], n = Math.max(5, ks.length), from = Math.max(0, n - 5);
        for (var i = from; i < n; i++) {
          var j = i - from, x = ti === 0 ? VW / 2 - 14 - (4 - j) * 8 : VW / 2 + 8 + j * 8;
          var col = i < ks.length ? (ks[i] ? '#40e040' : '#e04040') : '#505060';
          rect(x, 14, 6, 6, '#000'); rect(x + 1, 15, 4, 4, col);
        }
      });
      if (m.pk.phase === 'kick') {
        var secs = Math.ceil(m.pk.t / (60 * SKL.GAME_SPEED));
        R.text(String(secs), VW / 2, 35, secs <= 2 ? '#ff6060' : '#ffffff', { align: 'center' });
      }
    }

    var human = m.humanTeam();
    if (human) {
      var ord = human.activeOrder();
      R.text(ord.label, VW - 4, 2, ord.color, { align: 'right' });
      // the controlled player's stamina
      var c = human.user || human.captain;
      rect(0, 12, 128, 9, 'rgba(0,0,0,0.55)');
      R.nameText(SKL.displayName(c.data), 3, 13, '#ffff80');
      var bw = 50, bx = 74;
      rect(bx - 1, 14, bw + 2, 5, '#000');
      var pct = c.staminaPct();
      rect(bx, 15, Math.round(bw * pct), 3, pct > 0.5 ? '#40e040' : pct > 0.25 ? '#e0c040' : '#e04040');
      var def = SKL.SPECIALS[c.data.special];
      if (def && c.stamina >= def.cost && (m.tick >> 4) % 2) R.text('SP', bx + bw + 3, 13, def.color, { shadow: '#000' });
    } else {
      R.text('CPU VS CPU', VW - 4, 2, '#c0c0c0', { align: 'right' });
    }

    SKL.Env.drawHud(m, R, rect, VW - 4, human ? 13 : 13);

    // notices
    if (m.notices.length) {
      var n = m.notices[0], nw = R.textWidth(n.text) + 8;
      rect(VW / 2 - nw / 2, 22, nw, 11, 'rgba(0,0,0,0.6)');           // readable over the crowd
      R.text(n.text, VW / 2, 24, n.color, { align: 'center' });
    }

    drawRadar(m);
    if (!m.pk) { drawStaminaCard(m, 0); drawStaminaCard(m, 1); }
  }

  // Bottom corners: the ball carrier of the team in possession, and the player nearest the ball
  // for the other team (both teams when the ball is loose), with how much energy he has left.
  function staminaFocus(m, team) {
    var b = m.ball, own = b.owner;
    if (own && own.team === team) return own;
    var best = null, bd = 1e9;
    team.onField.forEach(function (p) {
      var d = U.dist(p.x, p.y, b.x, b.y);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }
  function drawStaminaCard(m, ti) {
    var team = m.teams[ti], p = staminaFocus(m, team);
    if (!p) return;
    var w = 124, h = 14, x = ti === 0 ? 2 : VW - w - 2, y = VH - h - 1;
    var col = hudColor(team.data), hasBall = m.ball.owner === p;
    // above the card: the team's formation and its current order
    var ord = team.activeOrder ? team.activeOrder() : null, form = team.formation || '';
    var ot = ord ? ord.label : '', fw = R.textWidth(form), tw = fw + (ot ? 6 + R.textWidth(ot) : 0) + 8;
    var tx = ti === 0 ? x : x + w - tw, ty = y - 11;
    rect(tx, ty, tw, 10, 'rgba(0,0,0,0.6)');
    rect(ti === 0 ? tx : tx + tw - 2, ty, 2, 10, col);
    R.text(form, tx + 5 - (ti === 0 ? 0 : 1), ty + 2, '#ffffff');
    if (ot) R.text(ot, tx + 5 - (ti === 0 ? 0 : 1) + fw + 6, ty + 2, ord.color);
    rect(x, y, w, h, 'rgba(0,0,0,0.65)');
    rect(ti === 0 ? x : x + w - 2, y, 2, h, col);             // team colour edge
    var name = SKL.displayName(p.data);
    var nx = ti === 0 ? x + 5 : x + w - 5;
    R.nameText(name, nx, y + 2, hasBall ? '#ffff80' : '#ffffff', { align: ti === 0 ? 'left' : 'right' });
    var pct = p.staminaPct(), bw = 46;
    var bx = ti === 0 ? x + w - bw - 5 : x + 5;
    rect(bx - 1, y + 4, bw + 2, 6, '#000');
    rect(bx, y + 5, Math.max(0, Math.round(bw * pct)), 4, pct > 0.5 ? '#40e040' : pct > 0.25 ? '#e0c040' : '#e04040');
    var label = String(Math.round(pct * 100));
    R.text(label, ti === 0 ? bx - 3 : bx + bw + 3, y + 4, '#c0c0c0', { align: ti === 0 ? 'right' : 'left' });
    if (hasBall) {                                            // small ball marker next to the name
      var mx = ti === 0 ? nx + Math.min(46, R.nameWidth(name)) + 3 : nx - Math.min(46, R.nameWidth(name)) - 7;
      rect(mx, y + 5, 4, 4, '#ffffff'); rect(mx + 1, y + 6, 2, 2, '#303030');
    }
  }

  function hudColor(td) { return td.kit.hud || lighten(td.kit.shirt); }

  function lighten(hex) {
    var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
    r = Math.min(255, r + 70); g = Math.min(255, g + 70); b = Math.min(255, b + 70);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawRadar(m) {
    var w = 120, h = 12, x0 = Math.round(VW / 2 - w / 2), y0 = VH - h - 2;
    rect(x0 - 1, y0 - 1, w + 2, h + 2, 'rgba(0,0,0,0.6)');
    rect(x0, y0, w, h, 'rgba(40,120,40,0.7)');
    rect(x0 + w / 2, y0, 1, h, 'rgba(255,255,255,0.4)');
    var vx = x0 + (m.camX / FW) * w, vw = VW / FW * w;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(Math.round(vx) + 0.5, y0 + 0.5, Math.round(vw), h - 1);
    var human = m.humanTeam();
    m.teams.forEach(function (t) {
      var col = hudColor(t.data);
      t.onField.forEach(function (p) {
        var px = x0 + U.clamp(p.x / FW, 0, 1) * (w - 1), py = y0 + U.clamp(p.y / FH, 0, 1) * (h - 2);
        var cc = (human && p === human.user && (m.tick >> 3) % 2) ? '#ffff00' : col;
        rect(px, py, 2, 2, cc);
      });
    });
    var b = m.ball;
    rect(x0 + U.clamp(b.x / FW, 0, 1) * (w - 1), y0 + U.clamp(b.y / FH, 0, 1) * (h - 2), 1, 1, '#ffffff');
  }

  function drawBanner(m) {
    var b = m.banner;
    if (!b) return;
    var age = b.max - b.t;
    var s = 3;
    var w = R.textWidth(b.text, s);
    var x = VW / 2;
    if (age < 10) x = VW + w / 2 - (VW / 2 + w / 2) * (age / 10);
    var y = 80;
    rect(0, y - 6, VW, 7 * s + 12 + (b.sub ? 10 : 0), 'rgba(0,0,0,0.5)');
    R.text(b.text, x, y, b.color, { align: 'center', scale: s });
    if (b.sub) R.nameText(b.sub, x, y + 7 * s + 4, '#ffffff', { align: 'center' });
  }

  SKL.Draw = { match: drawMatch, player: drawPlayer, ball: ballSprite, lighten: lighten,
    setCtx: function (c) { ctx = c; } };
})();
