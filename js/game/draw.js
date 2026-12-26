// Drawing: pitch, chibi pixel-art players, ball, effects and the match HUD.
(function () {
  var R = SKL.render, U = SKL.util;
  var FW = SKL.FIELD_W, FH = SKL.FIELD_H, PT = SKL.PITCH_TOP, VW = SKL.VIEW_W, VH = SKL.VIEW_H;
  var GT = SKL.GOAL_TOP, GB = SKL.GOAL_BOTTOM, GH = SKL.GOAL_HEIGHT;

  var ctx;
  var ox = 0, oy = 0;          // current camera/shake offset

  function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  // ------------------------------------------------------------------ pitch
  var crowdColors = ['#e40058', '#0058f8', '#fcfcfc', '#f8b800', '#00a800', '#940084', '#f83800', '#3cbcfc'];
  var FAN_SKIN = ['#fcbca0', '#f0d0b0', '#e4a060', '#ac7c00', '#881400'];
  var FAN_HAIR = ['#000000', '#503000', '#881400', '#ac7c00', '#000000', '#7c7c7c'];
  var fanCache = {};
  // One fan of the crowd, NES style: 8 x 11 px with a black outline. pose 0 = sitting, 1 = arms up, 2 = arms up + shouting.
  var FAN_ROWS = [
    '..hhhh..',
    '.hhhhhh.',
    '.hssssh.',
    '.sessesh',
    '.ssssss.',
    '..smms..',
    '.cccccc.',
    'cccccccc',
    'cccccccc',
    'cccccccc',
    'cccccccc'];
  function fanSprite(skin, hair, shirt, pose) {
    var key = skin + hair + shirt + pose;
    if (fanCache[key]) return fanCache[key];
    var W = 12, H = 13, px = [];
    for (var i = 0; i < W * H; i++) px.push(null);
    function put(x, y, c) { if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = c; }
    FAN_ROWS.forEach(function (row, y) {
      for (var x = 0; x < 8; x++) {
        var ch = row.charAt(x), c = null;
        if (ch === 'h') c = hair; else if (ch === 's') c = skin; else if (ch === 'c') c = shirt;
        else if (ch === 'e') c = '#000000';
        else if (ch === 'm') c = pose === 2 ? '#a80020' : (x === 3 ? '#000000' : skin);
        if (c) put(x + 2, y + 2, c);
      }
    });
    if (pose) {                                    // arms up: forearms and fists beside the head
      [[1, 3], [1, 4], [1, 5], [10, 3], [10, 4], [10, 5]].forEach(function (q) { put(q[0], q[1], skin); });
      [[0, 1], [1, 1], [0, 2], [1, 2], [10, 1], [11, 1], [10, 2], [11, 2]].forEach(function (q) { put(q[0], q[1], skin); });
      [[1, 6], [1, 7], [10, 6], [10, 7]].forEach(function (q) { put(q[0], q[1], shirt); });
    }
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var c = px[y * W + x];
      if (!c) {                                    // outline: any empty pixel next to a filled one
        var n = (x > 0 && px[y * W + x - 1]) || (x < W - 1 && px[y * W + x + 1]) || (y > 0 && px[(y - 1) * W + x]) || (y < H - 1 && px[(y + 1) * W + x]);
        if (!n) continue;
        c = '#000000';
      }
      g.fillStyle = c; g.fillRect(x, y, 1, 1);
    }
    return (fanCache[key] = cv);
  }

  function drawStands(camX, m) {
    rect(0, 0, VW, PT - 3, '#000000');
    // crowd (parallax): rows of NES pixel fans. Fans of each side sit at their own end in their shirt colours; on a goal
    // the whole stand jumps with arms up and confetti falls, and a cut-in or super save brings them to their feet.
    var par = camX * 0.6, fr = SKL._frame || 0;
    var excite = !m ? 0 : m.state === 'goal' ? 2 : (m.cutin || m.superSave) ? 1 : 0;
    var homeC = m ? m.teams[0].data.kit.shirt : null, awayC = m ? m.teams[1].data.kit.shirt : null;   // teams[1] already wears its away kit
    if (homeC) { homeC = SKL.Sprites.nesColor(homeC); awayC = SKL.Sprites.nesColor(awayC); }
    var standMid = ((SKL.FIELD_W - VW) * 0.6 + VW) / 2;
    for (var row = 0; row < 5; row++) {
      var y = 4 + row * 9, sp = 10, sh = (row % 2) * 5;
      var start = Math.floor((par - sh) / sp) - 1;
      for (var i = start; i < start + VW / sp + 3; i++) {
        var h = U.hash('c' + i + '_' + row);
        var x = i * sp - par + sh;
        var bob = (h % 3 === 0 && (fr >> 3) % 2) ? -1 : 0, pose = 0;
        if (excite) {
          var up = ((fr + h) >> (excite > 1 ? 2 : 3)) % 2;
          bob = up ? -excite : 0;
          pose = excite > 1 ? (h % 3 ? 2 : 1) : (h % 2 ? 1 : 0);
        } else if (h % 11 === 0) pose = 1;
        var col = crowdColors[h % crowdColors.length];
        if (homeC && h % 10 < 3) col = i * sp < standMid ? homeC : awayC;   // supporters in team colours
        var spr = fanSprite(FAN_SKIN[(h >> 3) % FAN_SKIN.length], FAN_HAIR[(h >> 5) % FAN_HAIR.length], col, pose);
        ctx.drawImage(spr, Math.round(x - 2), Math.round(y - 2 + bob));
      }
    }
    if (excite > 1) {                                       // confetti over the stands
      for (var k = 0; k < 40; k++) {
        var hk = U.hash('cf' + k), cx = (hk % 400 + Math.sin((fr + hk) * 0.05) * 6) % VW, cy = ((hk >> 3) % 60 + fr * (0.4 + (hk % 5) * 0.1)) % (PT - 12);
        rect(cx, cy, 2, 1, crowdColors[(hk >> 2) % crowdColors.length]);
      }
    }
    // advertising boards (move with the pitch): solid NES colours, white letters, black joints
    var boardY = PT - 12;
    rect(0, boardY - 1, VW, 10, '#000000');
    rect(0, boardY - 1, VW, 1, '#fcfcfc');
    var boards = ['STREET KICK', 'SKL CUP', 'GOAL!', 'FAIR PLAY?', 'KICK IT'];
    var bc = ['#e40058', '#0058f8', '#00a800', '#f83800', '#6844fc'];
    for (var b = -1; b < 14; b++) {
      var bx = b * 96 - camX;
      if (bx < -100 || bx > VW + 4) continue;
      rect(bx + 1, boardY + 1, 94, 7, bc[(b + 20) % bc.length]);
      R.text(boards[(b + 20) % boards.length], bx + 48, boardY + 1, '#fcfcfc', { align: 'center', shadow: false });
    }
  }

  // NES-style ground, one texture per pitch type, built once (the PITCHES colours in weather.js stay for the menus).
  //   base: ground, lit/dark: the speckle dashes, patch/patchDot: the worn irregular patches, line: chunky lines.
  var NES_GROUND = {
    GRASS: { base: '#00a800', band: '#00b800', lit: '#58d854', dark: '#008800', patch: '#58d854', patchDot: '#00b800', dither: true, line: '#fcfcfc', net: '#fcfcfc', post: '#fcfcfc', postShade: '#bcbcbc', cover: 0.68 },
    SAND: { base: '#fca044', lit: '#fce0a8', dark: '#e45c10', patch: '#e45c10', patchDot: '#fca044', line: '#fce0a8', net: '#fce0a8', post: '#fce0a8', postShade: '#e45c10', cover: 0.6 },
    STREET: { base: '#7c7c7c', lit: '#bcbcbc', dark: '#545454', patch: '#545454', patchDot: '#7c7c7c', line: '#f8d878', net: '#fcfcfc', post: '#fcfcfc', postShade: '#545454', cover: 0.66 }
  };
  var TEX_X0 = -136, TEX_Y0 = PT - 3, TEX_W = FW + 272, TEX_H = VH - TEX_Y0;
  var pitchTex = {};
  function h2(x, y, s) {
    var n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function vnoise(x, y, cell, s) {
    var gx = Math.floor(x / cell), gy = Math.floor(y / cell), fx = x / cell - gx, fy = y / cell - gy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = h2(gx, gy, s), b = h2(gx + 1, gy, s), c = h2(gx, gy + 1, s), d = h2(gx + 1, gy + 1, s);
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
  }
  function hexRgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function hexToRgb(c) { var m = String(c).match(/\d+/g); return c.charAt(0) === '#' ? hexRgb(c) : [+m[0], +m[1], +m[2]]; }
  function buildPitchTexture(id) {
    var G = NES_GROUND[id] || NES_GROUND.GRASS, seed = id === 'SAND' ? 11 : id === 'STREET' ? 23 : 5;
    var cv = document.createElement('canvas'); cv.width = TEX_W; cv.height = TEX_H;
    var c = cv.getContext('2d'), img = c.createImageData(TEX_W, TEX_H), D = img.data;
    var cols = { base: hexRgb(G.base), band: hexRgb(G.band || G.base), lit: hexRgb(G.lit), dark: hexRgb(G.dark), patch: hexRgb(G.patch), dot: hexRgb(G.patchDot) };
    for (var y = 0; y < TEX_H; y++) for (var x = 0; x < TEX_W; x++) {
      // worn patches: smooth noise sampled on a 4-px grid gives the stepped, blocky edges of the old cartridge art
      var bx = (x >> 3) << 3, by = (y >> 2) << 2;
      var f = vnoise(bx, by * 1.6, 56, seed) * 0.62 + vnoise(bx, by * 1.6, 20, seed + 1) * 0.38;
      var r = h2(x >> 1, y, seed + 2), base = (Math.floor((x + TEX_X0) / 48) & 1) ? cols.band : cols.base, col = base;   // mown bands (grass)
      if (f > G.cover + 0.035) col = r < 0.06 ? cols.dot : (G.dither && ((x + y) & 1) ? base : cols.patch);
      else if (f > G.cover) col = ((x + y) & 1) ? (G.dither ? base : cols.patch) : (r < 0.3 ? cols.lit : base);   // dithered rim
      else if (r < 0.085) col = cols.lit;   // speckle dashes
      else if (r < 0.13) col = cols.dark;
      if (id === 'STREET' && (x % 48 === 0 || y % 24 === 0) && col !== cols.lit) col = cols.dark;   // slab joints
      var i = (y * TEX_W + x) * 4;
      D[i] = col[0]; D[i + 1] = col[1]; D[i + 2] = col[2]; D[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    // chunky 2-px lines (same places as before)
    var L = G.line;
    function r2(x, y, w, h) { c.fillStyle = L; c.fillRect(Math.round(x - TEX_X0), Math.round(y - TEX_Y0), w, h); }
    var y0 = PT, y1 = PT + FH;
    r2(0, y0, FW, 2); r2(0, y1 - 1, FW + 1, 2);
    r2(0, y0, 2, FH); r2(FW - 1, y0, 2, FH);
    var hx = FW / 2;
    r2(hx - 1, y0, 2, FH);
    for (var a = 0; a < 220; a++) {
      var ang = a / 220 * Math.PI * 2;
      r2(Math.floor(hx + Math.cos(ang) * 34 - 1), Math.floor(y0 + FH / 2 + Math.sin(ang) * 22 - 0.5), 2, 2);
    }
    r2(hx - 2, y0 + FH / 2 - 1, 4, 3);
    [0, 1].forEach(function (side) {
      var gx = side ? FW : 0, d = side ? -1 : 1;
      var bx = side ? gx - 77 : gx;
      r2(bx, y0 + GT - 40, 78, 2); r2(bx, y0 + GB + 39, 78, 2);
      r2(gx + d * 76 - (side ? 1 : 0), y0 + GT - 40, 2, (GB - GT) + 81);
      var sx = side ? gx - 27 : gx;
      r2(sx, y0 + GT - 12, 28, 2); r2(sx, y0 + GB + 11, 28, 2);
      r2(gx + d * 26 - (side ? 1 : 0), y0 + GT - 12, 2, (GB - GT) + 25);
      r2(gx + d * 52 - 1, y0 + FH / 2 - 1, 3, 2);
    });
    return cv;
  }

  function drawPitch(camX, m) {
    var id = m && m.env ? m.env.pitch : 'GRASS';
    var tex = pitchTex[id] || (pitchTex[id] = buildPitchTexture(id));
    var G = NES_GROUND[id] || NES_GROUND.GRASS;
    rect(0, TEX_Y0, VW, VH - TEX_Y0, G.base);
    var sx = Math.round(camX - ox - TEX_X0);
    ctx.drawImage(tex, sx, 0, VW, TEX_H, 0, TEX_Y0 + oy, VW, TEX_H);
  }

  function groundOf(m) { return NES_GROUND[m && m.env ? m.env.pitch : 'GRASS'] || NES_GROUND.GRASS; }

  // NES goal, seen edge-on: a dense 2-px mesh behind the line, chunky posts in front.
  function goalBack(camX, side, m) {
    var G = groundOf(m);
    var gx = (side ? FW : 0) - camX + ox, d = side ? 1 : -1;
    var top = PT + GT - GH + oy, bot = PT + GB + oy;
    var bulge = m && m.netBulge && m.netBulge.side === side ? Math.round(m.netBulge.t / 4) : 0;
    var back = gx + d * (14 + bulge);
    var x0 = Math.min(gx, back);
    var nw = 14 + bulge;
    var tear = m && m.netTear && m.netTear.side === side ? m.netTear : null;
    var hx = back - d * 3, hy = tear ? PT + tear.y + oy - tear.z : 0;
    function inHole(x, y) { if (!tear) return false; var ex = (x - hx) / 6, ey = (y - hy) / 7; return ex * ex + ey * ey < 1; }
    x0 = Math.round(x0); top = Math.round(top); bot = Math.round(bot);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';                      // the net's shadow inside the goal
    ctx.fillRect(x0, top + 4, nw, bot - top - 4);
    ctx.fillStyle = G.net;
    if (!tear) {
      for (var yy = top + 4; yy < bot; yy += 2) ctx.fillRect(x0, yy, nw, 1);
      for (var xx = 0; xx < nw; xx += 2) ctx.fillRect(x0 + xx, top + 4, 1, bot - top - 4);
    } else {
      for (var y2 = top + 4; y2 < bot; y2++) for (var x2 = 0; x2 < nw; x2++) {
        if (((y2 - top) & 1) && (x2 & 1)) continue;
        if (!inHole(x0 + x2, y2)) ctx.fillRect(x0 + x2, y2, 1, 1);
      }
    }
    // back frame (broken where the net was torn)
    if (tear) {
      rect(back, top + 4, 1, Math.max(0, hy - 7 - top - 4), G.postShade);
      rect(back, hy + 7, 1, Math.max(0, bot - hy - 7), G.postShade);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (var ty = -6; ty <= 6; ty++) { var tw = Math.round(5 * Math.sqrt(1 - ty * ty / 49)); ctx.fillRect(Math.round(hx - tw), Math.round(hy + ty), tw * 2, 1); }
      // loose strands flapping in the wind
      var tk = (m.tick || 0) * 0.25;
      for (var s = 0; s < 6; s++) {
        var a = s / 6 * Math.PI * 2 + 0.3, sx0 = hx + Math.cos(a) * 6, sy0 = hy + Math.sin(a) * 7;
        for (var q = 0; q < 5; q++) {
          var wob = Math.sin(tk + s * 1.7 + q * 0.8) * q * 0.5;
          rect(Math.round(sx0 + Math.cos(a) * q * 1.4 * d * d + wob * 0.3 + d * q * 0.6), Math.round(sy0 + Math.sin(a) * q * 0.8 + q * 0.7 + wob), 1, 1, G.net);
        }
      }
    } else rect(back, top + 4, 1, bot - top - 4, G.post);
    rect(x0, top + 4, nw, 1, G.post);
  }

  function goalFront(camX, side, m) {
    var G = groundOf(m);
    var gx = (side ? FW : 0) - camX + ox, d = side ? 1 : -1;
    var top = PT + GT - GH + oy;
    // far post, near post, crossbar (drawn edge-on). A hit part rings: it flashes yellow and shivers.
    var ww = m && m.woodwork && m.woodwork.side === side ? m.woodwork : null;
    function part(name) { return ww && ww.post === name ? { c: (ww.t >> 1) & 1 ? '#f8d878' : G.post, dx: ww.t > 4 ? ((ww.t & 1) ? 1 : -1) * (ww.t > 10 ? 1 : 0.5) : 0 } : { c: G.post, dx: 0 }; }
    var pf = part('far'), pn = part('near'), pb = part('bar');
    function post(x, y, h, p) {                                // 2 px of paint, 1 px of shadow on the far side
      rect(x - 1 + p.dx, y, 2, h, p.c);
      rect(x + 1 + p.dx, y + 1, 1, h - 1, G.postShade);
    }
    post(gx, top, GH, pf);
    post(gx, PT + GB - GH + oy, GH, pn);
    post(gx, top, GB - GT, pb);
    rect(gx + d * 14, top + 4, 1, 1, G.post);
    // roof line from the crossbar back
    for (var i = 0; i < 14; i++) rect(gx + d * i, top + Math.floor(i * 4 / 14), 1, 1, G.post);
    for (var j = 0; j < 14; j++) rect(gx + d * j, PT + GB - GH + oy + Math.floor(j * 4 / 14), 1, 1, G.post);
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
    if (m.duel && b.special) sx -= m.duel.goalDir * 5;       // a duel: the shot sits just in front of the keeper's gloves
    shadow(sx, gy, Math.max(5, 10 - Math.round(b.z / 8)));
    var sy = gy - b.z - 5;              // ball centre
    var visible0 = !(fx && fx.hidden && fx.hidden(m, b));
    if (b.special && visible0) {         // pulsing aura in the special's colour
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(m.tick * 0.9);
      ctx.fillStyle = b.special.def.color;
      for (var ay = -12; ay <= 12; ay += 0.25) {
        var aw = Math.sqrt(144 - ay * ay);
        ctx.fillRect(Math.round((sx - aw) * 4) / 4, Math.round((sy + ay) * 4) / 4, Math.round(aw * 8) / 4, 0.25);
      }
      ctx.globalAlpha = 1;
    }
    if (fx && fx.behind) SKL.SpecialFX.drawBehind(ctx, m, b, fx, sx, sy, camX, ox, oy);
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
    if (visible) SKL.Sprites.drawBall(ctx, sx, sy, b.spin, fx && fx.tint ? fx.tint : null, b.special ? 1.5 : 1);   // a special ball is drawn bigger (drawing only)
    if (fx && fx.front) SKL.SpecialFX.drawFront(ctx, m, b, fx, sx, sy, camX, ox, oy);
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
    } else if (q.bomb) {                   // a falling micro-munition: body, red tip, fins, and its shadow on the turf
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#101018'; ctx.fillRect(Math.round(x * 2) / 2 - 1.5, Math.round((y + q.z) * 2) / 2, 3.5, 1.5); ctx.globalAlpha = 1;
      ctx.fillStyle = '#101418'; ctx.fillRect(x - 1.5, y - 3.5, 3, 6);
      ctx.fillStyle = '#4a525c'; ctx.fillRect(x - 1, y - 3, 2, 5);
      ctx.fillStyle = '#e02838'; ctx.fillRect(x - 1, y + 1.5, 2, 1);
      ctx.fillStyle = '#8a9098'; ctx.fillRect(x - 2, y - 4, 4, 1);
    } else if (q.blast) {                  // a 16-bit blast: a squashed fireball that grows to the stun radius and fades
      var kb = 1 - q.life / q.max, rb = q.r0 + (q.r1 - q.r0) * Math.sqrt(kb);
      var fill = kb < 0.3 ? '#fff4b0' : kb < 0.65 ? '#ffa030' : '#a03018', rim = kb < 0.3 ? '#ffffff' : kb < 0.65 ? '#ffe060' : '#ff7030';
      ctx.globalAlpha = 0.85 * (1 - kb * 0.6);
      ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rb, rb * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1 - kb * 0.5;
      ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, rb, rb * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      if (kb < 0.5) {                      // the white-hot fireball rising out of it
        ctx.globalAlpha = 1; ctx.fillStyle = kb < 0.25 ? '#ffffff' : '#ffe060';
        ctx.beginPath(); ctx.ellipse(x, y - 3 - kb * 6, rb * 0.42, rb * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff9030'; ctx.beginPath(); ctx.ellipse(x, y - 3 - kb * 6, rb * 0.42, rb * 0.42, 0, 0.2, Math.PI - 0.2); ctx.fill();
      }
    } else if (q.star) {
      ctx.fillRect(x - 1.5, y, 3.5, 0.5); ctx.fillRect(x, y - 1.5, 0.5, 3.5);
    } else if (q.crescent) {               // a small crescent-shaped tile (Sipahi Charge dust)
      var cr = (q.size || 1.5) * 0.8;
      ctx.beginPath(); ctx.arc(x, y, cr, 0.5, 5.8); ctx.arc(x + cr * 0.45, y - cr * 0.1, cr * 0.75, 5.6, 0.7, true); ctx.closePath(); ctx.fill();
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
    // The pitch, crowd and HUD are NES style; the players keep their detailed art (drawn at 4x, see render.setRes).
    // SKL.Sprites.nes = true would switch the players to 8-bit sprites too (kept as an option).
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
    // in a keeper duel he is drawn in front of the shot, so you see him holding the creature back
    var duelGk = m.duel && m.duel.gk;
    var items = m.allPlayers().map(function (p) { return { y: p === duelGk ? 1e6 : p.y, p: p }; });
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
      drawPlayer(ctx, p, sx, gy - p.z, p.team.data.kit, p.ssScale ? { scale: p.ssScale } : undefined);
      actionLines(p, sx, gy - p.z);
      if (p.state === 'down' && p.z < 1) dizzy(p, sx, gy, m.tick);              // stars the whole time he is down
      if (human && p === human.user && !p.isDown()) {
        var blink = (m.tick >> 4) % 2, mc = blink ? '#ffff00' : '#ffffff';
        var ty = gy - p.z - 34;
        if (p.switchFlash > 0) {                       // just switched to him: a quick ring so the eye finds him
          var rr = 4 + (14 - p.switchFlash) * 0.9;
          ctx.strokeStyle = 'rgba(255,255,0,0.8)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(sx, gy, rr * 1.6, rr * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
        }
        rect(sx - 3, ty, 7, 1, mc);
        rect(sx - 2, ty + 1, 5, 1, mc);
        rect(sx - 1, ty + 2, 3, 1, mc);
        rect(sx, ty + 3, 1, 1, mc);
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
    if (m.superSave && SKL.SuperSave) { ctx.save(); SKL.SuperSave.drawWorld(ctx, m, camX, ox, oy, PT); ctx.restore(); }
    if (m.uppercut && SKL.Uppercut) SKL.Uppercut.drawWorld(ctx, m, camX, ox, oy, PT);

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

  // NES panel: black box with a white border (the HUD of the old cartridge games)
  var NES_WHITE = '#fcfcfc';
  function panel(x, y, w, h, border) {
    rect(x, y, w, h, border || NES_WHITE);
    rect(x + 1, y + 1, w - 2, h - 2, '#000000');
  }
  function staminaColor(pct) { return pct > 0.5 ? '#58d854' : pct > 0.25 ? '#f8b800' : '#f83800'; }
  function staminaBar(x, y, w, pct) {                // black well, segmented NES bar
    rect(x - 1, y - 1, w + 2, 5, '#7c7c7c');
    rect(x, y, w, 3, '#000000');
    var fw = Math.max(0, Math.round(w * pct));
    rect(x, y, fw, 3, staminaColor(pct));
    for (var i = 3; i < fw; i += 4) rect(x + i, y, 1, 3, '#000000');
  }
  // A player's head and shoulders in a small box (his own sprite, clipped)
  function portrait(p, x, y, s, bg) {
    rect(x, y, s, s, bg);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
    SKL.Sprites.draw(ctx, lookOf(p), 'stand', 0, x < VW / 2 ? 1 : -1, x + s / 2, y + s + 8, 1);
    ctx.restore();
  }

  function drawHUD(m) {
    var t0 = m.teams[0], t1 = m.teams[1];
    rect(0, 0, VW, 12, '#000000');
    rect(0, 12, VW, 1, NES_WHITE);
    var score = t0.score + ' - ' + t1.score;
    R.text(score, VW / 2, 3, NES_WHITE, { align: 'center', shadow: false });
    var sw = R.textWidth(score);
    R.text(t0.data.shortName, VW / 2 - sw / 2 - 8, 3, hudColor(t0.data), { align: 'right', shadow: false });
    R.text(t1.data.shortName, VW / 2 + sw / 2 + 8, 3, hudColor(t1.data), { shadow: false });
    if (m.pk) R.text('PENALTIES', 4, 3, '#f8d878', { shadow: false });
    else R.text((m.half === 1 ? '1ST ' : '2ND ') + U.fmtClock(m.clock), 4, 3, '#f8d878', { shadow: false });
    if (m.pk) {                                  // shootout markers: green = scored, red = missed, grey = to come
      [0, 1].forEach(function (ti) {
        var ks = m.pk.kicks[ti], n = Math.max(5, ks.length), from = Math.max(0, n - 5);
        for (var i = from; i < n; i++) {
          var j = i - from, x = ti === 0 ? VW / 2 - 14 - (4 - j) * 8 : VW / 2 + 8 + j * 8;
          var col = i < ks.length ? (ks[i] ? '#58d854' : '#f83800') : '#545454';
          rect(x - 1, 14, 8, 8, NES_WHITE); rect(x, 15, 6, 6, '#000'); rect(x + 1, 16, 4, 4, col);
        }
      });
      if (m.pk.phase === 'kick') {
        var secs = Math.ceil(m.pk.t / (60 * SKL.GAME_SPEED));
        R.text(String(secs), VW / 2, 35, secs <= 2 ? '#f83800' : NES_WHITE, { align: 'center' });
      }
    }

    var human = m.humanTeam();
    if (human) {
      var ord = human.activeOrder();
      R.text(ord.label, VW - 4, 3, ord.color, { align: 'right', shadow: false });
      // the controlled player's stamina
      var c = human.user || human.captain;
      panel(-1, 12, 142, 11);
      R.nameText(SKL.displayName(c.data), 3, 14, '#f8d878');
      var bw = 50, bx = 74;
      staminaBar(bx, 16, bw, c.staminaPct());
      var def = c.superDef(m);
      if (def && c.stamina >= def.cost && (m.tick >> 4) % 2) R.text('SP', bx + bw + 3, 14, def.color, { shadow: '#000' });
    } else {
      R.text('CPU VS CPU', VW - 4, 3, '#bcbcbc', { align: 'right', shadow: false });
    }

    SKL.Env.drawHud(m, R, rect, VW - 4, 15);

    // notices
    if (m.notices.length) {
      var n = m.notices[0], nw = R.textWidth(n.text) + 10;
      panel(Math.round(VW / 2 - nw / 2), 24, nw, 12);
      R.text(n.text, VW / 2, 27, n.color, { align: 'center', shadow: false });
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
    var w = 124, h = 16, x = ti === 0 ? 2 : VW - w - 2, y = VH - h - 1, L = ti === 0;
    var col = hudColor(team.data), hasBall = m.ball.owner === p;
    // above the card: the team's formation and its current order
    var ord = team.activeOrder ? team.activeOrder() : null, form = team.formation || '';
    var ot = ord ? ord.label : '', fw = R.textWidth(form), tw = fw + (ot ? 6 + R.textWidth(ot) : 0) + 10;
    var tx = L ? x : x + w - tw, ty = y - 12;
    panel(tx, ty, tw, 11);
    R.text(form, tx + 5, ty + 2, NES_WHITE, { shadow: false });
    if (ot) R.text(ot, tx + 5 + fw + 6, ty + 2, ord.color, { shadow: false });
    panel(x, y, w, h);
    // portrait at the outer edge, on the team's colour
    var px = L ? x + 1 : x + w - 15;
    portrait(p, px, y + 1, 14, col);
    rect(L ? px + 14 : px - 1, y + 1, 1, h - 2, NES_WHITE);
    var name = SKL.displayName(p.data);
    var nx = L ? x + 17 : x + w - 17;
    R.nameText(name, nx, y + 3, hasBall ? '#f8d878' : NES_WHITE, { align: L ? 'left' : 'right' });
    var pct = p.staminaPct(), bw = 34;
    var bx = L ? x + w - bw - 4 : x + 4;
    staminaBar(bx, y + 7, bw, pct);
    R.text(String(Math.round(pct * 100)), L ? bx - 3 : bx + bw + 3, y + 5, '#bcbcbc', { align: L ? 'right' : 'left', shadow: false });
    if (hasBall) {                                            // small ball marker next to the name
      var mx = L ? nx + Math.min(40, R.nameWidth(name)) + 3 : nx - Math.min(40, R.nameWidth(name)) - 7;
      rect(mx, y + 6, 4, 4, NES_WHITE); rect(mx + 1, y + 7, 2, 2, '#000000');
    }
  }

  function hudColor(td) { return td.kit.hud || lighten(td.kit.shirt); }

  function lighten(hex) {
    var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
    r = Math.min(255, r + 70); g = Math.min(255, g + 70); b = Math.min(255, b + 70);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  // Mini-map: a little copy of the pitch in its own ground colour, white lines, the camera's view and every player.
  function drawRadar(m) {
    var G = groundOf(m);
    var w = 120, h = 13, x0 = Math.round(VW / 2 - w / 2), y0 = VH - h - 3;
    panel(x0 - 2, y0 - 2, w + 4, h + 4);
    rect(x0, y0, w, h, G.base);
    var L = G.line;
    rect(x0 + w / 2, y0, 1, h, L);
    rect(x0, y0, 1, h, L); rect(x0 + w - 1, y0, 1, h, L);
    rect(x0, y0 + 3, 6, 1, L); rect(x0, y0 + h - 4, 6, 1, L); rect(x0 + 6, y0 + 3, 1, h - 6, L);
    rect(x0 + w - 7, y0 + 3, 6, 1, L); rect(x0 + w - 7, y0 + h - 4, 6, 1, L); rect(x0 + w - 7, y0 + 3, 1, h - 6, L);
    var vx = Math.round(x0 + (m.camX / FW) * w), vw = Math.round(VW / FW * w);
    rect(vx, y0, vw, 1, '#000000'); rect(vx, y0 + h - 1, vw, 1, '#000000');
    rect(vx, y0, 1, h, '#000000'); rect(vx + vw - 1, y0, 1, h, '#000000');
    var human = m.humanTeam();
    m.teams.forEach(function (t) {
      var col = hudColor(t.data);
      t.onField.forEach(function (p) {
        var px = x0 + U.clamp(p.x / FW, 0, 1) * (w - 2), py = y0 + U.clamp(p.y / FH, 0, 1) * (h - 2);
        var cc = (human && p === human.user && (m.tick >> 3) % 2) ? '#f8d878' : col;
        rect(px, py, 2, 2, cc);
      });
    });
    var b = m.ball;
    rect(x0 + U.clamp(b.x / FW, 0, 1) * (w - 2), y0 + U.clamp(b.y / FH, 0, 1) * (h - 2), 2, 2, '#000000');
    rect(x0 + U.clamp(b.x / FW, 0, 1) * (w - 2), y0 + U.clamp(b.y / FH, 0, 1) * (h - 2), 1, 1, NES_WHITE);
  }

  function drawBanner(m) {
    var b = m.banner;
    if (!b) return;
    var age = b.max - b.t;
    var s = 3;
    var w = R.textWidth(b.text, s);
    var x = VW / 2;
    if (age < 10) x = VW + w / 2 - (VW / 2 + w / 2) * (age / 10);
    var y = 80, bh = 7 * s + 12 + (b.sub ? 10 : 0);
    rect(0, y - 6, VW, bh, '#000000');
    rect(0, y - 7, VW, 1, NES_WHITE); rect(0, y - 6 + bh, VW, 1, NES_WHITE);
    R.text(b.text, x, y, b.color, { align: 'center', scale: s });
    if (b.sub) R.nameText(b.sub, x, y + 7 * s + 4, NES_WHITE, { align: 'center' });
  }

  // NES-style darkening: a black checker dither over the screen (the NES had no see-through colours).
  // level 1 = every 4th pixel, 2 = every other pixel.
  var dimPat = {};
  function nesDim(c, level) {
    level = level > 1 ? 2 : 1;
    if (!dimPat[level]) {
      var cv = document.createElement('canvas'); cv.width = 2; cv.height = 2;
      var g = cv.getContext('2d'); g.fillStyle = '#000000';
      g.fillRect(0, 0, 1, 1); if (level > 1) g.fillRect(1, 1, 1, 1);
      dimPat[level] = cv;
    }
    var pat = c.createPattern(dimPat[level], 'repeat');
    c.fillStyle = pat; c.fillRect(0, 0, VW, VH);
  }
  // A cut-in band: solid dark blue, a 2-px border in the move's colour and a white line inside it.
  function nesBand(c, y, h, color) {
    y = Math.round(y); h = Math.round(h);
    // dark NES blue (black outlines and hair still read on it); dark red when the move's own colour is a blue
    var rgb = hexToRgb(SKL.Sprites.nesColor(color));
    c.fillStyle = rgb[2] > rgb[0] + 40 && rgb[2] > rgb[1] ? '#881400' : '#0000bc';
    c.fillRect(0, y, VW, h);
    if (h < 6) return;
    c.fillStyle = color; c.fillRect(0, y, VW, 2); c.fillRect(0, y + h - 2, VW, 2);
    c.fillStyle = '#fcfcfc'; c.fillRect(0, y + 3, VW, 1); c.fillRect(0, y + h - 4, VW, 1);
  }

  SKL.Draw = { match: drawMatch, poseOf: poseOf, nesDim: nesDim, nesBand: nesBand, player: drawPlayer, ball: ballSprite, lighten: lighten,
    setCtx: function (c) { ctx = c; } };
})();
