// Title, controls, mode select, team select and result screens + shared UI helpers.
(function () {
  var R = SKL.render, I = SKL.input, U = SKL.util, A = SKL.audio;
  var VW = SKL.VIEW_W, VH = SKL.VIEW_H;

  // Current game setup, shared between screens.
  SKL.session = {
    mode: '1P',            // '1P' or 'CPU'
    homeId: 'JPN', awayId: 'TUR',
    humanTeam: 0,
    homeOpts: null, awayOpts: null,
    pitch: 'GRASS', weather: 'CLEAR',
    difficulty: loadDifficulty()  // 'EASY' | 'NORMAL' | 'HARD' (Easy: the CPU never uses special shots)
  };
  function loadDifficulty() {
    try { var d = localStorage.getItem('skl.difficulty'); if (d === 'EASY' || d === 'NORMAL' || d === 'HARD') return d; } catch (e) {}
    return 'NORMAL';
  }
  SKL.cycleDifficulty = function (d) {
    var L = ['EASY', 'NORMAL', 'HARD'], i = L.indexOf(SKL.session.difficulty);
    SKL.session.difficulty = L[(i + d + 3) % 3];
    try { localStorage.setItem('skl.difficulty', SKL.session.difficulty); } catch (e) {}
  };

  // ------------------------------------------------------------ UI helpers
  var UI = SKL.UI = {};
  var bgT = 0;
  UI.background = function (ctx, tint) {
    bgT++;
    for (var s = -1; s < VW / 32 + 2; s++) {
      var x = s * 32 - (bgT * 0.5) % 64;
      R.rect(x, 0, 32, VH, (s + Math.floor(bgT * 0.5 / 32)) % 2 ? '#1f5f2a' : '#1a5224');
    }
    R.rect(0, 0, VW, VH, tint || 'rgba(0,0,20,0.45)');
  };
  UI.title = function (text, y, color) {
    R.text(text, VW / 2, y || 8, color || '#ffff60', { align: 'center', scale: 2 });
  };
  // the help line at the bottom; touchText (if given) replaces it on touch screens
  UI.hint = function (text, touchText) {
    if (UI.touch()) text = touchText || SKL.touch.hint(text);
    R.rect(0, VH - 12, VW, 12, 'rgba(0,0,0,0.6)');
    R.text(text, VW / 2, VH - 10, '#c0c0c0', { align: 'center' });
  };
  UI.touch = function () { return !!(SKL.touch && SKL.touch.active); };
  // Touch screens: a tappable pill drawn in the scene (render), read with UI.touchTap(id) (update).
  // Nothing is drawn or tapped without a touch screen.
  var tbtn = {};
  UI.touchButton = function (id, label, x, y, w, h, color) {
    if (!UI.touch()) { delete tbtn[id]; return; }
    tbtn[id] = { x: x, y: y, w: w, h: h, at: performance.now() };   // only buttons drawn just now count
    color = color || '#40d060';
    R.rect(x + 1, y + h, w, 2, 'rgba(0,0,0,0.45)');
    R.rect(x, y, w, h, color);
    R.rect(x + 1, y + 1, w - 2, h - 2, '#141c30');
    R.rect(x + 1, y + 1, w - 2, Math.max(1, Math.round(h / 8)), 'rgba(255,255,255,0.2)');
    R.text(label, x + w / 2, y + Math.round((h - 7) / 2), color, { align: 'center', shadow: false });
  };
  UI.touchTap = function (id) {
    var b = tbtn[id];
    if (!b || !UI.touch() || performance.now() - b.at > 250) return false;
    return !!SKL.touch.tapIn(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
  };

  // Simple vertical menu. items: [{label, action, disabled}]
  UI.Menu = function (items, opts) {
    this.items = items; this.sel = 0; this.opts = opts || {};
  };
  UI.Menu.prototype.update = function () {
    var n = this.items.length;
    if (I.pressed('up')) { this.sel = (this.sel + n - 1) % n; A.play('menuMove'); }
    if (I.pressed('down')) { this.sel = (this.sel + 1) % n; A.play('menuMove'); }
    var it = this.items[this.sel];
    if (it.left && I.pressed('left')) { it.left(); A.play('menuMove'); }
    if (it.right && I.pressed('right')) { it.right(); A.play('menuMove'); }
    if (I.pressed('confirm') && it.action) { A.play('menuOk'); it.action(); return true; }
    // touch: tapping an item picks it; on a "← value →" item the ends change the value
    var T = SKL.touch, rc = this.rects;
    if (T && T.active && T.taps.length && rc) {
      for (var i = 0; i < n && i < rc.length; i++) {
        var r = rc[i], tap = T.tapIn(r.x, r.y, r.w, r.h);
        if (!tap || this.items[i].disabled) continue;
        this.sel = i;
        var ti = this.items[i], third = (tap.x - r.x) / r.w;
        if (ti.left && third < 0.3) { ti.left(); A.play('menuMove'); return false; }
        if (ti.right && third > 0.7) { ti.right(); A.play('menuMove'); return false; }
        if (ti.action) { A.play('menuOk'); ti.action(); return true; }
        A.play('menuMove');
        return false;
      }
    }
    return false;
  };
  UI.Menu.prototype.draw = function (x, y, spacing) {
    if (UI.touch()) return this.drawTouch(x, y);
    spacing = spacing || 14;
    var self = this;
    this.rects = [];
    this.items.forEach(function (it, i) {
      var label = typeof it.label === 'function' ? it.label() : it.label;
      var on = i === self.sel;
      var tw = Math.max(110, R.textWidth(label) + 24);      // tap area (touch screens)
      self.rects.push({ x: x - tw / 2, y: y + i * spacing - (spacing - 7) / 2 - 1, w: tw, h: spacing });
      if (on) {
        var w = R.textWidth(label) + 16;
        R.rect(x - w / 2, y + i * spacing - 3, w, 13, 'rgba(255,255,255,0.15)');
        if ((bgT >> 4) % 2 === 0 || true) R.text('\u25B6', x - w / 2 + 2, y + i * spacing, '#ffff40');
      }
      R.text(label, x, y + i * spacing, on ? '#ffff40' : '#ffffff', { align: 'center' });
    });
  };

  // Touch screens: every item is a framed button, spaced out, in opts.cols columns (default: 2 when
  // there are more than 4 items). A "\u2190 value \u2192" item gets \u25C0 / \u25B6 end caps: tap one to change the value.
  var TB = { RH: 27, BH: 18, GAP: 10 };
  UI.Menu.prototype.drawTouch = function (x, y) {
    var n = this.items.length, cols = this.opts.cols || (n > 4 ? 2 : 1), self = this;
    var labels = this.items.map(function (it) {
      var l = typeof it.label === 'function' ? it.label() : it.label;
      return it.left || it.right ? l.replace(/\u2190 ?/g, '').replace(/ ?\u2192/g, '').replace(/\s+/g, ' ').trim() : l;
    });
    var need = 0, pad = this.opts.pad === undefined ? 24 : this.opts.pad;
    labels.forEach(function (l, i) { need = Math.max(need, R.textWidth(l) + (self.items[i].left ? 48 : pad)); });
    var w = cols === 1 ? Math.max(150, need) : Math.max(100, need);
    w = Math.min(w, ((this.opts.maxW || VW - 12) - TB.GAP * (cols - 1)) / cols);   // opts.maxW: the room the row may use
    var total = cols * w + (cols - 1) * TB.GAP, x0 = x - total / 2;
    this.rects = [];
    this.items.forEach(function (it, i) {
      var bx = Math.round(x0 + (i % cols) * (w + TB.GAP)), by = Math.round(y + Math.floor(i / cols) * TB.RH - 6);
      self.rects.push({ x: bx, y: by, w: w, h: TB.BH });
      UI.buttonFrame(bx, by, w, TB.BH, i === self.sel, it.disabled);
      if (it.left || it.right) {                         // end caps for changing the value
        R.rect(bx + 2, by + 2, 18, TB.BH - 4, 'rgba(255,255,255,0.14)');
        R.rect(bx + w - 20, by + 2, 18, TB.BH - 4, 'rgba(255,255,255,0.14)');
        R.text('\u25C0', bx + 11, by + 6, '#ffd84a', { align: 'center', shadow: false });
        R.text('\u25B6', bx + w - 11, by + 6, '#ffd84a', { align: 'center', shadow: false });
      }
      R.text(labels[i], bx + w / 2, by + 6, it.disabled ? '#707070' : i === self.sel ? '#ffff60' : '#ffffff', { align: 'center' });
    });
  };
  // a raised button: light rim, dark-blue face, a shine on top and a shadow underneath
  UI.buttonFrame = function (x, y, w, h, on, off) {
    R.rect(x + 1, y + h, w, 2, 'rgba(0,0,0,0.45)');                     // drop shadow
    R.rect(x, y, w, h, off ? '#505060' : on ? '#ffe040' : '#8fb0ff');
    R.rect(x + 1, y + 1, w - 2, h - 2, off ? '#202028' : on ? '#3a3410' : '#18306a');
    R.rect(x + 1, y + 1, w - 2, 2, off ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.22)');   // shine
    R.rect(x + 1, y + h - 3, w - 2, 2, 'rgba(0,0,0,0.3)');
  };

  // A preview figure using the real player sprite.
  UI.figure = function (ctx, team, pData, x, y, isGK, facing, t) {
    var fake = {
      teamData: team, animDist: (t || 0) * 1.2, num: pData.num,
      facing: facing || 1, state: 'normal', animT: t || 0, z: 0, vx: t ? 1 : 0, vy: 0,
      ap: SKL.Sprites.appearance(pData, team),
      kickPose: 0, isGK: !!isGK, isCaptain: !!pData.captain, running: false
    };
    R.rect(x - 7, y - 1, 14, 2, 'rgba(0,0,0,0.35)');
    SKL.Draw.player(ctx, fake, x, y, team.kit);
  };

  UI.statBar = function (label, val, x, y, color) {
    R.text(label, x, y, '#c0c0c0');
    var bx = x + 54;
    R.rect(bx - 1, y, 66, 7, '#000');
    R.rect(bx, y + 1, Math.round(64 * val / 16), 5, color || '#40c0ff');
    R.text(String(val), bx + 68, y, '#ffffff');
  };

  // A country flag drawn with shapes (logical units: on the 4x buffer a 12x8 flag gets 48x32 real pixels).
  // Unknown teams fall back to a kit swatch.
  var FLAGS = {
    JPN: function (c, x, y, w, h) { box(c, x, y, w, h, '#ffffff'); disc(c, x + w / 2, y + h / 2, h * 0.3, '#bc002d'); },
    TUR: function (c, x, y, w, h) {
      box(c, x, y, w, h, '#e30a17');
      disc(c, x + w * 0.37, y + h / 2, h * 0.27, '#ffffff'); disc(c, x + w * 0.43, y + h / 2, h * 0.215, '#e30a17');
      star(c, x + w * 0.62, y + h / 2, h * 0.14, '#ffffff');
    },
    ENG: function (c, x, y, w, h) { box(c, x, y, w, h, '#ffffff'); box(c, x + w / 2 - h * 0.11, y, h * 0.22, h, '#ce1124'); box(c, x, y + h * 0.39, w, h * 0.22, '#ce1124'); },
    ARG: function (c, x, y, w, h) { box(c, x, y, w, h, '#74acdf'); box(c, x, y + h / 3, w, h / 3, '#ffffff'); disc(c, x + w / 2, y + h / 2, h * 0.12, '#f6b40e'); },
    BRA: function (c, x, y, w, h) {
      box(c, x, y, w, h, '#009c3b');
      c.fillStyle = '#ffdf00'; c.beginPath();
      c.moveTo(x + w * 0.08, y + h / 2); c.lineTo(x + w / 2, y + h * 0.1); c.lineTo(x + w * 0.92, y + h / 2); c.lineTo(x + w / 2, y + h * 0.9);
      c.closePath(); c.fill();
      disc(c, x + w / 2, y + h / 2, h * 0.22, '#002776');
    },
    FRA: function (c, x, y, w, h) { box(c, x, y, w / 3, h, '#0055a4'); box(c, x + w / 3, y, w / 3, h, '#ffffff'); box(c, x + w * 2 / 3, y, w / 3, h, '#ef4135'); },
    ITA: function (c, x, y, w, h) { box(c, x, y, w / 3, h, '#009246'); box(c, x + w / 3, y, w / 3, h, '#ffffff'); box(c, x + w * 2 / 3, y, w / 3, h, '#ce2b37'); },
    MAR: function (c, x, y, w, h) {                      // red field, green interlaced five-pointed star (outline)
      box(c, x, y, w, h, '#c1272d');
      var cx = x + w / 2, cy = y + h / 2 + h * 0.03, r = h * 0.3;
      c.strokeStyle = '#006233'; c.lineWidth = Math.max(0.35, h * 0.07); c.lineJoin = 'miter';
      c.beginPath();
      for (var i = 0; i <= 5; i++) { var a = -Math.PI / 2 + i * 4 * Math.PI / 5; if (i) c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); else c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      c.closePath(); c.stroke();
    },
    EGY: function (c, x, y, w, h) {                      // red, white, black bands; the gold eagle in the middle
      box(c, x, y, w, h / 3, '#ce1126'); box(c, x, y + h / 3, w, h / 3, '#ffffff'); box(c, x, y + h * 2 / 3, w, h - h * 2 / 3, '#000000');
      var cx = x + w / 2, cy = y + h / 2, s = h * 0.16;
      c.fillStyle = '#c09300';
      c.beginPath(); c.moveTo(cx - s * 1.6, cy - s * 0.5); c.lineTo(cx, cy + s * 0.3); c.lineTo(cx + s * 1.6, cy - s * 0.5);
      c.lineTo(cx + s * 0.6, cy + s * 0.9); c.lineTo(cx - s * 0.6, cy + s * 0.9); c.closePath(); c.fill();   // spread wings
      c.fillRect(cx - s * 0.45, cy - s * 0.9, s * 0.9, s * 1.9);   // body and head
    },
    IRN: function (c, x, y, w, h) {                      // green, white, red bands; a small red emblem in the middle
      box(c, x, y, w, h / 3, '#239f40'); box(c, x, y + h / 3, w, h / 3, '#ffffff'); box(c, x, y + h * 2 / 3, w, h - h * 2 / 3, '#da0000');
      var cx = x + w / 2, cy = y + h / 2, s = h * 0.13;
      c.fillStyle = '#da0000';
      c.fillRect(cx - s * 0.25, cy - s * 1.1, s * 0.5, s * 2.2);
      c.beginPath(); c.arc(cx - s * 0.6, cy, s * 0.75, Math.PI * 0.5, Math.PI * 1.5); c.lineTo(cx - s * 0.35, cy - s * 0.6); c.lineTo(cx - s * 0.35, cy + s * 0.6); c.closePath(); c.fill();
      c.beginPath(); c.arc(cx + s * 0.6, cy, s * 0.75, -Math.PI * 0.5, Math.PI * 0.5); c.lineTo(cx + s * 0.35, cy + s * 0.6); c.lineTo(cx + s * 0.35, cy - s * 0.6); c.closePath(); c.fill();
    },
    GER: function (c, x, y, w, h) { box(c, x, y, w, h / 3, '#000000'); box(c, x, y + h / 3, w, h / 3, '#dd0000'); box(c, x, y + h * 2 / 3, w, h - h * 2 / 3, '#ffce00'); },
    GRE: function (c, x, y, w, h) {                      // nine blue and white stripes, a white cross on blue in the corner
      for (var i = 0; i < 9; i++) box(c, x, y + i * h / 9, w, h / 9 + 0.05, i % 2 ? '#ffffff' : '#0d5eaf');
      var q = h * 5 / 9; box(c, x, y, q, q, '#0d5eaf');
      box(c, x, y + q * 0.4, q, q * 0.2, '#ffffff'); box(c, x + q * 0.4, y, q * 0.2, q, '#ffffff');
    },
    POR: function (c, x, y, w, h) {                      // green and red, the gold armillary sphere on the border
      box(c, x, y, w * 0.4, h, '#046a38'); box(c, x + w * 0.4, y, w * 0.6, h, '#da291c');
      c.strokeStyle = '#ffe000'; c.lineWidth = Math.max(0.35, h * 0.08);
      c.beginPath(); c.arc(x + w * 0.4, y + h / 2, h * 0.24, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#ffffff'; c.fillRect(x + w * 0.4 - h * 0.09, y + h / 2 - h * 0.12, h * 0.18, h * 0.22);
    },
    USA: function (c, x, y, w, h) {                      // 13 stripes, a blue canton with a few stars
      for (var i = 0; i < 13; i++) box(c, x, y + h * i / 13, w, h / 13 + 0.05, i % 2 ? '#ffffff' : '#b22234');
      box(c, x, y, w * 0.42, h * 7 / 13, '#3c3b6e');
      c.fillStyle = '#ffffff';
      for (var r = 0; r < 3; r++) for (var k = 0; k < 4; k++) c.fillRect(x + w * 0.04 + k * w * 0.1, y + h * 0.06 + r * h * 0.16, Math.max(0.3, w * 0.03), Math.max(0.3, w * 0.03));
    },
    MEX: function (c, x, y, w, h) {                      // green, white, red; the eagle on its cactus in the middle
      box(c, x, y, w / 3, h, '#006847'); box(c, x + w / 3, y, w / 3 + 0.05, h, '#ffffff'); box(c, x + w * 2 / 3, y, w / 3, h, '#ce1126');
      c.fillStyle = '#8a5a20'; c.beginPath(); c.ellipse(x + w / 2, y + h * 0.45, w * 0.08, h * 0.17, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3a8a30'; c.fillRect(x + w / 2 - w * 0.07, y + h * 0.66, w * 0.14, Math.max(0.3, h * 0.08));
    },
    ESP: function (c, x, y, w, h) { box(c, x, y, w, h, '#aa151b'); box(c, x, y + h / 4, w, h / 2, '#f1bf00'); box(c, x + w * 0.24, y + h * 0.38, w * 0.12, h * 0.24, '#aa151b'); }
  };
  function box(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
  function disc(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  function star(c, x, y, r, col) {
    c.fillStyle = col; c.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r;
      if (i) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath(); c.fill();
  }
  UI.flag = function (id, x, y, w, h) {
    var c = R.ctx, td = SKL.teamById(id);
    w = w || 12; h = h || 8;
    c.save();
    box(c, x - 0.5, y - 0.5, w + 1, h + 1, '#101018');           // thin dark edge
    if (FLAGS[id]) FLAGS[id](c, x, y, w, h);
    else if (td) { box(c, x, y, w, h * 0.6, td.kit.shirt); box(c, x, y + h * 0.6, w, h * 0.4, td.kit.shorts); }
    c.restore();
  };

  UI.teamColor = function (team) { return team.kit.hud || SKL.Draw.lighten(team.kit.shirt); };

  // ------------------------------------------------------------------ title
  var title = SKL.scenes.title = {
    enter: function () {
      A.playMusic('title');
      this.t = 0;
      this.menu = new UI.Menu([
        { label: 'START GAME', action: function () { SKL.loop.setScene(SKL.scenes.gameType); } },
        { label: function () { return 'LEVEL: \u2190 ' + SKL.session.difficulty + ' \u2192'; },
          left: function () { SKL.cycleDifficulty(-1); }, right: function () { SKL.cycleDifficulty(1); },
          action: function () { SKL.cycleDifficulty(1); } },
        { label: 'SQUADS', action: function () { SKL.loop.setScene(SKL.scenes.roster); } },
        { label: 'CONTROLS', action: function () { SKL.loop.setScene(SKL.scenes.controls); } },
        { label: function () { return document.fullscreenElement || document.webkitFullscreenElement ? 'EXIT FULLSCREEN' : 'FULLSCREEN'; }, action: function () { R.toggleFullscreen(); } },
        { label: function () { return 'SOUND: ' + (A.isMuted() ? 'OFF' : 'ON'); }, action: function () { A.toggleMute(); } }
      ]);
    },
    update: function () { this.t++; this.menu.update(); },
    render: function (ctx) {
      UI.background(ctx, 'rgba(0,0,30,0.55)');
      var t = this.t;
      var bounce = Math.round(Math.sin(t * 0.06) * 2);
      R.text('STREET KICK', VW / 2, 22 + bounce, '#ff4040', { align: 'center', scale: 4, shadow: '#400000' });
      R.text('LEAGUE', VW / 2, 56 - bounce, '#ffe040', { align: 'center', scale: 4, shadow: '#403000' });
      R.text('6-A-SIDE BRAWL FOOTBALL', VW / 2, 90, '#ffffff', { align: 'center' });
      // two players passing a ball
      var jp = SKL.teamById('JPN'), tr = SKL.teamById('TUR');
      var fy = UI.touch() ? 204 : 150;                  // touch: the two players stand below the buttons
      if (jp && tr) {
        UI.figure(ctx, jp, jp.players[3], 70, fy, false, 1, t);
        UI.figure(ctx, tr, tr.players[3], VW - 70, fy, false, -1, t);
        var ph = (t % 120) / 120, bx = ph < 0.5 ? U.lerp(80, VW - 80, ph * 2) : U.lerp(VW - 80, 80, (ph - 0.5) * 2);
        var bz = Math.sin((ph < 0.5 ? ph * 2 : (ph - 0.5) * 2) * Math.PI) * (UI.touch() ? 14 : 30);
        R.rect(bx - 3, fy - 1, 6, 2, 'rgba(0,0,0,0.35)');
        SKL.Draw.setCtx(ctx); SKL.Draw.ball(bx, fy - bz, t * 0.3);
      }
      this.menu.draw(VW / 2, UI.touch() ? 108 : 112, 13);
      UI.hint('ARROWS: MOVE   S / ENTER: OK   F: FULLSCREEN   M: SOUND', 'TAP A BUTTON   TAP \u25C0 \u25B6 OR SWIPE TO CHANGE');
      R.text('V1.2', VW - 4, VH - 22, '#808080', { align: 'right', shadow: false });
    }
  };

  // --------------------------------------------------------------- controls
  SKL.scenes.controls = {
    enter: function (back) { this.back = back || SKL.scenes.title; },
    update: function () {
      var tapped = UI.touch() && SKL.touch.taps.length > 0;
      if (I.pressed('confirm') || I.pressed('back') || tapped) { A.play('menuBack'); SKL.loop.setScene(this.back, this.back === SKL.scenes.title ? undefined : { resume: true }); }
    },
    render: function (ctx) {
      UI.background(ctx, 'rgba(0,0,30,0.75)');
      UI.title('CONTROLS', 6);
      if (SKL.touch && SKL.touch.active) return this.renderTouch();
      var rows = [
        ['ARROWS', 'MOVE / AIM (YOU PLAY WHOEVER HAS THE BALL)'],
        ['W (HOLD)', 'RUN (USES STAMINA)'],
        ['Q', 'SWITCH TO THE PLAYER CLOSEST TO THE BALL'],
        ['', 'WITH BALL', 'WITHOUT BALL'],
        ['A', 'LONG PASS', 'SLIDE TACKLE'],
        ['S', 'SHORT PASS', 'CHARGE/PUNCH'],
        ['D', 'SHOOT', 'HEADER/VOLLEY'],
        ['E THEN D', 'SPECIAL SHOT AT THE TOP OF THE JUMP!'],
        ['FAR AWAY', 'A / S: SEND A TEAMMATE TO TACKLE'],
        ['E', 'JUMP  (W+E: RUNNING JUMP, E IN AIR: SHOULDER JUMP)'],
        ['', 'TEAM ORDERS'],
        ['1/2/3', 'ALL ATTACK / ALL DEFEND / PRESS & MARK'],
        ['ESC / P', 'PAUSE, SUBS, FORMATION']
      ];
      var X = [8, 62, 160, 268];
      var y = 26;
      rows.forEach(function (r) {
        var head = r[0] === '';
        for (var i = 0; i < r.length; i++) {
          if (!r[i]) continue;
          var col = head ? '#80ff80' : i === 0 ? '#ffff60' : i === 3 ? '#80e0ff' : '#ffffff';
          R.text(r[i], X[i], y, col);
        }
        y += 12;
      });
      R.text('GAMEPAD: A SHOOT, B JUMP, X PASS, Y LONG PASS, RB RUN, LB SWITCH', VW / 2, y + 4, '#80e0ff', { align: 'center' });
      UI.hint('S / ESC: BACK');
    },
    // the same page for the on-screen controls (stick on the right, buttons on the left)
    renderTouch: function () {
      var rows = [
        ['STICK (RIGHT)', 'MOVE / AIM. PUSH TO THE EDGE: RUN'],
        ['SWITCH', 'TAKE THE PLAYER CLOSEST TO THE BALL'],
        ['', 'WITH BALL', 'WITHOUT BALL'],
        ['LOB / SLIDE', 'LONG PASS', 'SLIDE TACKLE'],
        ['PASS / CHARGE', 'SHORT PASS', 'CHARGE/PUNCH'],
        ['SHOOT', 'SHOOT', 'HEADER/VOLLEY'],
        ['JUMP, SHOOT', 'SPECIAL SHOT AT THE TOP OF THE JUMP!'],
        ['FAR AWAY', 'LOB / PASS: SEND A TEAMMATE TO TACKLE'],
        ['JUMP', 'JUMP (RUN + JUMP: RUNNING JUMP)'],
        ['', 'TEAM ORDERS (TOP LEFT)'],
        ['ATK DEF PRS', 'ALL ATTACK / ALL DEFEND / PRESS (AGAIN: OFF)'],
        ['II', 'PAUSE, SUBS, FORMATION'],
        ['MENUS', 'TAP A BUTTON, SWIPE TO CHANGE, \u2190 BACK']
      ];
      var X = [8, 92, 188, 290], y = 26;
      rows.forEach(function (r) {
        var head = r[0] === '';
        for (var i = 0; i < r.length; i++) {
          if (!r[i]) continue;
          var col = head ? '#80ff80' : i === 0 ? '#ffff60' : i === 3 ? '#80e0ff' : '#ffffff';
          R.text(r[i], X[i], y, col);
        }
        y += 12;
      });
      UI.hint('S / ESC: BACK', 'TAP TO GO BACK');
    }
  };

  // -------------------------------------------------------------- game type
  SKL.scenes.gameType = {
    enter: function () {
      this.menu = new UI.Menu([
        { label: 'TOURNAMENT', action: function () {
          var s = SKL.session; s.tournament = true; s.onMatchEnd = null; s.mode = '1P';
          SKL.Tournament.state = null;
          SKL.loop.setScene(SKL.scenes.teamSelect);
        } },
        { label: 'SINGLE MATCH', action: function () {
          var s = SKL.session; s.tournament = null; s.onMatchEnd = null;
          SKL.Tournament.state = null;
          SKL.loop.setScene(SKL.scenes.mode);
        } },
        { label: 'BACK', action: function () { SKL.loop.setScene(SKL.scenes.title); } }
      ]);
    },
    update: function () {
      if (I.pressed('back') && !I.pressed('confirm')) { A.play('menuBack'); SKL.loop.setScene(SKL.scenes.title); return; }
      this.menu.update();
    },
    render: function (ctx) {
      UI.background(ctx);
      UI.title('START GAME', 22);
      this.menu.draw(VW / 2, 74, 17);
      R.text('TOURNAMENT: 16 TEAMS, KNOCKOUT, ONE CUP', VW / 2, 150, '#a0a0c0', { align: 'center' });
      R.text('SINGLE MATCH: ANY TWO TEAMS', VW / 2, 162, '#a0a0c0', { align: 'center' });
      UI.hint('ARROWS: CHOOSE   S: OK   A / ESC: BACK', 'TAP TO CHOOSE');
    }
  };

  // ------------------------------------------------------------------- mode
  SKL.scenes.mode = {
    enter: function () {
      this.menu = new UI.Menu([
        { label: '1 PLAYER VS CPU', action: function () { SKL.session.mode = '1P'; SKL.loop.setScene(SKL.scenes.teamSelect); } },
        { label: 'CPU VS CPU (WATCH)', action: function () { SKL.session.mode = 'CPU'; SKL.loop.setScene(SKL.scenes.teamSelect); } },
        { label: 'BACK', action: function () { SKL.loop.setScene(SKL.scenes.gameType); } }
      ]);
    },
    update: function () {
      if (I.pressed('back') && !I.pressed('confirm')) { A.play('menuBack'); SKL.loop.setScene(SKL.scenes.gameType); return; }
      this.menu.update();
    },
    render: function (ctx) {
      UI.background(ctx);
      UI.title('SINGLE MATCH', 22);
      this.menu.draw(VW / 2, 74, 17);
      UI.hint('ARROWS: CHOOSE   S: OK   A / ESC: BACK', 'TAP TO CHOOSE');
    }
  };

  // ------------------------------------------------------------ team select
  SKL.scenes.teamSelect = {
    enter: function () {
      this.step = 0;
      this.idx = [0, Math.min(1, SKL.TEAMS.length - 1)];
      this.t = 0;
    },
    update: function () {
      this.t++;
      var n = SKL.TEAMS.length;
      // touch: tap the left / right part of the chosen panel to flip through the teams
      var T = SKL.touch, pcx = this.step === 0 ? 96 : VW - 96, tapD = 0, tapOk = false, tapBack = false;
      if (UI.touch()) {
        tapOk = UI.touchTap('teamOk');
        if (T.tapIn(pcx - 80, 32, 60, 160)) tapD = -1;
        else if (T.tapIn(pcx + 20, 32, 60, 160)) tapD = 1;
        else if (this.step === 1 && T.tapIn(16, 32, 160, 160)) tapBack = true;    // tap your own team again to change it
      }
      if (I.pressed('left') || I.pressed('right') || tapD) {
        var d = tapD || (I.pressed('left') ? -1 : 1);
        do { this.idx[this.step] = (this.idx[this.step] + d + n) % n; }
        while (this.step === 1 && this.idx[1] === this.idx[0] && n > 1);
        A.play('menuMove');
      }
      if (I.pressed('confirm') || tapOk) {
        A.play('menuOk');
        if (SKL.session.tournament) {                      // tournament: only your own team, then the draw
          SKL.Tournament.create(SKL.TEAMS[this.idx[0]].id);
          SKL.loop.setScene(SKL.scenes.tournament);
          return;
        }
        if (this.step === 0) {
          this.step = 1;
          if (this.idx[1] === this.idx[0]) this.idx[1] = (this.idx[0] + 1) % n;
        } else {
          var s = SKL.session;
          s.homeId = SKL.TEAMS[this.idx[0]].id;
          s.awayId = SKL.TEAMS[this.idx[1]].id;
          s.homeOpts = null; s.awayOpts = null;
          s.humanTeam = s.mode === 'CPU' ? null : 0;
          SKL.loop.setScene(SKL.scenes.conditions);
        }
      } else if (I.pressed('back') || tapBack) {
        A.play('menuBack');
        if (this.step === 1) this.step = 0; else SKL.loop.setScene(SKL.session.tournament ? SKL.scenes.gameType : SKL.scenes.mode);
      }
    },
    render: function (ctx) {
      UI.background(ctx);
      var cpu = SKL.session.mode === 'CPU', cup = !!SKL.session.tournament;
      var heads = cup ? ['YOUR TEAM', 'RIVALS'] : cpu ? ['HOME TEAM', 'AWAY TEAM'] : ['YOUR TEAM', 'OPPONENT'];
      UI.title(this.step === 0 ? 'CHOOSE ' + heads[0] : 'CHOOSE ' + heads[1], 8);
      if (cup) {                                         // the rivals, drawn at random after you choose
        var mine = SKL.TEAMS[this.idx[0]];
        R.box(VW - 176, 32, 160, 160, '#141c40', '#606080');
        var pool = SKL.TEAMS.filter(function (tm) { return tm !== mine; });
        var cols = pool.length > 12 ? 2 : 1, rows = Math.ceil(pool.length / cols);   // two columns of short names past 12 rivals
        var rowH = Math.min(16, 110 / Math.max(1, rows - 1));
        var need = SKL.Tournament.SIZE - 1;
        R.text(pool.length > need ? need + ' OF THESE ' + pool.length : need + ' RIVALS', VW - 96, 38, '#a0a0a0', { align: 'center' });
        pool.forEach(function (tm, i) {
          var c = Math.floor(i / rows), ry = 54 + (i % rows) * rowH, ovr = SKL.teamRating(tm).ovr;
          if (cols === 1) {
            UI.flag(tm.id, VW - 152, ry - 0.5, 12, 8);
            R.text(tm.name, VW - 136, ry, '#ffffff');
            R.text(String(ovr), VW - 24, ry, ratingColor(ovr), { align: 'right' });
          } else {
            var cx = VW - 166 + c * 76;
            UI.flag(tm.id, cx, ry - 0.5, 12, 8);
            R.text(tm.shortName || tm.id, cx + 16, ry, '#ffffff');
            R.text(String(ovr), cx + 66, ry, ratingColor(ovr), { align: 'right' });
          }
        });
        R.text('RANDOM DRAW', VW - 96, 183, '#808080', { align: 'center' });
      }
      for (var side = 0; side < (cup ? 1 : 2); side++) {
        var team = SKL.TEAMS[this.idx[side]];
        if (side === 1) team = SKL.Match.awayKitFor(SKL.TEAMS[this.idx[0]], team);   // the away side wears its light away kit
        var cx = side === 0 ? 96 : VW - 96;  // panels 16..176 and 208..368
        var active = this.step === side;
        var shown = side === 0 || this.step === 1;
        R.box(cx - 80, 32, 160, 160, active ? '#203070' : '#141c40', active ? '#ffff60' : '#606080');
        R.text(heads[side], cx, 38, active ? '#ffff60' : '#a0a0a0', { align: 'center' });
        if (!shown) { R.text('?', cx, 100, '#606080', { align: 'center', scale: 3 }); continue; }
        R.text((active ? '\u2190 ' : '') + team.name + (active ? ' \u2192' : ''), cx, 52, UI.teamColor(team), { align: 'center', scale: 1 });
        // flag-like kit swatch
        R.rect(cx - 20, 64, 40, 6, team.kit.shirt);
        R.rect(cx - 20, 70, 40, 3, team.kit.shorts);
        R.text(team.kitTag ? 'AWAY KIT' : 'HOME KIT', cx, 76, '#a0a0a0', { align: 'center' });
        // players preview
        UI.figure(ctx, team, team.players[0], cx - 40, 120, true, 1, 0);
        var cap = team.players.filter(function (p) { return p.captain; })[0] || team.players[1];
        UI.figure(ctx, team, cap, cx, 120, false, 1, active ? this.t : 0);
        UI.figure(ctx, team, team.players[4], cx + 40, 120, false, -1, 0);
        R.text('CAPTAIN: ' + cap.short, cx, 132, '#ffffff', { align: 'center' });
        // team strength on a 0-100 scale (starting six), with bars
        var avg = SKL.teamRating(team);
        R.text('OVERALL', cx - 64, 144, '#ffffff');
        R.text(String(avg.ovr), cx + 64, 140, ratingColor(avg.ovr), { align: 'right', scale: 2 });
        [['ATTACK', avg.att], ['DEFENCE', avg.def], ['SPEED', avg.spd]].forEach(function (r, i) {
          var ry = 158 + i * 10;
          R.text(r[0], cx - 64, ry, '#c0c0c0');
          R.rect(cx - 14, ry + 1, 52, 5, '#000');
          R.rect(cx - 13, ry + 2, Math.round(50 * Math.max(0, r[1] - 40) / 59), 3, ratingColor(r[1]));
          R.text(String(r[1]), cx + 64, ry, ratingColor(r[1]), { align: 'right' });
        });
      }
      if (!cup) R.text('VS', VW / 2, 100, '#ff6060', { align: 'center', scale: 2 });
      if (UI.touch()) {                                  // big arrows on the chosen panel and an OK button under it
        var ax = this.step === 0 ? 96 : VW - 96;
        R.text('\u25C0', ax - 72, 96, '#ffff60', { align: 'center', scale: 2 });
        R.text('\u25B6', ax + 72, 96, '#ffff60', { align: 'center', scale: 2 });
        var okL = cup ? 'START CUP \u25B6' : this.step === 0 ? 'NEXT \u25B6' : 'OK \u25B6';
        UI.touchButton('teamOk', okL, ax - 45, 194, 90, 16);
      }
      UI.hint('\u2190 \u2192: CHANGE TEAM   S: OK   A / ESC: BACK', 'TAP \u25C0 \u25B6 OR SWIPE TO CHANGE TEAM');
    }
  };

  // ------------------------------------------------------ match conditions
  SKL.scenes.conditions = {
    enter: function () {
      this.t = 0;
      var s = SKL.session, self = this;
      var PL = ['GRASS', 'SAND', 'STREET'], WL = ['CLEAR', 'RAIN', 'WIND', 'STORM', 'RANDOM'];
      function cyc(list, key, d) { var i = list.indexOf(s[key]); s[key] = list[(i + d + list.length) % list.length]; }
      this.menu = new UI.Menu([
        { label: function () { return 'PITCH:   \u2190 ' + SKL.PITCHES[s.pitch].name + ' \u2192'; },
          left: function () { cyc(PL, 'pitch', -1); }, right: function () { cyc(PL, 'pitch', 1); }, action: function () { cyc(PL, 'pitch', 1); } },
        { label: function () { return 'WEATHER: \u2190 ' + s.weather + ' \u2192'; },
          left: function () { cyc(WL, 'weather', -1); }, right: function () { cyc(WL, 'weather', 1); }, action: function () { cyc(WL, 'weather', 1); } },
        { label: 'CONTINUE', action: function () { self.go(); } }
      ]);
      this.menu.sel = 2;
    },
    go: function () {
      var s = SKL.session;
      if (s.mode !== 'CPU') SKL.loop.setScene(SKL.scenes.lineup);
      else SKL.scenes.match.start();
    },
    update: function () {
      this.t++;
      if (I.pressed('back') && !I.pressed('confirm')) { A.play('menuBack'); SKL.loop.setScene(SKL.scenes.teamSelect); return; }
      this.menu.update();
    },
    render: function (ctx) {
      UI.background(ctx);
      UI.title('MATCH CONDITIONS', 8);
      var s = SKL.session, P = SKL.PITCHES[s.pitch];
      // preview: a strip of the chosen surface with weather
      var px = VW / 2 - 90, py = 34, pw = 180, ph = 60;
      for (var i = 0; i < pw; i += 24) R.rect(px + i, py, Math.min(24, pw - i), ph, P.stripes[(i / 24) % 2]);
      R.rect(px + pw / 2, py, 1, ph, P.line);
      if (s.weather === 'RAIN' || s.weather === 'STORM') {
        R.rect(px + 40, py + 30, 40, 10, 'rgba(40,70,110,0.55)');
        for (var k = 0; k < 40; k++) {
          var rx = px + ((k * 37 + this.t * 2) % pw), ry = py + ((k * 23 + this.t * 5) % (ph - 6));
          R.rect(rx, ry, 1, 4, 'rgba(190,210,255,0.6)');
        }
      }
      if ((s.weather === 'STORM' || s.weather === 'RAIN') && (this.t % 90) < 4) R.rect(px, py, pw, ph, 'rgba(255,255,255,0.6)');
      if (s.weather === 'WIND' || s.weather === 'STORM') {
        for (var w = 0; w < 5; w++) R.rect(px + ((w * 50 + this.t * 3) % pw), py + 8 + w * 11, 16, 1, 'rgba(255,255,255,0.7)');
      }
      R.rect(px - 1, py - 1, pw + 2, 1, '#ffffff'); R.rect(px - 1, py + ph, pw + 2, 1, '#ffffff');
      R.rect(px - 1, py - 1, 1, ph + 2, '#ffffff'); R.rect(px + pw, py - 1, 1, ph + 2, '#ffffff');
      this.menu.draw(VW / 2, UI.touch() ? 103 : 108, 15);
      var fc = s.weather === 'RANDOM' ? 'FORECAST: ANYTHING CAN HAPPEN...' : SKL.WEATHERS[s.weather].forecast;
      var pitchNote = { GRASS: 'NORMAL BOUNCE AND SPEED.', SAND: 'SLOW RUNNING, THE BALL STOPS QUICKLY.', STREET: 'FAST, LIVELY BOUNCE, HARD FALLS.' }[s.pitch];
      var ny = UI.touch() ? 180 : 162;                   // touch: the buttons are taller, the notes go lower
      R.text(pitchNote, VW / 2, ny, '#c0c0c0', { align: 'center' });
      R.text(fc, VW / 2, ny + 14, '#c0e0ff', { align: 'center' });
      UI.hint('\u2191\u2193: CHOOSE   \u2190\u2192: CHANGE   S: OK   A: BACK', 'TAP A BUTTON   TAP \u25C0 \u25B6 TO CHANGE');
    }
  };

  // colour for a 0-100 rating
  function ratingColor(v) { return v >= 85 ? '#40ff80' : v >= 80 ? '#a0ff50' : v >= 75 ? '#ffe040' : v >= 70 ? '#ffa040' : '#ff6060'; }
  UI.ratingColor = ratingColor;

  // ----------------------------------------------------------------- result
  SKL.scenes.result = {
    enter: function (res) {
      this.res = res;
      this.t = 0;
      A.playMusic('win');
      var self = this;
      // the two captains, drawn big at the sides: the winner celebrates, the loser hangs his head
      this.figs = (res.captains || []).map(function (pd, i) {
        var td = res.teamData[i], p = new SKL.Player(pd, { data: td });
        p.isCaptain = true; p.facing = i ? -1 : 1;
        return p;
      });
      this.stats = false; this.statTeam = 0;
      var stats = { label: 'STATISTICS', action: function () { self.stats = !!res.playerStats; self.statTeam = 0; } };
      this.menu = new UI.Menu(res.tournament ? [
        { label: 'CONTINUE', action: function () { SKL.loop.setScene(SKL.scenes.tournament); } }, stats
      ] : [
        { label: 'REMATCH', action: function () { SKL.scenes.match.start(); } }, stats,
        { label: 'MAIN MENU', action: function () { SKL.loop.setScene(SKL.scenes.title); } }
      ], { cols: res.tournament ? 2 : 3 });
    },
    update: function () {
      this.t++;
      if (this.stats) { this.updateStats(); return; }
      if (this.t > 30) this.menu.update();
    },
    // STATISTICS: one team's players at a time (left/right or the arrows switch), back returns to the result
    updateStats: function () {
      var touch = UI.touch(), sw = 0;
      if (touch) {
        if (UI.touchTap('stback')) { this.stats = false; A.play('menuBack'); return; }
        if (SKL.touch.tapIn(0, 0, VW / 2, 22)) sw = 1; else if (SKL.touch.tapIn(VW / 2, 0, VW / 2, 22)) sw = 1;
      }
      if (I.pressed('back') || I.pressed('confirm')) { this.stats = false; A.play('menuBack'); return; }
      if (I.pressed('left') || I.pressed('right')) sw = 1;
      if (sw) { this.statTeam = 1 - this.statTeam; A.play('menuMove'); }
    },
    renderStats: function (ctx) {
      var r = this.res, side = this.statTeam, td = r.teamData[side], rows = r.playerStats[side];
      var touch = UI.touch();
      R.clear('#0e1830');
      R.rect(0, 0, VW, 20, '#14203a');
      R.rect(0, 20, VW, 1, '#3a5a8a');
      var score = r.homeScore + ' - ' + r.awayScore;
      R.text(score, VW / 2, 6, '#ffffff', { align: 'center' });
      [0, 1].forEach(function (i) {
        var t = r.teamData[i], on = i === side, x = i ? VW / 2 + 28 : VW / 2 - 28;
        if (on) R.rect(i ? x - 4 : x - R.textWidth(t.name, 1) - 4, 3, R.textWidth(t.name, 1) + 8, 13, '#2a4a80');
        R.text(t.name, x, 6, on ? UI.teamColor(t) : '#607090', { align: i ? 'left' : 'right' });
      });
      R.text('\u25C0', 6, 6, '#ffd84a', { shadow: false });
      R.text('\u25B6', VW - 12, 6, '#ffd84a', { shadow: false });
      // columns: name, pos, goals, shots, passes, tackles, distance, rating
      var COLS = [['TIME', 'secs', 166], ['GLS', 'goals', 194], ['SHOTS', 'shots', 230], ['PASS', 'passes', 262], ['TKL', 'tackles', 292],
                  ['DIST', 'metres', 334], ['RTG', 'rating', 372]];
      var mmss = function (v) { v = v || 0; return Math.floor(v / 60) + ':' + ('0' + (v % 60)).slice(-2); };
      var y0 = 26, RH = Math.min(14, Math.floor(150 / Math.max(1, rows.length)));
      R.text('NAME', 12, y0, '#8090b0', { shadow: false });
      R.text('POS', 114, y0, '#8090b0', { shadow: false });
      COLS.forEach(function (c) { R.text(c[0], c[2], y0, '#8090b0', { align: 'right', shadow: false }); });
      R.rect(4, y0 + 10, VW - 8, 1, '#3a5a8a');
      var bestR = Math.max.apply(null, rows.map(function (p) { return p.rating; }));
      var POSC = { GK: '#ffb040', DF: '#60c0ff', MF: '#60ff90', FW: '#ff6070' };
      rows.forEach(function (p, i) {
        var y = y0 + 15 + i * RH;
        if (i % 2) R.rect(4, y - 3, VW - 8, RH, '#13203c');
        if (p.subOn) R.text('\u25B2', 4, y, '#60ff90', { shadow: false });
        else if (p.subOff) R.text('\u25BC', 4, y, '#ff6070', { shadow: false });
        R.nameText(p.name, 12, y, '#ffffff');
        R.text(p.pos, 114, y, POSC[p.pos] || '#ffffff');
        COLS.forEach(function (c) {
          var v = p[c[1]], txt = c[1] === 'secs' ? mmss(v) : c[1] === 'metres' ? v + 'M' : c[1] === 'rating' ? v.toFixed(1) : String(v);
          var col = c[1] === 'rating' ? (v >= 7.5 ? '#40ff80' : v >= 6.5 ? '#ffe040' : v >= 5.5 ? '#ffa040' : '#ff6060')
            : v ? '#ffffff' : '#606880';
          if (c[1] === 'rating' && v === bestR) R.rect(c[2] - 22, y - 2, 24, 11, 'rgba(255,216,74,0.22)');
          R.text(txt, c[2], y, col, { align: 'right' });
        });
      });
      var tot = rows.reduce(function (a, p) { a.g += p.goals; a.s += p.shots; a.p += p.passes; a.t += p.tackles; a.m += p.metres; return a; },
        { g: 0, s: 0, p: 0, t: 0, m: 0 });
      var ty = y0 + 15 + rows.length * RH + 1;
      R.rect(4, ty - 3, VW - 8, 1, '#3a5a8a');
      R.text('TEAM', 12, ty, '#ffd84a');
      [[tot.g, 194], [tot.s, 230], [tot.p, 262], [tot.t, 292], [tot.m + 'M', 334]].forEach(function (c) {
        R.text(String(c[0]), c[1], ty, '#ffd84a', { align: 'right' });
      });
      if (touch) UI.touchButton('stback', 'BACK', VW / 2 - 24, VH - 15, 48, 13, '#ffd84a');
      else R.text('\u2190\u2192: OTHER TEAM   A/S: BACK', VW / 2, VH - 9, '#8090b0', { align: 'center', shadow: false });
      if (!touch) {}
      R.text('\u25B2 ON  \u25BC OFF', VW - 6, VH - 9, '#8090b0', { align: 'right', shadow: false });
    },
    render: function (ctx) {
      if (this.stats) { this.renderStats(ctx); return; }
      UI.background(ctx, 'rgba(0,0,30,0.7)');
      var r = this.res, h = SKL.teamById(r.home), a = SKL.teamById(r.away);
      UI.title(r.tournament ? r.roundName : 'FULL TIME', 8);
      R.text(h.name, VW / 2 - 40, 40, UI.teamColor(h), { align: 'right' });
      R.text(a.name, VW / 2 + 40, 40, UI.teamColor(a));
      R.text(r.homeScore + ' - ' + r.awayScore, VW / 2, 34, '#ffffff', { align: 'center', scale: 2 });
      var verdict = r.homeScore === r.awayScore ? 'DRAW!' : (r.homeScore > r.awayScore ? h.name : a.name) + ' WINS!';
      if (r.pk) verdict = (r.pk[0] > r.pk[1] ? h.name : a.name) + ' WINS!';
      R.text(verdict, VW / 2, 60, '#ffff60', { align: 'center', scale: 2 });
      if (r.pk) R.text('(' + r.pk[0] + ' - ' + r.pk[1] + ' ON PENALTIES)', VW / 2, 76, '#ffffff', { align: 'center' });
      // scorers
      // one line per scorer with his goals, most first: "Guler (3)"; own goals listed separately
      [0, 1].forEach(function (side) {
        var list = [], by = {};
        r.events.forEach(function (e) {
          if (e.team !== side) return;
          var key = (e.name || e.scorer) + (e.own ? '|og' : '');
          if (!by[key]) { by[key] = { name: e.name || e.scorer, own: e.own, n: 0, first: list.length }; list.push(by[key]); }
          by[key].n++;
        });
        list.sort(function (p, q) { return q.n - p.n || p.first - q.first; });
        var step = list.length > 6 ? 64 / list.length : 10;
        list.forEach(function (s, i) {
          var txt = s.name + ' (' + (s.own ? (s.n > 1 ? s.n + ', OG' : 'OG') : s.n) + ')';
          R.nameText(txt, side === 0 ? VW / 2 - 20 : VW / 2 + 20, 85 + i * step, '#ffffff', { align: side === 0 ? 'right' : 'left' });
        });
      });
      R.text('SHOTS ' + r.shots[0] + ' - ' + r.shots[1], VW / 2, 150, '#c0c0c0', { align: 'center' });
      var won = r.pk ? (r.pk[0] > r.pk[1] ? 0 : 1) : r.homeScore === r.awayScore ? -1 : r.homeScore > r.awayScore ? 0 : 1, t = this.t;
      (this.figs || []).forEach(function (p, i) {
        var x = i ? VW - 44 : 44, y = 150, pose = 'stand', fr = 0;
        if (won === i) { pose = 'celebrate'; fr = (t >> 4) & 1; y -= Math.abs(Math.sin(t * 0.1)) * 8; }
        else if (won >= 0) { pose = 'headhands'; fr = (t >> 5) & 1; }
        R.rect(x - 22, 148, 44, 4, 'rgba(0,0,0,0.35)');
        SKL.Draw.player(ctx, p, x, y, null, { pose: pose, frame: fr, scale: 3 });
      });
      this.menu.draw(VW / 2, UI.touch() ? 182 : 172, 14);
      UI.hint('ARROWS: CHOOSE   S: OK', 'TAP TO CHOOSE');
    }
  };
})();
