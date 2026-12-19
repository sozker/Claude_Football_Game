// Special shot animations: the cut-in when a special is fired, and a unique
// in-flight effect for every special (keyed by the id in js/data/specials.js).
// Each entry may have: update(match, ball, s) – spawn particles each tick,
// behind(ctx, m, ball, sx, sy, camX, ox, oy) / front(...) – draw around the ball,
// hidden(m, ball) – true while the ball is invisible, tint – ball colour.
(function () {
  var U = SKL.util, R = SKL.render;
  var PT = SKL.PITCH_TOP, VW = SKL.VIEW_W, VH = SKL.VIEW_H;

  function px(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, w, h);
  }
  function disc(ctx, x, y, r, c) {
    ctx.fillStyle = c;
    for (var dy = -r; dy <= r; dy += 0.5) {
      var w = Math.sqrt(Math.max(0, r * r - dy * dy));
      ctx.fillRect(Math.round((x - w) * 2) / 2, Math.round((y + dy) * 2) / 2, Math.round(w * 4) / 2, 0.5);
    }
  }
  function line(ctx, x1, y1, x2, y2, c, w) {
    var n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 2));
    ctx.fillStyle = c; w = w || 0.5;
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      ctx.fillRect(Math.round((x1 + (x2 - x1) * t) * 2) / 2, Math.round((y1 + (y2 - y1) * t) * 2) / 2, w, w);
    }
  }
  // trail point -> screen
  function tp(t, camX, ox, oy) { return [t.x - camX + ox, PT + t.y + oy - t.z - 5]; }

  function particle(m, o) { m.particles.push(o); }

  var FX = SKL.SpecialFX = {};

  // ------------------------------------------------------------------ COMET
  FX.COMET = {
    tint: '#ffe0b0',
    update: function (m, b, s) {
      for (var i = 0; i < 2; i++) particle(m, { x: b.x, y: b.y + U.rand(-2, 2), z: b.z + U.rand(-2, 3), vx: -s.dir * U.rand(0.3, 1.4), vy: U.rand(-0.3, 0.3),
        vz: U.rand(0.2, 0.9), life: U.randInt(12, 22), float: true, fade: true, size: 1.5,
        color: ['#fff4a0', '#ffc040', '#ff7020', '#ff3010'][U.randInt(0, 3)] });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail, n = tr.length;
      for (var i = 0; i < n; i++) {
        var p = tp(tr[i], camX, ox, oy), k = (i + 1) / n, j = U.rand(-1, 1);
        ctx.globalAlpha = 0.45 * k; disc(ctx, p[0], p[1] + j, 2 + k * 5, '#ff3010');
        ctx.globalAlpha = 0.7 * k; disc(ctx, p[0], p[1] + j, 1.4 + k * 3.4, '#ff9020');
        ctx.globalAlpha = 0.9 * k; disc(ctx, p[0], p[1], 0.8 + k * 2, '#fff080');
      }
      ctx.globalAlpha = 0.4 + 0.2 * Math.sin(m.tick); disc(ctx, sx, sy, 8, '#ff8020');
      ctx.globalAlpha = 1;
    }
  };

  // ----------------------------------------------------------------- ZIGZAG
  FX.ZIGZAG = {
    tint: '#fffbc0',
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x, y: b.y, z: b.z, vx: U.rand(-1.5, 1.5), vy: U.rand(-1, 1), vz: U.rand(-1, 2),
        life: 10, float: true, star: true, color: U.chance(0.5) ? '#ffffff' : '#ffff40' });
      if (s.t % 7 === 0) m.flashT = Math.max(m.flashT, 3);
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var pts = b.trail.map(function (t) { return tp(t, camX, ox, oy); });
      pts.push([sx, sy]);
      for (var pass = 0; pass < 2; pass++) {
        var prev = pts[0];
        for (var i = 1; i < pts.length; i++) {
          var cur = pts[i];
          var mx = (prev[0] + cur[0]) / 2 + U.rand(-3, 3), my = (prev[1] + cur[1]) / 2 + U.rand(-5, 5);
          var c = pass ? '#ffffff' : '#ffe020', w = pass ? 0.5 : 1.5;
          line(ctx, prev[0], prev[1], mx, my, c, w); line(ctx, mx, my, cur[0], cur[1], c, w);
          prev = cur;
        }
      }
      ctx.globalAlpha = 0.35; disc(ctx, sx, sy, 8, '#ffff60'); ctx.globalAlpha = 1;
    }
  };

  // ---------------------------------------------------------------- PHOENIX
  FX.PHOENIX = {
    tint: '#ffc090',
    update: function (m, b, s) {
      particle(m, { x: b.x, y: b.y, z: b.z + U.rand(-2, 4), vx: -s.dir * U.rand(0.2, 1), vy: 0, vz: U.rand(0.3, 1.2),
        life: 16, float: true, fade: true, size: 1.5, color: U.chance(0.5) ? '#ff4020' : '#ffd040' });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special, dir = s.dir, flap = Math.sin((s.t + m.tick) * 0.5);
      var cols = ['#ff2010', '#ff6020', '#ffa030', '#ffe060'];
      // tail feathers
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) {
        var p = tp(tr[i], camX, ox, oy), k = (i + 1) / tr.length;
        ctx.globalAlpha = 0.6 * k; disc(ctx, p[0], p[1] + Math.sin(i + m.tick * 0.7) * 2, 1 + k * 2.5, cols[i % 4]);
      }
      ctx.globalAlpha = 0.9;
      // two wings (up and down on screen), flapping
      for (var side = -1; side <= 1; side += 2) {
        for (var f = 0; f < 5; f++) {
          var len = 10 + f * 2.5;
          var ang = (0.35 + f * 0.22) * (0.55 + 0.45 * flap * side);
          var ex = sx - dir * Math.cos(ang) * len, ey = sy + side * Math.sin(ang) * len - (side < 0 ? 4 : 0);
          line(ctx, sx - dir * 2, sy, ex, ey, cols[f % 4], 2);
        }
      }
      ctx.globalAlpha = 0.5; disc(ctx, sx, sy, 6, '#ff6020'); ctx.globalAlpha = 1;
    }
  };

  // ----------------------------------------------------------------- CANNON
  FX.CANNON = {
    tint: '#6a6a7c',
    update: function (m, b, s) {
      m.shake(1);
      if (s.t % 6 === 0) particle(m, { x: b.x, y: b.y, z: b.z, ring: true, r: 3, dr: 1.1, flat: 1, life: 14, fade: true, color: '#e8e8ff' });
      if (s.t % 2 === 0) particle(m, { x: b.x, y: b.y + U.rand(-3, 3), z: 0, vx: U.rand(-0.6, 0.6), vy: U.rand(-0.4, 0.4), vz: U.rand(0.5, 1.4),
        life: 22, fade: true, size: 2, color: U.chance(0.5) ? '#b0a080' : '#8a8070' });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var dir = b.special.dir;
      ctx.globalAlpha = 0.5;
      for (var i = 0; i < 6; i++) {
        var yy = sy - 5 + i * 2 + U.rand(-0.5, 0.5);
        px(ctx, sx - dir * (8 + U.rand(0, 20)) - (dir > 0 ? 18 : 0), yy, 18, 0.5, '#d0d0e0');
      }
      ctx.globalAlpha = 1;
      disc(ctx, sx, sy, 7.5, '#20202a');          // heavier-looking ball outline
    }
  };

  // ------------------------------------------------------------------ SPLIT
  FX.SPLIT = {
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, float: true, life: 8, fade: true, size: 3, color: '#80ffff' });
    },
    behind: function (ctx, m, b, sx, sy) {
      var s = b.special, prog = Math.min(1, s.t / s.travel), off = 18 * (1 - prog) + 2;
      for (var k = -1; k <= 1; k += 2) {
        for (var g = 3; g >= 1; g--) {
          ctx.globalAlpha = 0.18 * (4 - g);
          SKL.Sprites.drawBall(ctx, sx - s.dir * g * 5, sy + k * off, b.spin + k, '#a0ffff');
        }
        ctx.globalAlpha = 0.75;
        SKL.Sprites.drawBall(ctx, sx, sy + k * off, b.spin + k * 2, '#c0ffff');
      }
      ctx.globalAlpha = 1;
    }
  };

  // ------------------------------------------------------------------ DRILL
  FX.DRILL = {
    tint: '#ffd8ff',
    update: function (m, b, s) {
      var prog = s.t / s.travel;
      if (!s.crashed && prog >= 0.4) {
        s.crashed = true;
        m.shake(5);
        particle(m, { x: b.x, y: b.y, z: 0, ring: true, r: 4, dr: 1.4, life: 16, fade: true, color: '#ffffff' });
        for (var i = 0; i < 18; i++) particle(m, { x: b.x, y: b.y, z: 0, vx: U.rand(-2, 2), vy: U.rand(-1, 1), vz: U.rand(1, 3.5),
          life: U.randInt(20, 34), size: 2, color: U.chance(0.5) ? '#a08060' : '#60c040' });
      }
      if (s.crashed && s.t % 2 === 0) particle(m, { x: b.x, y: b.y, z: 0, vx: -s.dir * U.rand(0.5, 1.5), vy: U.rand(-0.5, 0.5), vz: U.rand(0.5, 1.5),
        life: 14, size: 1.5, color: '#c0a080' });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail, ph = m.tick * 0.9;
      for (var i = 0; i < tr.length; i++) {
        var p = tp(tr[i], camX, ox, oy), k = (i + 1) / tr.length;
        var a = ph + i * 1.3;
        ctx.globalAlpha = k;
        px(ctx, p[0], p[1] + Math.cos(a) * 11 * k, 2, 2, '#ff60ff');
        px(ctx, p[0], p[1] - Math.cos(a) * 11 * k, 2, 2, '#ffffff');
        px(ctx, p[0] + Math.sin(a) * 3, p[1] + Math.sin(a) * 6 * k, 1, 1, '#ffb0ff');
      }
      ctx.globalAlpha = 1;
      var dir = b.special.dir;
      for (var r = 0; r < 4; r++) {          // spinning drill cone
        var aa = ph + r * 1.57;
        line(ctx, sx + dir * 9, sy, sx - dir * 12, sy + Math.cos(aa) * 10, r % 2 ? '#ffffff' : '#ff40ff', 1.5);
      }
    }
  };

  // ----------------------------------------------------------------- BANANA
  FX.BANANA = {
    tint: '#fff2b0',
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-3, 3), vx: 0, vy: 0, vz: U.rand(0, 0.4),
        float: true, star: true, life: 18, fade: true, color: U.chance(0.5) ? '#ffffff' : '#ffe040' });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var pts = b.trail.map(function (t) { return tp(t, camX, ox, oy); });
      pts.push([sx, sy]);
      for (var i = 1; i < pts.length; i++) {
        var k = i / pts.length;
        ctx.globalAlpha = 0.85 * k;
        line(ctx, pts[i - 1][0], pts[i - 1][1] - 1.5, pts[i][0], pts[i][1] - 1.5, '#ffd020', 3);
        line(ctx, pts[i - 1][0], pts[i - 1][1] - 1, pts[i][0], pts[i][1] - 1, '#fffff0', 0.5);
      }
      ctx.globalAlpha = 1;
    }
  };

  // ------------------------------------------------------------------ GHOST
  FX.VANISH = {
    hidden: function (m, b) {
      var s = b.special, prog = s.t / s.travel;
      return prog > 0.22 && prog < 0.92 && (m.tick >> 1) % 7 !== 0;
    },
    update: function (m, b, s) {
      if (s.t % 5 === 0) particle(m, { x: b.x, y: b.y, z: b.z, ring: true, r: 2, dr: 0.7, flat: 1, life: 12, fade: true, color: '#c0c0ff' });
    },
    behind: function (ctx, m, b, sx, sy) {
      ctx.globalAlpha = 0.25;
      for (var i = 0; i < 4; i++) px(ctx, sx - b.special.dir * (4 + i * 5), sy - 3 + U.rand(-2, 2), 4, 0.5, '#e0e0ff');
      ctx.globalAlpha = 1;
    }
  };

  // ------------------------------------------------------------- RABBIT HOP
  FX.HOP = {
    tint: '#d0ffd0',
    update: function (m, b, s) {
      if (s.prevZ !== undefined && s.prevZ > 2.5 && b.z <= 2.5) {
        particle(m, { x: b.x, y: b.y, z: 0, ring: true, r: 2, dr: 1.2, life: 14, fade: true, color: '#80ff80' });
        for (var i = 0; i < 6; i++) particle(m, { x: b.x, y: b.y, z: 0, vx: U.rand(-1, 1), vy: U.rand(-0.5, 0.5), vz: U.rand(0.6, 1.6), life: 16, size: 1.5, color: '#d0c090' });
        particle(m, { x: b.x, y: b.y, z: 14, vx: 0, vy: 0, vz: 0.6, float: true, text: 'BOING', life: 20, fade: true, color: '#a0ff80' });
        m.sfx('bounce');
      }
      s.prevZ = b.z;
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) {
        var p = tp(tr[i], camX, ox, oy);
        ctx.globalAlpha = (i + 1) / tr.length * 0.9;
        disc(ctx, p[0], p[1], 1 + (i + 1) / tr.length * 3, i % 2 ? '#60ff60' : '#e0ffe0');
      }
      ctx.globalAlpha = 1;
    }
  };

  // ---------------------------------------------------------------- TORNADO
  FX.TORNADO = {
    tint: '#c0fff0',
    update: function (m, b, s) {
      if (s.t % 2 === 0) {
        var a = U.rand(0, Math.PI * 2);
        particle(m, { x: b.x + Math.cos(a) * 10, y: b.y, z: b.z + Math.sin(a) * 8, vx: -s.dir * U.rand(0.3, 1), vy: U.rand(-0.5, 0.5), vz: U.rand(-0.5, 1),
          float: true, life: 20, fade: true, size: 1.5, color: U.chance(0.5) ? '#60c040' : '#a0e060' });
      }
    },
    behind: function (ctx, m, b, sx, sy) {
      var t = m.tick * 0.45;
      for (var arc = 0; arc < 4; arc++) {
        for (var k = 0; k < 10; k++) {
          var a = t + arc * 1.57 - k * 0.2;
          var r = 9 + arc * 3;
          var lift = -arc * 3;
          ctx.globalAlpha = (10 - k) / 10 * 0.95;
          px(ctx, sx + Math.cos(a) * r, sy + lift + Math.sin(a) * r * 0.45, 2, 1, k < 3 ? '#ffffff' : '#30f0b0');
        }
      }
      ctx.globalAlpha = 1;
    }
  };

  // ----------------------------------------------------------------- CUT-IN
  FX.drawCutin = function (ctx, m, alpha) {
    var c = m.cutin, def = c.def, p = c.p;
    var t = c.t + (alpha === undefined ? 1 : alpha), dur = c.dur;
    var fadeIn = Math.min(1, t / 4);
    // dim the pitch
    ctx.globalAlpha = 0.6 * fadeIn; px(ctx, 0, 0, VW, VH, '#000010'); ctx.globalAlpha = 1;
    // coloured band with speed lines
    var bandH = 120 * Math.min(1, t / 5), by = 112 - bandH / 2;
    ctx.globalAlpha = 0.85; px(ctx, 0, by, VW, bandH, '#101028'); ctx.globalAlpha = 1;
    px(ctx, 0, by, VW, 1, def.color); px(ctx, 0, by + bandH - 1, VW, 1, def.color);
    for (var i = 0; i < 26; i++) {
      var seed = (i * 7919) % 101;
      var ly = by + 4 + (seed / 101) * (bandH - 8);
      var lx = ((seed * 13 - t * 28) % 460 + 460) % 460 - 40;
      ctx.globalAlpha = 0.35 + (i % 3) * 0.2;
      px(ctx, lx, ly, 20 + (i % 4) * 12, 0.5, i % 2 ? def.color : '#ffffff');
    }
    ctx.globalAlpha = 1;
    if (bandH < 60) return;
    // shooter at 3x size sliding in
    var e = Math.min(1, (t - 3) / 7); e = 1 - (1 - e) * (1 - e);
    var fx = -60 + 170 * Math.max(0, e);
    var pose = t < dur * 0.6 ? 'windup' : 'overhead';
    var facing = p.facing;
    var keep = p.facing; p.facing = 1;
    SKL.Draw.player(ctx, p, fx, by + bandH - 8, p.team.data.kit, { pose: pose, scale: 3 });
    p.facing = keep;
    if (pose === 'overhead') {
      var bt = (t - dur * 0.6) * 0.9;
      disc(ctx, fx + 60 + bt * 8, by + bandH / 2 - 10, 18, def.color);
      SKL.Sprites.drawBall(ctx, fx + 60 + bt * 8, by + bandH / 2 - 10, t, FX[def.id] && FX[def.id].tint, 3);
    }
    // special name
    var tx = VW + 120 - 200 * Math.min(1, Math.max(0, (t - 5) / 6));
    R.text(def.name, Math.min(tx, VW - 8), by + 24, def.color, { align: 'right', scale: 2, shadow: '#000' });
    R.nameText(p.data.name, Math.min(tx, VW - 8), by + 46, '#ffffff', { align: 'right' });
    R.text(p.team.data.name, Math.min(tx, VW - 8), by + 58, SKL.UI.teamColor(p.team.data), { align: 'right' });
    // flash at the end
    if (t > dur - 6) { ctx.globalAlpha = Math.min(1, (t - (dur - 6)) / 6); px(ctx, 0, 0, VW, VH, '#ffffff'); ctx.globalAlpha = 1; }
  };
})();
