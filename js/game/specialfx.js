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


  // ===================================================== Turkey's signature shots: the ball turns into something
  function ell(ctx, x, y, rx, ry, c) {                  // filled ellipse in half-pixel rows
    ctx.fillStyle = c;
    for (var dy = -ry; dy <= ry; dy += 0.5) {
      var w = rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)));
      ctx.fillRect(Math.round((x - w) * 2) / 2, Math.round((y + dy) * 2) / 2, Math.round(w * 4) / 2, 0.5);
    }
  }
  // drawing in the shot's own frame: +x = the way it flies
  function frame(ctx, sx, sy, d) {
    return {
      r: function (lx, ly, w, h, c) { px(ctx, d > 0 ? sx + lx : sx - lx - w, sy + ly, w, h, c); },
      d: function (lx, ly, r, c) { disc(ctx, sx + lx * d, sy + ly, r, c); },
      e: function (lx, ly, rx, ry, c) { ell(ctx, sx + lx * d, sy + ly, rx, ry, c); },
      l: function (x1, y1, x2, y2, c, w) { line(ctx, sx + x1 * d, sy + y1, sx + x2 * d, sy + y2, c, w); }
    };
  }
  // the first ticks: the ball squeezes into a glowing core before it changes
  function morphCore(ctx, sx, sy, t, c1, c2) {
    var k = t / 5;
    ctx.globalAlpha = 0.6; disc(ctx, sx, sy, 7 - k * 3, c1); ctx.globalAlpha = 1;
    disc(ctx, sx, sy, 3.2 - k * 1.2, c2); disc(ctx, sx, sy, 1.4, '#ffffff');
  }
  function always() { return true; }

  // ------------------------------------------------------------ BOZKURT VOLLEY: a grey wolf at full stretch
  function wolfShape(f, body, snout, dark, stretch) {
    f.e(-7, 0.5, 2.4, 1.6, body);                         // hind legs tucked into a nosecone
    f.e(-2, 0, 6, 3, body);                               // body
    f.e(-2, 1.6, 5, 1.2, snout);                          // pale belly fur
    f.d(4.5, -1, 2.8, body);                              // head
    f.r(5.5, -2.2, 4, 1.8, snout);                        // upper jaw / snout
    f.r(6, 0.6, 3.2, 1, snout);                           // lower jaw, open
    f.r(6.5, -0.4, 2.8, 1, dark);                         // the open mouth
    f.r(8.6, -0.6, 0.5, 0.5, '#ffffff'); f.r(7.6, -0.6, 0.5, 0.5, '#ffffff');   // fangs
    f.r(3, -4.6, 1, 1.8, body); f.r(4.3, -5, 1, 1.8, body);                     // ears
    f.l(1, 2, 1 + stretch, 3.4, body, 1);                 // front legs reaching
  }
  FX.WOLF = {
    tint: '#c8f0ff',
    hidden: always,
    update: function (m, b, s) {
      if (s.t % 2 === 0) particle(m, { x: b.x - s.dir * 6, y: b.y + U.rand(-2, 2), z: b.z + U.rand(-1, 3), vx: -s.dir * U.rand(0.2, 0.8), vy: 0,
        vz: U.rand(-0.1, 0.3), life: 10, float: true, fade: true, size: 1, color: U.chance(0.5) ? '#e8f8ff' : '#8ab8e0' });
    },
    behind: function (ctx, m, b, sx, sy, camX, ox, oy) {
      var s = b.special, tr = b.trail, n = tr.length;
      if (s.t < 5) return;
      var steps = [[3, '#4a5a70', 0.35], [2, '#6a9ccc', 0.55], [1, '#e8f8ff', 0.75]];   // slate tail, steel body, white snout
      for (var i = 0; i < steps.length; i++) {
        var tp0 = tr[Math.max(0, n - 1 - steps[i][0] * 2)]; if (!tp0) continue;
        var p = tp(tp0, camX, ox, oy);
        ctx.globalAlpha = steps[i][2];
        frame(ctx, p[0], p[1], s.dir).e(-2, 0, 7, 3, steps[i][1]);
      }
      ctx.globalAlpha = 1;
    },
    front: function (ctx, m, b, sx, sy) {
      var s = b.special, d = s.dir;
      if (s.t < 5) { morphCore(ctx, sx, sy, s.t, '#60e0ff', '#d0d8e0'); return; }
      var f = frame(ctx, sx, sy, d), st = Math.sin(m.tick * 0.9) * 1.2;
      ctx.globalAlpha = 0.9; wolfShape(frame(ctx, sx - d * 0.5, sy - 0.5, d), '#fff4c0', '#fff4c0', '#fff4c0', 4);   // crescent-moon rim light
      ctx.globalAlpha = 1;
      wolfShape(f, '#6a8cb0', '#eef6ff', '#102030', 4 + st);
      f.r(-6, -2.6, 2, 0.5, '#9ab8d8'); f.r(-3, -3, 2.5, 0.5, '#9ab8d8'); f.r(0.5, -2.8, 2, 0.5, '#9ab8d8');   // fur streaks
      f.r(4.6, -2, 0.8, 0.6, '#ffd040');                   // amber eye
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
    var pose = t < dur - 14 ? 'windup' : 'overhead';
    var facing = p.facing;
    var keep = p.facing; p.facing = 1;
    SKL.Draw.player(ctx, p, fx, by + bandH - 8, p.team.data.kit, { pose: pose, scale: 3 });
    p.facing = keep;
    if (pose === 'overhead') {
      var bt = (t - (dur - 14)) * 0.9;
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
