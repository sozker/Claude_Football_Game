// Match conditions: pitch surface and weather.
//   pitch:   GRASS (normal) | SAND (slow, ball stops quickly, dead bounce) | STREET (fast, lively bounce)
//   weather: CLEAR | RAIN (puddles: players slow down and slip, the ball stops dead; lightning, which also hits anyone in a puddle)
//            WIND (airborne balls drift) | STORM (rain + wind + lightning strikes)
// The match calls SKL.Env.* hooks; nothing here is needed for a CLEAR / GRASS match.
(function () {
  var U = SKL.util, FW = SKL.FIELD_W, FH = SKL.FIELD_H;

  var PITCHES = {
    GRASS: { name: 'GRASS', stripes: ['#3d9b3d', '#358d35'], line: '#f0f0f0', speed: 1, friction: 0.968, bounce: 0.45, dmg: 1 },
    SAND: { name: 'BEACH SAND', stripes: ['#d9c27c', '#d0b770'], line: '#fff8e0', speed: 0.9, friction: 0.935, bounce: 0.28, dmg: 0.85 },
    STREET: { name: 'STREET COURT', stripes: ['#6e6e78', '#666670'], line: '#f0e060', speed: 1.05, friction: 0.978, bounce: 0.62, dmg: 1.2 }
  };
  var WEATHERS = {
    CLEAR: { name: 'CLEAR', rain: false, wind: false, lightning: false, forecast: 'SUNNY. PERFECT FOR FOOTBALL.' },
    RAIN: { name: 'RAIN', rain: true, wind: false, lightning: true, forecast: 'PUDDLES! LIGHTNING HITS ANYONE IN THEM.' },
    WIND: { name: 'WIND', rain: false, wind: true, lightning: false, forecast: 'STRONG WIND. HIGH BALLS DRIFT.' },
    STORM: { name: 'STORM', rain: true, wind: true, lightning: true, forecast: 'THUNDERSTORM! LIGHTNING STRIKES THE PITCH.' }
  };

  function init(match, cfg) {
    var pitch = PITCHES[cfg.pitch] ? cfg.pitch : 'GRASS';
    var weather = cfg.weather;
    if (weather === 'RANDOM' || !WEATHERS[weather]) weather = cfg.weather === 'RANDOM' ? U.pick(['CLEAR', 'CLEAR', 'RAIN', 'WIND', 'STORM']) : 'CLEAR';
    var W = WEATHERS[weather];
    var env = match.env = { pitch: pitch, P: PITCHES[pitch], weather: weather, W: W, puddles: [], wind: { x: 0, y: 0 },
      windT: 0, boltT: 0, bolt: null, drops: [] };
    if (W.rain) {
      var n = pitch === 'STREET' ? 5 : 7;
      for (var i = 0; i < n; i++) {
        var K = SKL.PUDDLE_SCALE, rx = U.rand(18, 34) * K, ry = U.rand(7, 12) * K;   // K = sqrt(2): twice the area
        env.puddles.push({ x: U.rand(26 + rx, FW - 26 - rx), y: U.rand(14, FH - 14), rx: rx, ry: ry });   // edges stay out of the six-yard boxes
      }
    }
    if (W.wind) newWind(env);
    if (W.lightning) env.boltT = location.hash.indexOf('boltTest') >= 0 ? 60 : U.randInt(500, 900);   // #boltTest: first strike early
  }

  SKL.BOLT_R = 72;                    // a lightning strike zaps every player this close (and anyone on the ground in a puddle)
  SKL.PUDDLE_SCALE = Math.SQRT2;       // puddle size (length and depth); sqrt(2) = twice the old area (2026-12-23)

  function newWind(env) {
    var s = U.rand(0.012, 0.03), a = U.chance(0.5) ? 0 : Math.PI;
    a += U.rand(-0.5, 0.5);
    env.wind = { x: Math.cos(a) * s, y: Math.sin(a) * s * 0.6 };
    env.windT = U.randInt(900, 1500);
  }

  function inPuddle(env, x, y) {
    for (var i = 0; i < env.puddles.length; i++) {
      var q = env.puddles[i], dx = (x - q.x) / q.rx, dy = (y - q.y) / q.ry;
      if (dx * dx + dy * dy < 1) return q;
    }
    return null;
  }

  // ---- hooks used by player / ball / match
  function playerSpeedMul(match, p) {
    var env = match.env; if (!env) return 1;
    var m = env.P.speed;
    if (env.puddles.length && inPuddle(env, p.x, p.y)) m *= 0.68 + p.st.strength * 0.012;   // strong players power through
    return m;
  }
  function slideGrip(match, p) {        // friction for sliding players (lower = slides further)
    var env = match.env; if (!env) return 1;
    return env.puddles.length && inPuddle(env, p.x, p.y) ? 1.025 : 1;
  }
  function ballFriction(match, b) {
    var env = match.env; if (!env) return SKL.PHYS.GROUND_FRICTION;
    var f = env.P.friction;
    if (env.puddles.length && inPuddle(env, b.x, b.y)) f = 0.86;                             // splash, the ball dies
    return f;
  }
  function ballBounce(match) { return match.env ? match.env.P.bounce : 0.45; }
  function windOn(match, b) {
    var env = match.env;
    if (!env || !env.W.wind || b.owner || b.special || b.z < 2) return;
    b.vx += env.wind.x * (1 + b.z / 40);
    b.vy += env.wind.y * (1 + b.z / 40);
  }
  function damageMul(match) { return match.env ? match.env.P.dmg : 1; }

  // ---- per tick: wind changes, splashes, lightning
  function tick(match) {
    var env = match.env;
    if (!env) return;
    if (env.W.wind && --env.windT <= 0) { newWind(env); match.notice('THE WIND CHANGES!', '#c0e0ff', 60); }
    if (env.puddles.length && match.tick % 3 === 0) {
      match.allPlayers().forEach(function (p) {
        if (p.z < 1 && (Math.abs(p.vx) + Math.abs(p.vy)) > 1 && inPuddle(env, p.x, p.y) && U.chance(0.5)) {
          match.particles.push({ x: p.x + U.rand(-3, 3), y: p.y, z: 1, vx: U.rand(-0.8, 0.8), vy: U.rand(-0.3, 0.3), vz: U.rand(0.8, 1.6), life: 14, color: '#bfe6ff' });
        }
      });
    }
    if (!env.W.lightning || match.state !== 'play') return;
    if (env.bolt) {
      var B = env.bolt;
      B.t--;
      if (B.t === 0) strike(match, B);
      if (B.t < -14) env.bolt = null;
      return;
    }
    if (--env.boltT <= 0) {
      env.boltT = U.randInt(600, 1200);               // every 20-40 real seconds
      var b = match.ball;
      env.bolt = { x: U.clamp(b.x + U.rand(-50, 50), 20, FW - 20), y: U.clamp(b.y + U.rand(-30, 30), 10, FH - 10), t: 40 };
      match.notice('LIGHTNING! RUN!', '#ffff80', 50);
      var B0 = env.bolt;                               // some players notice the shadow and run
      match.allPlayers().forEach(function (p) {
        var near = U.dist(p.x, p.y, B0.x, B0.y) < SKL.BOLT_R + 8, wet = !!inPuddle(env, p.x, p.y);
        if ((near || wet) && U.chance(0.35 + p.st.speed * 0.025)) p.ai.flee = B0;
      });
    }
  }

  function strike(match, B) {
    match.flashT = 10;
    match.shake(8);
    match.sfx('knock');
    match.sfx('special');
    match.particles.push({ ring: true, x: B.x, y: B.y, z: 0, r: 4, dr: (SKL.BOLT_R - 4) / 16, life: 16, color: '#ffff80' });
    match.burst(B.x, B.y, 2, '#ffff60', 18);
    var env = match.env;
    if (!match.silent) env.puddles.forEach(function (q) {   // the current runs through every puddle
      match.particles.push({ ring: true, x: q.x, y: q.y, z: 0, r: 3, dr: q.rx / 14, life: 14, color: '#ffff80' });
      match.burst(q.x, q.y, 1, '#ffff60', 6);
    });
    var st = match.envStats = match.envStats || { bolts: 0 };
    match.allPlayers().forEach(function (p) {
      if (p.isDown()) return;
      var near = U.dist(p.x, p.y, B.x, B.y) <= SKL.BOLT_R;
      var wet = !near && p.state !== 'jump' && p.z < 0.5 && inPuddle(env, p.x, p.y);   // a jump over the water saves him
      if (!near && !wet) return;
      if (wet) st.puddleZaps = (st.puddleZaps || 0) + 1; else st.zaps = (st.zaps || 0) + 1;
      p.takeDamage(12);
      p.flashT = 6;
      p.knockDown(match, 80, (p.x >= B.x ? 1 : -1) * 2.5);
      match.textPop(p, 'ZAP!', '#ffff60');
    });
    var b = match.ball;
    if (!b.special && U.dist(b.x, b.y, B.x, B.y) < 22) {
      if (b.owner) b.owner.knockDown(match, 60, 0);
      b.kick(null, U.rand(-2.5, 2.5), U.rand(-1.5, 1.5), 4.5);
      b.charged = 90;                                    // crackles for a while
    }
    st.bolts++;
  }

  // ---- drawing
  function drawGround(ctx, match, camX, ox, oy, PT, rect) {
    var env = match.env;
    if (!env || !env.puddles.length) return;
    env.puddles.forEach(function (q) {
      var cx = q.x - camX + ox, cy = PT + q.y + oy;
      if (cx + q.rx < 0 || cx - q.rx > SKL.VIEW_W) return;
      // NES style: solid water with stepped 2-px edges and a light rim on the far side
      cx = Math.round(cx); cy = Math.round(cy);
      for (var yy = -Math.floor(q.ry); yy <= q.ry; yy++) {
        var w = Math.round(q.rx * Math.sqrt(Math.max(0, 1 - (yy * yy) / (q.ry * q.ry))) / 2) * 2;
        if (w <= 0) continue;
        rect(cx - w, cy + yy, w * 2, 1, yy < -q.ry + 2 ? '#3cbcfc' : '#0058f8');
        if (yy > -q.ry + 2 && (yy & 1) === 0 && w > 6) {             // sky reflection dashes
          var dx = Math.round(((q.x * 7 + yy * 13) % (w * 2 - 6)));
          rect(cx - w + 2 + dx, cy + yy, 4, 1, '#0078f8');
        }
      }
      // ripples from the rain
      var k = (match.tick + q.x) % 40, rr = k / 40;
      if (rr < 0.8) {
        var rx = 3 + rr * 7, ry = rx * 0.4, px = cx + Math.sin(q.x + Math.floor((match.tick + q.x) / 40)) * q.rx * 0.5;
        for (var a = 0; a < 12; a++) {
          var an = a / 12 * Math.PI * 2;
          if (rr < 0.6 || (a & 1)) rect(px + Math.cos(an) * rx, cy + Math.sin(an) * ry, 1, 1, '#a4e4fc');
        }
      }
    });
  }

  function drawSky(ctx, match, camX, ox, oy, PT, rect) {
    var env = match.env;
    if (!env) return;
    var VW = SKL.VIEW_W, VH = SKL.VIEW_H;
    if (env.W.rain) {
      rect(0, 0, VW, VH, 'rgba(20,30,60,0.18)');
      var slant = env.W.wind ? env.wind.x * 120 : 1;
      ctx.fillStyle = '#a4e4fc';                       // NES-style drops: short solid dashes
      for (var i = 0; i < 70; i++) {
        var seed = i * 97.3, sp = 5 + (i % 3);
        var x = ((seed * 13 + match.tick * slant * 0.6 - camX * 0.6) % (VW + 40) + VW + 40) % (VW + 40) - 20;
        var y = ((seed * 7 + match.tick * sp) % (VH + 20) + VH + 20) % (VH + 20) - 10;
        for (var j = 0; j < 4; j++) ctx.fillRect(Math.round(x + slant * j * 0.25), Math.round(y + j), 1, 1);
      }
    }
    if (env.bolt) {
      var B = env.bolt, bx = B.x - camX + ox, by = PT + B.y + oy;
      if (B.t > 0) {                                   // warning: shadow on the ground
        var R0 = SKL.BOLT_R, blink = (B.t >> 2) % 2;
        ctx.save();                                    // the danger zone: a tinted disc with a turning dashed ring
        ctx.beginPath(); ctx.arc(bx, by, R0, 0, Math.PI * 2);
        ctx.fillStyle = blink ? 'rgba(255,255,120,0.14)' : 'rgba(255,255,120,0.07)'; ctx.fill();
        ctx.setLineDash([6, 4]); ctx.lineDashOffset = -B.t * 0.6;
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
        ctx.lineWidth = 1; ctx.strokeStyle = blink || B.t < 12 ? '#ffff80' : '#e0b020'; ctx.stroke();
        ctx.restore();
        if (blink) env.puddles.forEach(function (q) {  // the water glows: standing in it is not safe either
          var qx = q.x - camX + ox, qy = PT + q.y + oy;
          for (var a2 = 0; a2 < 40; a2++) { var an2 = a2 / 40 * Math.PI * 2; rect(Math.round(qx + Math.cos(an2) * q.rx), Math.round(qy + Math.sin(an2) * q.ry), 1, 1, '#ffff80'); }
        });
        if (blink) {
          for (var yy = -5; yy <= 5; yy++) {
            var w = 16 * Math.sqrt(1 - yy * yy / 25);
            rect(bx - w, by + yy, w * 2, 1, 'rgba(0,0,0,0.35)');
          }
        }
      } else {                                         // the bolt itself
        ctx.fillStyle = B.t > -6 ? '#ffffff' : '#ffff80';
        var x0 = bx + Math.sin(B.x) * 20, y0 = 0, segs = 9;
        for (var s = 0; s < segs; s++) {
          var x1 = s === segs - 1 ? bx : bx + Math.sin(B.x * 3.1 + s * 2.3) * (segs - s) * 3;
          var y1 = (s + 1) / segs * by;
          var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
          for (var t = 0; t <= n; t++) ctx.fillRect(Math.round(x0 + (x1 - x0) * t / n) - 1, Math.round(y0 + (y1 - y0) * t / n), 2.5, 1);
          x0 = x1; y0 = y1;
        }
      }
    }
  }

  // Small HUD label: weather + wind arrow.
  function drawHud(match, R, rect, x, y) {
    var env = match.env;
    if (!env || (env.weather === 'CLEAR' && env.pitch === 'GRASS')) return;
    var label = env.weather === 'CLEAR' ? env.P.name : env.weather;
    var tw = R.textWidth(label) + (env.W.wind ? Math.round(Math.abs(env.wind.x) * 400) + 8 : 0);
    rect(x - tw - 4, y - 3, tw + 8, 12, '#fcfcfc'); rect(x - tw - 3, y - 2, tw + 6, 10, '#000000');   // NES panel
    R.text(label, x, y, '#a4e4fc', { align: 'right', shadow: false });
    if (env.W.wind) {
      var len = Math.round(Math.abs(env.wind.x) * 400), dir = env.wind.x >= 0 ? 1 : -1;
      var ax = x - R.textWidth(label) - 6 - len;
      rect(ax, y + 3, len, 1, '#a4e4fc');
      var tip = dir > 0 ? ax + len : ax;
      rect(tip - dir, y + 2, 1, 3, '#a4e4fc'); rect(tip - dir * 2, y + 1, 1, 5, '#a4e4fc');
    }
  }

  SKL.PITCHES = PITCHES;
  SKL.WEATHERS = WEATHERS;
  SKL.Env = { inPuddle: function (match, x, y) { return match.env && match.env.puddles.length ? inPuddle(match.env, x, y) : null; },
    init: init, tick: tick, playerSpeedMul: playerSpeedMul, slideGrip: slideGrip, ballFriction: ballFriction,
    ballBounce: ballBounce, windOn: windOn, damageMul: damageMul, drawGround: drawGround, drawSky: drawSky, drawHud: drawHud };
})();
