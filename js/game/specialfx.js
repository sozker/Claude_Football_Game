// Special shot animations: the cut-in when a special is fired, and a unique
// in-flight effect for every special (keyed by the id in js/data/specials.js).
// Each entry may have: update(match, ball, s) – spawn particles each tick,
// behind(ctx, m, ball, sx, sy, camX, ox, oy) / front(...) – draw around the ball,
// hidden(m, ball) – true while the ball is invisible, tint – ball colour.
(function () {
  var U = SKL.util, R = SKL.render;
  var PT = SKL.PITCH_TOP, VW = SKL.VIEW_W, VH = SKL.VIEW_H;

  // Shapes snap to SNAP steps per logical pixel: the buffer resolution on the pitch (RES), and
  // RES * the zoom inside the hi-res stamp the transformed shots are drawn in (see stamp()).
  var SNAP = 2;
  function sn(v) { return Math.round(v * SNAP) / SNAP; }
  function px(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    var x0 = sn(x), y0 = sn(y);
    ctx.fillRect(x0, y0, Math.max(1 / SNAP, sn(x + w) - x0), Math.max(1 / SNAP, sn(y + h) - y0));
  }
  function disc(ctx, x, y, r, c) {
    ctx.fillStyle = c;
    var st = 1 / SNAP;
    for (var dy = -r; dy <= r; dy += st) {
      var w = Math.sqrt(Math.max(0, r * r - dy * dy));
      ctx.fillRect(sn(x - w), sn(y + dy), sn(w * 2), st);
    }
  }
  function line(ctx, x1, y1, x2, y2, c, w) {
    var n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * SNAP));
    ctx.fillStyle = c; w = w || 0.5;
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      ctx.fillRect(sn(x1 + (x2 - x1) * t - w / 2 + 0.25), sn(y1 + (y2 - y1) * t - w / 2 + 0.25), w, w);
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


  // ===================================================== Turkey's signature shots: the ball turns into something
  function ell(ctx, x, y, rx, ry, c) {                  // filled ellipse in SNAP-pixel rows
    ctx.fillStyle = c;
    var st = 1 / SNAP;
    for (var dy = -ry; dy <= ry; dy += st) {
      var w = rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)));
      ctx.fillRect(sn(x - w), sn(y + dy), sn(w * 2), st);
    }
  }
  // drawing in the shot's own frame: +x = the way it flies
  function frame(ctx, sx, sy, d, k) {                   // k: optional size factor
    k = k || 1;
    return {
      r: function (lx, ly, w, h, c) { lx *= k; ly *= k; w *= k; h *= k; px(ctx, d > 0 ? sx + lx : sx - lx - w, sy + ly, w, h, c); },
      d: function (lx, ly, r, c) { disc(ctx, sx + lx * d * k, sy + ly * k, r * k, c); },
      e: function (lx, ly, rx, ry, c) { ell(ctx, sx + lx * d * k, sy + ly * k, rx * k, ry * k, c); },
      l: function (x1, y1, x2, y2, c, w) { line(ctx, sx + x1 * d * k, sy + y1 * k, sx + x2 * d * k, sy + y2 * k, c, w); }
    };
  }
  // the first ticks: the ball squeezes into a glowing core before it changes
  function morphCore(ctx, sx, sy, t, c1, c2) {
    var k = t / 5;
    ctx.globalAlpha = 0.6; disc(ctx, sx, sy, 7 - k * 3, c1); ctx.globalAlpha = 1;
    disc(ctx, sx, sy, 3.2 - k * 1.2, c2); disc(ctx, sx, sy, 1.4, '#ffffff');
  }
  function always() { return true; }

  // ------------------------------------------------------------ BOZKURT VOLLEY: a grey wolf leaping at full stretch
  // Drawn with smooth paths (in the hi-res stamp): pointed ears, long open jaws, bushy tail,
  // galloping legs. solid: one colour only (the ghost copies left along the trail).
  function wolfDraw(ctx, x, y, d, k, ph, solid, o) {
    // A real grey wolf (the Bozkurt of Turkic legend) at full stretch: long legs, deep narrow chest, tucked waist,
    // grizzled grey coat with a dark saddle, tan legs, cream throat and belly, white cheeks, amber eyes, a bushy
    // dark-tipped tail. solid: one colour only (the ghost copies left along the trail).
    ctx.save(); ctx.translate(x, y); ctx.scale(d * k, k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var S = solid, e = (Math.sin(ph) + 1) / 2;                        // e: 0 gathered, 1 stretched
    o = o || {};
    var GREY = o.grey || '#8c8a86', SAD = o.sad || '#3c3a38', TAN = o.tan || '#b0946c', CREAM = o.cream || '#eee6d8', DK = '#1a1614';
    var CT = o.coat || ['#64625e', GREY, '#c2b296'];
    function F(P, c) { ctx.fillStyle = S || c; ctx.fill(P); }
    // legs (all under the body so the shoulders and thighs blend in): front reach forward, hind push back
    function legs(far) {
      var c = S || (far ? dark(TAN, 0.35) : TAN), sh = S || dark(TAN, 0.6), ox = far ? -1 : 0, ofs = far ? 0.35 : 0;
      var ee = Math.max(0, Math.min(1, e + (far ? -0.12 : 0.08)));
      var fa1 = -0.35 + ee * 1.5, fa2 = fa1 + 0.2 - (1 - ee) * 1.4;   // fore: folded back when gathered, straight when reaching
      var ha1 = 0.5 - ee * 1.6, ha2 = ha1 + 0.35 + (1 - ee) * 0.9;     // hind: tucked under, then flung back
      var jf = qleg(ctx, 4.2 + ox, 0.6 - ofs, fa1, fa2, 3.6, 3.9, 2.4, c, sh, 'paw', S || '#3a3430', 0.34);
      if (o.signatus && !S && !far) {                 // the Iberian wolf's dark stripe down the front of the foreleg
        ctx.strokeStyle = 'rgba(30,22,18,0.85)'; ctx.lineWidth = 0.42; ctx.lineCap = 'round';
        var nx = Math.cos(fa1) * 0.7, ny = -Math.sin(fa1) * 0.7, nx2 = Math.cos(fa2) * 0.36, ny2 = -Math.sin(fa2) * 0.36;
        ctx.beginPath(); ctx.moveTo(jf[0] + (jf[2] - jf[0]) * 0.45 + nx, jf[1] + (jf[3] - jf[1]) * 0.45 + ny); ctx.lineTo(jf[2] + nx * 0.8, jf[3] + ny * 0.8);
        ctx.lineTo(jf[2] + (jf[4] - jf[2]) * 0.6 + nx2, jf[3] + (jf[5] - jf[3]) * 0.6 + ny2); ctx.stroke();
      }
      qleg(ctx, -6.6 + ox, -0.4 - ofs, ha1, ha2, 3.9, 4.2, 3, c, sh, 'paw', S || '#3a3430', 0.3);
    }
    legs(true);
    // tail: bushy, carried straight out behind in the leap, dark tip
    var tw = Math.sin(ph * 0.7) * 0.5;
    var T = new Path2D(); T.moveTo(-8.2, -2.9);                       // a soft brush: wavy tufts along both edges
    var top = [[-10.4, -3.8], [-12.6, -4.25], [-14.8, -3.95], [-16.7, -3.35]], bot = [[-16.4, -1.9], [-14.4, -1.3], [-12.2, -1.0], [-10.2, -0.9]];
    var px0 = -8.2, py0 = -2.9;
    top.forEach(function (q, n) { var qy = q[1] + tw * (n + 1) * 0.35; T.quadraticCurveTo((px0 + q[0]) / 2, Math.min(py0, qy) - 0.28, q[0], qy); px0 = q[0]; py0 = qy; });
    T.quadraticCurveTo(-18.1, -2.9 + tw * 1.5, -17.6, -2.4 + tw * 1.5);
    px0 = -17.6; py0 = -2.4 + tw * 1.5;
    bot.forEach(function (q, n) { var qy = q[1] + tw * (3 - n) * 0.3; T.quadraticCurveTo((px0 + q[0]) / 2, Math.max(py0, qy) + 0.22, q[0], qy); px0 = q[0]; py0 = qy; });
    T.quadraticCurveTo(-9.2, -0.7, -8.6, -0.9); T.closePath();
    if (S) F(T, S); else {
      coat(ctx, T, dark(CT[0], 0.05), GREY, CT[2], -17.5, -4.6, 9.5, 4, 'rgba(230,225,215,0.3)', 7);
      ctx.save(); ctx.clip(T); ctx.fillStyle = DK;
      ctx.beginPath(); ctx.ellipse(-18, -2.7 + tw * 1.5, 2.2, 1.8, 0, 0, 7); ctx.fill(); ctx.restore();
    }
    legs(false);
    // body: rump, a nearly level back, the raised scruff, deep chest, tucked waist, thigh
    var P = new Path2D(); P.moveTo(-8.8, -2.6);
    P.quadraticCurveTo(-4, -3.8, 1, -3.5);
    P.quadraticCurveTo(4, -4, 6, -5.2);                // withers up into the scruff
    P.lineTo(8, -3);
    P.quadraticCurveTo(8.7, -0.6, 6.8, 1.2);           // throat ruff down to the chest
    P.quadraticCurveTo(5.4, 3.9, 2.2, 3.5);            // the deep chest
    P.quadraticCurveTo(-1.2, 2.2, -4.6, 1.3);          // tucked waist
    P.quadraticCurveTo(-7.8, 1.6, -9.3, 0.3);          // thigh
    P.quadraticCurveTo(-9.8, -1.4, -8.8, -2.6); P.closePath();
    if (S) F(P, S); else {
      coat(ctx, P, CT[0], CT[1], CT[2], -10, -5.2, 19, 8.4, 'rgba(235,230,220,0.28)', 11);
      ctx.save(); ctx.clip(P);
      var sg = ctx.createLinearGradient(0, -4.6, 0, -1.2);               // dark saddle of guard hairs along the back
      sg.addColorStop(0, 'rgba(40,36,34,0.95)'); sg.addColorStop(1, 'rgba(40,36,34,0)');
      ctx.fillStyle = sg; ctx.fillRect(-10, -5.2, 17, 4.4);
      ctx.fillStyle = 'rgba(176,148,108,0.3)';                           // tan flank and shoulder
      ctx.beginPath(); ctx.ellipse(-5.6, 0.6, 4, 2, 0.1, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(3.4, 1, 3, 2.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = CREAM;                                             // cream throat, chest and belly
      var cg = ctx.createLinearGradient(0, 0.6, 0, 3.8); cg.addColorStop(0, 'rgba(238,230,216,0)'); cg.addColorStop(0.6, 'rgba(238,230,216,0.9)'); cg.addColorStop(1, CREAM);
      ctx.fillStyle = cg; ctx.fillRect(-6, 0.6, 12, 3.4);                   // pale underside, fading up into the flank
      ctx.fillStyle = CREAM;
      ctx.beginPath(); ctx.moveTo(8.3, -2.6); ctx.quadraticCurveTo(8.8, -0.6, 7.2, 0.9); ctx.quadraticCurveTo(6.6, 1.6, 5.9, 2.2);
      ctx.quadraticCurveTo(6.2, 0.8, 6.8, -0.4); ctx.quadraticCurveTo(7.4, -1.4, 7.4, -2.6); ctx.closePath(); ctx.fill();   // throat blaze
      sheen(ctx, [[3.4, -1.6, 3], [-6.2, -1.2, 3]], 'rgba(255,250,240,A)', 0.18);
      strokeLine(ctx, [[2.6, -2.6], [3.6, -0.4], [4.6, 1.6]], 'rgba(40,30,20,0.3)', 0.16);     // shoulder
      strokeLine(ctx, [[-5.4, -2.6], [-4.8, -0.6], [-6.8, 1]], 'rgba(40,30,20,0.3)', 0.16);    // haunch
      ctx.restore();
    }
    // head: broad skull, long muzzle, open jaws, white cheek ruff
    var H = new Path2D(); H.moveTo(5.6, -4.9);
    H.quadraticCurveTo(7.6, -6.5, 9.7, -5.5);            // forehead
    H.quadraticCurveTo(10.4, -5.1, 10.8, -4.7);          // stop
    H.lineTo(14.1, -3.9);                                // muzzle bridge
    H.quadraticCurveTo(14.9, -3.7, 14.7, -3.0);          // nose
    H.lineTo(13.9, -2.7);                                // upper lip
    H.lineTo(10.7, -2.5);                                // mouth corner
    H.lineTo(13.3, -1.4);                                // lower jaw
    H.quadraticCurveTo(13.1, -0.8, 12.4, -0.8);
    H.quadraticCurveTo(10, -0.4, 8.2, -0.8);             // under the jaw
    H.quadraticCurveTo(6.6, -1.2, 6.4, -2.6);            // cheek ruff
    H.quadraticCurveTo(5.6, -3.6, 5.6, -4.9); H.closePath();
    // ears, the far one first
    var E1 = new Path2D(); E1.moveTo(6.4, -5.2); E1.lineTo(6.9, -8.2); E1.lineTo(8.0, -5.6); E1.closePath();
    var E2 = new Path2D(); E2.moveTo(7.4, -5.6); E2.quadraticCurveTo(7.9, -7.6, 8.4, -8.6); E2.quadraticCurveTo(9.2, -7, 9.4, -5.4); E2.closePath();
    F(E1, S || '#4a4642');
    if (S) { F(H, S); F(E2, S); ctx.restore(); return; }
    // mouth interior and teeth
    ctx.fillStyle = '#5a1418'; ctx.beginPath(); ctx.moveTo(10.7, -2.5); ctx.lineTo(13.9, -2.7); ctx.lineTo(13.3, -1.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c85060'; ctx.beginPath(); ctx.moveTo(11.2, -2.0); ctx.quadraticCurveTo(12.4, -2.2, 12.9, -1.7); ctx.quadraticCurveTo(12, -1.6, 11.2, -2.0); ctx.fill();   // tongue
    coat(ctx, H, lite(CT[0], 0.05), lite(GREY, 0.1), '#e6dece', 5.4, -6.6, 9.6, 6, 'rgba(240,235,225,0.3)', 5);
    ctx.save(); ctx.clip(H);
    ctx.fillStyle = CREAM;                                   // white cheeks and lips, the wolf's mask
    ctx.beginPath(); ctx.ellipse(8.4, -2.0, 2.4, 1.5, -0.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10.7, -2.9); ctx.lineTo(14, -3.1); ctx.lineTo(13.9, -2.6); ctx.lineTo(10.7, -2.4); ctx.fill();
    if (o.signatus) { ctx.fillStyle = '#f6f2ea'; ellPath(ctx, 12.4, -2.9, 1.9, 0.45, -0.18); ctx.fill(); }   // white upper lips
    ctx.fillStyle = 'rgba(176,148,108,0.7)';                // tan muzzle bridge
    ctx.beginPath(); ctx.moveTo(10.4, -4.9); ctx.lineTo(14, -4.0); ctx.lineTo(13.8, -3.4); ctx.lineTo(10.6, -3.8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(40,36,34,0.6)';                   // dark forehead line
    ctx.beginPath(); ctx.ellipse(8, -5.6, 1.8, 0.6, -0.3, 0, 7); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f8f6f0';                                // teeth: fangs and incisors
    [[13.5, -2.7, 13.75, -1.9], [11.9, -2.55, 12.1, -2.05]].forEach(function (q) { ctx.beginPath(); ctx.moveTo(q[0] - 0.22, q[1]); ctx.lineTo(q[0] + 0.22, q[1]); ctx.lineTo(q[2], q[3]); ctx.closePath(); ctx.fill(); });
    ctx.beginPath(); ctx.moveTo(12.6, -1.75); ctx.lineTo(13.0, -1.85); ctx.lineTo(12.85, -2.4); ctx.closePath(); ctx.fill();
    ellPath(ctx, 14.45, -3.45, 0.55, 0.42, -0.3); ctx.fillStyle = DK; ctx.fill();             // nose leather
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ellPath(ctx, 14.3, -3.65, 0.2, 0.1); ctx.fill();
    // ear (near): dark rim, pale fur inside
    coat(ctx, E2, '#3e3a36', '#6a6560', '#8a8278', 7.4, -8.6, 2, 3.2, null, 0);
    ctx.fillStyle = '#d8cfc0'; ctx.beginPath(); ctx.moveTo(8, -5.8); ctx.quadraticCurveTo(8.3, -7.2, 8.5, -7.8); ctx.quadraticCurveTo(8.9, -6.8, 9, -5.7); ctx.closePath(); ctx.fill();
    // amber eye, almond with a dark rim, under a lowered brow
    ctx.save(); ctx.translate(10.0, -4.35); ctx.rotate(0.2);
    ellPath(ctx, 0, 0, 0.72, 0.38); ctx.fillStyle = '#1c1410'; ctx.fill();
    ellPath(ctx, 0.05, 0, 0.56, 0.28); ctx.fillStyle = '#e2a428'; ctx.fill();
    ellPath(ctx, 0.12, 0, 0.2, 0.26); ctx.fillStyle = '#100a06'; ctx.fill();
    ellPath(ctx, -0.12, -0.08, 0.09, 0.07); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
    strokeLine(ctx, [[9.0, -4.95], [10.0, -5.05], [10.9, -4.6]], '#2a2420', 0.22);         // lowered brow, the snarl
    strokeLine(ctx, [[10.8, -3.8], [11.6, -3.6], [12.3, -3.5]], 'rgba(40,30,20,0.55)', 0.12);   // snarl wrinkle
    ctx.restore();
  }
  FX.WOLF = {
    tint: '#c8f0ff',
    hidden: always,
    zoom: 2.2,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 14, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-1, 5), vx: -s.dir * U.rand(0.2, 0.8), vy: 0,
        vz: U.rand(-0.1, 0.3), life: 12, float: true, fade: true, size: 1.5, color: U.chance(0.5) ? '#e8f8ff' : '#8ab8e0' });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special, tr = b.trail, n = tr.length;
      if (s.t < 5) return;
      var steps = [[3, '#4a5a70', 0.25], [2, '#6a9ccc', 0.35], [1, '#c8e8ff', 0.45]];   // ghost wolves along the run
      for (var i = 0; i < steps.length; i++) {
        var tp0 = tr[Math.max(0, n - 1 - steps[i][0] * 2)]; if (!tp0) continue;
        var p = tp(tp0, camX, ox, oy);
        ctx.globalAlpha = steps[i][2];
        wolfDraw(ctx, p[0], p[1], s.dir, 0.8 * 2.2, m.tick * 0.9 - steps[i][0], steps[i][1]);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#60e0ff', '#d0d8e0'); return; }
      wolfDraw(ctx, sx, sy, s.dir, 0.8, m.tick * 0.9);
    }
  };

  // ------------------------------------------------------------ MEHTER THUNDER: a war drum with tassels and a banner
  FX.DRUM = {
    tint: '#ffd0d0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 5 === 0) {
        particle(m, { x: b.x, y: b.y, z: b.z, ring: true, r: 3, dr: 1.3, flat: 1, life: 13, fade: true, color: s.t % 10 ? '#fff0d8' : '#e02838' });
        if (s.t % 10 === 0 && !m.silent) { m.sfx('bounce'); m.shake(2); }
      }
    },
    behind: function (ctx, m, b, sx, sy) {
      var s = b.special, d = s.dir; if (s.t < 5) return;
      for (var i = 0; i < 22; i++) {                       // the sancak ribbon fluttering behind
        var wy = Math.sin(m.tick * 0.6 - i * 0.45) * (1 + i * 0.12);
        px(ctx, sx - d * (6 + i), sy - 3 + wy, 1, 2.2, i > 17 ? '#ff5060' : '#d01020');
      }
      px(ctx, sx - d * 14 - (d < 0 ? 1 : 0), sy - 2.8 + Math.sin(m.tick * 0.6 - 8 * 0.45) * 2, 1, 1, '#ffffff');   // the crescent badge
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#ff6070', '#ffd040'); return; }
      var pulse = 1 + 0.25 * Math.max(0, Math.sin(m.tick * 0.8)), f = frame(ctx, sx, sy, s.dir);
      f.e(0, 4, 6.5, 2.2, '#701018');                      // drum shell, tilted toward the camera
      f.r(-6.5, -2, 13, 6, '#b01828');
      f.r(-6.5, -2, 13, 0.8, '#e0b030'); f.r(-6.5, 3.4, 13, 0.8, '#e0b030');   // gold rims
      for (var i = 0; i < 4; i++) { f.l(-5 + i * 3.2, -1.2, -3.4 + i * 3.2, 3.2, '#f0c850', 0.5); f.l(-3.4 + i * 3.2, -1.2, -5 + i * 3.2, 3.2, '#f0c850', 0.5); }   // cords
      f.e(0, -2.2, 6.8, 2.4, '#e0b030');                   // drumhead, pulsing like a speaker
      f.e(0, -2.2, 6 * pulse, 1.9 * pulse, '#f6ecd0');
      f.e(0, -2.2, 2.5 * pulse, 0.8 * pulse, '#fffaf0');
      var sw = Math.sin(m.tick * 0.7) * 1;                 // gold tassels
      f.l(-6.5, 0, -7.5 + sw, 5, '#f0c040', 0.5); f.l(6.5, 0, 7.5 + sw, 5, '#f0c040', 0.5);
      f.d(-7.5 + sw, 5.4, 0.8, '#e02838'); f.d(7.5 + sw, 5.4, 0.8, '#e02838');
    }
  };

  // ------------------------------------------------------------ EVIL EYE RICOCHET: a spinning nazar bead
  FX.EYE = {
    zoom: 2.5,
    tint: '#c0d8ff',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) {
        var a = s.t * 0.7;
        particle(m, { x: b.x + Math.cos(a) * 5, y: b.y + Math.sin(a) * 2, z: b.z + Math.sin(a) * 4, vx: -s.dir * 0.4, vy: 0, vz: 0.3,
          life: 10, float: true, star: true, color: U.chance(0.5) ? '#ffffff' : '#a8dcff' });
      }
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) {
        var p = tp(tr[i], camX, ox, oy); ctx.globalAlpha = (i + 1) / tr.length * 0.5;
        disc(ctx, p[0], p[1], 1 + (i + 1) / tr.length * 2.5, i % 2 ? '#2040c0' : '#a8dcff');
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#3060ff', '#a8dcff'); return; }
      var squash = 0.85 + 0.15 * Math.abs(Math.cos(m.tick * 0.5));   // spinning
      ell(ctx, sx, sy, 5.6 * squash, 5.6, '#1838c0');
      ell(ctx, sx, sy, 4.2 * squash, 4.2, '#a8dcff');
      ell(ctx, sx, sy, 3 * squash, 3, '#ffffff');
      // the pupil watches the goal
      var vx = s.dir * 3, vy = ((SKL.GOAL_TOP + SKL.GOAL_BOTTOM) / 2 - b.y) * 0.05, l = Math.max(1, Math.sqrt(vx * vx + vy * vy));
      disc(ctx, sx + vx / l * 1.1 * squash, sy + vy / l * 1.1, 1.5, '#06060c');
      px(ctx, sx - 2, sy - 3.5, 1.5, 0.5, '#ffffff');      // shine
      var a = m.tick * 0.6;                                // a star glint running round the rim
      px(ctx, sx + Math.cos(a) * 5.6 * squash - 0.5, sy + Math.sin(a) * 5.6 - 0.5, 1, 1, '#ffffff');
    }
  };

  // ------------------------------------------------------------ BOSPHORUS FERRY: a ferry on a bow wave, gulls alongside
  function gull(ctx, x, y, flap, bank) {
    var f = flap ? -1.6 : 0.4;
    line(ctx, x - 3, y + f + bank, x, y, '#ffffff', 0.5); line(ctx, x, y, x + 3, y + f - bank, '#ffffff', 0.5);
    px(ctx, x - 0.5, y, 1, 0.5, '#9098a0');
  }
  FX.FERRY = {
    tint: '#ffffff',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 2, y: b.y, z: b.z + 11, vx: -s.dir * 0.6, vy: 0, vz: 0.35, life: 18, float: true, fade: true,
        size: 2, color: s.t % 6 ? '#4a4a50' : '#303036' });               // funnel smoke
      if (!s.popX && s.t % 2 === 0) particle(m, { x: b.x + s.dir * 6, y: b.y + U.rand(-3, 3), z: 0.5, vx: U.rand(-0.4, 0.4) - s.dir * 0.4,
        vy: U.rand(-0.8, 0.8), vz: U.rand(0.3, 0.9), life: 10, size: 1, color: '#ffffff' });   // bow spray
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special; if (s.t < 5) return;
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) {               // the white wake
        var p = tp(tr[i], camX, ox, oy), k = (i + 1) / tr.length;
        ctx.globalAlpha = 0.5 * k; px(ctx, p[0] - 4, p[1] + 3 + Math.sin(i + m.tick * 0.5), 8, 1, '#ffffff');
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special, d = s.dir;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#b8e0ff', '#ffffff'); return; }
      var f = frame(ctx, sx, sy, d);
      if (!s.popX) { f.e(8.5, 3.6, 3, 1.4, '#ffffff'); f.e(-2, 4, 10, 1, '#d8f0ff'); }   // bow wave and foam
      f.r(-9, 1, 18, 2.6, '#1a2440'); f.r(9, 1, 1.5, 1.6, '#1a2440');                    // dark hull, raked bow
      f.r(-8.5, -2, 17, 3, '#f4f4ee');                                                   // main deck
      for (var i = 0; i < 7; i++) f.r(-7.5 + i * 2.3, -1.2, 1, 1, '#2c4c9c');              // windows
      f.r(-5, -4.5, 9, 2.5, '#ffffff'); f.r(-4, -3.8, 7, 0.6, '#2c4c9c');                 // upper deck
      f.r(-1.2, -8, 2.6, 3.6, '#f0e0a0'); f.r(-1.2, -8, 2.6, 1, '#181818');               // funnel
      var t = m.tick, flap = (t >> 2) % 2;
      gull(ctx, sx + d * (4 + Math.sin(t * 0.2) * 2), sy - 12 + Math.sin(t * 0.15), flap, 0.6);
      gull(ctx, sx - d * (6 + Math.cos(t * 0.2) * 2), sy + 9 + Math.cos(t * 0.17), 1 - flap, -0.6);
    }
  };

  // ------------------------------------------------------------ BAYRAKTAR TB2: a grey drone seen from below and the side, drawn
  // after a photo of the real aircraft: the far wing reaching up and back, the near wing short and foreshortened, both
  // with a dark leading edge; twin booms with red-white propeller-warning bands, a tail panel above and below with the
  // Turkish flag, a pusher propeller between them, red-white-red roundels, landing-gear bay, a camera ball and a nose
  // probe. Wingtip contrails and its shadow on the turf mark the bombing lane.
  function tb2Draw(ctx, x, y, d, t) {
    ctx.save(); ctx.translate(x, y + 1.2); ctx.scale(d, 1);
    function poly(pts, fill) {
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
      for (var q = 2; q < pts.length; q += 2) ctx.lineTo(pts[q], pts[q + 1]);
      ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    }
    function lin(x0, y0, x1, y1, stops) {
      var g = ctx.createLinearGradient(x0, y0, x1, y1);
      for (var q = 0; q < stops.length; q += 2) g.addColorStop(stops[q], stops[q + 1]); return g;
    }
    function stroke(col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
    function roundel(cx, cy, rx, ry, rot) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0);
      ellPath(ctx, 0, 0, rx, ry); ctx.fillStyle = '#d8202c'; ctx.fill();
      ellPath(ctx, 0, 0, rx * 0.66, ry * 0.66); ctx.fillStyle = '#ffffff'; ctx.fill();
      ellPath(ctx, 0, 0, rx * 0.34, ry * 0.34); ctx.fillStyle = '#d8202c'; ctx.fill();
      ctx.restore();
    }
    function flag(fx0, fy0, w, h) {
      ctx.fillStyle = '#d8202c'; ctx.fillRect(fx0, fy0, w, h);
      ellPath(ctx, fx0 + w * 0.4, fy0 + h / 2, h * 0.32, h * 0.32); ctx.fillStyle = '#ffffff'; ctx.fill();
      ellPath(ctx, fx0 + w * 0.46, fy0 + h / 2, h * 0.26, h * 0.26); ctx.fillStyle = '#d8202c'; ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(fx0 + w * 0.62, fy0 + h * 0.42, h * 0.16, h * 0.16);
    }
    var skin = ['#dfe3e8', '#b4bbc4', '#8a929c'];

    // --- the far wing, reaching up and back (drawn first: the fuselage overlaps its root)
    poly([-0.35, -0.9, 1.6, -0.9, -0.65, -7.35, -2.15, -7.45]);
    ctx.fillStyle = lin(0, -7.4, 0, -0.9, [0, '#c9cfd6', 1, '#a7aeb7']); ctx.fill();
    poly([1.6, -0.9, 1.05, -0.9, -1.12, -7.38, -0.65, -7.35], '#25292f');               // dark leading edge
    ctx.fillStyle = '#c2c8cf'; poly([-0.65, -7.35, -2.15, -7.45, -2.05, -7.7, -0.6, -7.6]); ctx.fill();   // wingtip cap
    ctx.strokeStyle = '#2c3036'; ctx.lineWidth = 0.09;                                   // wingtip pitot probe
    ctx.beginPath(); ctx.moveTo(-1.0, -7.55); ctx.lineTo(0.35, -7.6); ctx.moveTo(0.2, -7.75); ctx.lineTo(0.35, -7.6); ctx.lineTo(0.2, -7.45); ctx.stroke();
    for (var f = 0; f < 6; f++) {                                                       // flap-actuator fairings under the wing
      var fk = 0.12 + f * 0.15, fx = -0.35 + (-2.15 + 0.35) * fk + 0.25, fy = -0.9 + (-7.45 + 0.9) * fk;
      poly([fx, fy - 0.08, fx + 0.75, fy - 0.08, fx + 0.75, fy + 0.1, fx, fy + 0.12], '#8d959f');
    }
    ctx.strokeStyle = 'rgba(70,76,86,0.55)'; ctx.lineWidth = 0.06;                       // aileron hinge line
    ctx.beginPath(); ctx.moveTo(-0.15, -1.4); ctx.lineTo(-1.75, -7.3); ctx.stroke();
    roundel(-0.25, -3.75, 0.42, 0.2, -0.25);

    // --- twin booms with the red-white "danger propeller" bands, tail panels above and below
    function boom(y0, x0, x1, th) {
      poly([x0, y0 - th, x1, y0 - th * 0.9, x1, y0 + th * 0.9, x0, y0 + th]);
      ctx.fillStyle = lin(0, y0 - th, 0, y0 + th, [0, skin[0], 0.5, skin[1], 1, skin[2]]); ctx.fill();
    }
    // upper tail panel (behind the upper boom)
    poly([-10.35, -2.95, -8.15, -2.95, -7.65, -0.95, -10.95, -0.9]);
    ctx.fillStyle = lin(-10.5, 0, -7.7, 0, [0, '#d2d7dd', 1, '#aab1ba']); ctx.fill();
    poly([-8.15, -2.95, -8.65, -2.95, -8.2, -0.95, -7.65, -0.95], '#24282e');
    ctx.fillStyle = '#c4cad1'; poly([-10.35, -2.95, -8.15, -2.95, -8.1, -3.15, -10.3, -3.15]); ctx.fill();
    flag(-10.0, -2.65, 0.8, 0.42);
    ctx.strokeStyle = 'rgba(70,76,86,0.5)'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(-9.6, -2.9); ctx.lineTo(-10.0, -1.0); ctx.stroke();
    boom(-0.98, -10.9, -0.2, 0.24);                                                      // upper boom
    boom(1.0, -10.7, -0.6, 0.22);                                                        // lower boom
    // lower tail panel
    poly([-10.35, -0.55, -8.1, -0.55, -7.5, 1.1, -10.4, 1.15]);
    ctx.fillStyle = lin(-10.4, 0, -7.5, 0, [0, '#c6ccd3', 1, '#9aa2ab']); ctx.fill();
    poly([-8.1, -0.55, -8.6, -0.55, -8.0, 1.1, -7.5, 1.1], '#24282e');
    ctx.strokeStyle = 'rgba(70,76,86,0.5)'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(-9.6, -0.5); ctx.lineTo(-9.9, 1.1); ctx.stroke();
    ellPath(ctx, -10.95, -0.98, 0.32, 0.22); ctx.fillStyle = '#9aa2ab'; ctx.fill();      // boom end caps
    ellPath(ctx, -10.75, 1.0, 0.3, 0.2); ctx.fill();
    ctx.strokeStyle = '#2c3036'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(-11.2, -0.98); ctx.lineTo(-11.8, -0.98); ctx.stroke();   // tail aerial
    ctx.fillStyle = '#d8202c'; ctx.fillRect(-4.1, -1.23, 0.2, 0.5); ctx.fillRect(-2.25, -1.22, 0.2, 0.5);   // warning bands
    ctx.fillStyle = '#f6f6f6'; ctx.fillRect(-3.9, -1.2, 1.65, 0.44);
    ctx.fillStyle = '#d8202c'; ctx.fillRect(-3.4, 0.78, 0.2, 0.45); ctx.fillRect(-1.7, 0.79, 0.2, 0.43);

    // --- the pusher propeller between the booms: blur disc + a spinning blade
    var PX = -2.15, PY = -0.4;
    ctx.globalAlpha = 0.28; ellPath(ctx, PX, PY, 0.35, 2.1); ctx.fillStyle = '#eef1f4'; ctx.fill(); ctx.globalAlpha = 1;
    var c = Math.cos(t * 1.1), w = 0.3 + Math.abs(c) * 1.85, sgn = c >= 0 ? 1 : -1;
    ctx.strokeStyle = '#1c2026'; ctx.lineWidth = 0.26; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(PX + 0.06 * sgn, PY - w); ctx.lineTo(PX - 0.06 * sgn, PY + w); ctx.stroke(); ctx.lineCap = 'butt';

    // --- fuselage: engine section behind the wing, the long smooth body with its dorsal fairing, rounded nose
    ctx.beginPath();
    ctx.moveTo(-2.0, -0.35);                                                             // propeller spinner end
    ctx.quadraticCurveTo(-1.6, -0.85, -0.6, -0.8);
    ctx.lineTo(1.3, -0.75);
    ctx.quadraticCurveTo(2.0, -1.12, 3.4, -1.15);                                         // up onto the dorsal fairing
    ctx.lineTo(6.0, -1.1);
    ctx.quadraticCurveTo(8.6, -0.95, 9.35, 0.4);                                          // the rounded nose
    ctx.quadraticCurveTo(9.4, 0.9, 8.7, 1.0);
    ctx.lineTo(1.2, 1.05);
    ctx.quadraticCurveTo(-0.6, 1.15, -1.2, 0.7);                                          // the belly up to the engine
    ctx.quadraticCurveTo(-1.95, 0.3, -2.0, -0.35);
    ctx.closePath();
    ctx.fillStyle = lin(0, -1.15, 0, 1.05, [0, '#e3e7eb', 0.35, '#c6ccd3', 0.75, '#a3aab3', 1, '#868e98']); ctx.fill();
    stroke('rgba(40,44,50,0.5)', 0.08);
    ctx.strokeStyle = 'rgba(60,66,74,0.45)'; ctx.lineWidth = 0.06;                        // the fairing seam and panel lines
    ctx.beginPath(); ctx.moveTo(1.6, -0.55); ctx.quadraticCurveTo(5, -0.62, 8.2, -0.35);
    ctx.moveTo(3.4, 0.3); ctx.lineTo(3.4, 1.0); ctx.moveTo(6.0, 0.2); ctx.lineTo(6.0, 1.0); ctx.stroke();
    ctx.strokeRect(1.9, 0.35, 1.1, 0.3); ctx.strokeRect(3.8, 0.35, 1.5, 0.3); ctx.strokeRect(5.6, 0.35, 1.3, 0.3);
    ctx.fillStyle = '#3a3e44'; ctx.fillRect(6.4, 0.78, 2.0, 0.13);                       // the long dark sensor strip under the nose
    ellPath(ctx, -1.5, 0.35, 0.55, 0.42); ctx.fillStyle = '#a2a9b2'; ctx.fill();         // engine air intake bulge
    ellPath(ctx, -1.5, 0.45, 0.3, 0.18); ctx.fillStyle = '#4a5058'; ctx.fill();
    roundel(-0.95, -0.4, 0.26, 0.24, 0);
    ellPath(ctx, -1.98, -0.35, 0.26, 0.3); ctx.fillStyle = '#d8dce1'; ctx.fill();        // spinner
    // landing-gear bay with the wheel, and the camera ball
    poly([0.35, -0.35, 1.25, -0.35, 1.15, 0.9, 0.45, 0.9], '#3c4148');
    ellPath(ctx, 0.8, 0.62, 0.38, 0.38); ctx.fillStyle = '#1a1d22'; ctx.fill();
    ellPath(ctx, 0.8, 0.62, 0.18, 0.18); ctx.fillStyle = '#b8bec6'; ctx.fill();
    ellPath(ctx, 3.0, 1.25, 0.24, 0.24); ctx.fillStyle = '#4a5058'; ctx.fill();
    ellPath(ctx, 3.05, 1.28, 0.1, 0.1); ctx.fillStyle = '#9ad0ff'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';                                            // a highlight along the top
    ctx.beginPath(); ctx.moveTo(3.2, -1.0); ctx.quadraticCurveTo(6.5, -1.02, 8.4, -0.55); ctx.quadraticCurveTo(6.4, -0.85, 3.2, -0.86); ctx.fill();
    // nose probe with its vanes
    ctx.strokeStyle = '#2c3036'; ctx.lineWidth = 0.09;
    ctx.beginPath(); ctx.moveTo(9.35, 0.55); ctx.lineTo(11.0, 0.55); ctx.moveTo(10.5, 0.35); ctx.lineTo(10.7, 0.55); ctx.lineTo(10.5, 0.75); ctx.stroke();

    // --- the near wing, short and foreshortened, in front of the fuselage
    poly([-0.15, 0.95, 1.4, 0.95, 2.3, 4.15, 0.85, 4.2]);
    ctx.fillStyle = lin(0, 0.95, 0, 4.2, [0, '#aab1ba', 1, '#c4cad1']); ctx.fill();
    poly([1.4, 0.95, 0.95, 0.95, 1.85, 4.16, 2.3, 4.15], '#25292f');
    for (f = 0; f < 3; f++) {
      var gk = 0.25 + f * 0.25, gx = -0.15 + (0.85 + 0.15) * gk, gy = 0.95 + (4.2 - 0.95) * gk;
      poly([gx, gy - 0.07, gx + 0.6, gy - 0.07, gx + 0.6, gy + 0.09, gx, gy + 0.1], '#8d959f');
    }
    ctx.fillStyle = '#c2c8cf'; poly([0.85, 4.2, 2.3, 4.15, 2.32, 4.35, 0.88, 4.4]); ctx.fill();
    ctx.strokeStyle = '#2c3036'; ctx.lineWidth = 0.09; ctx.beginPath(); ctx.moveTo(1.6, 4.3); ctx.lineTo(2.9, 4.3); ctx.stroke();
    ctx.restore();
  }
  FX.TB2 = {
    zoom: 2.5,
    tint: '#8a949e',
    hidden: always,
    update: function (m, b, s) {
      if (s.t < 5) return;
      for (var k = -1; k <= 1; k += 2) particle(m, { x: b.x - s.dir * 1, y: b.y + k * 19, z: b.z + 5, vx: -s.dir * 0.25, vy: 0, vz: 0,
        life: 14, float: true, fade: true, size: 0.5, color: '#f4f8ff' });   // thin white contrails off the wingtips
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special; if (s.t < 5) return;
      var gx = sx, gy = PT + b.y + oy;
      ctx.globalAlpha = 0.4;
      ell(ctx, gx, gy, 8, 1.5, '#101018');                 // the dark oval shadow right below it
      px(ctx, gx - 1.5, gy - 9, 3, 18, '#101018');        // its wings: the lane the bombs fall in
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special, d = s.dir;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#e02838', '#ffffff'); return; }
      tb2Draw(ctx, sx, sy, d, m.tick);
    }
  };

  // ===================================================== France's signature shots
  // tricolour spark as the ball changes
  function triCore(ctx, sx, sy, t) {
    var k = t / 5;
    ctx.globalAlpha = 0.7; disc(ctx, sx, sy, 7 - k * 3, '#e02030'); disc(ctx, sx, sy, 5 - k * 2, '#ffffff'); ctx.globalAlpha = 1;
    disc(ctx, sx, sy, 3 - k, '#2848c8'); disc(ctx, sx, sy, 1.2, '#ffffff');
  }

  // ------------------------------------------------------------ COQ FOUDRE: a running Gallic rooster, golden hackles and a green-black sickle tail
  FX.ROOSTER = {
    zoom: 2.5,
    tint: '#fff8c0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 3, y: b.y, z: b.z + 7 + U.rand(-1, 2), vx: U.rand(-0.8, 0.8), vy: U.rand(-0.4, 0.4), vz: U.rand(-0.5, 1),
        life: 8, float: true, star: true, color: U.chance(0.5) ? '#ffffff' : '#ffe040' });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special, tr = b.trail; if (s.t < 5) return;
      var cols = ['#2848c8', '#ffffff', '#e02030'];
      for (var i = 0; i < tr.length; i++) {               // a tricolour streak
        var p = tp(tr[i], camX, ox, oy), k = (i + 1) / tr.length;
        ctx.globalAlpha = 0.6 * k;
        for (var c = 0; c < 3; c++) px(ctx, p[0] - 2, p[1] - 2 + c * 1.5, 4, 1, cols[c]);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { triCore(ctx, sx, sy, s.t); return; }
      roosterDraw(ctx, sx, sy + 1, s.dir, m.tick * 0.9, COCKS.GAULOISE, 0.95);
    }
  };

  // ------------------------------------------------------------ TGV EXPRESS: a high-speed train nose on rails
  FX.TGV = {
    tint: '#d8e0ff',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 6, y: b.y + U.rand(-2, 2), z: 0.5, vx: -s.dir * U.rand(0.3, 1.2), vy: U.rand(-0.4, 0.4), vz: U.rand(0.2, 0.8),
        life: 12, size: 1, color: U.chance(0.5) ? '#a09080' : m.dustColor() });   // ballast dust
      if ((s.tAcc || 0) > 0 && s.t % 3 === 0) particle(m, { x: b.x - s.dir * 2, y: b.y, z: b.z + 8, vx: U.rand(-1, 1), vy: 0, vz: U.rand(0.5, 1.5),
        life: 6, float: true, star: true, color: '#c0e0ff' });                    // pantograph sparks
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special; if (s.t < 5) return;
      var gy = PT + b.y + oy, fast = (s.tAcc || 0) > 0;
      for (var i = 1; i <= (fast ? 9 : 4); i++) {         // rail ties flashing on the pitch under its path
        var tx = sx - s.dir * (i * 6 + (m.tick % 2) * 3);
        ctx.globalAlpha = (fast ? 0.55 : 0.3) * (1 - i / 11);
        px(ctx, tx, gy - 3, 1, 6, '#6a5a4a');
      }
      ctx.globalAlpha = fast ? 0.45 : 0.2; px(ctx, Math.min(sx, sx - s.dir * 60), gy - 2.5, 60, 0.5, '#d0d0d8'); px(ctx, Math.min(sx, sx - s.dir * 60), gy + 2, 60, 0.5, '#d0d0d8');
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#4878ff', '#d0d4dc'); return; }
      var f = frame(ctx, sx, sy, s.dir);
      f.r(-13, -2.5, 16, 5, '#c4c8d0');                    // carriage
      f.e(4, 0, 5.5, 2.5, '#dcdfe6');                      // streamlined nose
      f.r(-13, 0.4, 21, 1, '#2040a0');                     // cobalt stripe
      f.r(-12, -1.6, 13, 0.8, '#283850');                  // windows
      f.r(2.5, -1.8, 3.5, 1.2, '#3a5888');                 // cab glass
      f.r(-13, 2.5, 16, 0.5, '#80848c');                   // underside
      f.l(-5, -2.5, -3, -6, '#505058', 0.5); f.l(-3, -6, -1, -2.5, '#505058', 0.5); f.r(-4, -6.5, 2.5, 0.5, '#505058');   // pantograph
      ctx.globalAlpha = 0.5; f.d(9.3, 1, 2, '#fff8c0'); ctx.globalAlpha = 1;
      f.r(8.8, 0.6, 1, 1, '#ffffff');                      // headlight
    }
  };

  // ------------------------------------------------------------ GARGOUILLE DIVE: a stone gargoyle, wings spread
  FX.GARGOYLE = {
    zoom: 2.5,
    tint: '#c0c0d0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t < 8) particle(m, { x: b.x, y: b.y, z: b.z, vx: U.rand(-1, 1), vy: U.rand(-0.5, 0.5), vz: U.rand(-0.5, 1), life: 14, float: true, fade: true, size: 1.5, color: '#9a9aa2' });   // stone dust
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special, tr = b.trail; if (s.t < 5) return;
      for (var i = 0; i < tr.length; i++) {               // violet-slate shadows on the ground: always shows how high it is
        var p = tr[i], gx = p.x - camX + ox, gy = PT + p.y + oy;
        ctx.globalAlpha = (i + 1) / tr.length * 0.35; ell(ctx, gx, gy, 3, 1.2, '#4a3a6a');
      }
      var gy0 = PT + b.y + oy;
      ctx.globalAlpha = 0.5;
      for (var y = gy0 - 2; y > sy + 4; y -= 3) px(ctx, sx - 0.25, y, 0.5, 1, '#7060a0');   // dotted drop line
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#9080c0', '#a0a0a8'); return; }
      var f = frame(ctx, sx, sy, s.dir), flap = Math.sin(m.tick * 0.5) * 1.2;
      for (var i = 0; i < 5; i++) {                        // wings spread wide
        f.l(-1, -1, -8 + i * 0.6, -7 - flap + i * 1.6, '#5a5a68', 1);
        f.l(1, -1, 4 + i * 0.5, -8 - flap + i * 1.4, '#5a5a68', 1);
      }
      f.l(-1, -1, -8, -7 - flap, '#b8b8c8', 0.5); f.l(1, -1, 4, -8 - flap, '#b8b8c8', 0.5);   // rim light on the wing edges
      f.e(0, 0.5, 4, 3.4, '#8a8a92');                      // hunched body
      f.d(3.4, 1.6, 2.4, '#9a9aa2');                       // head, lowered
      f.l(2.6, -0.4, 1.6, -3, '#dcdce6', 0.5); f.l(4.2, -0.4, 4.8, -2.8, '#dcdce6', 0.5);       // horns
      f.r(3.8, 2.6, 2.6, 1, '#20182a');                    // grimacing jaw, aimed down
      f.r(4, 2.6, 0.5, 0.5, '#ffffff'); f.r(5.6, 2.6, 0.5, 0.5, '#ffffff');
      f.r(3.4, 0.8, 0.8, 0.6, '#c070ff'); f.r(4.8, 0.8, 0.8, 0.6, '#c070ff');                 // glowing eyes
      f.r(-3, 3.5, 1.5, 1, '#6a6a72'); f.r(0, 3.5, 1.5, 1, '#6a6a72');                         // claws
    }
  };

  // ------------------------------------------------------------ TOURBILLON D'OR: a spinning gilded ironwork vortex
  FX.GOLD = {
    zoom: 2.5,
    tint: '#fff0c0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x, y: b.y, z: b.z, vx: U.rand(-0.8, 0.8), vy: U.rand(-0.4, 0.4), vz: U.rand(-0.3, 0.8), life: 12, float: true, fade: true,
        size: 1, color: U.chance(0.5) ? '#f8e0a0' : '#c08830' });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) {
        var p = tp(tr[i], camX, ox, oy); ctx.globalAlpha = (i + 1) / tr.length * 0.5;
        disc(ctx, p[0], p[1], 1 + (i + 1) / tr.length * 2.5, i % 2 ? '#c08830' : '#f8e0a0');
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#f0c040', '#fff0c0'); return; }
      var spin = m.tick * (s.orbitT > 0 ? 0.9 : 0.5), i, a;
      ctx.globalAlpha = 0.35; disc(ctx, sx, sy, 7.5, '#f0c040'); ctx.globalAlpha = 1;
      for (i = 0; i < 12; i++) { a = i / 12 * Math.PI * 2 + spin * 0.3; px(ctx, sx + Math.cos(a) * 7 - 0.25, sy + Math.sin(a) * 7 - 0.25, 0.5, 0.5, '#f8e0a0'); }   // lattice ring
      for (var k = 0; k < 3; k++) {                        // scrollwork arms spiralling in
        for (var r = 1; r <= 6.5; r += 0.5) {
          a = spin + k * Math.PI * 2 / 3 + r * 0.55;
          px(ctx, sx + Math.cos(a) * r - 0.5, sy + Math.sin(a) * r - 0.5, 1, 1, r > 5 ? '#c08830' : '#e8b048');
        }
        a = spin + k * Math.PI * 2 / 3 + 6.5 * 0.55;        // the curl at the end of each arm
        px(ctx, sx + Math.cos(a + 0.5) * 5.5 - 0.5, sy + Math.sin(a + 0.5) * 5.5 - 0.5, 1, 1, '#f8e0a0');
      }
      disc(ctx, sx, sy, 1.5, '#fff4d0');
      for (i = 0; i < 4; i++) {                            // brass motes orbiting the other way
        a = -spin * 1.4 + i * Math.PI / 2;
        px(ctx, sx + Math.cos(a) * 10 - 0.5, sy + Math.sin(a) * 4 - 0.5, 1, 1, '#d09838');
      }
    }
  };

  // ------------------------------------------------------------ BAGUETTE LANCE: a golden baguette, tip first
  FX.BAGUETTE = {
    zoom: 2.4,
    tint: '#f0c070',
    hidden: always,
    update: function (m, b, s) {
      if (s.t < 5) return;
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * U.rand(2, 10), y: b.y + U.rand(-1.5, 1.5), z: b.z + 5 + U.rand(-1, 1), vx: -s.dir * U.rand(0.2, 0.6),
        vy: U.rand(-0.3, 0.3), vz: U.rand(-0.2, 0.3), life: U.randInt(10, 16), float: true, fade: true, size: U.chance(0.5) ? 1 : 0.5,
        color: U.pick(['#fff4dc', '#f8e8c0', '#d89040', '#b87028']) });       // flour dust and crust crumbs
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special; if (s.t < 5) return;
      ctx.globalAlpha = 0.3; ell(ctx, sx, PT + b.y + oy, 9, 1.2, '#101018'); ctx.globalAlpha = 1;   // its thin shadow
      for (var i = 1; i <= 3; i++) { ctx.globalAlpha = 0.35 - i * 0.08; px(ctx, sx - s.dir * (10 + i * 5), sy - 0.5 + (i % 2) * 1.5, 6, 0.5, '#fff0c8'); }   // speed lines
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#e8b060', '#fff4dc'); return; }
      var f = frame(ctx, sx, sy, s.dir), glow = 0.6 + Math.sin(m.tick * 0.4) * 0.25;
      f.e(-1, 0.6, 9, 2.4, '#8a4e18');                     // underside crust
      f.e(-1, 0, 9, 2.2, '#c8822e');                       // warm ochre crust
      f.e(-1.5, -0.8, 7.5, 1.0, '#e4a850');                // top highlight
      f.e(7.6, 0.1, 2.2, 1.5, '#c07a2a');                  // the tapered tip, pointed down the line
      f.e(9.2, 0.1, 1.1, 0.8, '#a8641e');
      f.e(-9.4, 0.2, 1.4, 1.8, '#a8641e');                 // the blunt end
      ctx.globalAlpha = glow;
      for (var i = 0; i < 4; i++) f.l(-6 + i * 3.6, 0.9, -4.6 + i * 3.6, -1.3, '#fff0c8', 0.7);   // diagonal slashes, glowing cream
      ctx.globalAlpha = 1;
      for (var k = 0; k < 4; k++) f.r(-6.6 + k * 3.6, -0.2, 0.5, 0.5, '#fffaf0');
    }
  };

  // ===================================================== Argentina's signature shots
  // ------------------------------------------------------------ SOL DE MAYO: the sun disc with 32 rays, sawblade-spinning
  FX.SUN = {
    tint: '#fff0a0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 4 === 0) particle(m, { x: b.x, y: b.y, z: b.z, ring: true, r: 4, dr: 1.5, flat: 1, life: 9, fade: true, color: '#fff0a0' });   // glare ring
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 4, y: b.y + U.rand(-2, 2), z: b.z + U.rand(-2, 2), vx: -s.dir * 0.5, vy: 0, vz: U.rand(-0.2, 0.3),
        life: 10, float: true, star: true, color: U.chance(0.5) ? '#ffffff' : '#ffd040' });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) {
        var p = tp(tr[i], camX, ox, oy); ctx.globalAlpha = (i + 1) / tr.length * 0.45;
        disc(ctx, p[0], p[1], 1.5 + (i + 1) / tr.length * 3, i % 2 ? '#ffb020' : '#fff0a0');
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#ffc820', '#ffffff'); return; }
      ctx.globalAlpha = 0.3; disc(ctx, sx, sy, 11, '#74acdf'); ctx.globalAlpha = 1;   // celeste halo
      var spin = m.tick * 0.35, pulse = 1 + 0.15 * Math.sin(m.tick * 0.9);
      for (var i = 0; i < 32; i++) {                       // 32 rays, straight and wavy in turn
        var a = spin + i / 32 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), r0 = 4.2, r1 = (i % 2 ? 8.6 : 7.4) * pulse;
        if (i % 2) line(ctx, sx + c * r0, sy + sn * r0, sx + c * r1, sy + sn * r1, '#ffd030', 0.5);
        else {
          var px0 = sx + c * r0, py0 = sy + sn * r0, w = 0.7;
          for (var q = 1; q <= 3; q++) {
            var rr = r0 + (r1 - r0) * q / 3, off = (q % 2 ? w : -w);
            var px1 = sx + c * rr - sn * off, py1 = sy + sn * rr + c * off;
            line(ctx, px0, py0, px1, py1, '#fff0a0', 0.5); px0 = px1; py0 = py1;
          }
        }
      }
      disc(ctx, sx, sy, 4.4, '#e8a010');                   // the disc
      disc(ctx, sx, sy, 3.6, '#ffc820');
      disc(ctx, sx - 0.8, sy - 0.8, 1.6, '#fff0a0');
      px(ctx, sx - 1.5, sy - 0.5, 0.5, 0.5, '#a06000'); px(ctx, sx + 1, sy - 0.5, 0.5, 0.5, '#a06000');   // the sun's face
      px(ctx, sx - 0.5, sy + 1.2, 1, 0.5, '#a06000');
    }
  };

  // ------------------------------------------------------------ CONDOR ANDINO: an Andean condor soaring, white wing band and neck ruff
  FX.CONDOR = {
    zoom: 2.5,
    tint: '#e0e0e8',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) for (var k = -1; k <= 1; k += 2) particle(m, { x: b.x - s.dir * 3, y: b.y + k * 1, z: b.z + 2 + k * 6, vx: -s.dir * 0.9, vy: 0, vz: 0,
        life: 9, float: true, fade: true, size: 0.5, color: '#f0f8ff' });   // wind streaks off the wingtips
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special; if (s.t < 5) return;
      var gx = sx, gy = PT + b.y + oy;
      ctx.globalAlpha = 0.35; ell(ctx, gx, gy, 9, 1.6, '#101018'); ctx.globalAlpha = 1;   // its shadow, right below it
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#74acdf', '#ffffff'); return; }
      birdDraw(ctx, sx, sy, s.dir, m.tick * 0.3, BIRDS.CONDOR, 0.95, Math.sin(m.tick * 0.12) * 0.12);   // soaring, banking gently
    }
  };

  // ------------------------------------------------------------ TANGO CORTADO: a crimson rose in filigree ribbons
  FX.TANGO = {
    zoom: 2.5,
    tint: '#ffd0d8',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 4 === 0 || s.stallT > 0) particle(m, { x: b.x, y: b.y + U.rand(-2, 2), z: b.z + U.rand(-2, 2), vx: -s.dir * U.rand(0.3, 0.9) + U.rand(-0.3, 0.3),
        vy: U.rand(-0.3, 0.3), vz: U.rand(-0.4, 0.2), life: 16, float: true, fade: true, size: 1.5, color: U.chance(0.6) ? '#e02848' : '#ff90a8' });   // petals
    },
    behind: function (ctx, m, b, sx, sy) {
      var s = b.special; if (s.t < 5) return;
      var cols = ['#e8b830', '#74acdf', '#ffffff'];
      for (var r = 0; r < 3; r++) {                        // filigree ribbons curling back like whip-tails
        var x0 = sx, y0 = sy;
        for (var i = 1; i <= 8; i++) {
          var x1 = sx - s.dir * i * 2.2, y1 = sy + (r - 1) * 2.5 + Math.sin(m.tick * 0.5 + i * 0.8 + r * 2) * (1 + i * 0.35);
          ctx.globalAlpha = 1 - i / 10; line(ctx, x0, y0, x1, y1, cols[r], 0.5); x0 = x1; y0 = y1;
        }
        px(ctx, x0 - 0.5, y0 - 0.5, 1, 1, cols[r]);        // the curl at the end
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#e02848', '#ffd0d8'); return; }
      var step = s.stallT > 0 ? ((m.tick >> 1) % 2 ? 1 : -1) : ((m.tick >> 2) % 2 ? 0.5 : 0);   // a two-frame step-over flicker
      sx += step;
      disc(ctx, sx, sy, 5, '#8a0820');                     // the rose
      disc(ctx, sx, sy, 4, '#c81838');
      var spin = m.tick * 0.3;
      for (var i = 0; i < 5; i++) {                        // petals spiralling in
        var a = spin + i * 1.256;
        disc(ctx, sx + Math.cos(a) * 2.4, sy + Math.sin(a) * 2.4, 1.6, i % 2 ? '#e83050' : '#d02040');
      }
      disc(ctx, sx, sy, 1.4, '#ff6080'); px(ctx, sx - 0.25, sy - 0.25, 0.5, 0.5, '#ffd0d8');
      line(ctx, sx - s.dir * 4, sy + 3, sx - s.dir * 7, sy + 5, '#308040', 0.5);   // a stem leaf
      disc(ctx, sx - s.dir * 6, sy + 4, 1, '#40a050');
    }
  };

  // ===================================================== Brazil's signature shots
  // ------------------------------------------------------------ GINGA JAGUAR: a galloping jaguar with rosettes
  FX.JAGUAR = {
    zoom: 2.5,
    tint: '#ffe0a0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 5, y: b.y + U.rand(-1.5, 1.5), z: 0.3, vx: 0, vy: 0, vz: 0, life: 14, fade: true, size: 1, color: '#c08020' });   // paw prints
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail, n = tr.length; if (b.special.t < 5 || n < 4) return;
      for (var i = Math.max(1, n - 7); i < n; i++) {         // amber speed streaks off the flanks
        var p0 = tp(tr[i - 1], camX, ox, oy), p1 = tp(tr[i], camX, ox, oy);
        ctx.globalAlpha = 0.1 + 0.4 * (i - n + 7) / 7;
        line(ctx, p0[0], p0[1] - 2, p1[0], p1[1] - 2, '#ffb040', 0.6); line(ctx, p0[0], p0[1] + 2.5, p1[0], p1[1] + 2.5, '#30e070', 0.5);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#e8a030', '#30e070'); return; }
      catDraw(ctx, sx, sy, s.dir, m.tick * 1.2, CATS.JAGUAR, 0.76);
    }
  };

  // ------------------------------------------------------------ SAMBA TAMBORIM: a spinning carnival drum with feather plumes
  FX.TAMBORIM = {
    zoom: 2.5,
    tint: '#e0ffe8',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 4, y: b.y, z: b.z + U.rand(-1, 3), vx: -s.dir * 0.4, vy: U.rand(-0.3, 0.3), vz: U.rand(-0.3, 0.3),
        life: 12, float: true, fade: true, size: 1, color: ['#30d070', '#ffe040', '#3060ff'][s.t % 3] });
    },
    behind: function (ctx, m, b, sx, sy) {
      var s = b.special; if (s.t < 5) return;
      var cols = ['#30d070', '#ffe040', '#3060ff'];
      for (var r = 0; r < 3; r++) {                        // feather plumes streaming behind
        for (var i = 1; i <= 7; i++) {
          var x = sx - s.dir * (3 + i * 1.8), y = sy - 3 + r * 2.4 + Math.sin(m.tick * 0.6 + i * 0.7 + r) * (0.4 + i * 0.25);
          ctx.globalAlpha = 1 - i / 9; px(ctx, x, y, 1.5, 1, cols[r]);
        }
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#30d070', '#ffe040'); return; }
      var sq = 0.35 + 0.65 * Math.abs(Math.cos(m.tick * 0.45));   // spinning: the drum turns edge-on and back
      ell(ctx, sx, sy, 5.4 * sq + 0.6, 5.4, '#a0a0a8');      // metal rim
      ell(ctx, sx, sy, 4.4 * sq + 0.3, 4.4, '#f4f0e8');      // drumhead
      for (var i = 0; i < 6; i++) {                        // jingles round the rim
        var a = i / 6 * Math.PI * 2 + m.tick * 0.2;
        px(ctx, sx + Math.cos(a) * (5.4 * sq + 0.6) - 0.5, sy + Math.sin(a) * 5.4 - 0.5, 1, 1, '#ffd040');
      }
      if (sq > 0.6) { px(ctx, sx - 1.5, sy - 0.5, 3, 1, '#30a050'); px(ctx, sx - 0.5, sy - 1.5, 1, 3, '#30a050'); }   // painted star
    }
  };

  // ------------------------------------------------------------ ARARA FLARE: a scarlet macaw in flight
  FX.ARARA = {
    tint: '#ffd0d0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 4, y: b.y + U.rand(-2, 2), z: b.z + U.rand(-1, 3), vx: -s.dir * 0.2, vy: 0, vz: -0.1,
        life: 22, float: true, fade: true, size: 1, color: ['#ff3030', '#ff9020', '#ffe040', '#40d040', '#3060ff', '#a040ff'][(s.t >> 1) % 6] });   // rainbow feathers
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#ff3030', '#3060ff'); return; }
      birdDraw(ctx, sx, sy, s.dir, m.tick * 0.55, BIRDS.MACAW, 0.95);
    }
  };

  // ------------------------------------------------------------ POROROCA WAVE: a tidal bore crest with foam
  FX.WAVE = {
    tint: '#c0fff0',
    hidden: always,
    update: function (m, b, s) {
      for (var i = 0; i < 2; i++) particle(m, { x: b.x - s.dir * U.rand(2, 8), y: b.y + U.rand(-7, 7), z: 0.5, vx: -s.dir * U.rand(0.2, 0.8), vy: U.rand(-0.6, 0.6),
        vz: U.rand(0.4, 1.2), life: 12, size: 1, color: U.chance(0.5) ? '#ffffff' : '#60d0e0' });   // wake droplets
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special; if (s.t < 5) return;
      var gy = PT + b.y + oy;
      ctx.globalAlpha = 0.35; ell(ctx, sx - s.dir * 8, gy, 15, 5, '#2a8aa0'); ctx.globalAlpha = 1;   // wet wake on the grass
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#30c0b0', '#ffffff'); return; }
      var f = frame(ctx, sx, sy + 3, s.dir, 1.5), ch = Math.sin(m.tick * 0.7) * 0.8, i;   // a wide wall of water
      f.e(-3, 2, 8, 3.2, '#126a62');                       // body of water
      f.e(0, 0, 6, 4.4, '#1a8a7a');
      f.e(2.5, -2.5, 3.6, 3, '#24a090');                   // the rising lip
      f.e(4.6, -4 + ch * 0.3, 2.4, 1.6, '#ffffff');        // foam curling over the front
      for (i = 0; i < 6; i++) f.r(-6 + i * 2, -1.5 + Math.sin(m.tick * 0.8 + i) * 0.8, 1.2, 0.8, '#e8fffa');   // foam along the crest
      var a = m.tick * 0.5;                                // the vortex inside the lip
      for (i = 0; i < 6; i++) f.r(1.5 + Math.cos(a + i) * (0.4 + i * 0.25), -0.5 + Math.sin(a + i) * (0.4 + i * 0.25), 0.5, 0.5, '#b0f0e8');
      f.r(-4, 1, 2, 0.6, '#4a3020'); f.r(1, 2.5, 1.5, 0.5, '#4a3020');   // driftwood flecks
    }
  };

  // ===================================================== England's signature shots
  // ------------------------------------------------------------ LIONHEART VOLLEY: a charging maned lion
  FX.LION = {
    zoom: 2.5,
    tint: '#fff0c0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x, y: b.y, z: b.z, ring: true, r: 3, dr: 1.4, flat: 1, life: 8, fade: true, color: '#ffd060' });   // roar pulses
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special, tr = b.trail; if (s.t < 5 || tr.length < 4) return;
      var p = tp(tr[tr.length - 4], camX, ox, oy);         // St George's cross glint trailing the flank
      ctx.globalAlpha = 0.6 + 0.3 * Math.sin(m.tick * 0.8);
      px(ctx, p[0] - 2.5, p[1] - 2.5, 5, 5, '#ffffff'); px(ctx, p[0] - 2.5, p[1] - 0.5, 5, 1, '#e02030'); px(ctx, p[0] - 0.5, p[1] - 2.5, 1, 5, '#e02030');
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#e02030', '#ffffff'); return; }
      catDraw(ctx, sx, sy, s.dir, m.tick * 1.1, CATS.LION, 0.8);
    }
  };

  // ------------------------------------------------------------ BIG BEN CHIME: a bronze bell with a racing clock face
  FX.BIGBEN = {
    zoom: 2.5,
    tint: '#ffe0b0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 4 === 0) particle(m, { x: b.x, y: b.y + U.rand(-2, 2), z: b.z - 4, vx: U.rand(-0.4, 0.4), vy: 0, vz: -0.3, life: 12, float: true, fade: true, size: 1, color: '#b0a890' });   // stone dust
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#e0a040', '#fff0c0'); return; }
      var sw = Math.sin(m.tick * 0.25) * 0.8;               // the bell swings slightly
      ell(ctx, sx + sw, sy - 3, 3.6, 2.8, '#b87a2a');        // crown
      px(ctx, sx - 5 + sw, sy - 3, 10, 5, '#c88a3a');         // waist
      ell(ctx, sx + sw, sy + 2.5, 6.2, 2.2, '#a86a20');      // flared lip
      px(ctx, sx - 5 + sw, sy - 2.5, 1, 4, '#e8b060');        // highlight
      px(ctx, sx - 1 + sw, sy - 7, 2, 1.5, '#8a5a18');        // hanger
      var cx = sx + sw, cy = sy - 0.5;
      disc(ctx, cx, cy, 3, '#f4ecd0');                       // clock face
      for (var i = 0; i < 12; i++) { var a = i / 12 * Math.PI * 2; px(ctx, cx + Math.sin(a) * 2.5 - 0.25, cy - Math.cos(a) * 2.5 - 0.25, 0.5, 0.5, '#403020'); }   // numerals
      var k = Math.min(1, s.t / (s.travel * 0.6)), ah = s.struck ? 0 : (1 - k) * Math.PI * 6;   // hands race toward twelve
      line(ctx, cx, cy, cx + Math.sin(ah) * 2.2, cy - Math.cos(ah) * 2.2, '#201810', 0.5);
      line(ctx, cx, cy, cx + Math.sin(ah / 12) * 1.4, cy - Math.cos(ah / 12) * 1.4, '#201810', 0.5);
    }
  };

  // ------------------------------------------------------------ EXCALIBUR STRIKE: a silver broadsword down the lane
  FX.SWORD = {
    zoom: 2.5,
    tint: '#e0f4ff',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 6, y: b.y, z: b.z + U.rand(-1, 1), vx: U.rand(-1, 1), vy: U.rand(-0.5, 0.5), vz: U.rand(-0.5, 0.8),
        life: 8, float: true, star: true, color: U.chance(0.5) ? '#ffffff' : '#a0e0ff' });   // metal sparks
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) { var p = tp(tr[i], camX, ox, oy); ctx.globalAlpha = (i + 1) / tr.length * 0.35; px(ctx, p[0] - 3, p[1] - 0.25, 6, 0.5, '#c0f0ff'); }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#a0e0ff', '#ffffff'); return; }
      var f = frame(ctx, sx, sy, s.dir);
      ctx.globalAlpha = 0.35; f.e(-7, 0, 3.5, 2.2, '#40e080'); ctx.globalAlpha = 1;   // emerald-and-gold hilt aura
      f.r(-3, -1, 12, 2, '#d8e4ee');                       // blade
      f.r(-3, -1, 12, 0.5, '#ffffff'); f.r(-3, 0.5, 12, 0.5, '#80c8f0');   // edge shine, ice-blue edge
      f.r(9, -0.5, 1.5, 1, '#e8f4fc');                     // point
      f.r(-1, -0.25, 9, 0.5, '#a0b0c0');                   // fuller
      f.r(-4, -3.5, 1, 7, '#e0b030');                      // crossguard
      f.r(-8, -0.6, 4, 1.2, '#3a7a40');                    // grip
      f.d(-8.6, 0, 1.1, '#f0c040');                        // pommel
      if (m.tick % 6 < 2) f.r(4, -1.5, 1, 1, '#ffffff');   // a glint running down the blade
    }
  };

  // ------------------------------------------------------------ THAMES FOGGER: fog lit by one amber gas-lamp eye
  FX.FOG = {
    zoom: 2.5,
    tint: '#e0e8f0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 3, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-2, 3), vx: -s.dir * U.rand(0.2, 0.6), vy: U.rand(-0.2, 0.2), vz: U.rand(-0.1, 0.2),
        life: 16, float: true, fade: true, size: 2, color: U.chance(0.5) ? '#8a96a8' : '#b8c8dc' });   // wisps
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#b0c0d8', '#ffd080'); return; }
      var a0 = s.fogged ? 0.3 : 1, t = m.tick;
      var puffs = [[-3, -1, 4, '#6a7688'], [3, 1, 3.6, '#7a8698'], [0, -3, 3.4, '#9aa8bc'], [-1, 2, 3.8, '#8a98ac'], [2, -1.5, 3, '#b8c8dc']];
      for (var i = 0; i < puffs.length; i++) {
        var q = puffs[i];
        ctx.globalAlpha = a0 * 0.85; disc(ctx, sx + q[0] + Math.sin(t * 0.2 + i) * 0.8, sy + q[1] + Math.cos(t * 0.17 + i) * 0.6, q[2], q[3]);
      }
      var fl = 0.7 + 0.3 * Math.sin(t * 1.3) * Math.sin(t * 0.7);   // the flickering lamp eye
      ctx.globalAlpha = a0 * 0.4 * fl; disc(ctx, sx, sy, 3, '#ffb040');
      ctx.globalAlpha = a0 * fl; disc(ctx, sx, sy, 1.3, '#ffd080'); px(ctx, sx - 0.25, sy - 0.25, 0.5, 0.5, '#ffffff');
      ctx.globalAlpha = 1;
    }
  };

  // ===================================================== Italy's signature shots
  // ------------------------------------------------------------ GLADIATORE SCUDO: a crimson Roman shield, eagle boss
  FX.SHIELD = {
    zoom: 2.5,
    tint: '#ffd0d0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x + s.dir * 4, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-4, 5), vx: -s.dir * U.rand(0.5, 1.2), vy: U.rand(-0.3, 0.3), vz: U.rand(-0.3, 0.3),
        life: 7, float: true, star: true, color: '#ffffff' });   // sparks off the leading edge
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#e03030', '#e0b040'); return; }
      var x0 = sx - 4, y0 = sy - 7;
      px(ctx, x0 - 1, y0, 10, 14, '#b88a3a');             // bronze trim
      px(ctx, x0 - 1, y0 + 1, 1, 12, '#8a6020'); px(ctx, x0 + 8, y0 + 1, 1, 12, '#8a6020');   // curved sides in shadow
      px(ctx, x0, y0 + 1, 8, 12, '#a01020');               // crimson face
      px(ctx, x0 + 1, y0 + 1, 2, 12, '#c02030');           // lacquer sheen
      px(ctx, x0, y0 + 6.5, 8, 1, '#c09040'); px(ctx, x0 + 3.5, y0 + 1, 1, 12, '#c09040');   // bronze bands
      var gl = 0.6 + 0.4 * Math.sin(m.tick * 0.6);
      ctx.globalAlpha = 0.4 * gl; disc(ctx, sx, sy, 3.2, '#ffe060'); ctx.globalAlpha = 1;
      disc(ctx, sx, sy, 1.8, '#f0c030');                   // the eagle boss
      line(ctx, sx - 3, sy - 1.5, sx - 0.5, sy, '#ffe080', 0.5); line(ctx, sx + 3, sy - 1.5, sx + 0.5, sy, '#ffe080', 0.5);   // wings
      px(ctx, sx - 0.5, sy - 2, 1, 1, '#ffe080');
    }
  };

  // ------------------------------------------------------------ VESUVIO BLAST: a molten boulder with an ash plume
  FX.VESUVIO = {
    zoom: 2.5,
    tint: '#ffb080',
    hidden: always,
    update: function (m, b, s) {
      particle(m, { x: b.x - s.dir * 3, y: b.y + U.rand(-2, 2), z: b.z + U.rand(0, 3), vx: -s.dir * U.rand(0.2, 0.6), vy: U.rand(-0.2, 0.2), vz: U.rand(0.1, 0.5),
        life: 20, float: true, fade: true, size: 2.5, color: s.t % 2 ? '#3a3434' : '#4a4444' });   // ash
      if (s.t % 2 === 0) particle(m, { x: b.x, y: b.y, z: b.z, vx: U.rand(-1, 1), vy: U.rand(-0.5, 0.5), vz: U.rand(-1, 0.5), life: 14, size: 1, color: U.chance(0.5) ? '#ffb020' : '#ff5010' });   // embers
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#ff7020', '#ffd040'); return; }
      var r = m.tick * 0.15, glow = 0.7 + 0.3 * Math.sin(m.tick * 0.9);
      disc(ctx, sx, sy, 5, '#1a1414');                     // charred crust, jagged
      disc(ctx, sx + Math.cos(r) * 2.5, sy + Math.sin(r) * 2.5, 3, '#241c1a');
      disc(ctx, sx - Math.cos(r) * 2.2, sy - Math.sin(r) * 2.4, 2.6, '#2a2220');
      ctx.globalAlpha = glow;                              // magma fissures
      line(ctx, sx - 3, sy - 1, sx, sy + 0.5, '#ff7010', 0.5); line(ctx, sx, sy + 0.5, sx + 2.5, sy - 2.5, '#ffb020', 0.5);
      line(ctx, sx, sy + 0.5, sx + 1, sy + 3.5, '#ff7010', 0.5); line(ctx, sx - 2, sy + 2.5, sx - 3.5, sy + 1.5, '#ffd040', 0.5);
      ctx.globalAlpha = 0.3 * glow; disc(ctx, sx, sy, 6.5, '#ff6010'); ctx.globalAlpha = 1;
    }
  };

  // ------------------------------------------------------------ VESPA DRIFT: a mint-green retro scooter
  FX.VESPA = {
    tint: '#d0fff0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 6, y: b.y, z: b.z + 1, vx: -s.dir * 0.4, vy: Math.sin(s.t * 0.7) * 0.5, vz: Math.cos(s.t * 0.7) * 0.4,
        life: 14, float: true, fade: true, size: 1.5, color: '#c0c0c0' });   // exhaust spiral
      if (s.boosted && s.t - s.boostT < 10) particle(m, { x: b.x - s.dir * 3, y: b.y + 2, z: 0.5, vx: U.rand(-1, 1), vy: U.rand(-0.5, 0.5), vz: U.rand(0.3, 1), life: 8, star: true, color: '#ffe060' });   // tyre screech
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#80e0c0', '#ffd060'); return; }
      var tilt = s.boosted && s.t - s.boostT < 14 ? 2.5 : 0;   // leans hard into the turn
      var f = frame(ctx, sx, sy, s.dir, 1.2);
      f.d(-5, 3, 2, '#181818'); f.d(-5, 3, 1.1, '#f0f0f0'); f.d(-5, 3, 0.5, '#404040');   // whitewall wheels
      f.d(5, 3, 2, '#181818'); f.d(5, 3, 1.1, '#f0f0f0'); f.d(5, 3, 0.5, '#404040');
      f.e(-3, 0.5 - tilt * 0.2, 4.5, 2.4, '#98e0c0');      // rounded body
      f.r(-6, -1.6 - tilt * 0.3, 5, 1.2, '#5a3a2a');       // seat
      f.l(3.5, 2, 5, -5 - tilt, '#98e0c0', 1.2);           // front shield / steering column
      f.r(3.5, -6 - tilt, 3, 0.8, '#c0c8d0');              // handlebar
      f.r(4.2, -7.5 - tilt, 0.6, 1.5, '#e0e8f0'); f.d(4.5, -7.8 - tilt, 0.6, '#e0e8f0');   // chrome mirror
      ctx.globalAlpha = 0.5; f.d(6.6, -3.8 - tilt, 1.6, '#ffd060'); ctx.globalAlpha = 1;
      f.r(6.2, -4.3 - tilt, 0.9, 0.9, '#fff0a0');          // amber headlight
    }
  };

  // ------------------------------------------------------------ GONDOLA SLICE: a black gondola on a canal ribbon
  FX.GONDOLA = {
    tint: '#d0ffff',
    hidden: always,
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) {               // a shimmering ribbon of canal water
        var p = tp(tr[i], camX, ox, oy), k = (i + 1) / tr.length;
        ctx.globalAlpha = 0.55 * k; px(ctx, p[0] - 3, p[1] + 2, 6, 1.5, (i + (m.tick >> 2)) % 2 ? '#30c8c8' : '#80f0f0');
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#40d0d0', '#202020'); return; }
      var f = frame(ctx, sx, sy, s.dir, 1.2), bob = Math.sin(m.tick * 0.4) * 0.4;
      f.e(0, 1 + bob, 9, 1.6, '#101014');                  // long lacquered hull
      f.l(-8, 1 + bob, -10, -2 + bob, '#101014', 1);       // raised stern
      f.l(8, 0.5 + bob, 10, -3 + bob, '#101014', 1);       // raised bow
      f.r(9.2, -5 + bob, 1.4, 2.6, '#d8dce4');             // silver ferro prow
      for (var i = 0; i < 3; i++) f.r(8.4, -4.6 + i * 0.8 + bob, 0.8, 0.4, '#d8dce4');   // its teeth
      f.r(-2, -0.8 + bob, 4, 1.2, '#c01828');              // crimson cushion
      f.l(-6, -5 + bob, -3, 4 + bob, '#8a5a30', 0.5);      // the oar, tilted behind
      f.r(-3.4, 3.4 + bob, 1, 1.2, '#8a5a30');
    }
  };

  // ------------------------------------------------------------ EL TORO CHARGE: a charging black bull
  // A Spanish fighting bull (toro bravo) charging: black coat with a blue-grey sheen, the huge morrillo (neck hump), a
  // deep chest and dewlap, lighter hindquarters, the head lowered with forward-curving pale horns tipped black, a tufted
  // tail lifted in the charge, short powerful legs with cloven hooves, and the ranch's red-and-gold divisa ribbon.
  function bullDraw(ctx, x, y, d, ph) {
    ctx.save(); ctx.translate(x, y - 1.2); ctx.scale(d * 1.05, 1.05); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var BK = '#16141a', BKD = '#060508', FAR = '#0c0b0e', g = Math.sin(ph);
    ctx.translate(0, -Math.abs(Math.sin(ph)) * 0.5);
    var ff = gaitA(ph + 0.9, true, 0.65, 1.3), fh = gaitA(ph + 3.9, false, 0.55, 1.1);
    qleg(ctx, 3.8, 0.6, ff[0], ff[1], 3.8, 3.2, 2.4, FAR, '#000', 'cloven', '#26262a', 0.4);           // far fore
    qleg(ctx, -7.8, 0, fh[0], fh[1], 3.9, 3.3, 2.7, FAR, '#000', 'cloven', '#26262a', 0.4);          // far hind
    // near legs (drawn under the body, so the thighs and shoulders melt into it)
    var nf = gaitA(ph, true, 0.65, 1.3), nh = gaitA(ph + 3, false, 0.55, 1.1);
    qleg(ctx, -6.6, 0.2, nh[0], nh[1], 4, 3.4, 3, '#24222a', BKD, 'cloven', '#3a3a40', 0.4);    // near hind
    qleg(ctx, 5, 0.8, nf[0], nf[1], 3.9, 3.3, 2.7, '#24222a', BKD, 'cloven', '#3a3a40', 0.4);       // near fore
    // tail: a thin whip lifted in the charge, with a dark tuft
    var tw = Math.sin(ph * 0.8) * 0.8;
    ctx.strokeStyle = BKD; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(-10.6, -2.4); ctx.bezierCurveTo(-13, -3.6, -14.2, -1.6 + tw, -15, 1.2 + tw); ctx.stroke();
    ellPath(ctx, -15.1, 1.8 + tw, 0.7, 1.2, 0.3); ctx.fillStyle = '#060506'; ctx.fill();
    // the body silhouette: rump, straight back, the morrillo, the lowered neck, broad head, muzzle, jaw, dewlap, brisket, belly
    var P = new Path2D(); P.moveTo(-10.6, -2.8);
    P.quadraticCurveTo(-7, -3.8, -3.2, -3.6);
    P.bezierCurveTo(-0.8, -3.8, 0.6, -7.6, 3, -7.8);           // up over the hump
    P.bezierCurveTo(5.4, -7.8, 6.8, -5.6, 8, -4.4);            // down the neck to the poll
    P.quadraticCurveTo(9, -4.2, 9.8, -3.2);                    // forehead (curly poll)
    P.quadraticCurveTo(11.2, -1.4, 11.9, 0.9);                 // the long straight face
    P.quadraticCurveTo(12.3, 2.1, 11.3, 2.5);                  // broad muzzle
    P.quadraticCurveTo(10.3, 2.7, 9.5, 2);                     // chin
    P.quadraticCurveTo(8.6, 1.2, 8, 1.6);                      // jaw
    P.bezierCurveTo(7.2, 3.4, 5.8, 4.2, 4.6, 4);               // dewlap
    P.quadraticCurveTo(3, 4.2, 1.8, 3.2);                      // brisket
    P.quadraticCurveTo(-2, 2.4, -5.6, 2);                    // belly, tucked toward the flank
    P.quadraticCurveTo(-8.6, 2.4, -10, 1.2);
    P.quadraticCurveTo(-11.6, -0.8, -10.6, -2.8); P.closePath();
    coat(ctx, P, '#2a2832', '#141218', '#050406', -12, -8.2, 25, 12.8, 'rgba(120,128,150,0.12)', 61);
    ctx.save(); ctx.clip(P);
    sheen(ctx, [[3, -5.6, 4.2], [-7.8, -1.6, 3.6], [5.8, -1.2, 3], [10.2, -1.4, 1.8]], 'rgba(150,165,205,A)', 0.42);
    belly(ctx, -12, 9, 0.6, 4.6, 0.5);
    var rim = ctx.createLinearGradient(0, -8, 0, -1.5);                   // rim light along the back, hump and poll
    rim.addColorStop(0, 'rgba(190,200,230,0.55)'); rim.addColorStop(1, 'rgba(190,200,230,0)');
    ctx.strokeStyle = rim; ctx.lineWidth = 0.9; ctx.stroke(P);
    strokeLine(ctx, [[2.6, -3.4], [3.8, -0.6], [5.4, 2]], 'rgba(120,130,160,0.35)', 0.22);    // shoulder blade
    strokeLine(ctx, [[-6.4, -3.2], [-5.4, -0.6], [-7.6, 1.8]], 'rgba(120,130,160,0.3)', 0.22); // haunch
    strokeLine(ctx, [[5.8, -5.6], [6.7, -3.6], [7.1, -1.8]], 'rgba(0,0,0,0.3)', 0.2);         // neck fold under the hump
    for (var w = 0; w < 4; w++) strokeLine(ctx, [[4.4 + w * 0.6, 1.8 + w * 0.4], [5.4 + w * 0.6, 2.8 + w * 0.3], [6.6 + w * 0.4, 2.6]], 'rgba(0,0,0,0.35)', 0.16);   // dewlap wrinkles
    ctx.restore();
    // curly forelock on the poll
    ctx.fillStyle = '#2a262c';
    [[8.7, -4], [9.3, -3.6], [9.1, -4.5]].forEach(function (q) { ellPath(ctx, q[0], q[1], 0.45, 0.35); ctx.fill(); });
    // ear, sticking out sideways below the horn
    ctx.beginPath(); ctx.moveTo(8.4, -3); ctx.quadraticCurveTo(6.8, -3.4, 6.3, -2.2); ctx.quadraticCurveTo(7.4, -2, 8.4, -2.2); ctx.closePath();
    ctx.fillStyle = '#26242a'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(8.1, -2.7); ctx.quadraticCurveTo(7.2, -2.9, 6.8, -2.4); ctx.quadraticCurveTo(7.4, -2.3, 8.1, -2.4); ctx.closePath();
    ctx.fillStyle = '#4a3a3a'; ctx.fill();
    // horns: far one a little behind, both sweeping out and forward, pale with dark tips
    function horn(ox, oy, k, shade) {
      ctx.beginPath(); ctx.moveTo(ox - 0.5, oy + 0.3);
      ctx.bezierCurveTo(ox - 0.6, oy - 1.6 * k, ox + 1.4 * k, oy - 3.4 * k, ox + 3.6 * k, oy - 2.8 * k);
      ctx.bezierCurveTo(ox + 1.8 * k, oy - 2.6 * k, ox + 0.6, oy - 1.4 * k, ox + 0.6, oy + 0.2); ctx.closePath();
      var hg = ctx.createLinearGradient(ox, oy, ox + 3.6 * k, oy - 2.8 * k);
      hg.addColorStop(0, shade ? '#a89a80' : '#e6dcc4'); hg.addColorStop(0.65, shade ? '#8a7c64' : '#f4ecd8'); hg.addColorStop(0.85, '#3a3028'); hg.addColorStop(1, '#141010');
      ctx.fillStyle = hg; ctx.fill();
    }
    horn(8.1, -4.7, 0.9, true);
    horn(8.6, -4, 1, false);
    // eye with a touch of white (the charging stare), nostril, mouth, steam
    ellPath(ctx, 9.6, -1.5, 0.42, 0.34, -0.3); ctx.fillStyle = '#e8e0d8'; ctx.fill();
    ellPath(ctx, 9.72, -1.5, 0.28, 0.3); ctx.fillStyle = '#120808'; ctx.fill();
    ellPath(ctx, 9.62, -1.62, 0.09, 0.09); ctx.fillStyle = '#ffffff'; ctx.fill();
    ellPath(ctx, 11.6, 1.2, 0.36, 0.26, -0.6); ctx.fillStyle = '#050405'; ctx.fill();
    strokeLine(ctx, [[11.9, 2.2], [11, 2.3], [10.2, 2.1]], '#050405', 0.18);
    ellPath(ctx, 11.2, 1.5, 1.05, 0.95, -0.4); ctx.fillStyle = '#2c2628'; ctx.fill();                    // the bare muzzle
    ellPath(ctx, 11.6, 1.2, 0.36, 0.26, -0.6); ctx.fillStyle = '#050405'; ctx.fill();
    ctx.fillStyle = 'rgba(220,225,240,0.45)'; ellPath(ctx, 11.0, 1.05, 0.32, 0.14, -0.4); ctx.fill();   // wet highlight
    // divisa: the ranch ribbon pinned on the hump, fluttering
    var rf = Math.sin(ph * 1.6);
    ctx.fillStyle = '#c81428';
    ctx.beginPath(); ctx.moveTo(2.4, -7.6); ctx.quadraticCurveTo(0.8, -8.6 + rf * 0.4, -0.8, -8 + rf * 0.6); ctx.lineTo(-0.6, -7.4 + rf * 0.6); ctx.quadraticCurveTo(0.9, -7.8 + rf * 0.3, 2.4, -7.2); ctx.fill();
    ctx.fillStyle = '#f0c020';
    ctx.beginPath(); ctx.moveTo(2.6, -7.5); ctx.quadraticCurveTo(1.2, -9 + rf * 0.3, -0.2, -9 + rf * 0.6); ctx.lineTo(0, -8.4 + rf * 0.6); ctx.quadraticCurveTo(1.3, -8.4 + rf * 0.3, 2.6, -7.2); ctx.fill();
    ctx.restore();
  }
  FX.TORO = {
    tint: '#ffc0b0', zoom: 2.3,
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 6, y: b.y + U.rand(-2, 2), z: 0.5, vx: -s.dir * U.rand(0.3, 1), vy: U.rand(-0.4, 0.4), vz: U.rand(0.6, 1.6),
        life: 14, size: 1.5, color: U.chance(0.5) ? '#6a4628' : '#8a6038' });   // turf clods off the hooves
      particle(m, { x: b.x - s.dir * 8, y: b.y + U.rand(-2, 2), z: U.rand(0, 3), vx: -s.dir * U.rand(0.2, 0.6), vy: U.rand(-0.2, 0.2), vz: U.rand(0, 0.3),
        life: 12, float: true, fade: true, size: 2, color: '#a02018' });   // the crimson dust trail
      if (s.t % 6 === 0) particle(m, { x: b.x + s.dir * 12, y: b.y, z: b.z + 4, vx: s.dir * 0.4, vy: U.rand(-0.3, 0.3), vz: 0.3,
        life: 10, float: true, fade: true, size: 1.5, color: '#f0f0f0' });   // steam from the nostrils
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#d02018', '#202020'); return; }
      bullDraw(ctx, sx, sy, s.dir, m.tick * 1.1);
    }
  };

  // ------------------------------------------------------------ MATADOR CAPE: a rippling crimson muleta
  FX.CAPE = {
    tint: '#ffd0d0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 7, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-3, 3), vx: -s.dir * 0.5, vy: U.rand(-0.4, 0.4), vz: U.rand(-0.2, 0.3),
        life: 12, float: true, fade: true, size: 1.5, color: s.t % 2 ? '#e01830' : '#a01020' });   // scarlet swirls
      if (s.whipped && s.t - s.whipT < 6) particle(m, { x: b.x, y: b.y, z: b.z, vx: U.rand(-1, 1), vy: U.rand(-1, 1), vz: U.rand(0, 1), life: 8, star: true, float: true, color: '#ffd060' });
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#e01830', '#f0c040'); return; }
      var f = frame(ctx, sx, sy, s.dir, 1.45), fast = s.whipped ? 1.6 : 1;
      ctx.globalAlpha = 0.35; f.d(1, 0, 1.6, '#ffffff'); ctx.globalAlpha = 1;   // the ball, half-hidden in the folds
      for (var i = 0; i < 9; i++) {                        // the cloth: a wave travelling back from the stick
        var lx = 6 - i * 1.6, off = Math.sin(m.tick * 0.5 * fast + i * 0.8) * (0.4 + i * 0.22), h = 8 - i * 0.25;
        f.r(lx - 1.6, -h / 2 + off, 1.6, h, i % 2 ? '#b01020' : '#e01830');
        f.r(lx - 1.6, -h / 2 + off - 0.6, 1.6, 0.6, '#f0c040');   // gold embroidery
        f.r(lx - 1.6, h / 2 + off, 1.6, 0.6, '#f0c040');
        if (i % 2 === 0) f.r(lx - 1.1, h / 2 + off + 0.6, 0.5, 1.2, '#e0b030');   // silk tassels
      }
      f.l(6.4, -5, 6.4, 5, '#8a5a30', 0.8);                // the muleta stick
    }
  };

  // ------------------------------------------------------------ FLAMENCO HEEL: spinning castanets and ribbons
  FX.FLAMENCO = {
    zoom: 2.5,
    tint: '#ffd8c0',
    hidden: always,
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) {               // ruffled crimson skirt ribbons
        var p = tp(tr[i], camX, ox, oy), k = (i + 1) / tr.length, w = Math.sin(i * 1.3 + m.tick * 0.5) * 2;
        ctx.globalAlpha = 0.6 * k; px(ctx, p[0] - 1, p[1] - 3 + w, 2, 1, '#d01828'); px(ctx, p[0] - 1, p[1] + 2 - w, 2, 1, '#f04050');
      }
      ctx.globalAlpha = 1;
    },
    update: function (m, b, s) {
      if (s.stallT > 0 && s.stallT % 4 === 0) particle(m, { x: b.x, y: b.y, z: b.z, ring: true, r: 3, dr: 1.6, life: 10, fade: true, color: '#ffffff' });   // the clack
      if (s.t % 2 === 0) particle(m, { x: b.x + U.rand(-4, 4), y: b.y + U.rand(-3, 3), z: b.z + U.rand(-4, 4), vx: 0, vy: 0, vz: 0.2, life: 6, star: true, float: true, color: '#ffd040' });
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#e04020', '#6a2a14'); return; }
      var a = m.tick * (s.stallT > 0 ? 1.4 : 0.6), cx = Math.cos(a) * 4, cy = Math.sin(a) * 2.2;
      line(ctx, sx - cx, sy - cy, sx + cx, sy + cy, '#e02030', 0.6);   // the cord
      [1, -1].forEach(function (k) {                        // a pair of lacquered mahogany shells
        var x = sx + cx * k, y = sy + cy * k;
        disc(ctx, x, y, 3.4, '#4a1a0c'); disc(ctx, x, y, 2.8, '#7a3218'); disc(ctx, x - 0.8, y - 0.9, 1.1, '#c0683a'); px(ctx, x - 0.3, y + 1.4, 0.6, 0.6, '#ffd060');
      });
    }
  };

  // ------------------------------------------------------------ SAGRADA SPIRE: a stained-glass spire on a sunbeam
  FX.SPIRE = {
    zoom: 2.5,
    tint: '#fff0c0',
    hidden: always,
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail; if (!tr.length) return;
      var p = tp(tr[0], camX, ox, oy);
      ctx.globalAlpha = 0.35; line(ctx, p[0], p[1], sx, sy, '#ffe080', 2); ctx.globalAlpha = 0.7; line(ctx, p[0], p[1], sx, sy, '#fff4c0', 0.5);   // the sunbeam
      ctx.globalAlpha = 1;
    },
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x + U.rand(-3, 3), y: b.y + U.rand(-2, 2), z: b.z + U.rand(-3, 3), vx: U.rand(-0.5, 0.5), vy: U.rand(-0.3, 0.3), vz: U.rand(-0.2, 0.4),
        life: 10, float: true, fade: true, size: 1, color: U.pick(['#ff4040', '#ffa020', '#ffe040', '#40e060', '#4080ff', '#c060ff']) });   // prism motes
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#ffc040', '#4080ff'); return; }
      var f = frame(ctx, sx, sy, s.dir, 1.1), ph = m.tick >> 2;
      f.e(-1, 0, 6, 2.6, '#c8b898');                       // carved stone body
      f.l(4, -2, 10, 0, '#e8dcc0', 1); f.l(4, 2, 10, 0, '#e8dcc0', 1); f.r(4, -1.6, 4, 3.2, '#d8ccb0');   // the tapering tip
      var panes = ['#ffa020', '#3070ff', '#e02040'];
      for (var i = 0; i < 3; i++) {
        f.r(-5 + i * 3, -1.4, 2, 2.8, panes[(i + ph) % 3]);   // glowing glass panes, turning as it rotates
        f.r(-5 + i * 3, -1.4, 2, 0.6, '#ffffff');
      }
      f.l(-6.5, 0, 9, 0, '#8a7a60', 0.4);                  // stone ribbing
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(m.tick * 0.9); f.d(10, 0, 1, '#ffffff'); ctx.globalAlpha = 1;   // glint at the tip
    }
  };

  // ------------------------------------------------------------ KATANA FLASH: a drawn blade and a cyan crescent slash
  FX.KATANA = {
    zoom: 2.5,
    tint: '#e0f8ff',
    hidden: always,
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail;
      for (var i = 1; i < tr.length; i++) {               // the razor-thin slash
        var p0 = tp(tr[i - 1], camX, ox, oy), p1 = tp(tr[i], camX, ox, oy), k = i / tr.length;
        ctx.globalAlpha = 0.7 * k; line(ctx, p0[0], p0[1] - 1, p1[0], p1[1] - 1, '#60e0ff', 1); line(ctx, p0[0], p0[1] - 1, p1[0], p1[1] - 1, '#ffffff', 0.4);
      }
      var s = b.special;                                   // the flash line cutting ahead of the tip
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(m.tick * 1.3); line(ctx, sx + s.dir * 12, sy + 3, sx + s.dir * 44, sy - 4, '#ffffff', 0.5);
      ctx.globalAlpha = 1;
    },
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 6, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-2, 4), vx: -s.dir * U.rand(0.2, 0.6), vy: U.rand(-0.3, 0.3), vz: U.rand(-0.3, 0.1),
        life: 18, float: true, fade: true, size: 1.5, color: s.t % 2 ? '#ffb0c8' : '#ffd0e0' });   // cherry-blossom petals
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 3) { morphCore(ctx, sx, sy, s.t + 2, '#ffffff', '#c0f0ff'); return; }   // a bright glint, near-instant
      var f = frame(ctx, sx, sy, s.dir, 1.2);
      f.r(-12, -0.8, 4, 1.6, '#1a1a2a');                  // handle
      for (var i = 0; i < 4; i++) f.r(-11.6 + i, -0.8, 0.5, 1.6, '#e8e0d0');   // its wrap
      f.r(-8, -2, 1, 4, '#c0a040');                       // tsuba
      f.r(-7, -0.8, 13, 1.4, '#d8e0ea');                  // polished steel
      f.r(-7, 0.4, 13, 0.4, '#3858c0');                   // cobalt edge
      for (var j = 0; j < 6; j++) f.r(-6 + j * 2, 0.1 + (j % 2) * 0.2, 1, 0.3, '#8098e0');   // the hamon wave
      f.l(6, -0.8, 9, 0.4, '#f0f8ff', 1);                 // the tip
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(m.tick); f.d(8, -0.2, 0.8, '#ffffff'); ctx.globalAlpha = 1;
    }
  };

  // ------------------------------------------------------------ KOI CASCADE: a Taisho Sanke koi seen from above, swimming
  // A Taisho Sanke koi seen from above, as in a pond: a white body with red (hi) patches and small black (sumi) marks,
  // fine reticulated scales, translucent pectoral fans and a long forked tail; the body ripples as it swims.
  function koiDraw(ctx, x, y, d, ph, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d * (k || 1), k || 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var N = 16, i, sp = [];
    for (i = 0; i <= N; i++) {                                // the spine: head at x 6.4, tail at x -6.4, a travelling wave
      var t = i / N, xx = 6.4 - t * 12.8, amp = 0.15 + t * t * 1.4;
      sp.push([xx, Math.sin(ph - t * 3.2) * amp]);
    }
    function width(t) { return t < 0.16 ? 1.55 + Math.sqrt(t / 0.16) * 0.9 : 2.45 * Math.pow(1 - (t - 0.16) / 0.84, 0.85) + 0.25; }
    function at(t) { var f = t * N, a = Math.min(N - 1, Math.floor(f)), r = f - a; return [sp[a][0] + (sp[a + 1][0] - sp[a][0]) * r, sp[a][1] + (sp[a + 1][1] - sp[a][1]) * r]; }
    // tail fin: long, forked, translucent, trailing the wave
    var tb = at(1), tp1 = at(0.94), tw = Math.sin(ph - 3.6) * 1.2;
    var TF = new Path2D(); TF.moveTo(tb[0] + 0.3, tb[1] - 0.4);
    TF.quadraticCurveTo(tb[0] - 2.4, tb[1] - 2.6 + tw * 0.5, tb[0] - 5.2, tb[1] - 3.2 + tw);
    TF.quadraticCurveTo(tb[0] - 3.4, tb[1] - 0.8 + tw, tb[0] - 2.6, tb[1] + tw * 0.8);
    TF.quadraticCurveTo(tb[0] - 3.4, tb[1] + 0.8 + tw, tb[0] - 5.2, tb[1] + 3.2 + tw);
    TF.quadraticCurveTo(tb[0] - 2.4, tb[1] + 2.6 + tw * 0.5, tb[0] + 0.3, tb[1] + 0.4); TF.closePath();
    var fg = ctx.createLinearGradient(tb[0], 0, tb[0] - 5.2, 0); fg.addColorStop(0, 'rgba(250,240,236,0.85)'); fg.addColorStop(1, 'rgba(250,220,210,0.35)');
    ctx.fillStyle = fg; ctx.fill(TF);
    ctx.strokeStyle = 'rgba(200,150,140,0.5)'; ctx.lineWidth = 0.06;
    for (i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(tb[0], tb[1]); ctx.quadraticCurveTo(tb[0] - 2.6, tb[1] + i * 0.5 + tw * 0.5, tb[0] - 4.6 + Math.abs(i) * 0.1, tb[1] + i * 0.75 + tw); ctx.stroke(); }
    // pectoral fins: broad fans behind the head, rowing
    var pf = at(0.24), row = Math.sin(ph * 1.3) * 0.35;
    [-1, 1].forEach(function (sd) {
      ctx.save(); ctx.translate(pf[0], pf[1] + sd * 2.0); ctx.rotate(sd * (2.3 + row));
      var P = new Path2D(); P.moveTo(0, 0); P.quadraticCurveTo(1.4, -1.4, 3.2, -0.6); P.quadraticCurveTo(3.4, 0.6, 2.6, 1.4); P.quadraticCurveTo(1.2, 1.2, 0, 0.3); P.closePath();
      ctx.fillStyle = 'rgba(252,244,240,0.78)'; ctx.fill(P);
      ctx.strokeStyle = 'rgba(210,160,150,0.55)'; ctx.lineWidth = 0.06;
      for (var q = 0; q < 6; q++) { ctx.beginPath(); ctx.moveTo(0.1, 0.1); ctx.lineTo(3.1 - q * 0.08, -0.6 + q * 0.38); ctx.stroke(); }
      ctx.restore();
    });
    // the body outline from the sampled spine
    var B = new Path2D(), L = [], R = [];
    for (i = 0; i <= N; i++) {
      var t2 = i / N, p0 = sp[Math.max(0, i - 1)], p1 = sp[Math.min(N, i + 1)], dx = p1[0] - p0[0], dy = p1[1] - p0[1], ln = Math.hypot(dx, dy) || 1;
      var nx = -dy / ln, ny = dx / ln, w = width(t2);
      L.push([sp[i][0] + nx * w, sp[i][1] + ny * w]); R.push([sp[i][0] - nx * w, sp[i][1] - ny * w]);
    }
    B.moveTo(7.3, sp[0][1]);
    B.bezierCurveTo(7.3, sp[0][1] + 0.9, 6.9, L[0][1] + 0.1, L[1][0], L[1][1]);
    for (i = 2; i <= N; i++) B.lineTo(L[i][0], L[i][1]);
    for (i = N; i >= 1; i--) B.lineTo(R[i][0], R[i][1]);
    B.bezierCurveTo(6.9, R[0][1] - 0.1, 7.3, sp[0][1] - 0.9, 7.3, sp[0][1]); B.closePath();
    var bg = ctx.createLinearGradient(0, -2.4, 0, 2.4); bg.addColorStop(0, '#e6e2dc'); bg.addColorStop(0.5, '#fbfaf6'); bg.addColorStop(1, '#e2ded8');
    ctx.fillStyle = bg; ctx.fill(B);
    ctx.save(); ctx.clip(B);
    // hi: the red patches (one on the head, three on the back), following the swimming spine
    function patch(t0, t1, side, wk, col) {
      var P2 = new Path2D(), n = 6, q, a0 = at(t0);
      P2.moveTo(a0[0], a0[1] + side * 0.2);
      for (q = 0; q <= n; q++) { var tq = t0 + (t1 - t0) * q / n, a = at(tq), ww = width(tq) * wk * Math.sin(Math.PI * q / n); P2.lineTo(a[0], a[1] - ww + side * 0.6); }
      for (q = n; q >= 0; q--) { var tq2 = t0 + (t1 - t0) * q / n, a2 = at(tq2), ww2 = width(tq2) * wk * Math.sin(Math.PI * q / n) * 0.8; P2.lineTo(a2[0], a2[1] + ww2 + side * 0.6); }
      P2.closePath(); ctx.fillStyle = col; ctx.fill(P2);
    }
    var RED = '#e0301c';
    patch(0.0, 0.17, 0, 1.3, RED);
    patch(0.24, 0.46, -0.6, 1.25, RED);
    patch(0.44, 0.62, 0.7, 1.1, RED);
    patch(0.66, 0.8, -0.3, 0.9, RED);
    // sumi: a few small black marks
    [[0.36, 0.9, 0.5], [0.55, -1, 0.42], [0.72, 0.6, 0.32]].forEach(function (q) { var a = at(q[0]); ellPath(ctx, a[0], a[1] + q[1], q[2] * 1.4, q[2], 0.2); ctx.fillStyle = '#141414'; ctx.fill(); });
    // reticulated scales (a fine net, brighter on the back)
    ctx.strokeStyle = 'rgba(120,60,40,0.2)'; ctx.lineWidth = 0.05;
    for (var sx = -6; sx < 5; sx += 0.55) for (var sy = -2.6; sy < 2.6; sy += 0.5) {
      var a3 = at(Math.max(0, Math.min(1, (6.4 - sx) / 12.8)));
      ctx.beginPath(); ctx.arc(sx, sy + a3[1] + ((Math.round(sx / 0.55)) % 2) * 0.25, 0.32, -1.2, 1.2); ctx.stroke();
    }
    // the back ridge and a wet highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(sp[2][0], sp[2][1] - 0.4); for (i = 3; i <= 9; i++) ctx.lineTo(sp[i][0], sp[i][1] - 0.4); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(140,110,100,0.45)'; ctx.lineWidth = 0.08; ctx.stroke(B);
    // head details: eyes at the sides, nostrils, two barbels at the mouth
    var h = sp[1];
    [-1, 1].forEach(function (sd) {
      ellPath(ctx, h[0] + 0.2, h[1] + sd * 1.45, 0.3, 0.26); ctx.fillStyle = '#1a1210'; ctx.fill();
      ellPath(ctx, h[0] + 0.15, h[1] + sd * 1.5, 0.09, 0.08); ctx.fillStyle = '#fff'; ctx.fill();
      ellPath(ctx, h[0] + 1.1, h[1] + sd * 0.55, 0.12, 0.08); ctx.fillStyle = 'rgba(80,30,20,0.6)'; ctx.fill();
      ctx.strokeStyle = 'rgba(240,200,170,0.9)'; ctx.lineWidth = 0.1;
      ctx.beginPath(); ctx.moveTo(7, sp[0][1] + sd * 0.6); ctx.quadraticCurveTo(7.6, sp[0][1] + sd * 1.1, 7.4, sp[0][1] + sd * 1.6); ctx.stroke();
    });
    ctx.restore();
  }
  FX.KOI = {
    zoom: 2.5,
    tint: '#d0fff8',
    hidden: always,
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail;
      for (var i = 0; i < tr.length; i++) {               // twisting turquoise spray
        var p = tp(tr[i], camX, ox, oy), k = (i + 1) / tr.length, w = Math.sin(i * 1.1 + m.tick * 0.6) * 2;
        ctx.globalAlpha = 0.55 * k; px(ctx, p[0] - 2, p[1] + w - 1, 4, 2, (i + (m.tick >> 2)) % 2 ? '#30c0c8' : '#70e8e0');
      }
      ctx.globalAlpha = 1;
    },
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 5, y: b.y + U.rand(-2, 2), z: b.z + U.rand(-2, 2), vx: -s.dir * 0.3, vy: U.rand(-0.3, 0.3), vz: U.rand(-0.4, 0.2),
        life: 10, float: true, fade: true, size: 1, color: '#ffffff' });   // foam
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#ff7040', '#ffffff'); return; }
      koiDraw(ctx, sx, sy, s.dir, m.tick * 0.55, 1);
    }
  };

  // ------------------------------------------------------------ SHURIKEN TWIN: a spinning iron star and its decoy
  function shuriken(ctx, x, y, a, edge, body) {
    disc(ctx, x, y, 1.6, body);
    for (var i = 0; i < 4; i++) {
      var c = Math.cos(a + i * Math.PI / 2), sn = Math.sin(a + i * Math.PI / 2);
      line(ctx, x, y, x + c * 5, y + sn * 5, body, 2);
      line(ctx, x + c * 1.5 - sn, y + sn * 1.5 + c, x + c * 5, y + sn * 5, edge, 0.5);
    }
    disc(ctx, x, y, 0.8, edge);
  }
  FX.SHURIKEN = {
    zoom: 2.5,
    tint: '#d0e8ff',
    hidden: always,
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#40b0ff', '#202228'); return; }
      var a = m.tick * 0.9;
      ctx.globalAlpha = 0.2; disc(ctx, sx, sy, 5, '#80c0ff'); ctx.globalAlpha = 1;   // the spin blur
      shuriken(ctx, sx, sy, a, '#40c8ff', '#1c1e24');
      if (s.split && m.tick % 5) {                         // the decoy: lighter, and it flickers every few frames
        ctx.globalAlpha = 0.55; shuriken(ctx, sx, sy - 2 * (s.off || 0), -a, '#a0d8ff', '#8890a0'); ctx.globalAlpha = 1;
      }
    }
  };

  // ------------------------------------------------------------ KITSUNE MIRAGE: a fox mask with fox-fire tails
  FX.KITSUNE = {
    zoom: 2.5,
    tint: '#d8e0ff',
    hidden: always,
    update: function (m, b, s) {
      if (s.blinkT > 0) return;
      for (var k = -1; k <= 1; k += 2) particle(m, { x: b.x - s.dir * 5, y: b.y + k * 3, z: b.z + 1, vx: -s.dir * 0.5, vy: k * 0.2 + Math.sin(s.t * 0.6) * 0.3, vz: 0.2,
        life: 14, float: true, fade: true, size: 2, color: (s.t + k) % 4 < 2 ? '#4060ff' : '#5030a0' });   // two tails of fox-fire
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#5080ff', '#f4efe6'); return; }
      if (s.blinkT > 0) {                                  // gone: only the ember marks where it will reappear
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(m.tick * 2); disc(ctx, sx, sy, 1.4, '#80c0ff'); ctx.globalAlpha = 1;
        return;
      }
      line(ctx, sx - 3, sy - 2, sx - 4, sy - 6, '#f4efe6', 1.4); line(ctx, sx + 3, sy - 2, sx + 4, sy - 6, '#f4efe6', 1.4);   // ears
      px(ctx, sx - 4, sy - 5, 1, 2, '#c01828'); px(ctx, sx + 3, sy - 5, 1, 2, '#c01828');
      disc(ctx, sx, sy, 4, '#f4efe6');                     // porcelain face
      px(ctx, sx - 0.5, sy + 2.2, 1, 1.4, '#f4efe6'); px(ctx, sx - 0.5, sy + 3.2, 1, 0.6, '#202020');   // snout
      line(ctx, sx - 3.2, sy - 1.6, sx - 0.8, sy - 0.4, '#c01828', 0.8); line(ctx, sx + 3.2, sy - 1.6, sx + 0.8, sy - 0.4, '#c01828', 0.8);   // crimson eye-markings
      px(ctx, sx - 2.2, sy - 0.8, 1, 0.6, '#101010'); px(ctx, sx + 1.2, sy - 0.8, 1, 0.6, '#101010');
      px(ctx, sx - 0.5, sy - 3.4, 1, 1, '#c01828');        // a mark on the brow
    }
  };

  // ================================================================ Morocco: zellige "mosaic morphs"
  // The ball cracks along grout lines into tiles for the first ticks, then locks into its tiled shape.
  // Shapes are canvas paths drawn in the hi-res stamp (units = the shot's own logical pixels, +x = flight direction).
  var ZG = { gold: '#e0a828', ochre: '#c07818', obsidian: '#1c1614', amber: '#8a4a10', cobalt: '#2858c8', emerald: '#1e8a46',
             ivory: '#f4ecd8', silver: '#d4dbe4', brass: '#c8a040', grout: '#2a2220', mint: '#40c878', tea: '#e09a30' };
  // colour helpers for the painted fills
  function rgbOf(c) {
    if (c.charAt(0) !== '#') { var mm = c.match(/[\d.]+/g); return mm ? [+mm[0], +mm[1], +mm[2]] : [128, 128, 128]; }
    if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)];
  }
  function mix(a, b, t, alpha) {
    var A = rgbOf(a), B = rgbOf(b), r = [0, 1, 2].map(function (i) { return Math.round(A[i] + (B[i] - A[i]) * t); });
    return alpha === undefined ? 'rgb(' + r.join(',') + ')' : 'rgba(' + r.join(',') + ',' + alpha + ')';
  }
  function lite(c, t) { return mix(c, '#ffffff', t); }
  function dark(c, t) { return mix(c, '#000000', t); }
  function rnd(seed) { var v = seed; return function () { v = (v * 9301 + 49297) % 233280; return v / 233280; }; }

  // The transformation: the ball bursts into glossy glazed shards that spin out, then gather into the shape.
  function mosaicMorph(ctx, sx, sy, t, cols) {
    var k = t / 5, n = 10, burst = Math.sin(k * Math.PI);
    ctx.save();
    ctx.globalAlpha = 0.5 * burst; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(sx, sy, 2 + burst * 3, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2 + 0.3 + k * 1.2, r = 1.4 + burst * (3.4 + (i % 3) * 0.8), sz = 1.1 + (i % 2) * 0.4;
      ctx.save(); ctx.translate(sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.8); ctx.rotate(a + k * 4);
      var c = cols[i % cols.length], g = ctx.createLinearGradient(-sz, -sz, sz, sz);
      g.addColorStop(0, lite(c, 0.45)); g.addColorStop(0.5, c); g.addColorStop(1, dark(c, 0.35));
      ctx.beginPath(); ctx.moveTo(0, -sz * 1.3); ctx.lineTo(sz, 0); ctx.lineTo(0, sz * 1.3); ctx.lineTo(-sz, 0); ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(20,16,14,0.7)'; ctx.lineWidth = 0.18; ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, sy, 0.9 + (1 - burst) * 0.6, 0, 7); ctx.fill();
    ctx.restore();
  }

  // Fills the current path with a smooth painted body (it used to be a grid of square tiles): a light-to-dark
  // gradient in the base colour, the first accent as the shadow tone, a soft glossy highlight and a shaded rim, plus
  // a fine texture by `style`: 'fur', 'feather', 'metal', 'wood', 'glaze', 'fabric', 'stone' or 'smooth' (default).
  // The bounding box (x0, y0, w, h) places the shading; `step` sets the texture scale.
  function paintBody(ctx, base, accents, step, x0, y0, w, h, seed, style) {
    var acc = accents && accents.length ? accents : [dark(base, 0.3)], R2 = rnd((seed || 1) * 7 + 3), i, x, y;
    var g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, lite(base, 0.32)); g.addColorStop(0.45, base); g.addColorStop(1, mix(dark(base, 0.25), acc[0], 0.35));
    ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
    ctx.lineCap = 'round';
    if (style === 'fur') {                                        // short brushed strands along the body
      for (i = 0; i < w * h / (step * step) * 2.2; i++) {
        x = x0 + R2() * w; y = y0 + R2() * h;
        ctx.strokeStyle = i % 3 ? mix(acc[i % acc.length], base, 0.35, 0.55) : lite(base, 0.4);
        ctx.lineWidth = step * 0.11; ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x - step * 0.5, y + step * 0.12, x - step * 1.1, y + step * 0.05); ctx.stroke();
      }
    } else if (style === 'feather') {                             // overlapping rows of feather scallops with barbs
      var rows = Math.ceil(h / (step * 0.75)) + 1, cols = Math.ceil(w / step) + 2;
      for (var ry = 0; ry < rows; ry++) for (var cx = 0; cx < cols; cx++) {
        x = x0 + w - cx * step + (ry % 2) * step * 0.5; y = y0 + ry * step * 0.75;
        var fc = (cx + ry * 3 + (seed || 0)) % 5 === 0 ? acc[(cx + ry) % acc.length] : null;
        if (fc) { ctx.fillStyle = mix(fc, base, 0.25, 0.75); ctx.beginPath(); ctx.ellipse(x - step * 0.45, y, step * 0.55, step * 0.4, 0, 0, 7); ctx.fill(); }
        ctx.strokeStyle = 'rgba(20,12,6,0.45)'; ctx.lineWidth = step * 0.07;
        ctx.beginPath(); ctx.arc(x - step * 0.45, y - step * 0.1, step * 0.55, 0.35, Math.PI - 0.35); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,240,210,0.22)'; ctx.lineWidth = step * 0.05;
        ctx.beginPath(); ctx.moveTo(x - step * 0.05, y + step * 0.2); ctx.lineTo(x - step * 0.8, y + step * 0.32); ctx.stroke();
      }
    } else if (style === 'metal') {                               // brushed lines and a bright specular band
      ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = step * 0.05;
      for (y = y0; y < y0 + h; y += step * 0.3) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y + step * 0.05); ctx.stroke(); }
      var sb = ctx.createLinearGradient(0, y0, 0, y0 + h);
      sb.addColorStop(0.18, 'rgba(255,255,255,0)'); sb.addColorStop(0.3, 'rgba(255,255,255,0.45)'); sb.addColorStop(0.42, 'rgba(255,255,255,0)');
      ctx.fillStyle = sb; ctx.fillRect(x0, y0, w, h);
    } else if (style === 'wood') {                                // wavy grain
      for (i = 0; i < h / (step * 0.35); i++) {
        y = y0 + i * step * 0.35 + R2() * step * 0.2;
        ctx.strokeStyle = i % 2 ? mix(acc[0], base, 0.2, 0.6) : mix(acc[acc.length - 1], base, 0.3, 0.45); ctx.lineWidth = step * 0.08;
        ctx.beginPath(); ctx.moveTo(x0, y);
        for (x = x0; x <= x0 + w; x += step * 0.8) ctx.lineTo(x, y + Math.sin(x * 1.3 + i) * step * 0.12);
        ctx.stroke();
      }
    } else if (style === 'fabric') {                              // a fine woven texture
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = step * 0.05;
      for (x = x0; x < x0 + w; x += step * 0.25) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + h); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      for (y = y0; y < y0 + h; y += step * 0.25) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y); ctx.stroke(); }
    } else if (style === 'glaze' || style === 'stone') {          // soft cloudy dabs in the accent colours
      for (i = 0; i < w * h / (step * step) * 0.25; i++) {
        x = x0 + R2() * w; y = y0 + R2() * h;
        var r = step * (0.4 + R2() * 0.6), rg = ctx.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, mix(acc[i % acc.length], base, 0.2, style === 'stone' ? 0.25 : 0.5)); rg.addColorStop(1, mix(acc[i % acc.length], base, 0.2, 0));
        ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    // the soft glossy highlight up top and the shaded rim
    var hl = ctx.createRadialGradient(x0 + w * 0.4, y0 + h * 0.22, 0, x0 + w * 0.4, y0 + h * 0.22, Math.max(w, h) * 0.45);
    hl.addColorStop(0, style === 'fabric' || style === 'fur' || style === 'stone' ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.38)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl; ctx.fillRect(x0, y0, w, h);
  }
  // The painted texture is made once per look, size and resolution and kept, so a frame only copies it.
  var bodyCache = {}, bodyCount = 0;
  function tilePath(ctx, base, accents, step, x0, y0, w, h, seed, style) {
    var T = ctx.getTransform(), sc = Math.max(1, Math.round(Math.sqrt(T.a * T.a + T.b * T.b) * 2) / 2);
    var key = [base, (accents || []).join('/'), step, x0, y0, w, h, seed, style, sc].join('|'), tex = bodyCache[key];
    if (!tex) {
      if (bodyCount > 400) { bodyCache = {}; bodyCount = 0; }
      var pad = step, cw = Math.ceil((w + pad * 2) * sc), ch = Math.ceil((h + pad * 2) * sc);
      tex = document.createElement('canvas'); tex.width = cw; tex.height = ch;
      var tc = tex.getContext('2d');
      tc.setTransform(sc, 0, 0, sc, (pad - x0) * sc, (pad - y0) * sc);
      paintBody(tc, base, accents, step, x0 - pad, y0 - pad, w + pad * 2, h + pad * 2, seed, style);
      tex.pad = pad; bodyCache[key] = tex; bodyCount++;
    }
    ctx.save(); ctx.clip(); ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tex, x0 - tex.pad, y0 - tex.pad, w + tex.pad * 2, h + tex.pad * 2);
    ctx.restore();
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(10,8,12,0.35)'; ctx.lineWidth = step * 0.35; ctx.stroke(); ctx.restore();
  }
  function ellPath(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); }

  // a smooth, shaded limb through the joints pts [[x, y], ...], width w0 at the top tapering to w1, with a paw
  function limb(ctx, pts, w0, w1, col, paw) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var n = pts.length - 1;
    [[dark(col, 0.55), 0.4], [col, 0], [lite(col, 0.35), -1]].forEach(function (pass, k) {
      for (var i = 0; i < n; i++) {
        var w = w0 + (w1 - w0) * (i + 0.5) / n, oy = k === 2 ? -w * 0.2 : 0;
        ctx.strokeStyle = pass[0]; ctx.lineWidth = k === 2 ? w * 0.26 : w + pass[1];
        ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1] + oy); ctx.lineTo(pts[i + 1][0], pts[i + 1][1] + oy); ctx.stroke();
      }
    });
    if (paw) { var f = pts[n]; ellPath(ctx, f[0] + 0.35, f[1] + 0.1, w1 * 0.8, w1 * 0.5); ctx.fillStyle = paw; ctx.fill(); }
    ctx.restore();
  }
  // ---- realistic animal kit (2026-12-26): jointed legs, gait cycles, sheen, all in the shot's local units (facing +x)
  // One leg: hip/shoulder (hx, hy) -> knee/hock -> fetlock/wrist -> foot. a1, a2: angles from straight down (+ = forward).
  // foot: 'paw' (cats, dogs), 'hoof' (horse), 'cloven' (cattle); fc = foot colour.
  function qleg(ctx, hx, hy, a1, a2, L1, L2, w, col, shade, foot, fc, lw) {
    var kx = hx + Math.sin(a1) * L1, ky = hy + Math.cos(a1) * L1;
    var fx = kx + Math.sin(a2) * L2, fy = ky + Math.cos(a2) * L2, lw2 = (lw || 0.42) * w;
    // one tapered silhouette: a broad muscled upper leg, a knobbly joint, a slim cannon down to the foot
    var pts = [[hx, hy], [kx, ky], [fx, fy]], ws = [w, w * 0.5, lw2];
    var L = [], Rr = [];
    for (var i = 0; i < 3; i++) {
      var a = i === 0 ? a1 : i === 2 ? a2 : (a1 + a2) / 2, nx = Math.cos(a), ny = -Math.sin(a), hw = ws[i] / 2;
      L.push([pts[i][0] - nx * hw, pts[i][1] - ny * hw]); Rr.push([pts[i][0] + nx * hw, pts[i][1] + ny * hw]);
    }
    var mid1 = [(L[0][0] + L[1][0]) / 2 - Math.cos(a1) * w * 0.12, (L[0][1] + L[1][1]) / 2 + Math.sin(a1) * w * 0.12];
    ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
    ctx.quadraticCurveTo(mid1[0], mid1[1], L[1][0], L[1][1]); ctx.lineTo(L[2][0], L[2][1]);
    ctx.lineTo(Rr[2][0], Rr[2][1]); ctx.lineTo(Rr[1][0], Rr[1][1]);
    ctx.quadraticCurveTo((Rr[0][0] + Rr[1][0]) / 2, (Rr[0][1] + Rr[1][1]) / 2, Rr[0][0], Rr[0][1]); ctx.closePath();
    var lg = ctx.createLinearGradient(hx - w, hy, hx + w, hy); lg.addColorStop(0, lite(col, 0.12)); lg.addColorStop(1, dark(col, 0.25));
    ctx.fillStyle = lg; ctx.fill();
    ctx.strokeStyle = shade; ctx.lineWidth = 0.12; ctx.stroke();
    ellPath(ctx, kx, ky, ws[1] * 0.62, ws[1] * 0.55); ctx.fillStyle = col; ctx.fill();      // knee / hock knob
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(-a2);
    if (foot === 'paw') {
      ctx.rotate(a2);                            // paws stay level: a round foot with the toes forward
      ellPath(ctx, 0.22 * lw2, 0.1 * lw2, lw2 * 0.78, lw2 * 0.5); ctx.fillStyle = fc || dark(col, 0.25); ctx.fill();
      ctx.strokeStyle = dark(col, 0.55); ctx.lineWidth = lw2 * 0.09;
      for (var tq = 0; tq < 2; tq++) { ctx.beginPath(); ctx.moveTo(0.35 * lw2 + tq * 0.3 * lw2, -0.15 * lw2); ctx.lineTo(0.45 * lw2 + tq * 0.3 * lw2, 0.45 * lw2); ctx.stroke(); }
    } else if (foot) {
      var hw2 = lw2 * 0.62;                      // a hoof: narrow at the coronet, wider and slanted at the toe
      ctx.beginPath(); ctx.moveTo(-hw2 * 0.85, -0.05); ctx.lineTo(hw2 * 0.75, -0.05);
      ctx.quadraticCurveTo(hw2 * 1.5, hw2 * 0.9, hw2 * 1.45, hw2 * 1.25); ctx.lineTo(-hw2 * 0.9, hw2 * 1.25); ctx.closePath();
      ctx.fillStyle = fc || '#1a1410'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(-hw2 * 0.6, hw2 * 0.15, hw2 * 0.4, hw2 * 0.8);
      if (foot === 'cloven') { ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = lw2 * 0.12; ctx.beginPath(); ctx.moveTo(hw2 * 0.45, hw2 * 0.35); ctx.lineTo(hw2 * 0.55, hw2 * 1.25); ctx.stroke(); }
    }
    ctx.restore();
    return [hx, hy, kx, ky, fx, fy];
  }
  // a realistic coat on the current path: vertical colour gradient (back, flank, belly) + fine hair strokes along the body
  function coat(ctx, P, top, mid, bot, x0, y0, w, h, hair, seed) {   // P: a Path2D
    var g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, top); g.addColorStop(0.5, mid); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.fill(P);
    if (!hair) return;
    ctx.save(); ctx.clip(P);
    var R2 = rnd((seed || 3) * 13 + 1), n = Math.round(w * h * 1.1);
    ctx.lineCap = 'round'; ctx.lineWidth = 0.08;
    for (var i = 0; i < n; i++) {
      var x = x0 + R2() * w, y = y0 + R2() * h;
      ctx.strokeStyle = i % 2 ? hair : 'rgba(0,0,0,0.16)';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 0.55, y + 0.12 + (y - y0) / h * 0.25); ctx.stroke();
    }
    ctx.restore();
  }
  // ---- the big cats: one anatomy, a preset per species. Facing +x, body about x -9..7, head to x 11.5.
  var CATS = {
    LION:    { coat: ['#c08a38', '#d8aa58', '#f0dcae'], belly: '#f2e4c4', leg: '#d2a254', legL: 1, legW: 1.12, head: 1, len: 1,
               mane: { c: ['#7a4416', '#b06c22', '#d89a40'], size: 1.25, belly: false }, waist: 0.3, chest: 0.5, tail: 'tuft', roar: true, eye: '#c88a20', nose: '#a8645a' },
    ATLAS:   { coat: ['#a87434', '#c49048', '#e8cc98'], belly: '#ecd8b0', leg: '#c08c46', legL: 1, legW: 1.15, head: 1, len: 1.02,
               mane: { c: ['#20140c', '#4a2c16', '#7a4a22'], size: 1.35, belly: true }, waist: 0.3, chest: 0.6, tail: 'tuft', roar: true, eye: '#d09a28', nose: '#8a5048' },
    JAGUAR:  { coat: ['#c07c26', '#da9c40', '#f2e2c2'], belly: '#f6ecd6', leg: '#d4963c', legL: 1.02, legW: 1.18, head: 1.06, len: 0.96,
               pattern: 'rosette', tail: 'rings', waist: 0, chest: 0.4, roar: true, eye: '#d8b030', nose: '#8a4a3a', spot: '#1a120a' },
    CHEETAH: { coat: ['#cc9a44', '#e2b866', '#f6ead2'], belly: '#f8f0de', leg: '#e0b462', legL: 1.22, legW: 0.82, head: 0.86, len: 1.08,
               pattern: 'spot', tail: 'cheetah', waist: 1.3, chest: 0.7, roar: false, tears: true, eye: '#d89a30', nose: '#2a2020', spot: '#1a1410', flex: 1 }
  };
  function catDraw(ctx, x, y, d, ph, o, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d * (k || 1) * o.len, k || 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var e = (Math.sin(ph) + 1) / 2, arch = o.flex ? (0.5 - e) * 1.6 : (0.5 - e) * 0.5, R2 = rnd(29);
    var SP = o.spot, DK = '#1a120c';
    function spots(xs, ys, r, n, seed) {                      // solid spots (cheetah) or small spots (heads/legs of the jaguar)
      var r3 = rnd(seed); ctx.fillStyle = SP;
      for (var i = 0; i < n; i++) { ellPath(ctx, xs[0] + r3() * (xs[1] - xs[0]), ys[0] + r3() * (ys[1] - ys[0]), r * (0.7 + r3() * 0.5), r * (0.6 + r3() * 0.4), r3() * 3); ctx.fill(); }
    }
    function legMarks(j, w) {                                 // spots down a leg
      if (!o.pattern) return;
      var r3 = rnd(Math.round(j[0] * 10 + 50)); ctx.fillStyle = SP;
      for (var i = 0; i < 6; i++) {
        var t = 0.15 + i * 0.13, a = t < 0.5 ? t * 2 : (t - 0.5) * 2;
        var px1 = t < 0.5 ? j[0] + (j[2] - j[0]) * a : j[2] + (j[4] - j[2]) * a, py1 = t < 0.5 ? j[1] + (j[3] - j[1]) * a : j[3] + (j[5] - j[3]) * a;
        ellPath(ctx, px1 + (r3() - 0.5) * w * 0.16, py1, w * (t < 0.5 ? 0.09 : 0.06), w * 0.07); ctx.fill();
      }
    }
    function legs(far) {
      var c = far ? dark(o.leg, 0.3) : o.leg, sh = dark(o.leg, 0.6), ox = far ? -0.9 : 0, of2 = far ? 0.35 : 0;
      var ee = Math.max(0, Math.min(1, e + (far ? -0.14 : 0.1))), L = o.legL, W = o.legW;
      var fa1 = -0.35 + ee * 1.45, fa2 = fa1 + 0.25 - (1 - ee) * 1.5;
      var ha1 = 0.5 - ee * 1.55, ha2 = ha1 + 0.35 + (1 - ee) * 1;
      var jf = qleg(ctx, 4 + ox, 0.4 - of2, fa1, fa2, 3.3 * L, 3.5 * L, 2.5 * W, c, sh, 'paw', dark(c, 0.15), 0.4);
      if (!far) legMarks(jf, 2.5 * W);
      var jh = qleg(ctx, -6.4 + ox, -0.4 - of2, ha1, ha2, 3.6 * L, 3.9 * L, 3.1 * W, c, sh, 'paw', dark(c, 0.15), 0.32);
      if (!far) legMarks(jh, 3.1 * W);
    }
    legs(true);
    // tail: long, low and curving up at the end (lion tuft, jaguar rings, cheetah rings + white tip)
    var tw = Math.sin(ph * 0.6) * 0.9;
    ctx.lineCap = 'round';
    var tp0 = [-8.6, -2.2], tp1 = [-12.4, -1.4 + tw * 0.4], tp2 = [-15.6, -3 + tw];
    var tth = o.tail === 'rings' ? 1.25 : o.tail === 'cheetah' ? 1 : 0.85;
    function tailStroke(col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(tp0[0], tp0[1]); ctx.quadraticCurveTo(tp1[0], tp1[1] + 1.6, tp2[0], tp2[1]); ctx.stroke(); }
    tailStroke(dark(o.coat[1], 0.45), tth + 0.25); tailStroke(o.coat[1], tth);
    function tailAt(t) { var a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
      return [a * tp0[0] + b * tp1[0] + c * tp2[0], a * tp0[1] + b * (tp1[1] + 1.6) + c * tp2[1]]; }
    if (o.tail === 'tuft') {
      var tt = tailAt(1); ellPath(ctx, tt[0] - 0.5, tt[1] - 0.3, 1.1, 0.8, -0.6); ctx.fillStyle = o.mane.c[0]; ctx.fill();
    } else {
      ctx.fillStyle = SP;
      for (var ri = 0; ri < (o.tail === 'cheetah' ? 5 : 6); ri++) {
        var rt = o.tail === 'cheetah' ? 0.55 + ri * 0.085 : 0.25 + ri * 0.13, rp = tailAt(rt);
        ellPath(ctx, rp[0], rp[1], o.tail === 'cheetah' ? 0.32 : 0.5, tth * 0.55, 0.3); ctx.fill();
      }
      if (o.tail === 'cheetah') { var tip = tailAt(1); ellPath(ctx, tip[0], tip[1], 0.5, 0.45); ctx.fillStyle = '#f8f2e4'; ctx.fill(); }
      else { var tip2 = tailAt(1); ellPath(ctx, tip2[0], tip2[1], 0.6, 0.55); ctx.fillStyle = SP; ctx.fill(); }
    }
    legs(false);
    // body: rump, a supple back that flexes with the stride, shoulder blades, deep chest, the loose belly, thigh
    var P = new Path2D(); P.moveTo(-8.8, -2.3);
    P.quadraticCurveTo(-5, -3.3 - arch, -1.6, -3.1 - arch * 1.2);
    P.quadraticCurveTo(1.6, -3.0 - arch * 0.6, 3.2, -3.8);       // the shoulder blades stand up
    P.quadraticCurveTo(4.8, -4.3, 6.2, -3.6);
    P.lineTo(7.6, -1.4);
    P.quadraticCurveTo(7.6, 1.0, 5.6, 2.2 + o.chest * 0.6);      // chest
    P.quadraticCurveTo(3.8, 3.2 + o.chest, 1.4, 2.9 + o.chest * 0.6);
    P.quadraticCurveTo(-1.4, 2.7 - o.waist, -4.4, 2.5 - o.waist * 0.8);   // belly, tucked at the waist
    P.quadraticCurveTo(-7.4, 2.4, -9.2, 0.6);                    // thigh
    P.quadraticCurveTo(-9.8, -1.2, -8.8, -2.3); P.closePath();
    coat(ctx, P, o.coat[0], o.coat[1], o.coat[2], -10, -4.6, 18, 7.8, 'rgba(255,240,210,0.16)', 17);
    ctx.save(); ctx.clip(P);
    var bg = ctx.createLinearGradient(0, 0.8, 0, 3.2); bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(1, o.belly);
    ctx.fillStyle = bg; ctx.fillRect(-10, 0.8, 18, 2.6);
    sheen(ctx, [[3, -1.4, 3.2], [-6, -1, 3.2]], 'rgba(255,245,220,A)', 0.28);
    strokeLine(ctx, [[2.6, -3], [3.6, -0.6], [4.6, 1.6]], 'rgba(90,50,20,0.28)', 0.18);
    strokeLine(ctx, [[-5.2, -2.6], [-4.4, -0.4], [-6.8, 1.4]], 'rgba(90,50,20,0.28)', 0.18);
    if (o.pattern === 'rosette') {                              // jaguar rosettes: broken rings, darker centre, a dot or two inside
      var cols = [[-7.4, -1.6], [-5.2, -2.4], [-3, -1.6], [-0.8, -2.4], [1.4, -1.6], [-6.2, 0.6], [-3.8, 0.4], [-1.6, 0.3], [0.6, 0.6], [2.8, 0.2], [3.6, -2.2], [-8.4, 0.2]];
      cols.forEach(function (q, n) {
        var cx2 = q[0] + (R2() - 0.5) * 0.4, cy2 = q[1] + (R2() - 0.5) * 0.3, r = 0.95 + R2() * 0.25;
        ctx.fillStyle = 'rgba(150,80,20,0.45)'; ellPath(ctx, cx2, cy2, r * 0.75, r * 0.6); ctx.fill();
        ctx.fillStyle = SP;
        for (var a = 0; a < 5; a++) {
          var aa = a * 1.26 + R2() * 0.5;
          ellPath(ctx, cx2 + Math.cos(aa) * r, cy2 + Math.sin(aa) * r * 0.8, 0.34, 0.22, aa + 1.57); ctx.fill();
        }
        ellPath(ctx, cx2 + 0.1, cy2, 0.2, 0.18); ctx.fill();
      });
      spots([-9, 7], [1.6, 2.8], 0.22, 10, 5);
    } else if (o.pattern === 'spot') {
      spots([-9.4, 7.2], [-3.6, 2.4], 0.3, 70, 9);
    }
    ctx.restore();
    // mane (lions): a shaggy mass round the neck and chest, behind the head; the Barbary mane runs on over the shoulders and belly
    var M = o.mane;
    if (M) {
      var ms = M.size;
      var MP = new Path2D(); MP.moveTo(1.2 - ms, -4);
      var pts = [[2.2, -6.4 * ms + 1], [4.4, -7.6 * ms + 1.4], [6.8, -7.4 * ms + 1.6], [8.6, -6.2 * ms + 1.4], [9.4, -3.6], [9.6, -1.2], [8.8, 1.4 * ms], [7.4, 3 * ms], [5.4, 3.6 * ms], [3.4, 2.6 * ms], [2.2, 0.8]];
      var lx = 1.2 - ms, ly = -4;
      pts.forEach(function (q, n) { MP.quadraticCurveTo((lx + q[0]) / 2 + (n % 2 ? 0.5 : -0.4), (ly + q[1]) / 2 + (n < 4 ? -0.6 : 0.5), q[0], q[1]); lx = q[0]; ly = q[1]; });
      MP.quadraticCurveTo(1.4, -1, 1.2 - ms, -4); MP.closePath();
      coat(ctx, MP, M.c[2], M.c[1], M.c[0], -1, -9.2, 12, 14, 'rgba(0,0,0,0.25)', 23);
      ctx.save(); ctx.clip(MP); ctx.lineWidth = 0.22; ctx.lineCap = 'round';
      for (var st = 0; st < 70; st++) {                       // locks of hair sweeping back
        var sx2 = 0.6 + R2() * 9.2, sy2 = -8.6 + R2() * 12.4;
        ctx.strokeStyle = st % 3 === 0 ? mix(M.c[2], M.c[1], 0.5, 0.8) : st % 3 === 1 ? mix(M.c[0], M.c[1], 0.5, 0.7) : mix(lite(M.c[2], 0.2), M.c[2], 0.5, 0.6);
        ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.quadraticCurveTo(sx2 - 0.9, sy2 + 0.2, sx2 - 1.8, sy2 + 0.7); ctx.stroke();
      }
      ctx.restore();
      if (M.belly) {                                          // Barbary lion: long dark locks under the belly and over the shoulder
        // a shaggy hanging mass: the top follows the body, the bottom is a ragged edge of tufts
        function shag(x0s, x1s, yTop, yBot, seed, grad) {
          var r5 = rnd(seed), SH = new Path2D(), n = 24, i2;
          SH.moveTo(x0s, yTop(0));
          for (i2 = 1; i2 <= n; i2++) SH.lineTo(x0s + (x1s - x0s) * i2 / n, yTop(i2 / n));
          for (i2 = n; i2 >= 0; i2--) {
            var tx2 = x0s + (x1s - x0s) * i2 / n, ty2 = yTop(i2 / n) + (yBot(i2 / n) - yTop(i2 / n)) * (0.8 + r5() * 0.35);
            SH.quadraticCurveTo(tx2 + (x1s - x0s) / n * 0.5, ty2 - 0.35, tx2, ty2);
          }
          SH.closePath(); ctx.fillStyle = grad; ctx.fill(SH);
          ctx.save(); ctx.clip(SH); ctx.globalAlpha = 0.22; ctx.lineWidth = 0.1;
          for (i2 = 0; i2 < 40; i2++) {
            var hx3 = Math.min(x0s, x1s) + r5() * Math.abs(x1s - x0s), hy3 = yTop(0.5) + r5() * 4;
            ctx.strokeStyle = i2 % 2 ? lite(M.c[1], 0.3) : '#000';
            ctx.beginPath(); ctx.moveTo(hx3, hy3); ctx.lineTo(hx3 - 0.3, hy3 + 0.9); ctx.stroke();
          }
          ctx.restore();
        }
        var gB = ctx.createLinearGradient(0, 1.2, 0, 4.4);           // belly hair: fades up into the coat
        gB.addColorStop(0, 'rgba(32,20,12,0)'); gB.addColorStop(0.4, 'rgba(50,30,16,0.85)'); gB.addColorStop(1, M.c[0]);
        shag(5.2, -3.8, function (t) { return 1.2 + o.chest * 0.6 - t * 0.8; }, function (t) { return 1.2 + o.chest * 0.6 - t * 0.8 + 2.9 + o.chest * 0.2 - t * t * 2.7; }, 37, gB);
        var gS = ctx.createLinearGradient(-1.8, 0, 2.6, 0);          // shoulder hair: fades back into the coat
        gS.addColorStop(0, 'rgba(50,30,16,0)'); gS.addColorStop(0.6, 'rgba(60,36,18,0.8)'); gS.addColorStop(1, M.c[1]);
        shag(2.6, -1.8, function (t) { return -4.4 + t * 1.1; }, function (t) { return -1.6 + t * 0.6; }, 39, gS);
      }
    }
    // head
    var hk = o.head;
    ctx.save(); ctx.translate(7.4, -3.1); ctx.scale(hk, hk); ctx.translate(-7.4, 3.1);
    var H = new Path2D(); H.moveTo(5.6, -4.2);
    H.quadraticCurveTo(7.2, -6.1, 9.2, -5.5);                    // round skull
    H.quadraticCurveTo(10.5, -5, 11, -3.7);                      // short muzzle bridge
    H.quadraticCurveTo(11.6, -3.3, 11.5, -2.7);                  // nose
    H.lineTo(11.2, -2.2);
    if (o.roar) {
      H.lineTo(9.6, -1.9);                                        // mouth corner
      H.lineTo(11.0, -0.4); H.quadraticCurveTo(10.6, 0.1, 9.8, 0);   // lower jaw, chin
    } else {
      H.quadraticCurveTo(10.8, -1.4, 10.2, -1.2); H.quadraticCurveTo(9.6, -1.0, 9.2, -1.2);
    }
    H.quadraticCurveTo(8, -0.2, 6.8, -1);                        // throat
    H.quadraticCurveTo(5.4, -2, 5.6, -4.2); H.closePath();
    // ears: rounded, dark at the back
    var EA = new Path2D(); EA.ellipse(6.7, -5.55, 0.85, 0.72, -0.4, 0, 7);
    if (!M) { ctx.fillStyle = dark(o.coat[0], 0.45); ctx.fill(EA); }
    if (o.roar) {
      ctx.fillStyle = '#5a1418'; ctx.beginPath(); ctx.moveTo(9.6, -1.9); ctx.lineTo(11.2, -2.2); ctx.lineTo(11.0, -0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c05462'; ctx.beginPath(); ctx.moveTo(9.9, -1.2); ctx.quadraticCurveTo(10.6, -1.3, 10.9, -0.8); ctx.quadraticCurveTo(10.3, -0.7, 9.9, -1.2); ctx.fill();
    }
    coat(ctx, H, lite(o.coat[0], 0.05), o.coat[1], o.coat[2], 5.4, -6.2, 6.4, 6.4, 'rgba(255,240,210,0.14)', 3);
    ctx.save(); ctx.clip(H);
    ctx.fillStyle = o.belly;                                     // pale muzzle, chin and the patch under the eye
    ellPath(ctx, 10.4, -2.4, 1.3, 0.85, 0.2); ctx.fill();
    ellPath(ctx, 9.3, -3.6, 0.8, 0.3, 0.1); ctx.fill();
    if (o.roar) { ellPath(ctx, 10.2, -0.5, 0.9, 0.5, 0.6); ctx.fill(); }
    ctx.fillStyle = 'rgba(60,30,10,0.55)';                       // whisker-pad dots
    for (var wd = 0; wd < 6; wd++) { ellPath(ctx, 10.1 + (wd % 3) * 0.35, -2.75 + Math.floor(wd / 3) * 0.32, 0.06, 0.06); ctx.fill(); }
    if (o.pattern === 'rosette') spots([6, 9], [-5.6, -3.4], 0.16, 14, 41);
    if (o.pattern === 'spot') spots([6, 9.4], [-5.6, -3.6], 0.12, 18, 43);
    ctx.restore();
    if (o.tears) strokeLine(ctx, [[9.5, -3.75], [9.4, -2.9], [9.9, -2.2]], SP, 0.26);    // the cheetah's black tear lines
    // nose leather
    ctx.fillStyle = o.nose; ctx.beginPath(); ctx.moveTo(10.9, -3.6); ctx.quadraticCurveTo(11.7, -3.5, 11.6, -2.9); ctx.lineTo(11.1, -2.8); ctx.closePath(); ctx.fill();
    // teeth
    if (o.roar) {
      ctx.fillStyle = '#f8f4e8';
      [[10.9, -2.15, 10.95, -1.4], [9.95, -1.95, 10.05, -1.5]].forEach(function (q) { ctx.beginPath(); ctx.moveTo(q[0] - 0.17, q[1]); ctx.lineTo(q[0] + 0.17, q[1]); ctx.lineTo(q[2], q[3]); ctx.closePath(); ctx.fill(); });
      ctx.beginPath(); ctx.moveTo(10.5, -0.75); ctx.lineTo(10.82, -0.75); ctx.lineTo(10.7, -1.35); ctx.closePath(); ctx.fill();
    } else strokeLine(ctx, [[11.1, -2.2], [10.4, -1.7], [9.6, -1.7]], '#3a2418', 0.12);
    // near ear on top of the mane
    if (M) { ctx.fillStyle = M.c[1]; ctx.fill(EA); }
    var EI = new Path2D(); EI.ellipse(6.85, -5.45, 0.42, 0.3, -0.4, 0, 7); ctx.fillStyle = M ? M.c[2] : '#d8c4a4'; ctx.fill(EI);
    // eye: round pupil, gold iris, dark rim, a little white fur below
    ctx.save(); ctx.translate(9.3, -4.25); ctx.rotate(0.15);
    ellPath(ctx, 0, 0, 0.62, 0.42); ctx.fillStyle = '#20140c'; ctx.fill();
    ellPath(ctx, 0.04, 0, 0.5, 0.33); ctx.fillStyle = o.eye; ctx.fill();
    ellPath(ctx, 0.1, 0, 0.2, 0.24); ctx.fillStyle = '#0c0806'; ctx.fill();
    ellPath(ctx, -0.1, -0.1, 0.08, 0.06); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
    strokeLine(ctx, [[8.5, -4.75], [9.3, -4.95], [10.1, -4.5]], 'rgba(40,20,10,0.75)', 0.16);     // brow
    if (o.roar) strokeLine(ctx, [[10, -3.5], [10.6, -3.6], [11, -3.9]], 'rgba(60,30,10,0.5)', 0.12);   // snarl wrinkle on the nose
    // whiskers
    ctx.strokeStyle = 'rgba(255,250,240,0.7)'; ctx.lineWidth = 0.07;
    [[-0.3, 1.6], [0.1, 1.9], [0.45, 1.6]].forEach(function (q) { ctx.beginPath(); ctx.moveTo(10.4, -2.5 + q[0] * 0.3); ctx.quadraticCurveTo(11.8, -2.4 + q[0], 12.6 + q[1] * 0.2, -2.1 + q[0] * 1.4); ctx.stroke(); });
    ctx.restore();
    ctx.restore();
  }

  // ---- flying birds: real wing structure (coverts, a row of secondaries, primaries spread like fingers), a fanned
  // tail, the head with its beak, and feathered legs with talons. Facing +x, body about x -5..5, head to x 9.
  var BIRDS = {
    BALD:   { body: ['#3a2414', '#4e321c', '#2a1a0e'], cov: '#4a2e18', sec: '#3a2414', pri: '#24160c', priTip: '#120a06',
              head: '#f6f4ee', headSh: '#cfc8bc', tail: '#f4f2ec', beak: '#f0b828', cere: '#f0c040', eye: '#f2e070', foot: '#f0c030',
              span: 11, fingers: 6, tailL: 4.6, tailN: 9, trousers: '#3a2414' },
    GOLD:   { body: ['#4a2e16', '#5e3a1c', '#3a2210'], cov: '#6a4422', sec: '#4a2e16', pri: '#2a1a0c', priTip: '#140c06',
              head: '#5a3618', nape: '#d8a040', tail: '#4a2e16', tailBand: '#7a5a3a', beak: '#3a3638', cere: '#f0c040', eye: '#8a4a12', foot: '#f0c030',
              span: 11.5, fingers: 6, tailL: 4.8, tailN: 9, trousers: '#8a6030' },
    BLACK:  { body: ['#1c1a1c', '#2a2628', '#121012'], cov: '#2c282a', sec: '#1e1a1c', pri: '#141214', priTip: '#080608',
              head: '#262224', tail: '#1c1a1c', beak: '#f0c030', cere: '#f0c030', eye: '#e0a020', foot: '#f0c030',
              span: 11, fingers: 6, tailL: 4.6, tailN: 9, trousers: '#2a2628', tongue: '#d02030' },
    STEPPE: { body: ['#6a4620', '#8a5e2c', '#5a3a1a'], cov: '#a87a3e', sec: '#6a4620', pri: '#2e1e10', priTip: '#160e06',
              head: '#9a6c34', nape: '#e0b060', tail: '#6a4620', tailBand: '#4a3018', beak: '#3a3436', cere: '#f0c040', eye: '#7a4410', foot: '#f0c030',
              span: 11, fingers: 6, tailL: 4.4, tailN: 9, trousers: '#a07a40' },
    CONDOR: { body: ['#16161a', '#222228', '#0e0e12'], cov: '#26262c', covBand: '#f2f0ea', sec: '#f6f4f0', secBase: '#ffffff', secTip: '#dcd8d0', pri: '#18181c', priTip: '#0a0a0c',
              head: '#5a3a3a', bare: true, ruff: '#f4f2ee', tail: '#18181c', beak: '#d8ccb0', cere: '#5a3a3a', eye: '#8a2a1a',
              span: 14, fingers: 7, fingerGap: 1.3, tailL: 3.6, tailN: 7, tucked: true, soar: true },
    MACAW:  { body: ['#c01818', '#e02420', '#a81414'], cov: '#e02420', band: '#f0c820', bandG: '#5ab040', sec: '#2a5ad0', pri: '#1a3aa8', priTip: '#142a80',
              head: '#e02420', face: '#f6f2ec', tail: '#d01c1c', tailBlue: '#2a5ad0', beak: '#ece4d0', lower: '#1a1616', eye: '#f0e060',
              span: 9.5, fingers: 5, pointed: true, tailL: 10, tailN: 4, tucked: true, macaw: true }
  };
  // one wing in its own frame: x along the wing, the trailing edge toward -y
  function wingDraw(ctx, o, L, shade, seed) {
    var r = rnd(seed), dk = shade ? function (c) { return dark(c, 0.28); } : function (c) { return c; };
    var chord = o.macaw ? 3.3 : 5, i;
    // primaries: from the wrist, fanned toward the tip; eagles and condors spread them like fingers
    var nP = o.fingers, wx = L * 0.5;
    for (i = nP - 1; i >= 0; i--) {
      var t = i / (nP - 1), a = -0.08 - t * (o.pointed ? 0.5 : 0.85), len = L * (o.pointed ? 0.62 - t * 0.2 : 0.56 - t * 0.14);
      var gap = o.fingerGap || 1;
      ctx.save(); ctx.translate(wx - t * 0.5, -0.3 - t * 1.4); ctx.rotate(a * gap);
      var F = new Path2D(), fw = o.pointed ? 0.62 : 0.9;
      F.moveTo(0, fw * 0.5); F.quadraticCurveTo(len * 0.6, fw * 0.6, len, o.pointed ? -fw * 0.3 : 0.05);
      F.quadraticCurveTo(len * 0.62, -fw * 0.8, 0, -fw * 0.55); F.closePath();
      var g = ctx.createLinearGradient(0, 0, len, 0); g.addColorStop(0, dk(o.pri)); g.addColorStop(0.75, dk(o.pri)); g.addColorStop(1, dk(o.priTip));
      ctx.fillStyle = g; ctx.fill(F);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.08; ctx.stroke(F);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(0.3, 0); ctx.lineTo(len * 0.9, 0.02); ctx.stroke();   // shaft
      ctx.restore();
    }
    // secondaries: a row of broad, round-tipped feathers along the trailing edge
    var nS = o.macaw ? 8 : 11;
    for (i = nS - 1; i >= 0; i--) {
      var sx = 0.1 + i * (wx - 0.4) / nS, sl = chord * (0.92 + r() * 0.1) * (1 - i / nS * 0.12);
      var S2 = new Path2D(); S2.moveTo(sx - 0.15, -0.6); S2.lineTo(sx + 0.85, -0.6);
      S2.lineTo(sx + 0.55, -sl + 0.4); S2.quadraticCurveTo(sx + 0.15, -sl - 0.2, sx - 0.35, -sl + 0.35); S2.closePath();
      var g2 = ctx.createLinearGradient(0, -0.6, 0, -sl);
      g2.addColorStop(0, dk(o.secBase || o.sec)); g2.addColorStop(0.35, dk(o.sec)); g2.addColorStop(1, dk(o.secTip || o.sec));
      ctx.fillStyle = g2; ctx.fill(S2); ctx.strokeStyle = o.covBand ? 'rgba(90,90,100,0.4)' : 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.07; ctx.stroke(S2);
    }
    // coverts: the smooth front of the wing, scalloped rows over the base of the flight feathers
    var C = new Path2D(); C.moveTo(-0.2, 0.7); C.quadraticCurveTo(wx * 0.5, 1.1, wx, 0.5);
    C.quadraticCurveTo(wx + 1, 0.2, wx + 0.9, -0.7); C.quadraticCurveTo(wx * 0.95, -2.1, wx * 0.7, -2.5); C.quadraticCurveTo(wx * 0.3, -2.9, -0.2, -2.4); C.closePath();
    coat(ctx, C, dk(lite(o.cov, 0.12)), dk(o.cov), dk(dark(o.cov, 0.15)), -0.2, -3, wx + 1, 4, null, 0);
    ctx.save(); ctx.clip(C);
    if (o.covBand) {                                         // condor: the white greater coverts
      ctx.fillStyle = dk(o.covBand); ctx.beginPath(); ctx.moveTo(-0.2, -1.2); ctx.quadraticCurveTo(wx * 0.5, -1.0, wx + 1, -0.9); ctx.lineTo(wx + 1, -3); ctx.lineTo(-0.2, -3); ctx.fill();
    }
    if (o.band) {                                            // macaw: yellow median coverts, green-tipped
      ctx.fillStyle = dk(o.band); ctx.beginPath(); ctx.moveTo(-0.2, -0.8); ctx.lineTo(wx + 1, -0.4); ctx.lineTo(wx + 1, -3); ctx.lineTo(-0.2, -3); ctx.fill();
      ctx.fillStyle = dk(o.bandG);                         // green only on the tips of the greater coverts
      for (var gq = 0; gq < 10; gq++) { ctx.beginPath(); ctx.ellipse(0.2 + gq * wx / 9, -2.35 + gq * 0.04, 0.42, 0.32, 0, 0, Math.PI); ctx.fill(); }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.07;
    for (var row = 0; row < 3; row++) for (i = 0; i < 9; i++) {
      var cx = 0.2 + i * wx / 9 + row * 0.3, cy = -0.5 - row * 0.75;
      ctx.beginPath(); ctx.arc(cx, cy, 0.42, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.18;     // light along the leading edge
    ctx.beginPath(); ctx.moveTo(0, 0.55); ctx.quadraticCurveTo(wx * 0.5, 0.95, wx, 0.4); ctx.stroke();
  }
  function birdDraw(ctx, x, y, d, ph, o, k, rot) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d * (k || 1), k || 1); if (rot) ctx.rotate(rot); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var e = (Math.sin(ph) + 1) / 2, L = o.span;
    if (o.soar) e = 0.25 + Math.sin(ph * 0.4) * 0.08;          // the condor soars: barely a wingbeat
    function nearWing() {                                     // near wing, over the body: the big sweep of the downstroke
      ctx.save(); ctx.translate(1.3, -1.5); ctx.rotate(o.soar ? -2.45 + e * 0.4 : -1.65 - e * 1.25);
      wingDraw(ctx, o, L, false, 7); ctx.restore();
    }
    // far wing, behind the body: higher and shorter (it points away from us)
    ctx.save(); ctx.translate(1.6, -1.7); ctx.rotate(o.soar ? -2.2 + e * 0.3 : -1.85 - e * 0.9); ctx.scale(0.88, 0.88);
    wingDraw(ctx, o, L * 0.92, true, 3); ctx.restore();
    // tail: a fan of feathers (two long central streamers on the macaw)
    var tN = o.tailN, i;
    for (i = 0; i < tN; i++) {
      var tt = tN === 1 ? 0.5 : i / (tN - 1), ta = Math.PI + (tt - 0.5) * (o.macaw ? 0.28 : 0.55), tl = o.tailL * (o.macaw ? (0.75 + (1 - Math.abs(tt - 0.5) * 2) * 0.35) : 1 - Math.abs(tt - 0.5) * 0.12);
      ctx.save(); ctx.translate(-4.6, 0.1); ctx.rotate(ta);
      var TF = new Path2D(), tw2 = o.macaw ? 0.55 : 0.8;
      TF.moveTo(0, -tw2 * 0.5); TF.quadraticCurveTo(tl * 0.7, -tw2 * 0.7, tl, o.macaw ? 0 : -0.1); TF.quadraticCurveTo(tl * 0.7, tw2 * 0.7, 0, tw2 * 0.5); TF.closePath();
      var tc = o.macaw && (i === 0 || i === tN - 1) ? o.tailBlue : o.tail;
      var tg = ctx.createLinearGradient(0, 0, tl, 0); tg.addColorStop(0, dark(tc, 0.1)); tg.addColorStop(0.7, tc); tg.addColorStop(1, o.tailBand || (o.macaw ? o.tailBlue : tc));
      ctx.fillStyle = tg; ctx.fill(TF); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.07; ctx.stroke(TF);
      ctx.restore();
    }
    // legs: talons thrust forward to strike, or tucked
    if (!o.tucked) {
      var reach = 0.5 + (1 - e) * 0.5;
      ctx.save(); ctx.translate(1.2, 1.4);
      var LT = new Path2D(); LT.moveTo(-1, -0.6); LT.quadraticCurveTo(1.6 * reach, 0.2, 2.2 * reach, 2.2 * reach);
      LT.lineTo(1.4 * reach, 2.4 * reach); LT.quadraticCurveTo(0.2, 1.4, -1.4, 0.6); LT.closePath();
      coat(ctx, LT, lite(o.trousers, 0.1), o.trousers, dark(o.trousers, 0.2), -1.5, -0.6, 4, 3.2, null, 0);     // feathered trousers
      var fx = 2.0 * reach + 0.2, fy = 2.4 * reach + 0.5;
      ctx.strokeStyle = dark(o.foot, 0.25); ctx.lineWidth = 0.62;                     // scaly yellow tarsus
      ctx.beginPath(); ctx.moveTo(1.7 * reach, 2.1 * reach); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.strokeStyle = o.foot; ctx.lineWidth = 0.46; ctx.stroke();
      // three toes forward and the hind toe, each ending in a black hooked talon, opening to grab
      var open = 0.4 + (1 - e) * 0.6;
      [[0.95, -0.35 * open], [1.1, 0.15], [0.85, 0.55 * open], [-0.55, 0.35]].forEach(function (q, n) {
        var tx = fx + q[0], ty = fy + q[1];
        ctx.strokeStyle = o.foot; ctx.lineWidth = n === 3 ? 0.36 : 0.32;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + q[0] * 0.6, fy + q[1] * 0.3 - 0.15, tx, ty); ctx.stroke();
        var dir = n === 3 ? -1 : 1, T = new Path2D();
        T.moveTo(tx - 0.05 * dir, ty - 0.18); T.quadraticCurveTo(tx + 0.5 * dir, ty - 0.1, tx + 0.45 * dir, ty + 0.5);
        T.quadraticCurveTo(tx + 0.25 * dir, ty + 0.1, tx - 0.05 * dir, ty + 0.16); T.closePath();
        ctx.fillStyle = '#141010'; ctx.fill(T);
      });
      ctx.restore();
    }
    // body: a streamlined teardrop, the breast forward and full
    var B = new Path2D(); B.moveTo(-5, -0.6);
    B.quadraticCurveTo(-2, -2.2, 2.4, -2.1); B.quadraticCurveTo(4.6, -2, 5.4, -1.2);
    B.quadraticCurveTo(5.6, 1.2, 3.4, 2); B.quadraticCurveTo(0, 2.6, -3, 1.4); B.quadraticCurveTo(-4.6, 0.8, -5, -0.6); B.closePath();
    coat(ctx, B, o.body[1], o.body[0], o.body[2], -5, -2.3, 10.8, 4.8, null, 0);
    ctx.save(); ctx.clip(B); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.08;          // breast feathering
    for (var fr = 0; fr < 5; fr++) for (i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-3 + i * 1.2 + (fr % 2) * 0.6, -1.2 + fr * 0.8, 0.5, 0.3, Math.PI - 0.3); ctx.stroke(); }
    sheen(ctx, [[2.6, -0.6, 2.6]], 'rgba(255,255,255,A)', 0.12);
    ctx.restore();
    // head and neck
    var hx = 6.2, hy = -1.6;
    if (o.bare) {                                            // condor: white ruff, bare wrinkled head with a comb
      var RF = new Path2D(); RF.ellipse(4.8, -1, 1.5, 1.9, 0.3, 0, 7);
      coat(ctx, RF, '#ffffff', o.ruff, '#cfcac0', 3.3, -3, 3, 4, 'rgba(180,175,165,0.6)', 5);
      ctx.strokeStyle = '#3a2a2a'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(5.4, -1.4); ctx.quadraticCurveTo(6, -2, 6.6, -2); ctx.stroke();
      var HB = new Path2D(); HB.ellipse(hx + 0.6, hy - 0.4, 1.55, 1.2, -0.1, 0, 7);
      coat(ctx, HB, '#7a4a48', o.head, '#3a2626', hx - 0.8, hy - 1.5, 2.8, 2.2, 'rgba(0,0,0,0.25)', 9);
      ctx.fillStyle = '#4a2a2a'; ctx.beginPath(); ctx.moveTo(hx - 0.2, hy - 1.3); ctx.quadraticCurveTo(hx + 0.6, hy - 2.4, hx + 1.6, hy - 1.4); ctx.quadraticCurveTo(hx + 0.8, hy - 1.1, hx - 0.2, hy - 1.3); ctx.fill();   // comb
      ctx.fillStyle = o.beak; ctx.beginPath(); ctx.moveTo(hx + 1.6, hy - 0.8); ctx.quadraticCurveTo(hx + 2.8, hy - 0.9, hx + 3, hy + 0.2);
      ctx.quadraticCurveTo(hx + 2.6, hy - 0.1, hx + 1.6, hy + 0.1); ctx.closePath(); ctx.fill();
      ellPath(ctx, hx + 0.9, hy - 0.6, 0.2, 0.18); ctx.fillStyle = o.eye; ctx.fill();
      nearWing(); ctx.restore(); return;
    }
    var HP = new Path2D(); HP.moveTo(4.2, -2.2);
    HP.quadraticCurveTo(hx - 0.6, hy - 2.2, hx + 1.2, hy - 1.2);  // crown
    HP.quadraticCurveTo(hx + 1.7, hy - 0.6, hx + 1.6, hy + 0.3);
    HP.quadraticCurveTo(hx + 0.6, hy + 1.4, hx - 1, hy + 1.6);
    HP.quadraticCurveTo(4.8, 0.6, 4.2, -2.2); HP.closePath();
    coat(ctx, HP, lite(o.head, 0.08), o.head, o.headSh || dark(o.head, 0.2), 4, hy - 2.4, 4.2, 4, 'rgba(0,0,0,0.12)', 13);
    if (o.nape) {                                              // golden hackles on the nape
      ctx.save(); ctx.clip(HP); var ng = ctx.createLinearGradient(hx - 1.4, hy - 1.6, hx + 0.6, hy - 0.4);
      ng.addColorStop(0, o.nape); ng.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = ng; ctx.fillRect(4, hy - 3, 4, 3.2); ctx.restore();
    }
    if (o.face) { ctx.save(); ctx.clip(HP); ellPath(ctx, hx + 0.6, hy - 0.3, 1.1, 0.85, 0.2); ctx.fillStyle = o.face; ctx.fill();
      ctx.strokeStyle = 'rgba(200,60,60,0.5)'; ctx.lineWidth = 0.06; for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(hx + 0.1, hy - 0.4 + i * 0.3); ctx.lineTo(hx + 1.2, hy - 0.3 + i * 0.3); ctx.stroke(); } ctx.restore(); }
    // beak
    if (o.macaw) {                                             // a deep curved upper bill over a black lower one
      ctx.fillStyle = o.lower; ctx.beginPath(); ctx.moveTo(hx + 1.2, hy + 0.4); ctx.quadraticCurveTo(hx + 2.2, hy + 0.6, hx + 2.3, hy + 1.3); ctx.quadraticCurveTo(hx + 1.6, hy + 1.6, hx + 1, hy + 1.1); ctx.fill();
      var UB = new Path2D(); UB.moveTo(hx + 1.1, hy - 1); UB.bezierCurveTo(hx + 2.6, hy - 1.3, hx + 3.4, hy + 0.2, hx + 2.6, hy + 1.6);
      UB.quadraticCurveTo(hx + 2.4, hy + 0.6, hx + 1.2, hy + 0.5); UB.closePath();
      coat(ctx, UB, '#fbf6ea', o.beak, '#b8ae98', hx + 1, hy - 1.3, 2.5, 3, null, 0);
    } else {                                                   // raptor: yellow cere, deep hooked bill
      var RB = new Path2D(); RB.moveTo(hx + 1.0, hy - 0.8);
      RB.quadraticCurveTo(hx + 2.4, hy - 1.1, hx + 3.0, hy - 0.2); RB.quadraticCurveTo(hx + 3.3, hy + 0.5, hx + 2.8, hy + 1.0);
      RB.quadraticCurveTo(hx + 2.8, hy + 0.4, hx + 2.3, hy + 0.3); RB.lineTo(hx + 1.1, hy + 0.5); RB.closePath();
      coat(ctx, RB, lite(o.beak, 0.25), o.beak, dark(o.beak, 0.2), hx + 1, hy - 1.1, 2.4, 2.2, null, 0);
      ctx.fillStyle = o.cere; ctx.beginPath(); ctx.moveTo(hx + 0.9, hy - 0.8); ctx.quadraticCurveTo(hx + 1.5, hy - 1.05, hx + 1.8, hy - 0.85); ctx.lineTo(hx + 1.7, hy - 0.1); ctx.lineTo(hx + 1, hy + 0.1); ctx.closePath(); ctx.fill();
      ellPath(ctx, hx + 1.55, hy - 0.5, 0.14, 0.09); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fill();     // nostril
      ctx.fillStyle = dark(o.beak, 0.15); ctx.beginPath(); ctx.moveTo(hx + 1.1, hy + 0.5); ctx.lineTo(hx + 2.4, hy + 0.35); ctx.quadraticCurveTo(hx + 2.2, hy + 0.9, hx + 1.2, hy + 0.9); ctx.closePath(); ctx.fill();   // lower mandible
      if (o.tongue) { ctx.fillStyle = o.tongue; ellPath(ctx, hx + 1.7, hy + 0.55, 0.45, 0.12, -0.1); ctx.fill(); }
      strokeLine(ctx, [[hx + 1, hy + 0.45], [hx + 1.6, hy + 0.5], [hx + 2.3, hy + 0.32]], 'rgba(0,0,0,0.6)', 0.07);
    }
    // eye under a heavy brow (the raptor's scowl)
    ctx.save(); ctx.translate(hx + 0.55, hy - 0.6);
    ellPath(ctx, 0, 0, 0.42, 0.36); ctx.fillStyle = '#141010'; ctx.fill();
    ellPath(ctx, 0, 0.02, 0.33, 0.29); ctx.fillStyle = o.eye; ctx.fill();
    ellPath(ctx, 0.06, 0.02, 0.15, 0.15); ctx.fillStyle = '#0a0606'; ctx.fill();
    ellPath(ctx, -0.08, -0.08, 0.07, 0.06); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
    if (!o.macaw) { ctx.fillStyle = dark(o.headSh || o.head, 0.15); ctx.beginPath(); ctx.moveTo(hx - 0.1, hy - 1.15); ctx.quadraticCurveTo(hx + 0.7, hy - 1.35, hx + 1.3, hy - 0.85); ctx.quadraticCurveTo(hx + 0.6, hy - 0.95, hx - 0.1, hy - 0.85); ctx.fill(); }
    nearWing();
    ctx.restore();
  }

  // ---- a running rooster: full breast, hackles over the shoulders, saddle feathers, arching sickle tail, a jagged comb,
  // wattles, a white or red earlobe, scaled legs with spurs. Facing +x, body about x -5..4, head to x 7.
  var COCKS = {
    GAULOISE: { body: '#1a1412', breast: '#141010', hackle: ['#f0a830', '#d07818', '#a85410'], wing: '#8a3414', wingBar: '#1e3a3a',
                saddle: ['#f0a030', '#c86818'], tail: '#0e1a16', sheen: 'rgba(60,200,150,A)', comb: '#d81828', lobe: '#f4f2ec', leg: '#9aa0a8' },
    BARCELOS: { body: '#141214', breast: '#0e0c0e', hackle: ['#3a3a40', '#1e1e22', '#121214'], wing: '#1a1a1e', wingBar: '#22303a',
                saddle: ['#2e2e34', '#18181c'], tail: '#0c0c10', sheen: 'rgba(80,190,170,A)', comb: '#d81828', lobe: '#d81828', leg: '#3a3a3e' }
  };
  function roosterDraw(ctx, x, y, d, ph, o, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d * (k || 1), k || 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var st = Math.sin(ph), i;
    // legs, mid-stride: thigh feathers, scaled shank, spur, three forward toes
    function leg(a, far) {
      var hx = -0.4 + (far ? -0.6 : 0), hy = 2.4, kx = hx + Math.sin(a) * 1.6, ky = hy + 1.5, fx = kx - Math.sin(a) * 0.4 + Math.sin(a) * 1.2, fy = ky + 2.3;
      var c = far ? dark(o.leg, 0.3) : o.leg;
      ctx.strokeStyle = dark(c, 0.3); ctx.lineWidth = 0.62; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.strokeStyle = c; ctx.lineWidth = 0.46; ctx.stroke();
      ctx.strokeStyle = dark(c, 0.35); ctx.lineWidth = 0.05;
      for (var q = 0; q < 4; q++) { var t = 0.2 + q * 0.2; ctx.beginPath(); ctx.moveTo(kx + (fx - kx) * t - 0.2, ky + (fy - ky) * t); ctx.lineTo(kx + (fx - kx) * t + 0.2, ky + (fy - ky) * t + 0.05); ctx.stroke(); }
      ctx.strokeStyle = c; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(kx + (fx - kx) * 0.7, ky + (fy - ky) * 0.7); ctx.lineTo(kx + (fx - kx) * 0.7 - 0.5, ky + (fy - ky) * 0.7 + 0.1); ctx.stroke();   // spur
      var lift = Math.max(0, Math.sin(a * 2)) * 0.4;
      [[1.1, 0.1 - lift], [0.9, 0.45 - lift], [-0.6, 0.2]].forEach(function (q2) { ctx.lineWidth = 0.26; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + q2[0], fy + q2[1]); ctx.stroke(); });
      var TH = new Path2D(); TH.moveTo(hx - 0.9, hy - 0.4); TH.quadraticCurveTo(kx + 0.5, ky - 0.6, kx + 0.15, ky + 0.2); TH.quadraticCurveTo(kx - 0.5, ky, hx - 1, hy + 0.6); TH.closePath();
      ctx.fillStyle = far ? dark(o.body, 0.3) : o.breast; ctx.fill(TH);          // feathered thigh down to the hock
    }
    leg(-st * 0.6, true);
    // tail: broad black sickles arching up and back with a green sheen, smaller coverts under them
    var tw = Math.sin(ph * 0.5) * 0.3;
    function sickle(ax, ay, cx, cy, ex, ey, w, col) {
      var T = new Path2D(); T.moveTo(ax, ay - w * 0.5); T.quadraticCurveTo(cx, cy - w, ex, ey); T.quadraticCurveTo(cx + 0.4, cy + w * 0.4, ax, ay + w * 0.5); T.closePath();
      var g = ctx.createLinearGradient(ax, ay, ex, ey); g.addColorStop(0, col); g.addColorStop(0.5, lite(col, 0.08)); g.addColorStop(1, col);
      ctx.fillStyle = g; ctx.fill(T);
      ctx.save(); ctx.clip(T); sheen(ctx, [[(ax + ex) / 2, (ay + ey) / 2 - 0.4, 2.2]], o.sheen, 0.5); ctx.restore();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.06; ctx.stroke(T);
    }
    sickle(-4, -0.4, -6.4, -3.2 + tw, -8.4, 1.4 + tw, 1.1, dark(o.tail, 0.2));
    sickle(-4, -0.8, -6.8, -6 + tw, -9.4, -1.6 + tw, 1.3, o.tail);
    sickle(-4.2, -1, -6.4, -8 + tw, -9, -4.4 + tw, 1.3, o.tail);
    sickle(-3.8, -1.2, -5.2, -8.6 + tw, -7.4, -6.6 + tw, 1.1, lite(o.tail, 0.04));
    sickle(-3.6, 0.2, -6, -0.6, -7.4, 1.8, 0.9, o.tail);
    // body: a deep breast, short back, the saddle sloping into the tail
    var B = new Path2D(); B.moveTo(-4.4, -1.6);
    B.quadraticCurveTo(-2, -2.6, 1, -2.2); B.quadraticCurveTo(3.6, -2, 4.2, 0.2);
    B.quadraticCurveTo(4.2, 2.6, 1.6, 3.2); B.quadraticCurveTo(-1.6, 3.4, -3.6, 1.8); B.quadraticCurveTo(-4.8, 0.4, -4.4, -1.6); B.closePath();
    coat(ctx, B, lite(o.body, 0.06), o.body, o.breast, -5, -2.7, 9.4, 6.2, null, 0);
    ctx.save(); ctx.clip(B); sheen(ctx, [[1.6, 0.6, 2.6]], o.sheen, 0.22); ctx.restore();
    // wing: folded on the flank, mahogany coverts with a dark bar, flight feathers below
    var W = new Path2D(); W.moveTo(-2.8, -0.8); W.quadraticCurveTo(0.6, -1.8, 2.8, -0.4); W.quadraticCurveTo(2.2, 1.8, -0.4, 1.8);
    W.quadraticCurveTo(-2.4, 1.6, -3.6, 0.8); W.closePath();
    coat(ctx, W, lite(o.wing, 0.1), o.wing, dark(o.wing, 0.3), -3.6, -1.8, 6.4, 3.6, 'rgba(0,0,0,0.25)', 21);
    ctx.save(); ctx.clip(W);
    ctx.fillStyle = o.wingBar; ctx.beginPath(); ctx.moveTo(-3.6, 0.5); ctx.quadraticCurveTo(0, 0.2, 3, 0.4); ctx.lineTo(3, 0.9); ctx.quadraticCurveTo(0, 0.7, -3.6, 1); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.06;
    for (i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-2.6 + i * 0.9, 1); ctx.quadraticCurveTo(-2.9 + i * 0.9, 1.5, -3.2 + i * 0.9, 1.9); ctx.stroke(); }
    ctx.restore();
    // saddle hackles: long pointed feathers draping from the back over the tail base
    var r7 = rnd(71);
    for (i = 0; i < 18; i++) {
      var sx = -0.8 - i * 0.24 + (r7() - 0.5) * 0.2, sy = -2.1 + i * 0.07, sl = 2 + r7() * 0.8;
      var sg = ctx.createLinearGradient(sx, sy, sx - 1, sy + sl); sg.addColorStop(0, o.saddle[1]); sg.addColorStop(1, o.saddle[0]);
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(sx + 0.22, sy - 0.1); ctx.quadraticCurveTo(sx - 0.5, sy + sl * 0.4, sx - 1.1, sy + sl); ctx.quadraticCurveTo(sx - 0.2, sy + sl * 0.45, sx + 0.22, sy + 0.18); ctx.fill();
    }
    // neck hackles: a cape of long pointed golden feathers flowing down over the shoulders
    var N = new Path2D(); N.moveTo(3, -6.4); N.quadraticCurveTo(1.6, -4.4, 0.4, -2.2); N.lineTo(3.6, -0.6);
    N.quadraticCurveTo(5, -3, 5.2, -5.6); N.closePath();
    coat(ctx, N, o.hackle[1], o.hackle[1], o.hackle[2], 0.4, -6.4, 4.8, 5.8, null, 0);
    var r8 = rnd(83);
    for (i = 0; i < 26; i++) {                               // the cape of fine pointed hackles, light at the tips
      var tq = i / 25, hx = 2.4 + tq * 2.6 + (r8() - 0.5) * 0.3, hy = -6.3 + Math.abs(tq - 0.45) * 0.8, len = 3.6 + r8() * 0.8 - Math.abs(tq - 0.5) * 1.2;
      var ex = hx - 1.6 - (1 - tq) * 0.8, ey = hy + len;
      var hg = ctx.createLinearGradient(hx, hy, ex, ey); hg.addColorStop(0, o.hackle[1]); hg.addColorStop(0.6, o.hackle[i % 2 ? 0 : 1]); hg.addColorStop(1, lite(o.hackle[0], 0.15));
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.moveTo(hx + 0.25, hy); ctx.quadraticCurveTo(hx - 0.3, hy + len * 0.55, ex, ey);
      ctx.quadraticCurveTo(hx + 0.1, hy + len * 0.5, hx + 0.6, hy + 0.15); ctx.fill();
    }
    // head: small, alert, the beak slightly open in a crow
    var hx0 = 4.2, hy0 = -6;
    var H = new Path2D(); H.ellipse(hx0, hy0, 1.35, 1.15, 0.15, 0, 7);
    coat(ctx, H, lite(o.hackle[0], 0.1), o.hackle[0], o.hackle[1], hx0 - 1.4, hy0 - 1.2, 2.8, 2.4, null, 0);
    // comb: a single serrated blade of five points
    var C = new Path2D(); C.moveTo(hx0 - 1.2, hy0 - 0.7);
    var pts = [[hx0 - 1.45, hy0 - 1.8], [hx0 - 0.75, hy0 - 2.5], [hx0 - 0.05, hy0 - 2.75], [hx0 + 0.65, hy0 - 2.55], [hx0 + 1.25, hy0 - 1.95]];
    pts.forEach(function (q, n) {                             // rounded points with notches between them
      var nx = n < pts.length - 1 ? (q[0] + pts[n + 1][0]) / 2 : hx0 + 1.5, ny = n < pts.length - 1 ? (q[1] + pts[n + 1][1]) / 2 + 0.75 : hy0 - 1.1;
      C.quadraticCurveTo(q[0] - 0.35, q[1] - 0.15, q[0], q[1]); C.quadraticCurveTo(q[0] + 0.3, q[1] + 0.05, nx, ny);
    });
    C.quadraticCurveTo(hx0 + 1.6, hy0 - 0.7, hx0 + 1.2, hy0 - 0.8); C.quadraticCurveTo(hx0, hy0 - 1.1, hx0 - 1.2, hy0 - 0.7); C.closePath();
    coat(ctx, C, lite(o.comb, 0.2), o.comb, dark(o.comb, 0.25), hx0 - 1.4, hy0 - 2.8, 3, 2.2, null, 0);
    // beak, open
    ctx.fillStyle = '#e0b048';
    ctx.beginPath(); ctx.moveTo(hx0 + 1.1, hy0 - 0.4); ctx.quadraticCurveTo(hx0 + 2.1, hy0 - 0.3, hx0 + 2.3, hy0 + 0.05); ctx.lineTo(hx0 + 1.2, hy0 + 0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c89838';
    ctx.beginPath(); ctx.moveTo(hx0 + 1.2, hy0 + 0.25); ctx.lineTo(hx0 + 2, hy0 + 0.55); ctx.lineTo(hx0 + 1.1, hy0 + 0.55); ctx.closePath(); ctx.fill();
    // wattles and earlobe
    var WT = new Path2D(); WT.ellipse(hx0 + 0.9, hy0 + 1.3, 0.5, 0.85, -0.1, 0, 7);
    coat(ctx, WT, lite(o.comb, 0.15), o.comb, dark(o.comb, 0.3), hx0 + 0.3, hy0 + 0.4, 1.2, 1.8, null, 0);
    ellPath(ctx, hx0 - 0.25, hy0 + 0.35, 0.36, 0.3); ctx.fillStyle = o.lobe; ctx.fill();
    ctx.fillStyle = 'rgba(200,40,40,0.75)'; ellPath(ctx, hx0 + 0.5, hy0 - 0.15, 0.55, 0.42); ctx.fill();       // bare red face round the eye
    ellPath(ctx, hx0 + 0.55, hy0 - 0.2, 0.22, 0.2); ctx.fillStyle = '#e08a20'; ctx.fill();
    ellPath(ctx, hx0 + 0.58, hy0 - 0.2, 0.1, 0.1); ctx.fillStyle = '#100808'; ctx.fill();
    leg(st * 0.6, false);
    ctx.restore();
  }

  // gallop angles for one leg at phase p: [upper, lower]. front legs fold the lower leg back, hind legs forward.
  function gaitA(p, front, swing, fold) {
    var sw = Math.sin(p), f = Math.max(0, Math.cos(p));
    return front ? [0.12 + sw * swing, 0.12 + sw * swing - f * fold] : [-0.08 - sw * swing, -0.08 - sw * swing + f * fold];
  }
  // soft light on muscle masses: [[x, y, r], ...] inside the current clip
  function sheen(ctx, spots, col, a) {
    spots.forEach(function (q) {
      var rg = ctx.createRadialGradient(q[0] - q[2] * 0.25, q[1] - q[2] * 0.25, q[2] * 0.05, q[0], q[1], q[2]);
      rg.addColorStop(0, col.replace('A', a)); rg.addColorStop(1, col.replace('A', 0));
      ctx.fillStyle = rg; ctx.fillRect(q[0] - q[2], q[1] - q[2], q[2] * 2, q[2] * 2);
    });
  }
  function belly(ctx, x0, x1, y0, y1, a) {           // shadow toward the underside
    var g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + a + ')');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  function strokeLine(ctx, pts, col, w) {            // a quadratic curve through 3 points (muscle and fur lines)
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); ctx.stroke();
  }

  // glazed-ceramic gloss over what is already drawn (the shot's own stamp canvas): a soft highlight up-left, shade low-right
  function glaze(ctx, x, y, r, sy) {
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35 * sy, 0, x - r * 0.35, y - r * 0.35 * sy, r * 0.9);
    g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(0.45, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
    var d = ctx.createRadialGradient(x + r * 0.4, y + r * 0.4 * sy, r * 0.2, x + r * 0.4, y + r * 0.4 * sy, r * 1.1);
    d.addColorStop(0, 'rgba(0,0,30,0.22)'); d.addColorStop(1, 'rgba(0,0,30,0)');
    ctx.fillStyle = d; ctx.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
    ctx.restore();
  }
  // a round animal eye: coloured iris, dark rim, pupil and a glint
  function eyeBall(ctx, x, y, r, iris) {
    ellPath(ctx, x, y, r, r); ctx.fillStyle = iris; ctx.fill();
    ctx.strokeStyle = '#1a1008'; ctx.lineWidth = r * 0.3; ctx.stroke();
    ellPath(ctx, x + r * 0.15, y, r * 0.45, r * 0.55); ctx.fillStyle = '#0c0806'; ctx.fill();
    ellPath(ctx, x - r * 0.22, y - r * 0.3, r * 0.25, r * 0.25); ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  // one tapered feather pointing along `ang`, shaded from c0 at the root to c1 at the tip, with a light shaft
  function feather(ctx, x, y, ang, L, w, c0, c1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.45, -w, L, -w * 0.1); ctx.quadraticCurveTo(L * 0.55, w * 0.9, 0, 0); ctx.closePath();
    var g = ctx.createLinearGradient(0, 0, L, 0); g.addColorStop(0, c0); g.addColorStop(0.55, mix(c0, c1, 0.4)); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(10,6,4,0.6)'; ctx.lineWidth = w * 0.16; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,245,220,0.35)'; ctx.lineWidth = w * 0.1;
    ctx.beginPath(); ctx.moveTo(L * 0.06, 0); ctx.lineTo(L * 0.85, -w * 0.12); ctx.stroke();
    ctx.restore();
  }
  // a spread wing from the shoulder (o.x, o.y): o.n primaries fanned from angle o.a0 to o.a1 with lengths o.L0..o.L1,
  // shorter secondaries over them and a feathered covert patch at the root
  function wingFan(ctx, o) {
    var i, a, t, n = o.n;
    for (i = n - 1; i >= 0; i--) { t = i / (n - 1); a = o.a0 + (o.a1 - o.a0) * t;
      feather(ctx, o.x + Math.cos(a) * (o.r || 1.5), o.y + Math.sin(a) * (o.r || 1.5), a, o.L0 + (o.L1 - o.L0) * t, o.w, o.base, o.tip); }
    for (i = n - 1; i >= 0; i--) { t = i / (n - 1); a = o.a0 + (o.a1 - o.a0) * t;
      feather(ctx, o.x, o.y, a, (o.L0 + (o.L1 - o.L0) * t) * 0.6, o.w * 1.2, lite(o.base, 0.08), o.mid || o.base); }
    var am = (o.a0 + o.a1) / 2, cl = o.cov || 4.5;
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(am);
    ellPath(ctx, cl * 0.42, 0, cl * 0.6, o.w * 1.6);
    tilePath(ctx, o.cover || o.base, [o.mid || o.base], 0.9, -1, -o.w * 2, cl * 1.4, o.w * 4, 5, 'feather');
    ctx.restore();
  }

  // ------------------------------------------------------------ ATLAS LION ROAR: a charging Barbary lion, dark mane down to the belly
  FX.ATLAS = {
    zoom: 2.4,
    tint: '#ffe0a0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 7, y: b.y + U.rand(-2, 2), z: U.rand(2, 6), vx: -s.dir * U.rand(0.2, 0.6), vy: U.rand(-0.3, 0.3), vz: U.rand(0, 0.4),
        life: 14, float: true, fade: true, size: 1.5, color: U.chance(0.5) ? '#e0b030' : '#c08020' });   // golden ceramic dust off the shoulders
      if (s.t % 5 === 0) particle(m, { x: b.x - s.dir * 4, y: b.y, z: 0.5, vx: -s.dir * U.rand(0.4, 1), vy: U.rand(-0.5, 0.5), vz: U.rand(0.5, 1.2),
        life: 12, size: 1.5, color: m.dustColor ? m.dustColor() : '#a08060' });   // turf kicked up
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [ZG.gold, ZG.ochre, ZG.obsidian]); return; }
      catDraw(ctx, sx, sy, s.dir, m.tick * 1.1, CATS.ATLAS, 0.8);
    }
  };

  // ------------------------------------------------------------ BERRAD POUR: a silver, cobalt and emerald teapot pouring mint tea
  function berradDraw(ctx, x, y, d, tilt, pour, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(tilt); ctx.lineCap = 'round';
    ctx.strokeStyle = ZG.silver; ctx.lineWidth = 1.1;     // handle at the back
    ctx.beginPath(); ctx.moveTo(-4.6, -2.5); ctx.quadraticCurveTo(-8.5, -1, -4.6, 2.6); ctx.stroke();
    ctx.lineWidth = 1.3;                                  // the long spout
    ctx.beginPath(); ctx.moveTo(4, 1.5); ctx.quadraticCurveTo(7.5, 0.5, 9.5, -3.5); ctx.stroke();
    ellPath(ctx, 0, 0.8, 5.2, 4.2);                       // the faceted body: bands of cobalt and emerald
    tilePath(ctx, ZG.silver, [ZG.cobalt, ZG.emerald], 1.4, -6, -4, 12, 10, 2, 'metal');
    ctx.fillStyle = ZG.cobalt; ctx.fillRect(-5, 1.6, 10, 0.9);
    ctx.fillStyle = ZG.brass; ctx.fillRect(-3.4, 4.6, 6.8, 0.9);   // foot
    ellPath(ctx, 0, -3.6, 3, 1.5); ctx.fillStyle = '#b8c2ce'; ctx.fill();   // lid
    ellPath(ctx, 0, -5.4, 0.8, 0.9); ctx.fillStyle = ZG.brass; ctx.fill(); // knob
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-2.8, -1.5, 0.7, 2.2);         // shine
    ctx.restore();
    if (!pour) return;
    var tx = x + d * 9.5 * Math.cos(tilt) + 3.5 * Math.sin(tilt) * d, ty = y - 3.5 * Math.cos(tilt) + 9.5 * Math.sin(tilt);
    for (var i = 0; i < 9; i++) {                         // the arcing amber stream, with mint leaves
      var f = i / 8, sxx = tx + d * f * 5, syy = ty + f * f * 12 + Math.sin(t * 0.9 + i) * 0.3;
      ctx.fillStyle = i % 3 === 2 ? ZG.mint : (i % 2 ? ZG.tea : '#f4c060');
      ctx.fillRect(sxx - 0.6, syy - 0.6, 1.2, 1.2);
    }
  }
  FX.BERRAD = {
    zoom: 2.4,
    tint: '#d0fff0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 4 === 0) particle(m, { x: b.x, y: b.y + U.rand(-2, 2), z: b.z + 6, vx: U.rand(-0.2, 0.2), vy: 0, vz: 0.35, life: 14, float: true, fade: true, size: 2, color: '#f4f8f4' });   // steam puffs
      if (s.poured && s.t % 2 === 0) particle(m, { x: b.x + U.rand(-2, 2), y: b.y + U.rand(-2, 2), z: Math.max(0, b.z - 4), vx: U.rand(-0.3, 0.3), vy: U.rand(-0.3, 0.3), vz: -0.6,
        life: 12, size: 1.5, color: U.chance(0.3) ? '#40c878' : '#e09a30' });   // sparkling tea and mint drops
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [ZG.silver, ZG.cobalt, ZG.emerald]); return; }
      var tilt = s.poured ? 0.55 : Math.sin(s.t * 0.15) * 0.12;
      berradDraw(ctx, sx, sy, s.dir, tilt, !!s.poured, m.tick);
    }
  };

  // ------------------------------------------------------------ KOUMMYA SLASH: a J-shaped dagger in silver, brass and emerald
  function koummyaDraw(ctx, x, y, d, rot) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(rot); ctx.lineJoin = 'round';
    ctx.beginPath();                                      // the curved blade: straight, then hooks up into the J
    ctx.moveTo(-1, -1.1); ctx.lineTo(6, -1.1); ctx.quadraticCurveTo(10.5, -1.1, 11, -5.2);
    ctx.lineTo(9.8, -4.6); ctx.quadraticCurveTo(9.6, 1.2, 5.6, 1.2); ctx.lineTo(-1, 1.2); ctx.closePath();
    ctx.fillStyle = ZG.silver; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, -0.8, 6, 0.45);   // the edge glint
    ctx.fillStyle = '#8e98a6'; ctx.fillRect(0, 0.45, 5.6, 0.45);
    ctx.fillStyle = ZG.brass; ctx.fillRect(-2.4, -2.4, 1.6, 4.8);   // engraved brass guard
    ctx.fillStyle = '#8a6a20'; ctx.fillRect(-2, -1.6, 0.4, 3.2);
    ctx.beginPath(); ctx.moveTo(-2.4, -1.2); ctx.lineTo(-8, -1.6); ctx.lineTo(-8.8, 0); ctx.lineTo(-8, 1.6); ctx.lineTo(-2.4, 1.2); ctx.closePath();
    tilePath(ctx, ZG.emerald, ['#2aa860', '#106030'], 1.1, -9, -2, 7, 4, 4, 'glaze');   // emerald tile hilt
    ellPath(ctx, -9.2, 0, 1.3, 1.6); ctx.fillStyle = ZG.brass; ctx.fill();   // pommel
    ctx.restore();
  }
  FX.KOUMMYA = {
    zoom: 2.4,
    tint: '#e8f0f8',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 5, y: b.y + U.rand(-1.5, 1.5), z: b.z + U.rand(-1, 2), vx: -s.dir * 0.3, vy: U.rand(-0.4, 0.4), vz: U.rand(-0.1, 0.3),
        life: 10, float: true, fade: true, size: 1.2, color: s.t % 4 ? '#e0e8f4' : '#c8a040' });   // silver crescent sparks
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail, n = tr.length; if (n < 6) return;
      for (var i = Math.max(1, n - 10); i < n; i++) {   // the slash arc traced on the grass
        var p0 = tp(tr[i - 1], camX, ox, oy), p1 = tp(tr[i], camX, ox, oy);
        ctx.globalAlpha = 0.15 + 0.5 * (i - n + 10) / 10;
        line(ctx, p0[0], p0[1], p1[0], p1[1], '#e8f0ff', 0.8);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [ZG.silver, ZG.brass, ZG.emerald]); return; }
      var rot = s.hooked ? -0.35 : 0.12;                  // tips inward as it hooks
      koummyaDraw(ctx, sx, sy, s.dir, rot);
    }
  };

  // ------------------------------------------------------------ ZELLIGE STAR DISC: a spinning eight-pointed tile medallion
  function zelligeDraw(ctx, x, y, a, chipped) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1, 0.72);   // spinning flat, seen at an angle
    function star(r1, r2, c) {
      ctx.beginPath();
      for (var i = 0; i < 16; i++) { var ang = i * Math.PI / 8, r = i % 2 ? r2 : r1; if (i) ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.moveTo(r, 0); }
      ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    }
    var R0 = 8.2 - chipped * 0.6;
    star(R0 + 0.7, 5.4, ZG.grout);                        // grout edge
    star(R0, 4.9, ZG.cobalt);
    for (var i = 0; i < 8; i++) {                         // a tile in each point, alternating colours
      var ang = i * Math.PI / 4;
      ctx.fillStyle = i % 2 ? ZG.emerald : ZG.ochre;
      ctx.beginPath(); ctx.moveTo(Math.cos(ang) * (R0 - 1.2), Math.sin(ang) * (R0 - 1.2));
      ctx.lineTo(Math.cos(ang + 0.24) * 4.6, Math.sin(ang + 0.24) * 4.6); ctx.lineTo(Math.cos(ang - 0.24) * 4.6, Math.sin(ang - 0.24) * 4.6);
      ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); for (var k = 0; k < 8; k++) { var b8 = k * Math.PI / 4 + Math.PI / 8; if (k) ctx.lineTo(Math.cos(b8) * 4.2, Math.sin(b8) * 4.2); else ctx.moveTo(Math.cos(b8) * 4.2, Math.sin(b8) * 4.2); }
    ctx.closePath(); ctx.fillStyle = ZG.emerald; ctx.fill();   // the inner octagon
    star(3.4, 1.9, ZG.ivory);                             // ivory inner star
    ellPath(ctx, 0, 0, 1.1, 1.1); ctx.fillStyle = ZG.gold; ctx.fill();
    ctx.restore();
    glaze(ctx, x, y, 8.6, 0.72);
  }
  FX.ZELLIGE = {
    zoom: 2.2,
    tint: '#c0d0ff',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 4, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-2, 2), vx: -s.dir * 0.4, vy: U.rand(-0.5, 0.5), vz: U.rand(0, 0.4),
        life: 10, float: true, fade: true, size: 1.2, color: ['#ffffff', '#a0c0ff', '#e0c060'][s.t % 3] });   // glaze glints
    },
    behind: function (ctx, m, b, sx, sy) {
      ctx.globalAlpha = 0.18; disc(ctx, sx, sy, 7, '#80a0ff'); ctx.globalAlpha = 1;   // the spin blur
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [ZG.cobalt, ZG.emerald, ZG.ochre, ZG.ivory]); return; }
      zelligeDraw(ctx, sx, sy, m.tick * 0.8 * s.dir, Math.min(3, s.sheared || 0));
    }
  };

  // ================================================================ Egypt: mosaic morphs in gold, limestone, lapis and turquoise
  var EG = { gold: '#e8b828', dgold: '#a87810', obsidian: '#18120e', crimson: '#c8161f', white: '#f4f0e6', lime: '#e8dcb8',
             sand: '#d8b878', ochre: '#b88838', lapis: '#2448a8', turq: '#30c0c0', bronze: '#c07a30', electrum: '#e8d890' };

  // ------------------------------------------------------------ EAGLE OF SALADIN DIVE: a steppe eagle diving
  FX.EAGLE = {
    zoom: 2.4,
    tint: '#fff0b0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) [-1, 1].forEach(function (k) {     // sand contrails off both wingtips
        particle(m, { x: b.x - s.dir * 8, y: b.y + k * 5, z: b.z + 6, vx: -s.dir * U.rand(0.2, 0.5), vy: k * 0.15, vz: U.rand(-0.1, 0.1),
          life: 12, float: true, fade: true, size: 1.2, color: U.chance(0.4) ? '#ffd860' : '#e8d8a8' });
      });
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [EG.gold, EG.obsidian, EG.crimson, EG.white]); return; }
      var rot = s.swooped ? 0.38 : -0.12, flap = s.swooped ? -1.5 : Math.sin(m.tick * 0.5) * 1.6;
      birdDraw(ctx, sx, sy, s.dir, m.tick * 0.5, BIRDS.STEPPE, 0.95, s.swooped ? 0.38 : -0.08);
    }
  };

  // ------------------------------------------------------------ GREAT PYRAMID RAM: a faceted limestone pyramid with a blazing gold cap
  function pyramidDraw(ctx, x, y, d, t) {
    ctx.save(); ctx.translate(x, y + 4); ctx.scale(d, 1);
    var H = 15, W = 11;
    ctx.beginPath(); ctx.moveTo(-W, 0); ctx.lineTo(1.5, -H); ctx.lineTo(1.5, 2.4); ctx.lineTo(-W + 2, 2.4); ctx.closePath();
    var lg = ctx.createLinearGradient(-W, 0, 1.5, -H); lg.addColorStop(0, '#d8c898'); lg.addColorStop(1, '#fbf2d8');
    ctx.fillStyle = lg; ctx.fill();                        // the lit face
    ctx.beginPath(); ctx.moveTo(1.5, -H); ctx.lineTo(W, 0); ctx.lineTo(W - 2, 2.4); ctx.lineTo(1.5, 2.4); ctx.closePath();
    var sg = ctx.createLinearGradient(1.5, 0, W, 0); sg.addColorStop(0, '#c09048'); sg.addColorStop(1, '#7a5420');
    ctx.fillStyle = sg; ctx.fill();                        // the shaded face
    ctx.save(); ctx.beginPath(); ctx.moveTo(-W, 0); ctx.lineTo(1.5, -H); ctx.lineTo(W, 0); ctx.lineTo(W - 2, 2.4); ctx.lineTo(-W + 2, 2.4); ctx.closePath(); ctx.clip();
    for (var r = 0; r < 7; r++) {                          // stepped courses and block joints
      var yy = 2.4 - r * 2.4; ctx.fillStyle = 'rgba(80,50,10,0.45)'; ctx.fillRect(-W, yy - 0.3, 2 * W, 0.35);
      for (var c = -W + (r % 2) * 1.5; c < W; c += 3) ctx.fillRect(c, yy - 2.4, 0.25, 2.1);
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var h = 0; h < 6; h++) {                          // turquoise hieroglyph inlays (ankh, eye, reed), glowing in turn
      var hx = -6 + (h % 3) * 2.6 + (h > 2 ? 1.3 : 0), hy = -3 - (h > 2 ? 3.6 : 0), lit = (h + (t >> 3)) % 3 === 0;
      ctx.strokeStyle = lit ? '#b0fff8' : EG.turq; ctx.lineWidth = 0.32;
      if (lit) { ctx.save(); ctx.globalAlpha = 0.35; ellPath(ctx, hx + 0.4, hy + 0.9, 1.3, 1.3); ctx.fillStyle = '#a0fff4'; ctx.fill(); ctx.restore(); }
      ctx.beginPath();
      if (h % 3 === 0) { ctx.ellipse(hx + 0.4, hy + 0.35, 0.35, 0.45, 0, 0, 7); ctx.moveTo(hx + 0.4, hy + 0.8); ctx.lineTo(hx + 0.4, hy + 1.9);
        ctx.moveTo(hx - 0.15, hy + 1.05); ctx.lineTo(hx + 0.95, hy + 1.05); }
      else if (h % 3 === 1) { ctx.ellipse(hx + 0.45, hy + 0.9, 0.65, 0.32, 0, 0, 7); ctx.moveTo(hx + 0.45, hy + 1.2); ctx.lineTo(hx + 0.3, hy + 1.8);
        ctx.moveTo(hx + 0.8, hy + 1.15); ctx.quadraticCurveTo(hx + 1.2, hy + 1.8, hx + 0.9, hy + 1.9); }
      else { ctx.moveTo(hx + 0.4, hy + 1.9); ctx.lineTo(hx + 0.4, hy); ctx.quadraticCurveTo(hx + 1, hy + 0.3, hx + 0.6, hy + 0.8); }
      ctx.stroke();
    }
    ctx.restore();
    var glow = 0.55 + 0.3 * Math.sin(t * 0.4);
    ctx.globalAlpha = glow * 0.5; ellPath(ctx, 1.5, -H + 1.5, 4.2, 4.2); ctx.fillStyle = '#ffe680'; ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.moveTo(-1.6, -H + 3.6); ctx.lineTo(1.5, -H); ctx.lineTo(4.4, -H + 3.6); ctx.closePath();
    var pg = ctx.createLinearGradient(-1.6, -H, 4.4, -H + 3.6); pg.addColorStop(0, '#fff4b0'); pg.addColorStop(1, EG.gold);
    ctx.fillStyle = pg; ctx.fill();                        // the golden pyramidion
    ctx.beginPath(); ctx.moveTo(1.5, -H); ctx.lineTo(4.4, -H + 3.6); ctx.lineTo(1.5, -H + 3.6); ctx.closePath(); ctx.fillStyle = EG.dgold; ctx.fill();
    ctx.restore();
  }
  FX.PYRAMID = {
    zoom: 2.3,
    tint: '#fff0c8',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * U.rand(2, 9), y: b.y + U.rand(-5, 5), z: 0.5, vx: U.rand(-0.6, 0.6) - s.dir * 0.3, vy: U.rand(-0.7, 0.7), vz: U.rand(0.5, 1.4),
        life: 16, size: 2, color: U.chance(0.5) ? '#d8b878' : '#a88848' });   // chunky desert dust under the base
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [EG.lime, EG.ochre, EG.gold, EG.turq]); return; }
      pyramidDraw(ctx, sx, sy, s.dir, m.tick);
    }
  };

  // ------------------------------------------------------------ GOLDEN SCARAB ROLL: a sacred scarab beetle pushing the sun disc
  function scarabDraw(ctx, x, y, d, t, open) {
    // The sacred scarab (Scarabaeus sacer) seen from above: a rake-toothed head, a broad finely granulated pronotum, ribbed
    // wing cases with a blue-black metallic gloss, six spiny legs (the front pair toothed for digging), pushing the sun
    // disc as Khepri does. open: wing cases raised and the veined flight wings out.
    ctx.save(); ctx.translate(x, y + 0.5); ctx.scale(d, 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var i, BK = '#121418', SH = 'rgba(120,170,230,A)';
    // legs: segmented, spiny, scuttling
    function leg(ax, ay, side, a1, l1, a2, l2, w, front) {
      var kx = ax + Math.cos(a1) * l1, ky = ay + Math.sin(a1) * l1 * side, fx = kx + Math.cos(a2) * l2, fy = ky + Math.sin(a2) * l2 * side;
      ctx.strokeStyle = '#06070a'; ctx.lineWidth = w + 0.2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.strokeStyle = '#2a2e36'; ctx.lineWidth = w; ctx.stroke();
      ctx.strokeStyle = 'rgba(160,190,230,0.35)'; ctx.lineWidth = w * 0.3; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(kx, ky); ctx.stroke();
      ctx.strokeStyle = '#06070a'; ctx.lineWidth = 0.16;                       // spines / digging teeth on the tibia
      var n = front ? 4 : 3;
      for (var q = 1; q <= n; q++) {
        var tx = kx + (fx - kx) * q / (n + 0.5), ty = ky + (fy - ky) * q / (n + 0.5);
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + (front ? 0.5 : -0.3), ty + side * (front ? 0.55 : 0.4)); ctx.stroke();
      }
      ctx.strokeStyle = '#2a2e36'; ctx.lineWidth = w * 0.45; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(a2) * 0.8, fy + Math.sin(a2) * 0.8 * side); ctx.stroke();   // tarsus
    }
    var sc = [Math.sin(t * 1.6), Math.sin(t * 1.6 + 2.1), Math.sin(t * 1.6 + 4.2)];
    for (var side = -1; side <= 1; side += 2) {
      var k = side < 0 ? 0 : Math.PI;
      leg(3.4, 1.4 * side, side, 0.9 + sc[0] * 0.15 * side, 2, 0.15 + sc[0] * 0.2, 2.4, 0.62, true);      // fore legs reach for the disc
      leg(0.4, 2.2 * side, side, 1.6 + sc[1] * 0.25, 2.2, 2.3 + sc[1] * 0.2, 2.6, 0.5, false);           // middle
      leg(-2.2, 2.2 * side, side, 2.2 + sc[2] * 0.2, 2.6, 2.7 + sc[2] * 0.2, 3.2, 0.5, false);           // hind, long
    }
    if (open) {                                            // flight wings: veined amber membranes
      for (var sd = -1; sd <= 1; sd += 2) {
        ctx.save(); ctx.translate(-0.6, sd * 0.4); ctx.rotate(sd * 2.55);
        var MW = new Path2D(); MW.moveTo(0, 0); MW.bezierCurveTo(3, -2.2, 8.8, -1.6, 10, 0.4); MW.bezierCurveTo(8, 2, 3, 1.6, 0, 0.6); MW.closePath();
        ctx.fillStyle = 'rgba(200,150,80,0.42)'; ctx.fill(MW); ctx.strokeStyle = 'rgba(80,50,20,0.7)'; ctx.lineWidth = 0.1; ctx.stroke(MW);
        ctx.beginPath(); ctx.moveTo(0.4, 0.1); ctx.quadraticCurveTo(5, -1.2, 9.4, 0.1); ctx.moveTo(1.4, 0.4); ctx.quadraticCurveTo(5, 0.6, 8.4, 1); ctx.moveTo(3, -0.4); ctx.lineTo(6, 0.9); ctx.stroke();
        ctx.restore();
      }
    }
    // wing cases (elytra): two domed halves, ribbed lengthwise; lifted and splayed when open
    function elytron(sd) {
      ctx.save();
      if (open) { ctx.translate(0.6, sd * 0.6); ctx.rotate(-sd * 0.5); ctx.scale(1, 0.8); }
      var E = new Path2D(); E.moveTo(1.4, 0); E.lineTo(1.4, sd * 3.3);
      E.bezierCurveTo(-1.6, sd * 3.7, -5.8, sd * 3.2, -6.4, sd * 0.3); E.lineTo(-6.4, 0); E.closePath();
      var g = ctx.createLinearGradient(0, 0, 0, sd * 3.6); g.addColorStop(0, '#2a3040'); g.addColorStop(0.45, BK); g.addColorStop(1, '#06070a');
      ctx.fillStyle = g; ctx.fill(E);
      ctx.save(); ctx.clip(E);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.1;                 // the striae
      for (var q = 1; q <= 5; q++) { ctx.beginPath(); ctx.moveTo(1.4, sd * q * 0.6); ctx.quadraticCurveTo(-2.4, sd * (q * 0.62 + 0.15), -6.2, sd * q * 0.2); ctx.stroke(); }
      sheen(ctx, [[-1.8, sd * 1.3, 2.6]], SH, 0.5);
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ellPath(ctx, -1.2, sd * 1.1, 1.6, 0.22, sd * 0.08); ctx.fill();   // the gloss highlight
      ctx.restore();
      ctx.strokeStyle = '#030305'; ctx.lineWidth = 0.14; ctx.stroke(E);
      ctx.restore();
    }
    elytron(-1); elytron(1);
    // pronotum: a broad rounded shield, finely granular, with a gloss on its dome
    var PN = new Path2D(); PN.moveTo(1.3, -3.2); PN.bezierCurveTo(2.6, -3.9, 4.8, -3.3, 5.2, -1.8);
    PN.lineTo(5.2, 1.8); PN.bezierCurveTo(4.8, 3.3, 2.6, 3.9, 1.3, 3.2); PN.closePath();
    var pg = ctx.createRadialGradient(3, -1, 0.3, 3.2, 0, 3.6); pg.addColorStop(0, '#323848'); pg.addColorStop(0.6, BK); pg.addColorStop(1, '#050608');
    ctx.fillStyle = pg; ctx.fill(PN);
    ctx.save(); ctx.clip(PN); ctx.fillStyle = 'rgba(0,0,0,0.5)';
    var r9 = rnd(91); for (i = 0; i < 40; i++) { ellPath(ctx, 1.4 + r9() * 3.8, -3 + r9() * 6, 0.09, 0.09); ctx.fill(); }   // granules
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ellPath(ctx, 3, -1.4, 1, 0.35, -0.2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#030305'; ctx.lineWidth = 0.14; ctx.stroke(PN);
    // head: the flat clypeus fanned into six rake teeth, small eyes at the sides
    var HD = new Path2D(); HD.moveTo(5.1, -1.9); HD.quadraticCurveTo(6.4, -2.6, 7.4, -1.9);
    var teeth = [[7.9, -1.6], [8.3, -0.9], [8.5, -0.2], [8.5, 0.2], [8.3, 0.9], [7.9, 1.6]];
    teeth.forEach(function (q, n) { HD.lineTo(q[0], q[1]); HD.lineTo(q[0] - 0.35, q[1] + (n < 3 ? 0.35 : -0.35) * (n === 2 || n === 3 ? 0.2 : 1)); });
    HD.quadraticCurveTo(6.4, 2.6, 5.1, 1.9); HD.closePath();
    var hg = ctx.createRadialGradient(6.2, -0.6, 0.2, 6.4, 0, 2.6); hg.addColorStop(0, '#2c3242'); hg.addColorStop(1, '#07080a');
    ctx.fillStyle = hg; ctx.fill(HD); ctx.strokeStyle = '#030305'; ctx.lineWidth = 0.12; ctx.stroke(HD);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ellPath(ctx, 6.4, -0.8, 0.7, 0.22); ctx.fill();
    ctx.fillStyle = '#3a2a20'; ellPath(ctx, 5.5, -2, 0.3, 0.22); ctx.fill(); ellPath(ctx, 5.5, 2, 0.3, 0.22); ctx.fill();
    // the sun disc Khepri rolls ahead of him
    var gl = 0.6 + 0.4 * Math.sin(t * 0.6);
    var sg = ctx.createRadialGradient(10.8, 0, 0.3, 10.8, 0, 3.4);
    sg.addColorStop(0, 'rgba(255,240,170,' + (0.95 * gl) + ')'); sg.addColorStop(0.45, 'rgba(255,200,60,' + (0.6 * gl) + ')'); sg.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = sg; ctx.fillRect(7.2, -3.6, 7.4, 7.2);
    var dg = ctx.createRadialGradient(10.3, -0.5, 0.2, 10.8, 0, 1.7); dg.addColorStop(0, '#fff4c0'); dg.addColorStop(0.6, '#ffc830'); dg.addColorStop(1, '#d08a10');
    ellPath(ctx, 10.8, 0, 1.7, 1.7); ctx.fillStyle = dg; ctx.fill();
    ctx.restore();
  }
  FX.SCARAB = {
    zoom: 2.4,
    tint: '#c0d8ff',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % (s.burst ? 1 : 3) === 0) particle(m, { x: b.x - s.dir * 6, y: b.y + U.rand(-2, 2), z: 0.6, vx: -s.dir * U.rand(0.2, s.burst ? 1.2 : 0.5), vy: U.rand(-0.3, 0.3), vz: U.rand(0.1, 0.5),
        life: 10, float: true, fade: true, size: 1.2, color: s.burst ? (U.chance(0.5) ? '#ffd040' : '#40c8d0') : '#e8d070' });   // golden sparkles
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [EG.lapis, EG.turq, EG.gold]); return; }
      scarabDraw(ctx, sx, sy, s.dir, m.tick, !!s.burst);
    }
  };

  // ------------------------------------------------------------ KHOPESH HOOK: a bronze sickle-sword with lapis inlay, spinning flat
  function khopeshDraw(ctx, x, y, a) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.75); ctx.rotate(a); ctx.lineJoin = 'round';
    ctx.fillStyle = EG.lapis; ctx.fillRect(-9, -0.9, 4.2, 1.8);   // lapis grip with gold bands
    ctx.fillStyle = EG.gold; ctx.fillRect(-9.4, -1.1, 0.8, 2.2); ctx.fillRect(-7.2, -1.1, 0.5, 2.2); ctx.fillRect(-5, -1.3, 0.8, 2.6);
    ctx.fillStyle = EG.bronze; ctx.fillRect(-4.2, -0.8, 4.4, 1.6);   // the straight neck
    ctx.beginPath();                                      // the great sickle: outer edge sweeps round, inner edge hollow
    ctx.moveTo(0, -0.9); ctx.bezierCurveTo(4, -6.2, 11, -5.6, 10.4, 1.4);
    ctx.quadraticCurveTo(9.6, 4.6, 6.6, 4.4);
    ctx.bezierCurveTo(8.4, 1.6, 6.8, -2.4, 2.2, 0.9); ctx.closePath();
    ctx.fillStyle = EG.bronze; ctx.fill();
    ctx.strokeStyle = EG.electrum; ctx.lineWidth = 0.6;   // the bright electrum edge
    ctx.beginPath(); ctx.moveTo(0.4, -1.2); ctx.bezierCurveTo(4, -6.2, 11, -5.6, 10.4, 1.4); ctx.stroke();
    ctx.fillStyle = EG.lapis; ctx.fillRect(4.6, -3, 2.4, 0.7); ctx.fillStyle = EG.turq; ctx.fillRect(7.2, -2.6, 1.2, 0.7);   // inlay
    ctx.fillStyle = '#ffffff'; ctx.fillRect(8.8, -2.2, 0.6, 0.6);
    ctx.restore();
  }
  FX.KHOPESH = {
    zoom: 2.3,
    tint: '#ffe0b0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x + U.rand(-4, 4), y: b.y + U.rand(-3, 3), z: b.z + U.rand(-1, 2), vx: -s.dir * 0.3, vy: U.rand(-0.3, 0.3), vz: U.rand(0, 0.3),
        life: 9, float: true, fade: true, size: 1.1, star: s.t % 4 === 0, color: s.t % 4 ? '#ffd860' : '#ffffff' });   // gold edge sparks
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail, n = tr.length; if (n < 6) return;
      for (var i = Math.max(1, n - 10); i < n; i++) {     // the hooked arc traced in gold
        var p0 = tp(tr[i - 1], camX, ox, oy), p1 = tp(tr[i], camX, ox, oy);
        ctx.globalAlpha = 0.15 + 0.5 * (i - n + 10) / 10;
        line(ctx, p0[0], p0[1], p1[0], p1[1], '#ffd070', 0.8);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [EG.bronze, EG.electrum, EG.lapis]); return; }
      khopeshDraw(ctx, sx, sy, m.tick * 0.7 * s.dir);
    }
  };

  // ================================================================ Iran: moarraq tile-mosaic morphs
  var IR = { pale: '#f0d890', gold: '#e0a830', ochre: '#b87820', jet: '#141414', turq: '#30b8c0', crimson: '#a81830',
             indigo: '#2a2a78', brass: '#c89838', cobalt: '#2850c0', slate: '#6a7078', olive: '#6a6a3a', burnt: '#a8682c' };

  // ------------------------------------------------------------ ASIATIC CHEETAH DASH: a sprinting cheetah, stretched flat out
  FX.CHEETAH = {
    zoom: 2.4,
    tint: '#fff0c0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 9, y: b.y + U.rand(-2, 2), z: U.rand(0.5, 3), vx: -s.dir * U.rand(0.3, 0.8), vy: U.rand(-0.3, 0.3), vz: U.rand(0.1, 0.5),
        life: 10, float: true, fade: true, size: 1.3, color: U.chance(0.6) ? '#e8b050' : '#40c8d0' });   // amber dust, turquoise streaks
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail, n = tr.length; if (n < 4) return;
      for (var i = Math.max(1, n - 8); i < n; i++) {     // turquoise streak-lines off the flanks
        var p0 = tp(tr[i - 1], camX, ox, oy), p1 = tp(tr[i], camX, ox, oy);
        ctx.globalAlpha = 0.1 + 0.4 * (i - n + 8) / 8;
        line(ctx, p0[0], p0[1] - 2, p1[0], p1[1] - 2, '#40d0d8', 0.6); line(ctx, p0[0], p0[1] + 2, p1[0], p1[1] + 2, '#40d0d8', 0.6);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [IR.pale, IR.ochre, IR.jet]); return; }
      catDraw(ctx, sx, sy, s.dir, m.tick * 1.4, CATS.CHEETAH, 0.78);
    }
  };

  // ------------------------------------------------------------ PERSIAN CARPET GLIDE: a rippling patterned carpet with tassels
  function carpetDraw(ctx, x, y, t) {
    ctx.save(); ctx.translate(x, y);
    var W = 11, H = 6, N = 10;
    function edge(f, side) { return side * H * 0.5 + Math.sin(t * 0.5 + f * 5) * 1.2 - f * 0.8; }   // the ripple
    ctx.beginPath();
    for (var i = 0; i <= N; i++) { var f = i / N; ctx.lineTo(-W + 2 * W * f, edge(f, -1)); }
    for (var j = N; j >= 0; j--) { var f2 = j / N; ctx.lineTo(-W + 2 * W * f2, edge(f2, 1)); }
    ctx.closePath();
    tilePath(ctx, IR.crimson, ['#7a1020'], 1.2, -W - 1, -H - 3, 2 * W + 2, 2 * H + 6, 2, 'fabric');   // the woven field
    ctx.save(); ctx.clip();
    function lozenge(cx, cy, rx, ry, col, line) {
      ctx.beginPath(); ctx.moveTo(cx, cy - ry); ctx.lineTo(cx + rx, cy); ctx.lineTo(cx, cy + ry); ctx.lineTo(cx - rx, cy); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); if (line) { ctx.strokeStyle = line; ctx.lineWidth = 0.22; ctx.stroke(); }
    }
    ctx.save(); ctx.translate(0, -0.4);                   // borders follow the ripple roughly: drawn on a gently skewed frame
    ctx.fillStyle = IR.indigo; ctx.fillRect(-W - 1, -H - 3, 2 * W + 2, 3.3); ctx.fillRect(-W - 1, H - 1.4, 2 * W + 2, 4);   // border bands
    ctx.fillRect(-W - 1, -H - 3, 2.4, 2 * H + 6); ctx.fillRect(W - 1.4, -H - 3, 2.6, 2 * H + 6);
    ctx.strokeStyle = IR.gold; ctx.lineWidth = 0.22; ctx.setLineDash([0.5, 0.4]);   // stitched gold guard lines
    ctx.strokeRect(-W + 1.6, -H + 0.6, 2 * W - 3.2, 2 * H - 2.2); ctx.setLineDash([]);
    ctx.strokeStyle = IR.turq; ctx.lineWidth = 0.25; ctx.beginPath();   // a fine zigzag in the top and bottom borders
    for (var k = -W + 1; k <= W - 1; k += 0.8) { ctx.lineTo(k, -H + 1.6 + ((k * 1.25 | 0) % 2 ? 0.35 : -0.35)); } ctx.stroke();
    ctx.beginPath(); for (k = -W + 1; k <= W - 1; k += 0.8) { ctx.lineTo(k, H - 0.4 + ((k * 1.25 | 0) % 2 ? 0.35 : -0.35)); } ctx.stroke();
    ctx.restore();
    lozenge(0, 0, 4, 3, IR.gold, '#5a3a10');               // the central medallion: gold, indigo, turquoise, a crimson heart
    lozenge(0, 0, 2.9, 2.15, IR.indigo);
    for (var pt = 0; pt < 4; pt++) { var pa = pt * Math.PI / 2; ellPath(ctx, Math.cos(pa) * 1.5, Math.sin(pa) * 1.1, 0.55, 0.4, pa); ctx.fillStyle = IR.turq; ctx.fill(); }
    lozenge(0, 0, 0.9, 0.7, IR.crimson, IR.gold);
    [[-6.3, -1.8], [6.3, -1.8], [-6.3, 1.6], [6.3, 1.6]].forEach(function (q) { lozenge(q[0], q[1], 1.1, 0.85, IR.gold, '#5a3a10'); lozenge(q[0], q[1], 0.45, 0.35, IR.turq); });
    var sh = ctx.createLinearGradient(-W, 0, W, 0);       // soft light and shade along the ripple
    for (var si = 0; si <= 6; si++) sh.addColorStop(si / 6, Math.sin(t * 0.5 + si / 6 * 5) > 0 ? 'rgba(255,240,220,0.12)' : 'rgba(20,0,10,0.18)');
    ctx.fillStyle = sh; ctx.fillRect(-W - 1, -H - 3, 2 * W + 2, 2 * H + 6);
    ctx.restore();
    ctx.strokeStyle = '#f0e0b0'; ctx.lineWidth = 0.4;    // tassels on the short ends
    for (var q2 = 0; q2 < 4; q2++) {
      var ty = -H * 0.5 + 1 + q2 * (H - 2) / 3;
      ctx.beginPath(); ctx.moveTo(-W, ty + edge(0, 0)); ctx.lineTo(-W - 1.8, ty + edge(0, 0) + Math.sin(t + q2) * 0.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W, ty + edge(1, 0)); ctx.lineTo(W + 1.8, ty + edge(1, 0) + Math.sin(t + q2) * 0.4); ctx.stroke();
    }
    ctx.restore();
  }
  FX.CARPET = {
    zoom: 2.2,
    tint: '#ffd0e0',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x + U.rand(-6, 6), y: b.y + U.rand(-2, 2), z: b.z + U.rand(-1, 1), vx: U.rand(-0.2, 0.2), vy: 0, vz: -0.2,
        life: 12, float: true, fade: true, size: 1.2, star: true, color: U.chance(0.5) ? '#ffd860' : '#60e0e8' });   // a little glitter
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [IR.crimson, IR.indigo, IR.turq, IR.gold]); return; }
      carpetDraw(ctx, sx, sy, m.tick);
    }
  };

  // ------------------------------------------------------------ SAMOVAR STEAM BLAST: an ornate brass samovar venting steam
  function samovarDraw(ctx, x, y, t, rattle, blown) {
    var jx = rattle ? Math.sin(t * 3.1) * rattle : 0;
    ctx.save(); ctx.translate(x + jx, y + 1);
    ctx.fillStyle = blown || t % 6 < 3 ? '#ff8020' : '#ffc040'; ctx.fillRect(-2.6, 5.4, 5.2, 0.9);   // embers under the base
    ctx.fillStyle = IR.brass; ctx.fillRect(-3.6, 4, 7.2, 1.4);   // the base
    ctx.fillRect(-1.4, 2.6, 2.8, 1.6);
    ellPath(ctx, 0, -1, 4.6, 4.2); tilePath(ctx, IR.gold, [IR.cobalt, IR.crimson, IR.brass], 1.3, -5, -6, 10, 10, 8, 'metal');   // the pot belly
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-2.8, -3, 0.6, 2.2);
    ctx.strokeStyle = IR.brass; ctx.lineWidth = 0.8;     // handles and tap
    ctx.beginPath(); ctx.arc(-5, -1.2, 1.4, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(5, -1.2, 1.4, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
    ctx.fillStyle = IR.brass; ctx.fillRect(1.6, 1.2, 3, 0.8);
    ctx.fillRect(-1.8, -6, 3.6, 1.2);                     // neck, and the little teapot on top
    ellPath(ctx, 0, -7.8, 2.4, 1.8); ctx.fillStyle = IR.cobalt; ctx.fill();
    ctx.fillStyle = IR.gold; ctx.fillRect(-0.4, -10, 0.8, 0.9);
    ctx.restore();
    for (var i = 0; i < 2; i++) {                         // twin steam jets
      var sx2 = x + jx + (i ? 2.4 : -2.4);
      for (var k = 0; k < 4; k++) {
        ctx.globalAlpha = (blown ? 0.9 : 0.55) - k * 0.15;
        disc(ctx, sx2 + (i ? 1 : -1) * k * 0.6, y - 9 - k * 1.8 - (t % 4) * 0.3, 0.8 + k * 0.3, '#ffffff');
      }
    }
    ctx.globalAlpha = 1;
  }
  FX.SAMOVAR = {
    zoom: 2.3,
    tint: '#fff0c8',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % (s.blown ? 1 : 4) === 0) particle(m, { x: b.x - s.dir * 3, y: b.y + U.rand(-2, 2), z: s.blown ? U.rand(1, 6) : 0.5, vx: -s.dir * U.rand(0.2, s.blown ? 1.4 : 0.4), vy: U.rand(-0.4, 0.4), vz: U.rand(0.1, 0.6),
        life: 12, float: true, fade: true, size: s.blown ? 2.5 : 1.2, color: s.blown ? '#ffffff' : '#ff9030' });
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [IR.gold, IR.cobalt, IR.crimson]); return; }
      samovarDraw(ctx, sx, sy, m.tick, s.blown ? 0.3 : Math.min(0.7, s.t * 0.02), !!s.blown);
    }
  };

  // ------------------------------------------------------------ SHAHED SWARM STRIKE: a tiled delta-wing drone with two wing-nodes
  function shahedDraw(ctx, x, y, d, t, dive) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(dive ? 0.32 : 0);
    function delta(sc, ox, oy) {                          // seen from above and a little behind: a clipped delta
      ctx.beginPath(); ctx.moveTo(ox + 5 * sc, oy); ctx.lineTo(ox - 4 * sc, oy - 5 * sc); ctx.lineTo(ox - 4.6 * sc, oy - 3.6 * sc);
      ctx.lineTo(ox - 3.2 * sc, oy); ctx.lineTo(ox - 4.6 * sc, oy + 3.6 * sc); ctx.lineTo(ox - 4 * sc, oy + 5 * sc); ctx.closePath();
    }
    var bob = Math.sin(t * 0.8) * 0.6;
    [-1, 1].forEach(function (k) {                        // the two flanking wing-nodes in formation
      delta(0.42, -6, k * 7 + bob * k); ctx.fillStyle = IR.olive; ctx.fill();
      ctx.strokeStyle = '#2a2a20'; ctx.lineWidth = 0.3; ctx.stroke();
    });
    delta(1.15, 0, 0); tilePath(ctx, IR.slate, [IR.olive, IR.burnt], 1.2, -7, -7, 14, 14, 6, 'metal');   // the main drone
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 0.4; delta(1.15, 0, 0); ctx.stroke();
    ctx.fillStyle = IR.olive; ctx.fillRect(-4.6, -0.7, 9.5, 1.4);   // fuselage spine
    ctx.fillStyle = '#383838'; ctx.fillRect(-5.4, -1.6, 0.6, 3.2);  // the pusher prop, blurring
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#c0c0c0'; ctx.fillRect(-5.8, -2.4 + (t % 2) * 2, 0.5, 2.4); ctx.globalAlpha = 1;
    ctx.restore();
  }
  FX.SHAHED = {
    zoom: 2.3,
    tint: '#e8e4c8',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 7, y: b.y + U.rand(-3, 3), z: Math.max(0.5, b.z - U.rand(4, 10)), vx: -s.dir * U.rand(0.1, 0.4), vy: U.rand(-0.3, 0.3), vz: U.rand(0, 0.3),
        life: 14, float: true, fade: true, size: 1.6, color: U.chance(0.5) ? '#d8c8a0' : '#c0b490' });   // faint desert haze
    },
    behind: function (ctx, m, b, sx, sy) {               // the shadow on the turf
      var s = b.special; if (s.t < 5) return;
      ctx.globalAlpha = 0.22; ell(ctx, sx, sy + b.z, 6, 1.6, '#000000'); ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [IR.slate, IR.olive, IR.burnt]); return; }
      shahedDraw(ctx, sx, sy, s.dir, m.tick, !!s.dived);
    }
  };

  // ================================================================ Germany: mosaic morphs
  var DE = { black: '#16161a', slate: '#5a6070', gold: '#e8b820', rgold: '#c89818', red: '#d01818', silver: '#d0d4dc', white: '#f4f4f0',
             amber: '#f0a820', frost: '#eef6ff', cobalt: '#2850c0', grey: '#6a7068', olive: '#5a6040', dgrey: '#3a3e38' };

  // ------------------------------------------------------------ BUNDESADLER DIVE: a dark eagle diving
  FX.ADLER = {
    zoom: 2.4, tint: '#fff0a0', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) [-1, 1].forEach(function (k) {     // silver and gold feather shards off the wingtips
        particle(m, { x: b.x - s.dir * 8, y: b.y + k * 5, z: b.z + 6, vx: -s.dir * U.rand(0.2, 0.5), vy: k * 0.15, vz: U.rand(-0.1, 0.1),
          life: 12, float: true, fade: true, size: 1.2, color: U.chance(0.5) ? '#ffd840' : '#d8dce8' });
      });
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [DE.black, DE.slate, DE.gold, DE.red]); return; }
      birdDraw(ctx, sx, sy, s.dir, m.tick * 0.5, BIRDS.BLACK, 0.95, s.swooped ? 0.38 : -0.08);
    }
  };

  // ------------------------------------------------------------ AUTOBAHN BLITZ: a sleek German sports sedan flat out, taillight streaks
  // (a generic design: no maker's badge or grille shape)
  function sedanWheel(ctx, x, y, r, t) {
    ellPath(ctx, x, y, r, r); ctx.fillStyle = '#16171b'; ctx.fill();                 // tyre
    ellPath(ctx, x, y, r * 0.92, r * 0.92); ctx.strokeStyle = '#2c2e34'; ctx.lineWidth = r * 0.12; ctx.stroke();
    var g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r * 0.66);
    g.addColorStop(0, '#f4f6fa'); g.addColorStop(0.7, '#a8aeb8'); g.addColorStop(1, '#5a606a');
    ellPath(ctx, x, y, r * 0.66, r * 0.66); ctx.fillStyle = g; ctx.fill();            // alloy rim
    ctx.save(); ctx.translate(x, y); ctx.rotate(t);                                      // five double spokes, spinning
    ctx.strokeStyle = '#3a3e46'; ctx.lineWidth = r * 0.1;
    for (var k = 0; k < 5; k++) { ctx.rotate(Math.PI * 2 / 5);
      ctx.beginPath(); ctx.moveTo(r * 0.14, -r * 0.08); ctx.lineTo(r * 0.6, -r * 0.16); ctx.moveTo(r * 0.14, r * 0.08); ctx.lineTo(r * 0.6, r * 0.16); ctx.stroke(); }
    ctx.restore();
    ellPath(ctx, x, y, r * 0.16, r * 0.16); ctx.fillStyle = '#2a2c32'; ctx.fill();     // hub
    ctx.fillStyle = 'rgba(200,40,30,0.9)'; ctx.fillRect(x - r * 0.5, y + r * 0.1, r * 0.3, r * 0.28);   // brake calliper
  }
  function autobahnDraw(ctx, x, y, d, over, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1);
    if (over) ctx.rotate(-0.035);                          // overdrive: the nose lifts as it squats on the rear axle
    ctx.translate(0, -1.5);
    var wy = 2.6, wr = 2.4, fx = 6.2, rx = -6.4;
    ellPath(ctx, 0, wy + wr - 0.2, 11, 1.1); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fill();   // shadow on the turf
    if (over) {                                            // headlight beams ahead
      var bg = ctx.createLinearGradient(10, 0, 22, 0); bg.addColorStop(0, 'rgba(230,245,255,0.55)'); bg.addColorStop(1, 'rgba(230,245,255,0)');
      ctx.beginPath(); ctx.moveTo(10, -0.6); ctx.lineTo(22, -2.6); ctx.lineTo(22, 3.4); ctx.lineTo(10, 0.8); ctx.closePath(); ctx.fillStyle = bg; ctx.fill();
    }
    // the body: short boot, fast roofline, long bonnet
    function body() {
      ctx.beginPath();
      ctx.moveTo(-10.6, 2.6);
      ctx.lineTo(-10.8, 0.4); ctx.quadraticCurveTo(-10.6, -0.9, -9.2, -1.2);           // rear bumper up to the boot
      ctx.lineTo(-7.4, -1.5);                                                           // boot lid with a small lip
      ctx.quadraticCurveTo(-5.4, -3.7, -3.0, -4.05);                                     // rear window
      ctx.lineTo(1.0, -4.15);                                                            // roof
      ctx.quadraticCurveTo(3.0, -4.0, 5.4, -1.75);                                       // windscreen
      ctx.quadraticCurveTo(8.2, -1.4, 10.1, -0.8);                                        // long bonnet
      ctx.quadraticCurveTo(10.9, -0.4, 10.9, 0.8);                                      // nose
      ctx.lineTo(10.6, 2.6);
      ctx.lineTo(fx + wr + 0.5, 2.6); ctx.arc(fx, wy, wr + 0.5, 0, Math.PI, true);       // front wheel arch
      ctx.lineTo(rx + wr + 0.5, 2.6); ctx.arc(rx, wy, wr + 0.5, 0, Math.PI, true);       // rear wheel arch
      ctx.closePath();
    }
    body();
    var paint = ctx.createLinearGradient(0, -4.2, 0, 2.8);   // deep metallic blue: bright shoulder, dark sills
    paint.addColorStop(0, '#6aa0ff'); paint.addColorStop(0.28, '#2c64d8'); paint.addColorStop(0.5, '#1a46a8');
    paint.addColorStop(0.62, '#3a74e0'); paint.addColorStop(1, '#0c2050');
    ctx.fillStyle = paint; ctx.fill();
    ctx.save(); body(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';               // metallic flake
    for (var f = 0; f < 40; f++) { var px = -10 + ((f * 37) % 21), py = -4.5 + ((f * 13) % 7); ctx.fillRect(px, py, 0.18, 0.18); }
    var sh = ctx.createLinearGradient(-11, 0, 11, 0);        // a sky reflection sweeping along the side
    var ph = ((t * 0.07) % 1.6) - 0.3;
    sh.addColorStop(U.clamp(ph - 0.08, 0, 1), 'rgba(255,255,255,0)'); sh.addColorStop(U.clamp(ph, 0, 1), 'rgba(255,255,255,0.35)');
    sh.addColorStop(U.clamp(ph + 0.08, 0, 1), 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; ctx.fillRect(-11, -5, 22, 8);
    ctx.fillStyle = 'rgba(0,0,20,0.35)'; ctx.fillRect(-11, 1.6, 22, 1.2);             // dark side skirt
    ctx.restore();
    ctx.strokeStyle = 'rgba(190,220,255,0.75)'; ctx.lineWidth = 0.22;                    // the shoulder line
    ctx.beginPath(); ctx.moveTo(-9.8, -0.6); ctx.quadraticCurveTo(0, -1.25, 9.8, -0.4); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,10,40,0.6)'; ctx.lineWidth = 0.16;                          // door shut lines
    ctx.beginPath(); ctx.moveTo(-1.2, -1.7); ctx.lineTo(-1.4, 2.4); ctx.moveTo(4.0, -1.7); ctx.quadraticCurveTo(4.2, 0.6, 3.6, 2.4); ctx.stroke();
    ctx.fillStyle = '#c8d0dc'; ctx.fillRect(-3.4, -0.5, 0.9, 0.25); ctx.fillRect(1.8, -0.5, 0.9, 0.25);   // door handles
    // glasshouse with chrome trim and the B-pillar
    ctx.beginPath(); ctx.moveTo(-6.5, -1.65); ctx.quadraticCurveTo(-5.0, -3.4, -2.9, -3.65); ctx.lineTo(0.9, -3.7);
    ctx.quadraticCurveTo(2.6, -3.5, 4.7, -1.85); ctx.closePath();
    var gl = ctx.createLinearGradient(0, -3.7, 0, -1.6); gl.addColorStop(0, '#8ab4d8'); gl.addColorStop(0.5, '#1c2838'); gl.addColorStop(1, '#0a1018');
    ctx.fillStyle = gl; ctx.fill();
    ctx.strokeStyle = '#d8dee8'; ctx.lineWidth = 0.28; ctx.stroke();
    ctx.fillStyle = '#0c1424'; ctx.beginPath(); ctx.moveTo(-1.3, -3.7); ctx.lineTo(-0.5, -3.7); ctx.lineTo(-0.7, -1.7); ctx.lineTo(-1.5, -1.7); ctx.fill();   // B-pillar
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.3;                       // glass glare
    ctx.beginPath(); ctx.moveTo(1.9, -3.4); ctx.lineTo(1.0, -2.1); ctx.moveTo(-3.4, -3.4); ctx.lineTo(-4.2, -2.3); ctx.stroke();
    ctx.fillStyle = '#122a6a'; ctx.beginPath(); ctx.moveTo(4.1, -2.0); ctx.lineTo(5.2, -2.2); ctx.lineTo(5.0, -1.6); ctx.lineTo(4.2, -1.6); ctx.fill();   // wing mirror
    // lights, intake, exhausts
    ctx.fillStyle = over ? '#ffffff' : '#e8f4ff';                                         // slim LED headlight
    ctx.beginPath(); ctx.moveTo(8.6, -0.55); ctx.lineTo(10.6, -0.3); ctx.lineTo(10.4, 0.35); ctx.lineTo(8.9, 0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7ad0ff'; ctx.fillRect(9, -0.2, 1.3, 0.14);                          // its blue running-light strip
    ctx.fillStyle = '#14161c'; ctx.fillRect(9.3, 1.1, 1.5, 0.7);                         // a plain lower air intake
    ctx.fillStyle = '#ff2a2a'; ctx.beginPath(); ctx.moveTo(-10.7, -0.9); ctx.lineTo(-9.2, -1.15); ctx.lineTo(-9.4, -0.1); ctx.lineTo(-10.75, 0.1); ctx.closePath(); ctx.fill();   // taillight
    ctx.fillStyle = 'rgba(255,120,120,0.9)'; ctx.fillRect(-10.4, -0.75, 0.9, 0.18);
    ctx.fillStyle = '#9aa0aa'; ellPath(ctx, -10.3, 2.3, 0.45, 0.3); ctx.fill(); ellPath(ctx, -9.3, 2.35, 0.45, 0.3); ctx.fill();   // twin exhausts
    if (over && (t & 1)) { ellPath(ctx, -11.4, 2.3, 1, 0.45); ctx.fillStyle = 'rgba(120,180,255,0.85)'; ctx.fill(); }   // exhaust pops
    sedanWheel(ctx, rx, wy, wr, -t * (over ? 0.9 : 0.6));
    sedanWheel(ctx, fx, wy, wr, -t * (over ? 0.9 : 0.6) + 1);
    ctx.restore();
  }
  FX.AUTOBAHN = {
    zoom: 2.3, tint: '#ffffff', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) [-1, 1].forEach(function (k) {     // red and white taillight streaks
        particle(m, { x: b.x - s.dir * 6, y: b.y + k * 2.5, z: b.z, vx: -s.dir * U.rand(0.6, 1.2), vy: 0, vz: 0,
          life: s.overdrive ? 10 : 6, float: true, fade: true, size: 1.2, color: k < 0 ? '#ff3030' : '#ffffff' });
      });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail, n = tr.length; if (n < 4) return;
      for (var i = Math.max(1, n - 10); i < n; i++) {
        var p0 = tp(tr[i - 1], camX, ox, oy), p1 = tp(tr[i], camX, ox, oy);
        ctx.globalAlpha = 0.1 + 0.45 * (i - n + 10) / 10;
        line(ctx, p0[0], p0[1] - 1.5, p1[0], p1[1] - 1.5, '#ff4040', 0.6); line(ctx, p0[0], p0[1] + 1.5, p1[0], p1[1] + 1.5, '#ffffff', 0.6);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, ['#2c64d8', DE.silver, '#0c2050']); return; }
      autobahnDraw(ctx, sx, sy, s.dir, !!s.overdrive, m.tick);
    }
  };

  // ------------------------------------------------------------ MASSKRUG SLAM: a dimpled glass beer stein with a foaming head
  function krugDraw(ctx, x, y, d, t, tilt) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(tilt);
    ctx.strokeStyle = DE.frost; ctx.lineWidth = 1.3;       // the thick handle
    ctx.beginPath(); ctx.moveTo(-4, -3); ctx.quadraticCurveTo(-8.5, -2.5, -8, 1); ctx.quadraticCurveTo(-7.6, 3.6, -4, 3.4); ctx.stroke();
    ctx.beginPath(); ctx.rect(-4.4, -5, 8.8, 10);          // the glass body: amber beer behind dimpled frosted tiles
    tilePath(ctx, DE.amber, ['#f8c040', '#e09018'], 1.6, -5, -6, 10, 12, 4, 'glaze');
    ctx.fillStyle = 'rgba(238,246,255,0.55)';
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) { ellPath(ctx, -2.8 + c * 2.8, -2.4 + r * 2.8, 0.9, 0.9); ctx.fill(); }   // dimples
    ctx.fillStyle = DE.cobalt; ctx.fillRect(-4.4, 3.6, 8.8, 0.9);   // cobalt band at the base
    ctx.fillStyle = DE.frost; ctx.fillRect(-4.6, 4.5, 9.2, 0.8);
    for (var f = 0; f < 5; f++) { ellPath(ctx, -3.6 + f * 1.8, -5.4 - (f % 2) * 0.6, 1.4, 1.2); ctx.fillStyle = '#ffffff'; ctx.fill(); }   // the foam head
    ellPath(ctx, 4.2, -4.2 + Math.sin(t * 0.4) * 0.3, 1, 1.4); ctx.fill();   // foam spilling over the rim
    ctx.restore();
  }
  FX.MASSKRUG = {
    zoom: 2.3, tint: '#fff4d0', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 3, y: b.y + U.rand(-2, 2), z: b.z + 5, vx: -s.dir * U.rand(0.2, 0.5), vy: U.rand(-0.2, 0.2), vz: U.rand(-0.4, 0),
        life: 14, float: true, fade: true, size: 2, color: '#ffffff' });   // thick foam puffs trailing
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [DE.amber, DE.frost, DE.cobalt]); return; }
      krugDraw(ctx, sx, sy, s.dir, m.tick, b.z < 40 && s.t > 20 && s.hung ? 0.5 : (s.hung = s.hung || b.z > 44) ? Math.sin(m.tick * 0.2) * 0.1 : -0.25);
    }
  };

  // ------------------------------------------------------------ TIGER TANK CHARGE: a boxy grey-olive tank with a cross marking
  function tankDraw(ctx, x, y, d, t, flash) {
    ctx.save(); ctx.translate(x, y + 2); ctx.scale(d * 1.1, 1.1);
    ctx.fillStyle = DE.dgrey; ctx.fillRect(-9, 1.4, 17, 3.6);   // the tracks
    ctx.fillStyle = '#22241f'; for (var w = 0; w < 6; w++) { ellPath(ctx, -7.4 + w * 2.8, 3.2, 1.1, 1.1); ctx.fill(); }
    ctx.fillStyle = '#8a8a80'; for (var k = 0; k < 9; k++) ctx.fillRect(-9 + ((k * 2 + t) % 17), 1.4, 0.5, 0.5);   // tread links running
    ctx.beginPath(); ctx.moveTo(-9.5, 1.6); ctx.lineTo(-8.5, -1.6); ctx.lineTo(7.5, -1.6); ctx.lineTo(9.5, 1.6); ctx.closePath();
    tilePath(ctx, DE.grey, [DE.olive, '#7a8070'], 1.3, -10, -2, 20, 4, 2, 'metal');   // sloped hull
    ctx.beginPath(); ctx.moveTo(-5, -1.6); ctx.lineTo(-4.4, -4.6); ctx.lineTo(3.4, -4.6); ctx.lineTo(4.4, -1.6); ctx.closePath();
    tilePath(ctx, DE.olive, [DE.grey], 1.2, -6, -5, 11, 4, 5, 'metal');   // boxy turret
    ctx.fillStyle = DE.dgrey; ctx.fillRect(4, -3.6, 9, 1);       // the long gun
    ctx.fillRect(12.4, -3.9, 1.2, 1.6);
    ctx.fillStyle = '#16161a'; ctx.fillRect(-3, -0.9, 2.6, 0.6); ctx.fillRect(-2, -1.6, 0.6, 2);   // cross marking: black on white
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-3.2, -1.1, 0.2, 1); ctx.fillRect(-0.4, -1.1, 0.2, 1);
    if (flash) { ellPath(ctx, 15, -3.1, 2.4, 1.6); ctx.fillStyle = '#ffb040'; ctx.fill(); ellPath(ctx, 15, -3.1, 1.2, 0.8); ctx.fillStyle = '#fff4c0'; ctx.fill(); }
    ctx.restore();
  }
  FX.TANK = {
    zoom: 2.2, tint: '#e0e4d8', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * U.rand(4, 10), y: b.y + U.rand(-4, 4), z: 0.5, vx: U.rand(-0.6, 0.6) - s.dir * 0.3, vy: U.rand(-0.6, 0.6), vz: U.rand(0.5, 1.3),
        life: 14, size: 2, color: U.chance(0.75) ? '#7a6a50' : '#ffd060' });   // dirt and sparks off the tracks
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [DE.grey, DE.olive, DE.dgrey]); return; }
      tankDraw(ctx, sx, sy, s.dir, m.tick, s.fired && (s.flashT = (s.flashT || 0) + 1) < 8);
    }
  };

  // ================================================================ Greece: tesserae mosaic morphs
  var GR = { cobalt: '#1c58b8', sea: '#40c8c0', pearl: '#f4f6f8', ivory: '#f0e8d4', ochre: '#d8c08a', slate: '#7a8088',
             bronze: '#c07a30', gold: '#e8c040', obsidian: '#18140f', crimson: '#c01828', brass: '#d0a040', amber: '#ff9020', soot: '#2a2420' };

  // ------------------------------------------------------------ AEGEAN DOLPHIN LEAP: a short-beaked common dolphin leaping
  function dolphinDraw(ctx, x, y, d, pitch) {
    // A short-beaked common dolphin of the Aegean: dark cape over the back, the hourglass flank (yellow-tan forward,
    // pale grey behind), white belly, a melon and slender beak, a curved dorsal fin, flippers and flukes.
    ctx.save(); ctx.translate(x, y); ctx.scale(d * 1.02, 1.02); ctx.rotate(pitch || 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // flukes, seen edge-on as a tapering fork
    // flukes: horizontal, so from the side they read as a thin swept-back crescent (the far fluke peeking above)
    var FL2 = new Path2D(); FL2.moveTo(-9.6, -0.1); FL2.quadraticCurveTo(-11.4, -1.3, -13.6, -1.2); FL2.quadraticCurveTo(-12, -0.6, -11, 0.1); FL2.closePath();
    ctx.fillStyle = '#20262e'; ctx.fill(FL2);
    var FL = new Path2D(); FL.moveTo(-9.6, 0.1); FL.quadraticCurveTo(-11.2, -0.3, -13.8, 0.6); FL.quadraticCurveTo(-12.6, 1.2, -11.4, 1.1);
    FL.quadraticCurveTo(-10.4, 0.9, -9.6, 0.7); FL.closePath();
    coat(ctx, FL, '#4a5260', '#2e343e', '#2a3038', -13.8, -0.4, 4.2, 1.6, null, 0);
    // far flipper
    var PF2 = new Path2D(); PF2.moveTo(3.4, 1.6); PF2.quadraticCurveTo(2.8, 3.4, 1.4, 4.2); PF2.quadraticCurveTo(2.2, 2.8, 2.2, 1.8); PF2.closePath();
    ctx.fillStyle = '#2a3038'; ctx.fill(PF2);
    // body: beak, melon, back, the slim tail stock; belly back to the flukes
    var B = new Path2D(); B.moveTo(10.6, 0.5);
    B.quadraticCurveTo(10.8, 0.1, 10.2, -0.1);              // beak tip
    B.quadraticCurveTo(8.6, -0.4, 7.4, -0.9);               // upper beak, flowing into
    B.quadraticCurveTo(6.6, -2.4, 4.6, -2.8);               // the melon
    B.quadraticCurveTo(0, -3.4, -4, -2);                    // back
    B.quadraticCurveTo(-7.4, -0.9, -9.8, -0.3);             // tail stock
    B.lineTo(-9.8, 0.6);
    B.quadraticCurveTo(-6.6, 1.2, -3, 2.4);                 // belly
    B.quadraticCurveTo(1.6, 3.4, 5.4, 2.0);
    B.quadraticCurveTo(7.6, 1.2, 8.4, 0.7);                 // throat
    B.lineTo(10.6, 0.5); B.closePath();
    ctx.fillStyle = '#f2f4f6'; ctx.fill(B);
    ctx.save(); ctx.clip(B);
    // the hourglass: a pale grey rear flank patch, a yellow-tan front flank patch, and the dark cape dipping between them
    var rear = new Path2D(); rear.moveTo(-10, -0.4); rear.quadraticCurveTo(-6, -1.2, -1.6, 0); rear.quadraticCurveTo(-4.2, 1.4, -10, 0.9); rear.closePath();
    ctx.fillStyle = '#a8b0ba'; ctx.fill(rear);
    var front = new Path2D(); front.moveTo(-0.6, 0.4); front.quadraticCurveTo(2.6, -1.6, 6.8, -0.6); front.quadraticCurveTo(4.6, 1.4, -0.6, 0.9); front.closePath();
    var fg = ctx.createLinearGradient(-0.6, 0, 6.8, 0); fg.addColorStop(0, 'rgba(214,180,110,0.4)'); fg.addColorStop(0.5, '#d8b470'); fg.addColorStop(1, '#e8cc90');
    ctx.fillStyle = fg; ctx.fill(front);
    var cape = new Path2D(); cape.moveTo(10.6, -0.3); cape.lineTo(7.4, -1);
    cape.quadraticCurveTo(6.6, -0.8, 5.2, -0.9); cape.quadraticCurveTo(2.2, -1.8, 0.4, -0.2);   // the cape's V dips low under the fin
    cape.quadraticCurveTo(-2.4, -1.2, -5, -1); cape.quadraticCurveTo(-8, -0.7, -10, -0.4); cape.lineTo(-10, -4); cape.lineTo(10.6, -4); cape.closePath();
    var cg = ctx.createLinearGradient(0, -3.4, 0, 0); cg.addColorStop(0, '#2a3038'); cg.addColorStop(1, '#3e4652');
    ctx.fillStyle = cg; ctx.fill(cape);
    var bg = ctx.createLinearGradient(7, 0, 10.6, 0); bg.addColorStop(0, 'rgba(58,66,78,0.55)'); bg.addColorStop(0.4, '#3a424e'); bg.addColorStop(1, '#2a3038');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(10.8, 0.1); ctx.quadraticCurveTo(8.6, -0.5, 7, -0.8); ctx.lineTo(7, 0.3); ctx.quadraticCurveTo(9, 0.4, 10.8, 0.55); ctx.fill();   // grey beak
    sheen(ctx, [[2.6, -2.2, 3.4], [-4, -1.4, 2.6]], 'rgba(255,255,255,A)', 0.35);               // wet gloss on the back
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ellPath(ctx, 3, -2.4, 3.2, 0.3, -0.04); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(20,24,30,0.7)'; ctx.lineWidth = 0.12; ctx.stroke(B);
    strokeLine(ctx, [[8.4, 0.4], [7.6, 0.6], [6.6, 0.75]], 'rgba(20,24,30,0.7)', 0.12);         // mouth line, the dolphin's smile
    // dorsal fin: tall and curved back
    var DF = new Path2D(); DF.moveTo(1.6, -3.1); DF.quadraticCurveTo(1.0, -5.6, -1.6, -6.6); DF.quadraticCurveTo(-1.2, -4.6, -2.8, -2.8); DF.closePath();
    coat(ctx, DF, '#3e4652', '#2a3038', '#2a3038', -2.8, -6.6, 4.4, 3.8, null, 0);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(1.4, -3.2); ctx.quadraticCurveTo(0.9, -5.2, -1.2, -6.3); ctx.quadraticCurveTo(0.2, -5, 0.8, -3.2); ctx.fill();
    // near flipper
    var PF = new Path2D(); PF.moveTo(4.6, 1.2); PF.quadraticCurveTo(4.4, 3.2, 2.2, 4.6); PF.quadraticCurveTo(3, 2.8, 3, 1.4); PF.closePath();
    coat(ctx, PF, '#4a5260', '#2e343e', '#2a3038', 2.2, 1.2, 2.6, 3.4, null, 0);
    // eye with its dark eye stripe running forward to the beak
    strokeLine(ctx, [[5.6, -0.6], [6.8, -0.5], [7.6, -0.5]], 'rgba(30,34,40,0.8)', 0.3);
    ellPath(ctx, 5.4, -0.55, 0.34, 0.26); ctx.fillStyle = '#0a0c10'; ctx.fill();
    ellPath(ctx, 5.32, -0.64, 0.1, 0.08); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
  }

  FX.DOLPHIN = {
    zoom: 2.3, tint: '#d0f4ff', hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 6, y: b.y + U.rand(-2, 2), z: b.z, vx: -s.dir * 0.3, vy: U.rand(-0.3, 0.3), vz: -0.2,
        life: 10, float: true, fade: true, size: 1.2, star: true, color: U.chance(0.5) ? '#ffffff' : '#80e0f0' });   // drips
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [GR.cobalt, GR.sea, GR.pearl]); return; }
      var vz = b.z - (s.lastZ === undefined ? b.z : s.lastZ); s.lastZ = b.z;
      dolphinDraw(ctx, sx, sy, s.dir, U.clamp(-vz * 0.35, -0.6, 0.6));   // nose up on the rise, down on the fall
    }
  };

  // ------------------------------------------------------------ DORIC COLUMN RAM: a fluted marble column drum with Greek-key bands
  function doricDraw(ctx, x, y, d, t) {
    ctx.save(); ctx.translate(x, y + 2);
    var W = 4.6, top = -11, bot = 6;                       // an upright fluted shaft with a capital
    var gr = ctx.createLinearGradient(-W, 0, W, 0); gr.addColorStop(0, '#c8bca0'); gr.addColorStop(0.45, '#fbf6ea'); gr.addColorStop(1, '#b8ac90');
    ctx.fillStyle = gr; ctx.fillRect(-W, top + 2.6, 2 * W, bot - top - 2.6);
    ctx.fillStyle = 'rgba(110,96,70,0.5)';                 // the fluting
    for (var f = -3; f <= 3; f++) ctx.fillRect(f * 1.3 - 0.2, top + 3, 0.4, bot - top - 3.4);
    ctx.fillStyle = GR.slate; ctx.fillRect(-W, -1.2, 2 * W, 1.8);   // a Greek-key band round the drum
    ctx.fillStyle = GR.ivory;
    for (var k = -W; k < W - 0.6; k += 2) { ctx.fillRect(k + 0.3, -0.9, 1.3, 0.3); ctx.fillRect(k + 1.3, -0.9, 0.3, 1.2); ctx.fillRect(k + 0.6, -0.0, 1, 0.3); }
    ctx.beginPath(); ctx.moveTo(-W, top + 2.6); ctx.quadraticCurveTo(-W - 1.4, top + 1.6, -W - 1.6, top + 1); ctx.lineTo(W + 1.6, top + 1); ctx.quadraticCurveTo(W + 1.4, top + 1.6, W, top + 2.6); ctx.closePath();
    ctx.fillStyle = '#ece2cc'; ctx.fill();                 // the echinus
    ctx.fillStyle = '#f4ecd8'; ctx.fillRect(-W - 2, top - 0.6, 2 * W + 4, 1.8);   // the abacus slab
    ctx.fillStyle = '#d8ccb0'; ctx.fillRect(-W - 1, bot - 0.6, 2 * W + 2, 1);       // the base
    ctx.strokeStyle = 'rgba(70,60,40,0.6)'; ctx.lineWidth = 0.25; ctx.strokeRect(-W - 2, top - 0.6, 2 * W + 4, 1.8);
    ctx.restore();
  }
  FX.DORIC = {
    zoom: 2.2, tint: '#fff8e8', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * U.rand(4, 10), y: b.y + U.rand(-4, 4), z: 0.5, vx: U.rand(-0.5, 0.5) - s.dir * 0.3, vy: U.rand(-0.5, 0.5), vz: U.rand(0.5, 1.2),
        life: 14, size: 2, float: true, fade: true, color: U.chance(0.8) ? '#e8e0d0' : '#ffd040' });   // marble dust, laurel sparks
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [GR.ivory, GR.ochre, GR.slate]); return; }
      doricDraw(ctx, sx, sy, s.dir, m.tick);
    }
  };

  // ------------------------------------------------------------ HOPLITE SHIELD PHALANX: a round bronze aspis with a lambda and a spear glint
  function hopliteDraw(ctx, x, y, d, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1);
    ctx.fillStyle = '#e0e0e8'; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(8.6, -1); ctx.lineTo(8.6, 1); ctx.closePath(); ctx.fill();   // spear tip
    ctx.fillStyle = '#8a6a30'; ctx.fillRect(5, -0.35, 3.8, 0.7);
    ctx.scale(0.62, 1);                                    // the round shield, seen a little side-on
    ellPath(ctx, 0, 0, 8, 8); ctx.fillStyle = GR.obsidian; ctx.fill();
    ellPath(ctx, 0, 0, 7.4, 7.4); tilePath(ctx, GR.bronze, ['#d08a3a', GR.gold], 1.4, -8, -8, 16, 16, 5, 'metal');   // hammered bronze
    ctx.save(); ellPath(ctx, 0, 0, 7.4, 7.4); ctx.clip();  // the key border in gold
    ctx.strokeStyle = GR.gold; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0, 0, 6.3, 0, 7); ctx.stroke();
    for (var k = 0; k < 12; k++) { var a = k * Math.PI / 6; ctx.fillStyle = GR.obsidian; ctx.fillRect(Math.cos(a) * 6.3 - 0.3, Math.sin(a) * 6.3 - 0.3, 0.6, 0.6); }
    ctx.restore();
    ctx.strokeStyle = GR.crimson; ctx.lineWidth = 1.6; ctx.lineJoin = 'miter';   // the crimson lambda
    ctx.beginPath(); ctx.moveTo(-3.2, 3.6); ctx.lineTo(0, -3.8); ctx.lineTo(3.2, 3.6); ctx.stroke();
    var gl = (t % 30) / 30;                                // a telegraphed glint sweeping across
    ctx.globalAlpha = 0.6; ctx.fillStyle = '#ffffff'; ctx.fillRect(-7 + gl * 14, -6, 1, 12); ctx.globalAlpha = 1;
    ctx.restore();
  }
  FX.HOPLITE = {
    zoom: 2.2, tint: '#ffe0b0', hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 5, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-2, 2), vx: -s.dir * 0.3, vy: 0, vz: 0,
        life: 8, float: true, fade: true, size: 1.2, star: true, color: '#ffe080' });   // bronze glints
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [GR.bronze, GR.gold, GR.obsidian, GR.crimson]); return; }
      hopliteDraw(ctx, sx, sy, s.dir, m.tick);
    }
  };

  // ------------------------------------------------------------ GREEK FIRE SIPHON: a brass flame-nozzle in crimson, amber and soot tiles
  function siphonDraw(ctx, x, y, d, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1);
    var fl = 1 + 0.15 * Math.sin(t * 1.3);                 // the jet of liquid fire out of the mouth
    ctx.beginPath(); ctx.moveTo(6, -1.6); ctx.quadraticCurveTo(10 + 3 * fl, -2.4, 14 * fl, 0); ctx.quadraticCurveTo(10 + 3 * fl, 2.4, 6, 1.6); ctx.closePath();
    ctx.fillStyle = GR.amber; ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -0.8); ctx.quadraticCurveTo(9, -1, 11 * fl, 0); ctx.quadraticCurveTo(9, 1, 6, 0.8); ctx.closePath();
    ctx.fillStyle = '#fff0a0'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-7, -2.4); ctx.lineTo(3, -1.8); ctx.lineTo(6.4, -2.6); ctx.lineTo(6.4, 2.6); ctx.lineTo(3, 1.8); ctx.lineTo(-7, 2.4); ctx.closePath();
    tilePath(ctx, GR.crimson, [GR.soot, '#e05020'], 1.2, -8, -3, 15, 6, 9, 'metal');   // the tiled tube
    ctx.fillStyle = GR.brass; ctx.fillRect(-7.6, -2.8, 1.2, 5.6); ctx.fillRect(-2, -2.3, 0.9, 4.6); ctx.fillRect(2.6, -2, 0.9, 4);   // brass bands
    ctx.fillRect(5.6, -2.8, 1, 5.6);                       // the flared brass mouth
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-5, -1.9, 6, 0.4);
    ctx.restore();
  }
  FX.SIPHON = {
    zoom: 2.2, tint: '#ffd8a0', hidden: always,
    update: function (m, b, s) {
      particle(m, { x: b.x - s.dir * 4, y: b.y + U.rand(-1, 1), z: b.z + U.rand(0, 2), vx: -s.dir * U.rand(0.2, 0.6), vy: U.rand(-0.2, 0.2), vz: U.rand(0.1, 0.5),
        life: 10, float: true, fade: true, size: 1.4, color: U.chance(0.5) ? '#ffd040' : '#ff6010' });   // the gold fire ribbon
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [GR.crimson, GR.amber, GR.soot]); return; }
      siphonDraw(ctx, sx, sy, s.dir, m.tick);
    }
  };

  // ================================================================ Portugal: azulejo mosaic morphs
  var PT2 = { slate: '#6a7488', cobalt: '#2850c0', indigo: '#1c2a78', cerulean: '#4a90e0', ivory: '#f4f2ea', white: '#f8f8f8',
              crimson: '#c81830', saffron: '#f0b820', black: '#16161a', iron: '#3a3e44', brass: '#c8a040', amber: '#f0a020' };

  // ------------------------------------------------------------ IBERIAN WOLF PROWL: an Iberian wolf (dark foreleg stripes, white lips)
  // the Iberian wolf: warmer fawn-grey, dark back marks, white upper lips and the dark foreleg stripes it is named for
  var IBW = { grey: '#8e8272', sad: '#3a302a', tan: '#b48c5c', cream: '#efe4d0', coat: ['#5e5248', '#958670', '#c8ae84'], signatus: true };
  FX.IBWOLF = {
    zoom: 2.4, tint: '#d8e4ff', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 7, y: b.y + U.rand(-2, 2), z: U.rand(2, 6), vx: -s.dir * U.rand(0.2, 0.6), vy: U.rand(-0.3, 0.3), vz: U.rand(0, 0.3),
        life: 14, float: true, fade: true, size: 1.8, color: U.chance(0.6) ? '#e8eef8' : '#4a70c0' });   // northern mist, ceramic dust
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [PT2.slate, PT2.cobalt, PT2.ivory]); return; }
      wolfDraw(ctx, sx, sy, s.dir, 0.78, m.tick * 1.1, null, IBW);
    }
  };

  // ------------------------------------------------------------ GALO CROW LOB: a black Barcelos rooster with a red comb
  FX.GALO = {
    zoom: 2.3, tint: '#fff0c0', hidden: always,
    update: function (m, b, s) {
      if (s.t % 4 === 0) particle(m, { x: b.x - s.dir * 5, y: b.y + U.rand(-2, 2), z: b.z + 4, vx: -s.dir * 0.3, vy: U.rand(-0.2, 0.2), vz: -0.1,
        life: 12, float: true, fade: true, size: 1.4, color: [PT2.cobalt, PT2.crimson, PT2.saffron][s.t % 3] });   // glazed flecks
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [PT2.cobalt, PT2.crimson, PT2.saffron, PT2.white]); return; }
      roosterDraw(ctx, sx, sy + 1, s.dir, m.tick * 0.9, COCKS.BARCELOS, 0.95);
    }
  };

  // ------------------------------------------------------------ AZULEJO STAR DISC: a spinning blue-and-white tile medallion
  function azulejoDraw(ctx, x, y, a, chipped) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1, 0.72);
    function star(r1, r2, c) {
      ctx.beginPath();
      for (var i = 0; i < 16; i++) { var ang = i * Math.PI / 8, r = i % 2 ? r2 : r1; if (i) ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.moveTo(r, 0); }
      ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    }
    var R0 = 8.2 - chipped * 0.6;
    star(R0 + 0.7, 5.4, '#141c40');
    star(R0, 4.9, PT2.indigo);
    for (var i = 0; i < 8; i++) {
      var ang = i * Math.PI / 4;
      ctx.fillStyle = i % 2 ? PT2.white : PT2.cerulean;
      ctx.beginPath(); ctx.moveTo(Math.cos(ang) * (R0 - 1.2), Math.sin(ang) * (R0 - 1.2));
      ctx.lineTo(Math.cos(ang + 0.24) * 4.6, Math.sin(ang + 0.24) * 4.6); ctx.lineTo(Math.cos(ang - 0.24) * 4.6, Math.sin(ang - 0.24) * 4.6);
      ctx.closePath(); ctx.fill();
    }
    ellPath(ctx, 0, 0, 4.2, 4.2); ctx.fillStyle = PT2.white; ctx.fill();
    for (var q = 0; q < 4; q++) { var qa = q * Math.PI / 2 + Math.PI / 4; ellPath(ctx, Math.cos(qa) * 1.7, Math.sin(qa) * 1.7, 1.3, 1.3); ctx.fillStyle = PT2.cobalt; ctx.fill(); }
    ellPath(ctx, 0, 0, 0.9, 0.9); ctx.fillStyle = PT2.indigo; ctx.fill();
    ctx.restore();
    glaze(ctx, x, y, 8.6, 0.72);
  }
  FX.AZULEJO = {
    zoom: 2.2, tint: '#c8d8ff', hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 4, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-2, 2), vx: -s.dir * 0.4, vy: U.rand(-0.5, 0.5), vz: U.rand(0, 0.4),
        life: 10, float: true, fade: true, size: 1.2, color: ['#ffffff', '#80a8ff', '#2848b0'][s.t % 3] });   // glaze glints
    },
    behind: function (ctx, m, b, sx, sy) { ctx.globalAlpha = 0.18; disc(ctx, sx, sy, 7, '#80a0ff'); ctx.globalAlpha = 1; },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [PT2.indigo, PT2.cerulean, PT2.white]); return; }
      azulejoDraw(ctx, sx, sy, m.tick * 0.8 * s.dir, Math.min(3, s.chipped || 0));
    }
  };

  // ------------------------------------------------------------ ESPADA PRETA SLASH: a sea-darkened iron sword with brass guard rings
  function espadaDraw(ctx, x, y, d, rot) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(rot);
    ctx.beginPath(); ctx.moveTo(-1, -0.9); ctx.lineTo(10.5, -0.6); ctx.lineTo(12.6, 0); ctx.lineTo(10.5, 0.6); ctx.lineTo(-1, 0.9); ctx.closePath();
    tilePath(ctx, PT2.iron, ['#2a2e34', '#50565e'], 1.1, -1, -1, 14, 2, 3, 'metal');   // the dark faceted blade
    ctx.fillStyle = '#9aa2ac'; ctx.fillRect(0, -0.25, 10.5, 0.3);   // the fuller's glint
    ctx.strokeStyle = PT2.brass; ctx.lineWidth = 0.5;      // the swept guard rings
    ctx.beginPath(); ctx.ellipse(-1.4, -1.8, 1.4, 1.1, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-1.4, 1.8, 1.4, 1.1, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = PT2.brass; ctx.fillRect(-2, -3.4, 1.2, 6.8);   // cross guard
    ctx.fillStyle = '#2a2420'; ctx.fillRect(-6.4, -0.8, 4.4, 1.6);  // grip
    ctx.fillStyle = PT2.brass; for (var k = 0; k < 3; k++) ctx.fillRect(-6 + k * 1.4, -0.8, 0.35, 1.6);
    ellPath(ctx, -7.2, 0, 1.1, 1.2); ctx.fillStyle = PT2.brass; ctx.fill();   // pommel
    ctx.restore();
  }
  FX.ESPADA = {
    zoom: 2.4, tint: '#e0e8f0', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 5, y: b.y + U.rand(-1.5, 1.5), z: b.z + U.rand(-1, 2), vx: -s.dir * 0.3, vy: U.rand(-0.4, 0.4), vz: U.rand(-0.1, 0.3),
        life: 10, float: true, fade: true, size: 1.2, color: s.t % 4 ? '#e0f4ff' : '#c8a040' });   // salt-spray sparks
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var tr = b.trail, n = tr.length; if (n < 6) return;
      for (var i = Math.max(1, n - 10); i < n; i++) {
        var p0 = tp(tr[i - 1], camX, ox, oy), p1 = tp(tr[i], camX, ox, oy);
        ctx.globalAlpha = 0.15 + 0.5 * (i - n + 10) / 10;
        line(ctx, p0[0], p0[1], p1[0], p1[1], '#d0e0f0', 0.8);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [PT2.iron, PT2.brass, '#50565e']); return; }
      espadaDraw(ctx, sx, sy, s.dir, s.snapped2 ? -0.35 : 0.12);
    }
  };

  // ================================================================ USA: mosaic morphs
  var US = { umber: '#4a2e18', brown: '#6a4426', pearl: '#f4f0e4', amber: '#f0b020', verd: '#58b89a', verdD: '#2e7a66', bronze: '#a8783c',
             crimson: '#c8202e', navy: '#1c2c6c', cream: '#f4ecd4', ochre: '#d89a30', stealth: '#8a929c', gun: '#5a626c', slate: '#3c444e' };

  // ------------------------------------------------------------ BALD EAGLE DIVE: a diving bald eagle
  FX.BALDEAGLE = {
    zoom: 2.4, tint: '#fff4d0', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) for (var k = -1; k <= 1; k += 2) particle(m, { x: b.x - s.dir * 9, y: b.y + k * 3, z: b.z + 2, vx: -s.dir * 0.5, vy: 0, vz: 0,
        life: 8, float: true, fade: true, size: 1, color: '#ffffff' });   // contrail glints off the wingtips
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [US.umber, US.pearl, US.amber]); return; }
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(s.dived ? s.dir * 0.35 : 0);
      birdDraw(ctx, 0, 0, s.dir, m.tick * 0.5, BIRDS.BALD, 0.95); ctx.restore();
    }
  };

  // ------------------------------------------------------------ LIBERTY TORCH LOB: a verdigris torch with a stained-glass flame
  function torchDraw(ctx, x, y, d, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1.15, 1.15);
    var fl = Math.sin(t * 0.5) * 0.6;
    ctx.beginPath(); ctx.moveTo(-1.2, 9); ctx.lineTo(1.2, 9); ctx.lineTo(2.2, 1); ctx.lineTo(-2.2, 1); ctx.closePath();
    tilePath(ctx, US.verd, [US.verdD, '#78d0b4'], 1.1, -3, 0, 6, 10, 4, 'stone');   // the tapering handle
    ctx.fillStyle = US.verdD; ctx.fillRect(-2.6, 4.2, 5.2, 0.8);
    ctx.beginPath(); ctx.moveTo(-4.4, -1); ctx.lineTo(4.4, -1); ctx.lineTo(3, 1.6); ctx.lineTo(-3, 1.6); ctx.closePath();
    tilePath(ctx, US.bronze, [US.verd, '#d0a050'], 1.1, -5, -2, 10, 4, 2, 'metal');   // the cup and balcony rim
    ctx.fillStyle = '#d8b060'; ctx.fillRect(-4.4, -1.2, 8.8, 0.6);
    function flame(k, col) {                              // nested flame panes, outer to inner
      ctx.beginPath(); ctx.moveTo(-3.6 * k, -1); ctx.quadraticCurveTo(-4.6 * k, -6 * k, (-1 + fl) * k, -1 - 10 * k);
      ctx.quadraticCurveTo(0, -1 - 6 * k, (1.4 - fl) * k, -1 - 11.4 * k); ctx.quadraticCurveTo(4.6 * k, -6 * k, 3.6 * k, -1); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    }
    flame(1, '#f06020'); flame(0.78, '#f0a020'); flame(0.55, '#ffd040'); flame(0.3, '#fff4b0');
    ctx.strokeStyle = '#5a2a08'; ctx.lineWidth = 0.4;       // the dark leading between the glass panes
    ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(-2.2, -5.4); ctx.lineTo(-1 + fl, -11); ctx.moveTo(0, -1); ctx.lineTo(2.2, -6);
    ctx.lineTo(1.4 - fl, -12.4); ctx.moveTo(-2.2, -5.4); ctx.lineTo(2.2, -6); ctx.moveTo(-3.2, -2.6); ctx.lineTo(3.2, -2.6); ctx.stroke();
    ctx.restore();
  }
  FX.TORCH = {
    zoom: 2.3, tint: '#e0fff0', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 3 + U.rand(-1, 1), y: b.y, z: b.z + 10, vx: -s.dir * 0.3, vy: U.rand(-0.2, 0.2), vz: U.rand(-0.1, 0.2),
        life: 14, float: true, fade: true, size: 1.4, color: s.t % 4 ? '#ffd860' : '#60e0b0' });   // gold-and-verdigris beacon flare
    },
    behind: function (ctx, m, b, sx, sy) {
      var s = b.special; if (!s.beacon) return;
      ctx.globalAlpha = 0.22 + 0.1 * Math.sin(m.tick * 0.4); disc(ctx, sx, sy - 10, 9, '#ffe890'); ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [US.verd, US.bronze, US.amber]); return; }
      torchDraw(ctx, sx, sy, s.dir, m.tick);
    }
  };

  // ------------------------------------------------------------ STAR QUILT DISC: a spinning Lone Star quilt medallion
  function quiltDraw(ctx, x, y, a, frayed) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.72); ctx.rotate(a);
    var cols = [US.crimson, US.navy, US.ochre, US.crimson, US.navy, US.ochre, US.crimson, US.navy], R = 9 - Math.min(2, frayed * 0.5);
    ellPath(ctx, 0, 0, R * 0.92, R * 0.92); ctx.fillStyle = US.cream; ctx.fill();   // cream background
    for (var i = 0; i < 8; i++) {                         // eight diamond points, each split into four smaller diamonds
      var ang = i * Math.PI / 4, ca = Math.cos(ang), sa = Math.sin(ang), cb = Math.cos(ang + Math.PI / 4), sb = Math.sin(ang + Math.PI / 4);
      for (var r = 0; r < 2; r++) for (var q = 0; q < 2; q++) {
        var u = R / 2, ox = (r * ca + q * cb) * u * 0.76, oy = (r * sa + q * sb) * u * 0.76;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + ca * u * 0.76, oy + sa * u * 0.76);
        ctx.lineTo(ox + (ca + cb) * u * 0.76, oy + (sa + sb) * u * 0.76); ctx.lineTo(ox + cb * u * 0.76, oy + sb * u * 0.76); ctx.closePath();
        ctx.fillStyle = (r + q) % 2 ? US.cream : cols[(i + r + q) % 8]; ctx.fill();
        ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 0.25; ctx.stroke();   // the stitched seams
      }
    }
    for (i = 0; i < 16; i++) {                            // the sawtooth border
      var a0 = i * Math.PI / 8;
      ctx.beginPath(); ctx.moveTo(Math.cos(a0) * R * 0.92, Math.sin(a0) * R * 0.92); ctx.lineTo(Math.cos(a0 + 0.2) * R * 1.08, Math.sin(a0 + 0.2) * R * 1.08);
      ctx.lineTo(Math.cos(a0 + 0.39) * R * 0.92, Math.sin(a0 + 0.39) * R * 0.92); ctx.closePath(); ctx.fillStyle = i % 2 ? US.navy : US.crimson; ctx.fill();
    }
    ctx.restore();
    glaze(ctx, x, y, 8.6, 0.72);
  }
  FX.QUILT = {
    zoom: 2.2, tint: '#fff0e0', hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 4, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-2, 2), vx: -s.dir * 0.4, vy: U.rand(-0.5, 0.5), vz: U.rand(0, 0.4),
        life: 10, float: true, fade: true, size: 1.2, color: [US.crimson, US.cream, US.navy, US.ochre][s.t % 4] });   // fabric chips
    },
    behind: function (ctx, m, b, sx, sy) { ctx.globalAlpha = 0.16; disc(ctx, sx, sy, 7, '#ffd0a0'); ctx.globalAlpha = 1; },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [US.crimson, US.navy, US.cream, US.ochre]); return; }
      quiltDraw(ctx, sx, sy, m.tick * 0.7 * s.dir, s.frayed || 0);
    }
  };

  // ------------------------------------------------------------ RAPTOR STEALTH STRIKE: a faceted stealth jet seen from above
  function raptorDraw(ctx, x, y, d, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d * 1.1, 1.1);
    var P = [[10, 0], [5, -1.2], [2, -1.6], [-1, -6.6], [-4, -6.6], [-4.4, -2.2], [-6.4, -3.8], [-8.4, -3.8], [-7.6, -1.2],
             [-7.6, 1.2], [-8.4, 3.8], [-6.4, 3.8], [-4.4, 2.2], [-4, 6.6], [-1, 6.6], [2, 1.6], [5, 1.2]];
    ctx.beginPath(); P.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.closePath();
    tilePath(ctx, US.stealth, [US.gun, '#9aa2ac', US.slate], 1.2, -9, -7, 20, 14, 6, 'metal');   // faceted grey planform
    ctx.strokeStyle = US.slate; ctx.lineWidth = 0.3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, 0); ctx.stroke();               // the spine chine
    ctx.fillStyle = '#c8a040'; ellPath(ctx, 4.2, 0, 1.8, 0.6); ctx.fill();           // gold-tinted canopy
    ctx.fillStyle = US.slate; ctx.fillRect(-6.8, -2.6, 2.4, 0.5); ctx.fillRect(-6.8, 2.1, 2.4, 0.5);   // canted twin tails
    var fl = 0.7 + 0.3 * Math.sin(t * 0.9);                // twin amber afterburners
    ctx.fillStyle = '#ffb020'; ctx.fillRect(-7.6 - 3.4 * fl, -1, 3.4 * fl, 0.7); ctx.fillRect(-7.6 - 3.4 * fl, 0.3, 3.4 * fl, 0.7);
    ctx.fillStyle = '#fff0b0'; ctx.fillRect(-7.6 - 1.4 * fl, -0.85, 1.4 * fl, 0.4); ctx.fillRect(-7.6 - 1.4 * fl, 0.45, 1.4 * fl, 0.4);
    ctx.restore();
  }
  FX.RAPTOR = {
    zoom: 2.4, tint: '#e8eef4', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 9, y: b.y + U.rand(-0.8, 0.8), z: b.z, vx: -s.dir * 0.2, vy: 0, vz: 0,
        life: 16, float: true, fade: true, size: 1.2, color: '#f0f4f8' });   // the telegraphed contrail
    },
    behind: function (ctx, m, b, sx, sy) {
      var s = b.special; if (!s.supersonic) return;      // the white Mach cone
      ctx.globalAlpha = 0.55;
      for (var k = 0; k < 2; k++) {
        var tx = sx - s.dir * (2 + k * 5), w = 6 + k * 3;
        line(ctx, sx + s.dir * 9, sy, tx, sy - w, '#ffffff', 0.6); line(ctx, sx + s.dir * 9, sy, tx, sy + w, '#ffffff', 0.6);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [US.stealth, US.gun, US.slate]); return; }
      raptorDraw(ctx, sx, sy, s.dir, m.tick);
    }
  };

  // ================================================================ Mexico: mosaic morphs
  var MX = { umber: '#4a2c14', amber: '#c8701c', gold: '#f0b830', obsid: '#16141a', turq: '#30b8a8', jade: '#30a070',
             cobalt: '#1c48b8', marigold: '#f4b820', terra: '#c8603a', chalk: '#f6f2e8', crimson: '#c01c28', ivory: '#f4ecd8', wood: '#7a4a24' };

  // ------------------------------------------------------------ GOLDEN EAGLE DIVE: a diving golden eagle
  FX.GOLDEAGLE = {
    zoom: 2.4, tint: '#fff0c8', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 8, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-1, 3), vx: -s.dir * 0.4, vy: U.rand(-0.2, 0.2), vz: U.rand(-0.1, 0.2),
        life: 10, float: true, fade: true, size: 1.2, color: s.t % 4 ? '#e8c890' : '#c8701c' });   // desert dust and feather pixels
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [MX.umber, MX.amber, MX.obsid, MX.turq]); return; }
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(s.stooped ? s.dir * 0.35 : 0);
      birdDraw(ctx, 0, 0, s.dir, m.tick * 0.5, BIRDS.GOLD, 0.95); ctx.restore();
    }
  };

  // ------------------------------------------------------------ TALAVERA SUN DISC: a spinning glazed Talavera star medallion
  function talaveraDraw(ctx, x, y, a, glazed) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.72); ctx.rotate(a);
    var R = 9 - Math.min(2, glazed * 0.5), i, ang;
    for (i = 0; i < 12; i++) {                            // twelve glazed outer points
      ang = i * Math.PI / 6;
      ctx.beginPath(); ctx.moveTo(Math.cos(ang - 0.26) * R * 0.66, Math.sin(ang - 0.26) * R * 0.66); ctx.lineTo(Math.cos(ang) * R, Math.sin(ang) * R);
      ctx.lineTo(Math.cos(ang + 0.26) * R * 0.66, Math.sin(ang + 0.26) * R * 0.66); ctx.closePath();
      ctx.fillStyle = [MX.cobalt, MX.marigold, MX.terra][i % 3]; ctx.fill(); ctx.strokeStyle = '#102a70'; ctx.lineWidth = 0.3; ctx.stroke();
    }
    ellPath(ctx, 0, 0, R * 0.7, R * 0.7); ctx.fillStyle = MX.chalk; ctx.fill(); ctx.strokeStyle = MX.cobalt; ctx.lineWidth = 0.6; ctx.stroke();
    for (i = 0; i < 8; i++) {                             // cobalt petals
      ang = i * Math.PI / 4;
      ctx.beginPath(); ctx.ellipse(Math.cos(ang) * R * 0.38, Math.sin(ang) * R * 0.38, R * 0.2, R * 0.1, ang, 0, 7); ctx.fillStyle = MX.cobalt; ctx.fill();
    }
    ellPath(ctx, 0, 0, R * 0.2, R * 0.2); ctx.fillStyle = MX.marigold; ctx.fill();
    ellPath(ctx, 0, 0, R * 0.08, R * 0.08); ctx.fillStyle = MX.terra; ctx.fill();
    ctx.restore();
    glaze(ctx, x, y, 8.6, 0.72);
  }
  FX.TALAVERA = {
    zoom: 2.2, tint: '#d8e4ff', hidden: always,
    update: function (m, b, s) {
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 4, y: b.y + U.rand(-3, 3), z: b.z + U.rand(-2, 2), vx: -s.dir * 0.4, vy: U.rand(-0.5, 0.5), vz: U.rand(0, 0.4),
        life: 10, float: true, fade: true, size: 1.2, color: [MX.cobalt, MX.marigold, MX.chalk, MX.terra][s.t % 4] });   // glaze chips
    },
    behind: function (ctx, m, b, sx, sy) { ctx.globalAlpha = 0.16; disc(ctx, sx, sy, 7, '#a0b8ff'); ctx.globalAlpha = 1; },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [MX.cobalt, MX.marigold, MX.terra, MX.chalk]); return; }
      talaveraDraw(ctx, sx, sy, m.tick * 0.7 * s.dir, s.glazed || 0);
    }
  };

  // ------------------------------------------------------------ SOMBRERO LOB: a wide charro sombrero, spinning gently
  function sombreroDraw(ctx, x, y, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1.2, 1.2);
    var sp = t * 0.25;
    ellPath(ctx, 0, 1.6, 10, 3.2); tilePath(ctx, MX.crimson, ['#a01420', '#d83038'], 1.2, -11, -2, 22, 7, 3, 'fabric');   // wide brim
    ctx.strokeStyle = MX.gold; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(0, 1.6, 9.4, 2.8, 0, 0, 7); ctx.stroke();   // gold braid
    for (var i = 0; i < 12; i++) {                        // turning tassels on the rim: cord and a round pom
      var a = i * Math.PI / 6 + sp, tx = Math.cos(a) * 9.8, ty = 1.6 + Math.sin(a) * 3.1;
      if (Math.sin(a) < -0.2) continue;                    // behind the brim
      ctx.strokeStyle = MX.gold; ctx.lineWidth = 0.18; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty + 0.9); ctx.stroke();
      ellPath(ctx, tx, ty + 1.2, 0.42, 0.42); ctx.fillStyle = i % 2 ? MX.gold : MX.ivory; ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(-4.2, 1.4); ctx.quadraticCurveTo(-4.6, -5, -1.6, -7.2); ctx.quadraticCurveTo(0, -8, 1.6, -7.2);
    ctx.quadraticCurveTo(4.6, -5, 4.2, 1.4); ctx.closePath();
    tilePath(ctx, MX.crimson, ['#a01420', MX.cobalt], 1.2, -5, -8, 10, 10, 6, 'fabric');   // tall crown
    ctx.beginPath(); ctx.moveTo(-4.35, -1.6); ctx.quadraticCurveTo(0, -0.8, 4.35, -1.6); ctx.lineTo(4.3, -0.2); ctx.quadraticCurveTo(0, 0.6, -4.3, -0.2); ctx.closePath();
    var bg = ctx.createLinearGradient(0, -1.6, 0, 0.4); bg.addColorStop(0, '#fff0a0'); bg.addColorStop(1, '#b07818');
    ctx.fillStyle = bg; ctx.fill();                        // the braided gold crown band
    ctx.strokeStyle = '#7a4a08'; ctx.lineWidth = 0.15; ctx.beginPath();   // braid twists
    for (i = -4; i <= 4; i += 0.6) { var by = -0.9 + (i * i) * 0.012; ctx.moveTo(i - 0.25, by - 0.45); ctx.lineTo(i + 0.25, by + 0.45); } ctx.stroke();
    for (i = 0; i < 4; i++) { ellPath(ctx, -3 + i * 2, -0.85 + Math.pow(-3 + i * 2, 2) * 0.012, 0.35, 0.35); ctx.fillStyle = MX.cobalt; ctx.fill(); }   // cobalt studs
    ctx.strokeStyle = MX.ivory; ctx.lineWidth = 0.22; ctx.beginPath();   // ivory embroidered scroll on the crown
    ctx.moveTo(-2, -4.6); ctx.quadraticCurveTo(-1, -6, 0, -4.8); ctx.quadraticCurveTo(1, -6, 2, -4.6); ctx.stroke();
    ctx.strokeStyle = MX.gold; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.ellipse(0, 1.6, 7.6, 2.2, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();   // brim embroidery
    ctx.restore();
  }
  FX.SOMBRERO = {
    zoom: 2.2, tint: '#ffe8c8', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 3 + U.rand(-2, 2), y: b.y, z: b.z + 8, vx: -s.dir * 0.3, vy: U.rand(-0.2, 0.2), vz: U.rand(-0.1, 0.2),
        life: 12, float: true, fade: true, size: 1.3, color: s.t % 4 ? '#ffd040' : '#ff9030' });   // sunburst shimmer behind the crown
    },
    behind: function (ctx, m, b, sx, sy) {
      ctx.globalAlpha = 0.2;
      for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + m.tick * 0.05; line(ctx, sx, sy - 6, sx + Math.cos(a) * 13, sy - 6 + Math.sin(a) * 9, '#ffd040', 1); }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [MX.crimson, MX.gold, MX.ivory, MX.cobalt]); return; }
      sombreroDraw(ctx, sx, sy, m.tick);
    }
  };

  // ------------------------------------------------------------ MACUAHUITL CLEAVE: a hardwood war club edged with obsidian blades
  function macuahuitlDraw(ctx, x, y, d, rot) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(rot);
    ctx.fillStyle = '#4a2c14'; ctx.fillRect(-9, -0.8, 4.4, 1.6);   // the grip with a cord wrap
    ctx.fillStyle = MX.ivory; for (var k = 0; k < 3; k++) ctx.fillRect(-8.6 + k * 1.4, -0.8, 0.35, 1.6);
    ctx.beginPath(); ctx.moveTo(-4.8, -1.4); ctx.lineTo(9, -2.6); ctx.quadraticCurveTo(11, 0, 9, 2.6); ctx.lineTo(-4.8, 1.4); ctx.closePath();
    tilePath(ctx, MX.wood, ['#5a3418', '#9a6230'], 1.2, -5, -3, 16, 6, 4, 'wood');   // flat hardwood paddle
    ctx.fillStyle = MX.jade; for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(-1 + k * 3.4, 0, 0.6, 0, 7); ctx.fill(); }   // jade inlay
    for (var e = -1; e <= 1; e += 2) for (k = 0; k < 6; k++) {   // obsidian blades along both edges
      var bx = -3 + k * 2.2, by = e * (1.5 + (bx + 4.8) / 13.8 * 1.1);
      ctx.beginPath(); ctx.moveTo(bx - 0.9, by); ctx.lineTo(bx, by + e * 1.6); ctx.lineTo(bx + 0.9, by); ctx.closePath();
      ctx.fillStyle = MX.obsid; ctx.fill(); ctx.fillStyle = '#6a7080'; ctx.fillRect(bx - 0.15, by + e * 0.4, 0.3, 0.5);
    }
    ctx.restore();
  }
  FX.MACUAHUITL = {
    zoom: 2.4, tint: '#d8ffe8', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x + s.dir * 4, y: b.y + U.rand(-2, 2), z: b.z + U.rand(-1, 2), vx: -s.dir * 0.3, vy: U.rand(-0.4, 0.4), vz: U.rand(0, 0.4),
        life: 10, float: true, fade: true, size: 1.2, color: s.t % 4 ? '#101014' : '#80f0b0' });   // jet-black glass sparks
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [MX.wood, MX.obsid, MX.jade]); return; }
      macuahuitlDraw(ctx, sx, sy, s.dir, s.cleaved ? -0.4 : 0.15 + Math.sin(m.tick * 0.3) * 0.08);
    }
  };

  // ================================================================ Turkey: SIPAHI CHARGE (Kökçü)
  // An armoured Ottoman sipahi cavalryman mid-gallop in İznik mosaic tiles: conical fluted helmet, scale-mail barding,
  // a raised curved kilij, a crimson tuğ horsetail streaming behind and crescent dust tiles under the hooves.
  var SP = { turq: '#1aa8a0', turqD: '#0e6a68', bronze: '#b8742c', bronzeD: '#6e4218', crimson: '#a8182c', crimsonD: '#5e0c18',
             gold: '#e8c040', goldD: '#a07818', steel: '#c8ccd4', steelD: '#6a707c', ivory: '#f2ead6', bay: '#5a3220', bayD: '#2e180e',
             cobalt: '#2450b0' };
  function sipahiDraw(ctx, x, y, d, ph) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d * 1.05, 1.05); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var g = Math.sin(ph), g2 = Math.sin(ph + 1.6), bob = Math.abs(Math.sin(ph)) * 0.6;
    ctx.translate(0, -bob);
    // tuğ horsetail standard: a gilded pole over the rider's back, the crimson tail streaming behind
    ctx.strokeStyle = SP.goldD; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-3.4, -6); ctx.lineTo(-6.2, -20); ctx.stroke();
    ellPath(ctx, -6.3, -20.6, 0.8, 0.8); ctx.fillStyle = SP.gold; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6.6, -19.6);
    for (var i = 1; i <= 8; i++) ctx.lineTo(-6.6 - i * 1.5, -19.2 + i * 0.5 + Math.sin(ph * 1.4 - i * 0.7) * (0.3 + i * 0.12));
    for (var j = 8; j >= 1; j--) ctx.lineTo(-6.6 - j * 1.5, -16.6 + j * 0.25 + Math.sin(ph * 1.4 - j * 0.7) * (0.3 + j * 0.12));
    ctx.lineTo(-6.4, -17.6); ctx.closePath();
    tilePath(ctx, SP.crimson, [SP.crimsonD, '#e04050'], 1, -19, -21, 13, 6, 31, 'fur');
    // ---- the horse: a bay Turkoman warhorse in a full gallop, drawn with real anatomy
    // legs: elbow/stifle -> knee/hock -> fetlock -> hoof; front knees fold back, hind hocks fold forward
    function hleg(hx, hy, a1, a2, L1, L2, w, col, shade, front) {
      var kx = hx + Math.sin(a1) * L1, ky = hy + Math.cos(a1) * L1;
      var fx = kx + Math.sin(a2) * L2, fy = ky + Math.cos(a2) * L2;
      var px2 = fx + Math.sin(a2 + (front ? 0.5 : 0.4)) * 0.9, py2 = fy + Math.cos(a2 + (front ? 0.5 : 0.4)) * 0.9;
      limb(ctx, [[hx, hy], [kx, ky]], w, w * 0.62, col, shade);                 // forearm / gaskin, muscled
      limb(ctx, [[kx, ky], [fx, fy]], w * 0.5, w * 0.42, col, shade);           // slim cannon bone
      limb(ctx, [[fx, fy], [px2, py2]], w * 0.48, w * 0.4, '#2a1a10', '#140a06'); // dark pastern
      ctx.save(); ctx.translate(px2, py2); ctx.rotate(-(a2 + 0.4));            // the hoof
      ctx.beginPath(); ctx.moveTo(-0.55, -0.2); ctx.lineTo(0.55, -0.2); ctx.lineTo(0.75, 0.6); ctx.lineTo(-0.65, 0.6); ctx.closePath();
      ctx.fillStyle = '#1a120c'; ctx.fill(); ctx.restore();
    }
    function gait(o, front) {                                  // swing and fold for one leg at gallop phase ph + o
      var p = ph + o, sw = Math.sin(p), fold = Math.max(0, Math.cos(p));
      return front ? [0.15 + sw * 0.62, 0.15 + sw * 0.62 - fold * 1.35] : [-0.1 - sw * 0.55, -0.1 - sw * 0.55 + fold * 1.1];
    }
    var gf1 = gait(0, true), gf2 = gait(0.7, true), gh1 = gait(2.4, false), gh2 = gait(3.1, false);
    var FAR = '#3e2214';
    hleg(4.6, 1.6, gf2[0], gf2[1], 3.1, 2.9, 1.7, FAR, '#1a0c06', true);       // far fore
    hleg(-6.8, 0.6, gh2[0], gh2[1], 3.4, 2.7, 2, FAR, '#1a0c06', false);        // far hind
    // long flowing tail, lifted by the gallop
    ctx.beginPath(); ctx.moveTo(-9.4, -2.4);
    ctx.bezierCurveTo(-12.4, -3.6 + g * 0.4, -15.6, -1.6 + g * 0.8, -16.8, 1.6 + g);
    ctx.bezierCurveTo(-14.6, 0.6 + g * 0.6, -12.2, -0.2, -9.8, -0.8); ctx.closePath();
    tilePath(ctx, '#20120a', ['#0c0604', '#3a2214'], 0.8, -17, -4, 8, 6.4, 41, 'fur');
    // body, neck and head in one silhouette: croup, back, withers, arched crest, poll, face, muzzle, jaw, throat, chest, belly
    ctx.beginPath(); ctx.moveTo(-9.6, -2.6);
    ctx.quadraticCurveTo(-6.4, -4.4, -2.4, -3.1);
    ctx.quadraticCurveTo(0.8, -2.7, 3, -3.9);
    ctx.bezierCurveTo(5, -6.2, 7.2, -8.8, 9.4, -10.1);
    ctx.lineTo(10.2, -10.3);
    ctx.quadraticCurveTo(12.2, -9.4, 13.7, -7);             // forehead and the long straight face
    ctx.quadraticCurveTo(15.2, -5.4, 14.4, -4.2);           // rounded muzzle
    ctx.quadraticCurveTo(13.4, -3.7, 12.4, -4.2);           // chin and lower lip
    ctx.bezierCurveTo(11.4, -4.4, 9.6, -4.6, 9.7, -6.4);    // the round jowl
    ctx.bezierCurveTo(9, -4.8, 8.2, -2.8, 7.7, -0.6);       // throat down to the chest
    ctx.quadraticCurveTo(7.3, 2.1, 5, 2.9);                 // deep chest
    ctx.quadraticCurveTo(0, 3.9, -5.2, 2.8);                // barrel and belly
    ctx.quadraticCurveTo(-8.2, 2.4, -9.7, 1.2);
    ctx.quadraticCurveTo(-11.1, -0.6, -9.6, -2.6); ctx.closePath();
    tilePath(ctx, SP.bay, [SP.bayD, '#8a5634'], 1, -11.2, -10.6, 26.6, 14.8, 42, 'smooth');   // a sleek, glossy coat
    ctx.save(); ctx.clip();                                    // muscle light on the shoulder and the haunch, shade under the belly
    [[5, -1.2, 3.6], [-7, -1, 3.8], [10.4, -8, 1.8]].forEach(function (q) {
      var rg = ctx.createRadialGradient(q[0] - 0.8, q[1] - 0.8, 0.2, q[0], q[1], q[2]);
      rg.addColorStop(0, 'rgba(255,214,160,0.32)'); rg.addColorStop(1, 'rgba(255,214,160,0)');
      ctx.fillStyle = rg; ctx.fillRect(q[0] - q[2], q[1] - q[2], q[2] * 2, q[2] * 2);
    });
    var bg = ctx.createLinearGradient(0, 0, 0, 3.4); bg.addColorStop(0, 'rgba(20,8,2,0)'); bg.addColorStop(1, 'rgba(20,8,2,0.45)');
    ctx.fillStyle = bg; ctx.fillRect(-11, 0, 19, 4.2);
    ctx.strokeStyle = 'rgba(40,18,8,0.45)'; ctx.lineWidth = 0.22;   // the shoulder line and the haunch line
    ctx.beginPath(); ctx.moveTo(3.4, -3.2); ctx.quadraticCurveTo(4.2, -0.6, 6.2, 1.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6.2, -3.4); ctx.quadraticCurveTo(-5, -0.4, -7, 2); ctx.stroke();
    ctx.restore();
    // ears, eye, nostril, mouth
    ctx.beginPath(); ctx.moveTo(9.6, -10); ctx.lineTo(9.9, -12.2); ctx.lineTo(10.7, -10.1); ctx.closePath(); ctx.fillStyle = SP.bayD; ctx.fill();
    ctx.beginPath(); ctx.moveTo(10.3, -10.1); ctx.lineTo(10.9, -12); ctx.lineTo(11.3, -9.8); ctx.closePath(); ctx.fillStyle = SP.bay; ctx.fill();
    eyeBall(ctx, 11.2, -8.2, 0.42, '#2a1408');
    ellPath(ctx, 14.2, -5.1, 0.36, 0.24, -0.5); ctx.fillStyle = '#140806'; ctx.fill();
    ctx.strokeStyle = '#2a140a'; ctx.lineWidth = 0.18; ctx.beginPath(); ctx.moveTo(14.5, -4.4); ctx.lineTo(13.1, -4.3); ctx.stroke();
    // flowing black mane along the crest and a forelock
    ctx.fillStyle = '#140a06';
    for (var mn = 0; mn < 7; mn++) {
      var t0 = mn / 6, mx = 3.3 + t0 * 6.1, my = -4.1 - t0 * 6, fl = 1.6 + Math.sin(ph * 1.3 + mn) * 0.5;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo(mx - fl * 0.8, my - 0.6, mx - fl * 1.4, my + 0.6); ctx.lineTo(mx + 0.6, my + 0.5); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(10.2, -10.2); ctx.quadraticCurveTo(10.8, -9.6, 11.2, -8.9); ctx.lineTo(10.6, -9.6); ctx.closePath(); ctx.fill();
    // Turkish tack: steel chanfron with a turquoise inlay and a gold plume holder, a bridle, a scale-mail crinet over the neck,
    // a scale peytral across the chest with a crimson tassel, the crimson felt saddle cloth with gold crescents, a crupper
    ctx.beginPath(); ctx.moveTo(10.5, -9.9); ctx.quadraticCurveTo(12.4, -8.9, 13.7, -6.6); ctx.lineTo(13, -6.1); ctx.quadraticCurveTo(11.6, -7.7, 10.2, -8.8); ctx.closePath();
    tilePath(ctx, SP.steel, [SP.steelD], 0.7, 10, -10.2, 3.4, 4.2, 43, 'metal');
    ctx.fillStyle = SP.turq; ellPath(ctx, 11.6, -8.6, 0.42, 0.3, 0.6); ctx.fill();
    ctx.fillStyle = SP.gold; ctx.fillRect(9.9, -11, 0.5, 0.9);
    ctx.fillStyle = SP.crimson; ellPath(ctx, 10.1, -11.6, 0.45, 0.7, -0.4); ctx.fill();      // a small crimson plume
    ctx.strokeStyle = SP.goldD; ctx.lineWidth = 0.3;                                         // bridle and reins
    ctx.beginPath(); ctx.moveTo(10.4, -9.6); ctx.lineTo(10.6, -5.8); ctx.lineTo(13.4, -4.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13.2, -4.8); ctx.quadraticCurveTo(7, -6.2, 1.2, -5.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3.6, -4); ctx.bezierCurveTo(5.4, -6.4, 7.2, -8.4, 9, -9.4); ctx.lineTo(9.6, -8.2);
    ctx.bezierCurveTo(8.4, -6.4, 7.2, -4.4, 6.6, -2); ctx.lineTo(4.4, -2.4); ctx.closePath();
    tilePath(ctx, SP.bronze, [SP.bronzeD, SP.turq], 0.9, 3.4, -9.6, 6.4, 7.8, 44, 'metal');   // the crinet
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(40,20,8,0.6)'; ctx.lineWidth = 0.2;
    for (var sr = -10; sr < -1.5; sr += 0.85) for (var sc = 3 + (sr * 0.9 % 0.85); sc < 10; sc += 0.85) { ctx.beginPath(); ctx.arc(sc, sr, 0.45, 0, Math.PI); ctx.stroke(); }
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(5.4, -1.8); ctx.quadraticCurveTo(7.6, -1.2, 7.7, 0.6); ctx.quadraticCurveTo(6.8, 1.6, 5.4, 1.4); ctx.quadraticCurveTo(5.8, 0, 5.4, -1.8); ctx.closePath();
    tilePath(ctx, SP.bronze, [SP.bronzeD, SP.gold], 0.7, 5.2, -2, 2.8, 3.8, 45, 'metal');      // peytral
    ctx.fillStyle = SP.turq; [[6.4, -0.8], [6.8, 0.4]].forEach(function (q) { ellPath(ctx, q[0], q[1], 0.32, 0.32); ctx.fill(); });
    ctx.strokeStyle = SP.crimson; ctx.lineWidth = 0.5;                                        // the tassel swinging under the chest
    ctx.beginPath(); ctx.moveTo(6.8, 1.4); ctx.lineTo(6.6 - g * 0.5, 3.4); ctx.stroke();
    ctx.fillStyle = SP.gold; ellPath(ctx, 6.8, 1.4, 0.3, 0.3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-5, -3.6); ctx.quadraticCurveTo(-1.4, -2.6, 2, -3.6); ctx.lineTo(2.4, 0.4);
    ctx.quadraticCurveTo(-1.4, 1.8 + g * 0.2, -5.6, 0.6); ctx.closePath();
    tilePath(ctx, SP.crimson, [SP.crimsonD, '#d03048'], 1, -6, -3.8, 8.6, 5.8, 46, 'fabric');   // felt saddle cloth
    ctx.strokeStyle = SP.gold; ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.moveTo(2.4, 0.4); ctx.quadraticCurveTo(-1.4, 1.8 + g * 0.2, -5.6, 0.6); ctx.stroke();
    [[-3.6, 0.3], [-1, 0.6], [1.2, 0.1]].forEach(function (q) {                              // gold crescents on the felt
      ctx.beginPath(); ctx.arc(q[0], q[1] + g * 0.15, 0.62, 0.6, 5.7); ctx.arc(q[0] + 0.3, q[1] + g * 0.15, 0.5, 5.5, 0.8, true); ctx.closePath();
      ctx.fillStyle = SP.gold; ctx.fill();
    });
    ctx.strokeStyle = SP.goldD; ctx.lineWidth = 0.35;                                         // crupper strap with gilt studs
    ctx.beginPath(); ctx.moveTo(-5.2, -2.8); ctx.quadraticCurveTo(-7.6, -3.6, -9.4, -2.3); ctx.stroke();
    ctx.fillStyle = SP.gold; [-6.4, -7.8].forEach(function (x0) { ellPath(ctx, x0, -3.2, 0.22, 0.22); ctx.fill(); });
    // near legs over the body
    hleg(-5.8, 1, gh1[0], gh1[1], 3.5, 2.8, 2.2, SP.bay, SP.bayD, false);       // near hind
    hleg(5.4, 1.8, gf1[0], gf1[1], 3.2, 3, 1.85, SP.bay, SP.bayD, true);        // near fore
    // ---- the rider: a sipahi leaning into the charge. A mail hauberk, a gold sash, yellow leather boots, a fluted şişak helmet with
    // nasal, cheek guard and mail neck curtain, a big moustache, a steel vambrace and a kilij with its widened yelman tip.
    var SK = '#d8a47c', SKD = '#a8724e', HAIR = '#1e120a', MAIL = '#9aa0ac', MAILD = '#5a606c';
    var cf = Math.sin(ph * 1.5);
    ctx.save(); ctx.translate(-1.2, -3.2); ctx.rotate(0.16); ctx.translate(1.2, 3.2);          // lean forward from the saddle
    // kaftan skirt over the saddle, gold hem
    ctx.beginPath(); ctx.moveTo(-3, -3.8); ctx.quadraticCurveTo(-5.2, -2.6, -6.8, 0 + cf * 0.4); ctx.lineTo(-4.4, 0.6 + cf * 0.3);
    ctx.quadraticCurveTo(-2.4, -0.6, -0.4, -1.6); ctx.lineTo(0.6, -3.6); ctx.closePath();
    tilePath(ctx, SP.crimson, [SP.crimsonD], 1, -7, -4, 7.8, 5, 48, 'fabric');
    ctx.strokeStyle = SP.gold; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(-6.8, 0 + cf * 0.4); ctx.lineTo(-4.4, 0.6 + cf * 0.3); ctx.stroke();
    // leg: crimson şalvar trousers, a yellow leather boot in a gilt stirrup
    limb(ctx, [[-1.2, -3.4], [1.1, -1.8]], 1.45, 1.15, SP.crimson, SP.crimsonD);
    limb(ctx, [[1.1, -1.8], [0.6, 0.8]], 0.95, 0.8, '#d8a030', '#8a5a10');
    ctx.beginPath(); ctx.moveTo(0.2, 0.5); ctx.lineTo(1.5, 0.75); ctx.quadraticCurveTo(2, 0.9, 1.9, 1.3); ctx.lineTo(0.2, 1.25); ctx.closePath();
    ctx.fillStyle = '#c88a20'; ctx.fill();                                              // the boot's upturned toe
    ctx.strokeStyle = SP.gold; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(0.2, 1.6); ctx.lineTo(1.7, 1.6); ctx.moveTo(0.95, 1.6); ctx.lineTo(0.95, 0); ctx.stroke();
    // torso: mail shirt, then the mirror breastplate
    ctx.beginPath(); ctx.moveTo(-2.9, -3.4); ctx.quadraticCurveTo(-3.4, -6.6, -2.7, -9.2); ctx.quadraticCurveTo(-0.8, -10, 1.2, -9.1);
    ctx.quadraticCurveTo(1.8, -6.6, 1, -3.4); ctx.closePath();
    tilePath(ctx, MAIL, [MAILD, '#c8ccd6'], 0.6, -3.5, -10, 5.4, 6.8, 49, 'metal');
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(40,44,56,0.5)'; ctx.lineWidth = 0.14;
    for (var my2 = -9.8; my2 < -3; my2 += 0.55) for (var mx2 = -3.6 + (my2 * 1.8 % 0.55); mx2 < 2; mx2 += 0.55) { ctx.beginPath(); ctx.arc(mx2, my2, 0.25, 0, 7); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.3;                // a soft sheen down the front of the mail
    ctx.beginPath(); ctx.moveTo(0.6, -8.8); ctx.quadraticCurveTo(1.3, -6.4, 0.7, -4.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, -3.6); ctx.lineTo(1.1, -3.6); ctx.lineTo(1.3, -2.4); ctx.quadraticCurveTo(-0.9, -2, -3.3, -2.5); ctx.closePath();
    tilePath(ctx, MAIL, [MAILD], 0.5, -3.4, -3.8, 4.8, 1.8, 55, 'metal');              // the hauberk's hem over the hips
    ctx.strokeStyle = 'rgba(40,44,56,0.6)'; ctx.lineWidth = 0.14;
    for (var hx2 = -3.1; hx2 < 1.2; hx2 += 0.5) { ctx.beginPath(); ctx.arc(hx2, -2.4, 0.22, 0, Math.PI); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-3.1, -4.3); ctx.lineTo(1.25, -4.3); ctx.lineTo(1.2, -3.6); ctx.lineTo(-3, -3.6); ctx.closePath();   // gold sash
    tilePath(ctx, SP.gold, [SP.goldD], 0.6, -3.2, -4.8, 4.6, 1.4, 50, 'fabric');
    ctx.fillStyle = SP.crimson; ctx.fillRect(-0.2, -4.3, 0.45, 0.7);
    ctx.fillStyle = SP.goldD; ctx.fillRect(0.9, -5.4, 0.35, 1.8);                     // the hilt of a hançer dagger
    // head: mail neck curtain, face in profile, moustache and beard, the fluted şişak helmet
    ctx.beginPath(); ctx.moveTo(-2.9, -11.6); ctx.lineTo(-3.2, -8.8); ctx.quadraticCurveTo(-1.4, -9.4, 0.2, -9); ctx.lineTo(-0.2, -10.6); ctx.closePath();
    tilePath(ctx, MAIL, [MAILD], 0.5, -3.4, -11.8, 3.8, 3.2, 51, 'metal');
    ctx.beginPath(); ctx.moveTo(-1.6, -12.2); ctx.quadraticCurveTo(0.6, -12.4, 1, -11.2);              // brow
    ctx.lineTo(1.6, -10.4); ctx.lineTo(1.05, -10.2);                                    // nose
    ctx.quadraticCurveTo(1.2, -9.6, 0.9, -9.2); ctx.quadraticCurveTo(0, -8.8, -0.8, -9.2);   // mouth and chin
    ctx.lineTo(-1.6, -10.6); ctx.closePath();
    var fg = ctx.createLinearGradient(-1.6, -12, 1.4, -9); fg.addColorStop(0, SKD); fg.addColorStop(0.55, SK); fg.addColorStop(1, '#ecc09a');
    ctx.fillStyle = fg; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-1, -9.6); ctx.quadraticCurveTo(0.2, -8.4, 0.9, -9.3); ctx.quadraticCurveTo(0.2, -9.1, -0.6, -10); ctx.closePath();
    ctx.fillStyle = HAIR; ctx.fill();                                                   // short beard
    ctx.beginPath(); ctx.moveTo(0.2, -10); ctx.quadraticCurveTo(1.2, -10.1, 1.6, -9.3); ctx.quadraticCurveTo(1.9, -9, 2.1, -9.4);
    ctx.quadraticCurveTo(1.6, -9.9, 0.5, -9.7); ctx.closePath(); ctx.fill();            // the sweeping Ottoman moustache
    ctx.fillStyle = '#ffffff'; ellPath(ctx, 0.55, -11.15, 0.32, 0.2); ctx.fill();
    ctx.fillStyle = '#1a0e08'; ellPath(ctx, 0.7, -11.15, 0.17, 0.18); ctx.fill();     // the eye, set on the target
    ctx.strokeStyle = HAIR; ctx.lineWidth = 0.28; ctx.beginPath(); ctx.moveTo(-0.1, -11.7); ctx.lineTo(1, -11.5); ctx.stroke();   // a hard brow
    ctx.beginPath(); ctx.moveTo(-1.6, -12.1); ctx.lineTo(-1.5, -10.2); ctx.quadraticCurveTo(-0.9, -10.2, -0.7, -10.9); ctx.lineTo(-0.6, -12); ctx.closePath();
    tilePath(ctx, SP.steel, [SP.steelD], 0.5, -1.8, -12.2, 1.4, 2.2, 52, 'metal');    // cheek guard
    ctx.beginPath(); ctx.moveTo(-3.2, -12); ctx.quadraticCurveTo(-0.9, -13.2, 1.4, -12);
    ctx.bezierCurveTo(1.1, -14, 0, -15.6, -0.7, -16.6); ctx.lineTo(-1.2, -16.6);
    ctx.bezierCurveTo(-1.9, -15.6, -3.1, -14, -3.2, -12); ctx.closePath();
    tilePath(ctx, SP.steel, [SP.steelD, '#ffffff'], 0.6, -3.4, -16.8, 5, 5, 53, 'metal');   // the şişak bowl
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(40,44,56,0.6)'; ctx.lineWidth = 0.18;                       // fluting
    [-2.6, -1.9, -1.2, -0.5, 0.2, 0.9].forEach(function (fx) { ctx.beginPath(); ctx.moveTo(fx, -12.4); ctx.lineTo(-0.95, -16.4); ctx.stroke(); });
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(-0.5, -12.6); ctx.lineTo(-0.85, -16.2); ctx.lineTo(-0.2, -12.6); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(-3.3, -12.4); ctx.quadraticCurveTo(-0.9, -13.6, 1.5, -12.4); ctx.lineTo(1.5, -11.7);
    ctx.quadraticCurveTo(-0.9, -12.9, -3.3, -11.7); ctx.closePath();
    tilePath(ctx, SP.gold, [SP.goldD], 0.5, -3.4, -13.6, 5, 2, 54, 'metal');           // gilded brow band
    ctx.fillStyle = SP.turq; [-2.2, -0.9, 0.4].forEach(function (x0) { ellPath(ctx, x0, -12.4 - (x0 > -1 ? 0.1 : 0), 0.22, 0.22); ctx.fill(); });
    ctx.fillStyle = SP.steel; ctx.fillRect(0.95, -12.2, 0.32, 2.1); ellPath(ctx, 1.11, -10.1, 0.28, 0.2); ctx.fill();   // nasal guard
    ctx.fillStyle = SP.gold; ctx.beginPath(); ctx.moveTo(-1.15, -16.5); ctx.lineTo(-0.95, -18.2); ctx.lineTo(-0.75, -16.5); ctx.closePath(); ctx.fill();   // finial
    // the sword arm: a mail sleeve to the elbow, a steel kolçak vambrace, a gauntleted fist and the kilij
    var sw = Math.sin(ph * 0.5) * 0.15;
    limb(ctx, [[0.4, -8.6], [2.4, -10.6]], 1.45, 1.2, MAIL, MAILD);                    // mail sleeve
    limb(ctx, [[2.4, -10.6], [3.3, -13.2]], 1.2, 1.05, SP.steel, SP.steelD);
    ctx.strokeStyle = SP.gold; ctx.lineWidth = 0.22; ctx.beginPath(); ctx.moveTo(2.2, -11.2); ctx.lineTo(3, -11); ctx.stroke();
    ellPath(ctx, 3.4, -13.6, 0.65, 0.6); ctx.fillStyle = '#6a4024'; ctx.fill();         // the gloved fist
    ctx.save(); ctx.translate(3.45, -13.8); ctx.rotate(-0.5 + sw);
    ctx.fillStyle = '#3a2416'; ctx.fillRect(-0.25, -0.1, 0.5, 1.4);                     // grip below the fist
    ctx.fillStyle = SP.gold; ctx.beginPath(); ctx.moveTo(-1.1, -0.1); ctx.lineTo(1.1, -0.1); ctx.lineTo(0.9, -0.55); ctx.lineTo(-0.9, -0.55); ctx.closePath(); ctx.fill();   // crossguard
    ellPath(ctx, 1.2, -0.32, 0.25, 0.25); ctx.fill(); ellPath(ctx, -1.2, -0.32, 0.25, 0.25); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.32, -0.5);                                           // the blade, curving forward, the yelman flaring near the tip
    ctx.quadraticCurveTo(-0.6, -4.6, 1.6, -7.2); ctx.lineTo(2.1, -7.8); ctx.quadraticCurveTo(3, -8.8, 3.6, -9);
    ctx.quadraticCurveTo(3.2, -8.2, 3.1, -7.6); ctx.quadraticCurveTo(2.9, -7.1, 2.3, -6.8);
    ctx.quadraticCurveTo(0.6, -4.6, 0.34, -0.5); ctx.closePath();
    var bl = ctx.createLinearGradient(-0.5, 0, 3.4, -8.6); bl.addColorStop(0, '#8a92a0'); bl.addColorStop(0.55, '#f6faff'); bl.addColorStop(1, '#c0c8d6');
    ctx.fillStyle = bl; ctx.fill(); ctx.strokeStyle = 'rgba(30,34,44,0.75)'; ctx.lineWidth = 0.14; ctx.stroke();
    ctx.strokeStyle = 'rgba(232,192,64,0.8)'; ctx.lineWidth = 0.14;                     // gold inlay near the forte
    ctx.beginPath(); ctx.moveTo(0, -1); ctx.quadraticCurveTo(-0.1, -2.4, 0.3, -3.2); ctx.stroke();
    ctx.restore();
    ctx.restore();                                                                       // end of the lean
    ctx.restore();
  }
  FX.SIPAHI = {
    zoom: 2.3, tint: '#ffd0c8', hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 9, y: b.y + U.rand(-2, 2), z: U.rand(0.5, 3), vx: -s.dir * U.rand(0.3, 0.9), vy: U.rand(-0.4, 0.4), vz: U.rand(0.4, 1.4),
        life: 14, size: 1.6, crescent: true, color: ['#d8c09a', '#1aa8a0', '#b8742c', '#e8c040'][s.t % 4] });   // crescent dust tiles off the hooves
      if (s.t % 3 === 0) particle(m, { x: b.x - s.dir * 12, y: b.y + U.rand(-3, 3), z: U.rand(0, 2), vx: -s.dir * U.rand(0.1, 0.4), vy: U.rand(-0.2, 0.2), vz: U.rand(0, 0.2),
        life: 16, float: true, fade: true, size: 2.2, color: '#c8a878' });          // the dust cloud
    },
    behind: function (ctx, m, b, sx, sy) { ctx.globalAlpha = 0.2; disc(ctx, sx, sy + 3, 9, '#d02838'); ctx.globalAlpha = 1; },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special;
      if (s.t < 5) { mosaicMorph(ctx, sx, sy, s.t, [SP.turq, SP.bronze, SP.crimson, SP.gold]); return; }
      var pace = s.t < 10 ? 0.45 : 1.2;                    // pawing during the wind-up, then a full gallop
      if (m.cutin) {                                       // the cut-in band: smaller and centred, so the helmet and the tuğ fit
        ctx.save(); ctx.translate(sx, sy + 6); ctx.scale(0.78, 0.78); sipahiDraw(ctx, 0, 0, s.dir, m.tick * pace); ctx.restore();
      } else sipahiDraw(ctx, sx, sy - 2, s.dir, m.tick * pace);
    }
  };

  // ------------------------------------------------- hi-res stamp for the transformed shots
  // A shot that turns into a creature or object is drawn ZOOM times its old size, at the full
  // buffer resolution, into an offscreen canvas; then it goes on the pitch with a soft glow in the
  // move's colour and a dark outline so it reads clearly against grass, sand and crowds.
  var ZOOM = 2, BOX_W = 44, BOX_H = 30;   // box: half-size around the ball, in the shot's own units
  var stampC = null, silC = null, glowC = null;
  function canv(c, w, h) {
    if (!c) c = document.createElement('canvas');
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return c;
  }
  // draws fn(ctx, x, y) zoomed by z around (x, y) onto ctx, with outline/glow when asked
  function stamp(ctx, x, y, z, fn, glow, outline) {
    var res = (R.RES || 2) * z, W = Math.ceil(BOX_W * 2 * res), H = Math.ceil(BOX_H * 2 * res);
    stampC = canv(stampC, W, H);
    var sc = stampC.getContext('2d');
    sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, W, H);
    sc.imageSmoothingEnabled = false;
    sc.setTransform(res, 0, 0, res, BOX_W * res, BOX_H * res);   // (0,0) = the ball
    var keep = SNAP; SNAP = res;
    try { fn(sc, 0, 0); } finally { SNAP = keep; sc.globalAlpha = 1; }
    var dx = x - BOX_W * z, dy = y - BOX_H * z, dw = BOX_W * 2 * z, dh = BOX_H * 2 * z;
    ctx.imageSmoothingEnabled = false;
    if (glow || outline) {
      silC = canv(silC, W, H); glowC = canv(glowC, W, H);
      var s1 = silC.getContext('2d'), g1 = glowC.getContext('2d');
      [[s1, outline || '#000'], [g1, glow || '#000']].forEach(function (q) {
        var c = q[0]; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
        c.drawImage(stampC, 0, 0); c.globalCompositeOperation = 'source-in';
        c.fillStyle = q[1]; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
      });
      var o, a;
      if (glow) {
        ctx.globalAlpha = 0.35;
        for (a = 0; a < 8; a++) { o = 2.2; ctx.drawImage(glowC, dx + Math.cos(a * 0.785) * o, dy + Math.sin(a * 0.785) * o, dw, dh); }
      }
      if (outline) {
        ctx.globalAlpha = 1;
        for (a = 0; a < 8; a++) { o = 0.75; ctx.drawImage(silC, dx + Math.cos(a * 0.785) * o, dy + Math.sin(a * 0.785) * o, dw, dh); }
      }
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(stampC, dx, dy, dw, dh);
  }
  FX.ZOOM = ZOOM;
  // called by draw.js for every special in flight (behind the ball / in front of it)
  FX.drawBehind = function (ctx, m, b, fx, sx, sy, camX, ox, oy) {
    SNAP = R.RES || 2;
    var s = b.special;
    if (s && s.t < 5 && (m.duel || m.superSave)) {       // frozen while still morphing: draw the finished form (see drawFront)
      var t0 = s.t; s.t = 5;
      try { fx.behind(ctx, m, b, sx, sy, camX, ox, oy); } finally { s.t = t0; }
      return;
    }
    fx.behind(ctx, m, b, sx, sy, camX, ox, oy);
  };
  FX.drawFront = function (ctx, m, b, fx, sx, sy, camX, ox, oy, zoom) {
    var s = b.special;
    // A shot fired very close to the keeper can reach him while it is still morphing (its first 5 ticks). A duel or a
    // super save then freezes the ball and with it s.t, so the morph ball would stay on screen the whole time. Draw the
    // finished form instead; s.t itself (which the flight path uses) is restored untouched.
    if (s && s.t < 5 && (m.duel || m.superSave)) {
      var t0 = s.t; s.t = 5;
      try { FX.drawFront(ctx, m, b, fx, sx, sy, camX, ox, oy, zoom); } finally { s.t = t0; }
      return;
    }
    var z = zoom || fx.zoom || ZOOM;
    if (!fx.hidden) { SNAP = R.RES || 2; fx.front(ctx, m, b, sx, sy, camX, ox, oy); return; }
    var settled = s.t >= 5;
    stamp(ctx, sx, sy, z, function (c, x, y) { fx.front(c, m, b, x, y, camX, ox, oy); },
      settled ? s.def.color : null, settled ? '#0c0c14' : null);
  };

  // ----------------------------------------------------------------- CUT-IN
  FX.drawCutin = function (ctx, m, alpha) {
    var c = m.cutin, def = c.def, p = c.p;
    var t = c.t + (alpha === undefined ? 1 : alpha), dur = c.dur;
    var fadeIn = Math.min(1, t / 4);
    // dim the pitch
    SKL.Draw.nesDim(ctx, fadeIn < 0.6 ? 1 : 2);
    // NES band (solid black, coloured border) with speed lines
    var bandH = 120 * Math.min(1, t / 5), by = 112 - bandH / 2;
    SKL.Draw.nesBand(ctx, by, bandH, def.color);
    for (var i = 0; i < 26; i++) {
      var seed = (i * 7919) % 101;
      var ly = Math.round(by + 6 + (seed / 101) * (bandH - 12));
      var lx = ((seed * 13 - t * 28) % 460 + 460) % 460 - 40;
      if (bandH > 14) px(ctx, Math.round(lx), ly, 20 + (i % 4) * 12, 1, i % 3 ? def.color : '#fcfcfc');
    }
    if (bandH < 60) return;
    // shooter at 3x size sliding in
    var e = Math.min(1, (t - 3) / 7); e = 1 - (1 - e) * (1 - e);
    var fx = -60 + 170 * Math.max(0, e);
    var pose = t < dur - 22 ? 'windup' : 'overhead';
    var facing = p.facing;
    var keep = p.facing; p.facing = 1;
    SKL.Draw.player(ctx, p, fx, by + bandH - 8, p.team.data.kit, { pose: pose, scale: 3 });
    p.facing = keep;
    if (pose === 'overhead') {
      var bt = (t - (dur - 22)) * 0.9, sfx = FX[def.id];
      var cx = fx + 60 + bt * 6, cy = by + bandH - 32, shown = false;
      if (sfx && sfx.front && sfx.hidden) {             // the ball has already become the creature: show it big
        try {
          var fake = { x: 0, y: 0, z: 0, vx: 4, vy: 0, spin: t, trail: [],
            special: { id: def.id, def: def, t: 24, dir: 1, travel: 60 } };
          SNAP = R.RES || 2;
          ctx.save(); ctx.beginPath(); ctx.rect(0, by + 2, VW, bandH - 4); ctx.clip();   // keep it inside the band
          ctx.globalAlpha = 0.5; disc(ctx, cx, cy, 30, def.color); ctx.globalAlpha = 1;
          try { FX.drawFront(ctx, m, fake, sfx, cx, cy, 0, 0, 0, 4.5); } finally { ctx.restore(); }
          shown = true;
        } catch (e) { shown = false; }
      }
      if (!shown) {
        SNAP = R.RES || 2;
        disc(ctx, cx, cy, 18, def.color);
        SKL.Sprites.drawBall(ctx, cx, cy, t, sfx && sfx.tint, 3);
      }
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
