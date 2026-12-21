// On-screen touch controls for phones and tablets.
// Layout (landscape): the direction stick is on the RIGHT, the action buttons on the LEFT.
// Every control presses the same key code as the keyboard (SKL.input.setKey), so the game,
// the menus and the self-test see exactly the same input either way.
// The controls appear on touch screens (or with #touch in the URL) and hide again when a key is pressed.
// In menus there is no stick and no buttons: tap what you want on the screen, swipe to change
// pages / teams / values (swipe left = next = the Right key, swipe up = the Down key), and a small
// back arrow sits in the top-left corner. Scenes draw their own tap targets (SKL.UI.touchButton).
(function () {
  var I = SKL.input;
  var forced = /[#&]touch\b/.test(location.hash);
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  var T = SKL.touch = { active: forced || !!coarse, taps: [] };

  // ---- overlay canvas (drawn in CSS pixels, above the game, never takes the events itself)
  var cv = document.createElement('canvas');
  cv.id = 'touchpad';
  // positioned here too, not only in style.css: a phone that still has an old cached style.css would
  // otherwise lay this canvas out beside the game screen and push the game off the left edge
  cv.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:2';
  document.body.appendChild(cv);
  var cx = cv.getContext('2d');
  var vw = 0, vh = 0, dpr = 1, safe = { l: 0, r: 0, t: 0, b: 0 };
  var probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;' +
    'padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right);' +
    'padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  document.body.appendChild(probe);

  function portrait() { return vh > vw; }

  function resize() {
    vw = window.innerWidth; vh = window.innerHeight; dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    cv.style.width = vw + 'px'; cv.style.height = vh + 'px';  // (cssText above keeps position:fixed)
    var st = getComputedStyle(probe);
    safe = { l: parseFloat(st.paddingLeft) || 0, r: parseFloat(st.paddingRight) || 0,
             t: parseFloat(st.paddingTop) || 0, b: parseFloat(st.paddingBottom) || 0 };
    shownMode = mode();
    var menu = shownMode === 'menu';
    SKL.render.view.sideReserve = T.active && !menu ? 0.1 : 0;   // menus use the whole width
    // menus: the back arrow and the Fullscreen button sit in the black strips beside the picture; when those are
    // too narrow (16:9 phones, tablets), a band is kept free above the picture for them instead
    var s0 = Math.min(vw / SKL.VIEW_W, vh / SKL.VIEW_H), strip0 = (vw - SKL.VIEW_W * s0) / 2;
    var fsShown = !!document.getElementById('fsbtn');
    SKL.render.view.topReserve = menu && (T.active || fsShown) && strip0 < ICON_COL ? (T.active ? MENU_BAND : 28) + safe.t : 0;
    SKL.render.fit();
    layout();
  }

  var shownMode = 'menu';
  var ICON_COL = 92, MENU_BAND = 34;   // CSS px: side strip wide enough for the corner icons / the band above instead
  // ---- control positions (CSS px). r = button radius, R = stick radius.
  var L = {};
  function layout() {
    var m = Math.max(8, Math.min(vw, vh) * 0.022);
    // big, see-through buttons: sized from the screen height, they may lie over the edge of the pitch
    var r = Math.max(26, Math.min(56, vh * 0.09));
    var R = Math.max(50, Math.min(130, vh * 0.2));
    var left = m + safe.l, right = vw - m - safe.r, bottom = vh - m - safe.b, top = m + safe.t;
    // left thumb: two columns, SHOOT (the big one) bottom right, nearest the thumb's natural arc
    var c1 = left + r, c2 = left + r * 3.3;
    L.r = r; L.R = R; L.m = m;
    var o = r * 0.55;
    L.btn = {
      shoot:  { x: c2, y: bottom - r * 1.5,  r: r * 1.2, code: 'KeyD' },
      pass:   { x: c1, y: bottom - r,        r: r,       code: 'KeyS' },
      lob:    { x: c1, y: bottom - r * 3.3,  r: r,       code: 'KeyA' },
      jump:   { x: c2, y: bottom - r * 3.95, r: r,       code: 'KeyE' },
      // the same spot: RUN (hold) while you have the ball, SWITCH player when you don't
      run:    { x: c1 + r * 0.35, y: bottom - r * 5.6, r: r * 0.9, code: 'KeyW' },
      swap:   { x: c1 + r * 0.35, y: bottom - r * 5.6, r: r * 0.9, code: 'KeyQ' },
      ord1:   { x: left + o,       y: top + o, r: o, code: 'Digit1', order: 'ATTACK' },
      ord2:   { x: left + o * 3.4, y: top + o, r: o, code: 'Digit2', order: 'DEFEND' },
      ord3:   { x: left + o * 5.8, y: top + o, r: o, code: 'Digit3', order: 'PRESS' },
      pause:  { x: right - o, y: top + o, r: o, code: 'Escape' },
      // menus: only a back arrow in the top-left corner
      back:   { x: left + o * 1.2, y: top + o * 1.2, r: o * 1.2, code: 'Escape', tap: true }
    };
    // right thumb: the stick rests here (in a match it follows the thumb anywhere on the right)
    L.stickHome = { x: right - R * 1.75, y: bottom - R * 1.05 };   // in from the edge: easier for the right thumb
    // corner icons. In a match the Fullscreen button (render.js) sits under the pause button in the side strip.
    // In menus both sit beside the picture, or in the band above it (see resize), sized to fit.
    var cr = canvasRect(), inMatch = T.active && shownMode !== 'menu';
    var sideFree = cr ? cr.left : vw, topFree = cr ? cr.top : vh;
    if (inMatch) SKL.render.placeFsButton(vw - right, top + o * 2 + 8, Math.max(40, sideFree - (vw - right) - 4));
    else if (!T.active) {                // keyboard and mouse: top-right corner, in the band above the picture if there is one
      var kh = Math.min(22, topFree - 4);
      SKL.render.placeFsButton(6 + safe.r, topFree >= 20 ? Math.max(2, (topFree - kh) / 2) : 6 + safe.t, 160, topFree >= 20 ? kh : 0);
    }
    else if (sideFree >= ICON_COL) {
      var rs = Math.min(o * 1.2, (sideFree - 2 * m) / 2);
      L.btn.back = { x: left + rs, y: top + rs, r: rs, code: 'Escape', tap: true };
      SKL.render.placeFsButton(6 + safe.r, 6 + safe.t, sideFree - 12 - safe.r);
    } else {
      var rb = Math.max(10, Math.min(o * 1.2, (topFree - safe.t - 6) / 2));
      L.btn.back = { x: left + rb, y: safe.t + (topFree - safe.t) / 2, r: rb, code: 'Escape', tap: true };
      var fh = Math.min(22, topFree - safe.t - 6);
      SKL.render.placeFsButton(6 + safe.r, safe.t + Math.max(2, (topFree - safe.t - fh) / 2), 160, fh);
    }
  }

  // ---- which controls are showing
  function mode() {
    var sc = SKL.loop && SKL.loop.current && SKL.loop.current(), S = SKL.scenes;
    if (sc && sc === S.match && sc.match) {
      var mt = sc.match;
      if (mt.state === 'halftime' || mt.state === 'fulltime') return 'menu';
      return mt.watchMode ? 'watch' : 'game';
    }
    return 'menu';
  }
  // Who has the ball, seen from the human: 'me' (the player you control), 'gk' (your keeper holds it),
  // 'mate' (a team-mate: the buttons give him orders), 'opp' (the other team) or 'loose'.
  // Mirrors Match.humanControl.
  function situation() {
    var mt = SKL.scenes.match && SKL.scenes.match.match;
    if (!mt || !mt.ball || !mt.humanTeam) return 'loose';
    var ht = mt.humanTeam(), o = mt.ball.owner;
    if (!ht || !o) return 'loose';
    if (o.team !== ht) return 'opp';
    if (o === ht.user) return o.isGK ? 'gk' : 'me';
    return 'mate';
  }
  function visibleButtons(md) {
    var S = SKL.scenes, sc = SKL.loop.current();
    if (md === 'game') {
      var st = situation(), own = st === 'me' || st === 'gk';
      return ['shoot', 'pass', 'lob', 'jump', own ? 'run' : 'swap', 'ord1', 'ord2', 'ord3', 'pause'];
    }
    if (md === 'watch') return ['pause'];
    // menus: the back arrow, except where "back" means nothing (title, result, half time / full time)
    if (sc === S.title || sc === S.result || sc === S.match) return [];
    var ts = SKL.Tournament && SKL.Tournament.state;   // the cup is over, or results are coming in: back does nothing
    if (sc === S.tournament && ts && (ts.champion || ts.sim) && sc.view === 'main') return [];
    return ['back'];
  }
  var LABELS = {
    me:    { shoot: 'SHOOT', pass: 'PASS',   lob: 'LOB',   jump: 'JUMP' },
    gk:    { shoot: 'KICK',  pass: 'THROW',  lob: 'KICK',  jump: 'JUMP' },
    mate:  { shoot: 'SHOOT', pass: 'PASS',   lob: 'CROSS', jump: 'JUMP', sub: 'ORDER' },   // tells the team-mate on the ball
    opp:   { shoot: 'KICK',  pass: 'CHARGE', lob: 'SLIDE', jump: 'JUMP' },
    loose: { shoot: 'KICK',  pass: 'CHARGE', lob: 'SLIDE', jump: 'JUMP' }
  };
  function labelOf(id) {
    var l = LABELS[situation()];
    if (l[id]) return l[id];
    return { run: 'RUN', swap: 'SWITCH', ord1: 'ATK', ord2: 'DEF', ord3: 'PRS', pause: 'II',
             back: '\u2190' }[id];
  }
  function subLabelOf(id) {
    var l = LABELS[situation()];
    return l.sub && (id === 'shoot' || id === 'pass' || id === 'lob') ? l.sub : '';
  }
  T.situation = situation; T.visibleButtons = function () { return visibleButtons(mode()); }; T.labelOf = labelOf; T.layout = function () { return L; };   // for tests

  // ---- pointers
  var ptr = {};              // pointerId -> { kind: 'btn'|'stick'|'tap', id, ... }
  var stick = null;          // { id, ox, oy, x, y }
  var dirCodes = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
  var curDir = { x: 0, y: 0 }, running = false, repeatAt = 0;

  function hitButton(x, y) {
    var md = mode(), ids = visibleButtons(md), best = null, bd = 1e9;
    ids.forEach(function (id) {
      var b = L.btn[id], dd = Math.hypot(x - b.x, y - b.y);
      if (dd < b.r * 1.3 && dd < bd) { bd = dd; best = id; }
    });
    return best;
  }
  function canvasRect() { return SKL.render.view && document.getElementById('screen').getBoundingClientRect(); }

  var runBtn = false;
  function applyRun() { I.setKey('KeyW', running || runBtn); }
  function press(id) {
    if (id === 'run') { runBtn = true; applyRun(); return; }
    var b = L.btn[id];
    if (b.code) I.setKey(b.code, true);
  }
  function release(id) {
    if (id === 'run') { runBtn = false; applyRun(); return; }
    var b = L.btn[id]; if (b.code) I.setKey(b.code, false);
  }

  function setDir(x, y, run) {
    var md = mode();
    if (md !== 'game') run = false;
    if (x !== curDir.x || y !== curDir.y) {
      I.setKey(dirCodes.left, x < 0); I.setKey(dirCodes.right, x > 0);
      I.setKey(dirCodes.up, y < 0); I.setKey(dirCodes.down, y > 0);
      curDir = { x: x, y: y };
      repeatAt = performance.now() + 380;       // menus: hold the stick to scroll
    }
    if (run !== running) { running = run; applyRun(); }
  }
  function updateStick() {
    if (!stick) { setDir(0, 0, false); return; }
    var dx = stick.x - stick.ox, dy = stick.y - stick.oy, dist = Math.hypot(dx, dy), R = L.R;
    if (dist < R * 0.28) { setDir(0, 0, false); return; }
    var x = 0, y = 0;
    if (mode() === 'game') {           // 8 directions
      var a = Math.atan2(dy, dx), sec = Math.round(a / (Math.PI / 4));
      var dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
      var dd = dirs[(sec + 8) % 8]; x = dd[0]; y = dd[1];
    } else {                           // menus: 4 directions, the stronger axis wins
      if (Math.abs(dx) > Math.abs(dy)) x = dx > 0 ? 1 : -1; else y = dy > 0 ? 1 : -1;
    }
    setDir(x, y, dist >= R * 0.95);
  }

  function onDown(e) {
    if (e.target && e.target.id === 'fsbtn') return;   // the Fullscreen button handles its own touches
    if (e.pointerType === 'mouse' && !forced) return;
    if (!T.active) { T.active = true; resize(); }
    e.preventDefault();
    var x = e.clientX, y = e.clientY;
    if (portrait()) { ptr[e.pointerId] = { kind: 'none' }; return; }
    var id = hitButton(x, y);
    if (id && L.btn[id].tap) { ptr[e.pointerId] = { kind: 'icon', id: id }; return; }   // fires on release
    if (id) { ptr[e.pointerId] = { kind: 'btn', id: id }; press(id); return; }
    var md = mode(), cr = canvasRect();
    if (md === 'menu') {               // menus: a tap or a swipe, decided when the finger lifts
      ptr[e.pointerId] = { kind: 'gesture', x0: x, y0: y, x: x, y: y };
      return;
    }
    var onCanvas = cr && x >= cr.left && x <= cr.right && y >= cr.top && y <= cr.bottom;
    // the stick: anywhere on the right half in a match; in menus beside the screen (taps pick menu items) or on the
    // stick's own ring. In full screen the game picture is wider and the ring lies over it: a touch there is still the stick.
    var onRing = Math.hypot(x - L.stickHome.x, y - L.stickHome.y) <= L.R * 1.15;
    var stickZone = md === 'game' ? x > vw * 0.5 : (x > vw * 0.5 && (!onCanvas || x > cr.right || onRing));
    if (stickZone && !stick && md !== 'watch') {
      var R = L.R, ox = Math.min(Math.max(x, vw * 0.5 + R), vw - R - safe.r), oy = Math.min(Math.max(y, R), vh - R);
      if (md !== 'game') { ox = L.stickHome.x; oy = L.stickHome.y; }
      stick = { id: e.pointerId, ox: ox, oy: oy, x: x, y: y };
      ptr[e.pointerId] = { kind: 'stick' };
      updateStick();
      return;
    }
    if (onCanvas) {                    // a tap on the game screen, in logical 384x224 coordinates
      var lx = (x - cr.left) / cr.width * SKL.VIEW_W, ly = (y - cr.top) / cr.height * SKL.VIEW_H;
      ptr[e.pointerId] = { kind: 'tap', lx: lx, ly: ly };
      return;
    }
    ptr[e.pointerId] = { kind: 'none' };
  }
  function onMove(e) {
    var p = ptr[e.pointerId];
    if (!p) return;
    e.preventDefault();
    if (p.kind === 'gesture') { p.x = e.clientX; p.y = e.clientY; return; }
    if (p.kind === 'stick' && stick && stick.id === e.pointerId) { stick.x = e.clientX; stick.y = e.clientY; updateStick(); }
    else if (p.kind === 'btn') {       // slide the thumb from one button onto another
      var id = hitButton(e.clientX, e.clientY);
      if (id && id !== p.id && !L.btn[id].fullscreen && !L.btn[p.id].fullscreen) { release(p.id); p.id = id; press(id); }
    }
  }
  function onUp(e) {
    var p = ptr[e.pointerId];
    delete ptr[e.pointerId];
    goFullscreen();                    // pointerup counts as a user gesture on phones
    if (!p) return;
    e.preventDefault();
    if (p.kind === 'gesture' && e.type === 'pointerup') { gesture(p, e.clientX, e.clientY); return; }
    if (p.kind === 'icon') {
      if (e.type === 'pointerup' && hitButton(e.clientX, e.clientY) === p.id) { I.tapKey(L.btn[p.id].code); T.flashIcon = { id: p.id, t: performance.now() }; }
      return;
    }
    if (p.kind === 'btn') release(p.id); else if (p.kind === 'stick') { stick = null; updateStick(); }
    else if (p.kind === 'tap' && e.type === 'pointerup') { T.taps.push({ x: p.lx, y: p.ly }); }
  }

  // Menus: a short touch is a tap on the screen (scenes read it with tapIn); a longer slide is a swipe,
  // sent as an arrow key: swipe left = Right (next), right = Left, up = Down (next), down = Up.
  function gesture(p, x, y) {
    var dx = x - p.x0, dy = y - p.y0, far = Math.max(28, Math.min(vw, vh) * 0.08);
    if (Math.hypot(dx, dy) >= far) {
      if (Math.abs(dx) > Math.abs(dy)) I.tapKey(dx < 0 ? dirCodes.right : dirCodes.left);
      else I.tapKey(dy < 0 ? dirCodes.down : dirCodes.up);
      T.lastSwipe = { dx: dx, dy: dy, t: performance.now() };
      return;
    }
    var cr = canvasRect();
    if (cr && p.x0 >= cr.left && p.x0 <= cr.right && p.y0 >= cr.top && p.y0 <= cr.bottom) {
      T.taps.push({ x: (p.x0 - cr.left) / cr.width * SKL.VIEW_W, y: (p.y0 - cr.top) / cr.height * SKL.VIEW_H });
    }
  }

  // The first touch asks for fullscreen + landscape (Android). iPhones don't allow it:
  // there "Add to Home Screen" opens the game full screen.
  var askedFull = false;
  function goFullscreen() {
    if (askedFull || !T.active || forced) return;
    askedFull = true;
    var el = document.documentElement, d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) return;
    try {
      var pr = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen && el.webkitRequestFullscreen();
      if (pr && pr.then) pr.then(function () {
        if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
      }).catch(function () {});
    } catch (e) {}
  }

  window.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp, { passive: false });
  window.addEventListener('pointercancel', onUp, { passive: false });
  // no page scrolling, pinch zoom, double-tap zoom or long-press menus while playing
  ['touchstart', 'touchmove', 'touchend'].forEach(function (t) {
    document.addEventListener(t, function (e) { if (T.active) e.preventDefault(); }, { passive: false });
  });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('contextmenu', function (e) { if (T.active) e.preventDefault(); });
  // a real keyboard hides the touch controls again (touch-screen laptops)
  window.addEventListener('keydown', function (e) {
    if (T.active && !forced && e.isTrusted) { T.active = false; releaseAll(); resize(); }
  });
  window.addEventListener('resize', function () { resize(); setTimeout(resize, 150); });
  window.addEventListener('orientationchange', function () { setTimeout(resize, 150); });

  function releaseAll() {
    for (var k in ptr) if (ptr[k].kind === 'btn') release(ptr[k].id);
    ptr = {}; stick = null; setDir(0, 0, false);
  }
  // Leaving the browser or turning the phone upright pauses a running match.
  function autoPause() {
    if (T.active && mode() === 'game') {
      var mt = SKL.scenes.match.match;
      if (mt && mt.state !== 'halftime' && mt.state !== 'fulltime') I.tapKey('Escape');
    }
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) { releaseAll(); autoPause(); } });
  var wasPortrait = false;

  // Menus read taps with SKL.touch.tapIn(x, y, w, h); taps that nothing used are dropped after each tick.
  T.tapIn = function (x, y, w, h) {
    for (var i = 0; i < T.taps.length; i++) {
      var t = T.taps[i];
      if (t.x >= x && t.x < x + w && t.y >= y && t.y < y + h) { T.taps.splice(i, 1); return t; }
    }
    return null;
  };
  // A short buzz on a phone, only for big moments (super shots, super saves); buttons don't buzz.
  T.buzz = function (ms) {
    if (T.active && navigator.vibrate) try { navigator.vibrate(ms || 40); } catch (e) {}
  };
  var endTick = I.endTick;
  I.endTick = function () { endTick(); T.taps.length = 0; };

  // ---- drawing
  function circle(x, y, r, fill, stroke, lw) {
    cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { cx.fillStyle = fill; cx.fill(); }
    if (stroke) { cx.lineWidth = lw || 2; cx.strokeStyle = stroke; cx.stroke(); }
  }
  function label(txt, x, y, size, color) {
    cx.font = 'bold ' + Math.round(size) + 'px "Trebuchet MS", Arial, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.lineWidth = Math.max(1.5, size * 0.16); cx.strokeStyle = 'rgba(0,0,0,0.7)'; cx.strokeText(txt, x, y);
    cx.fillStyle = color; cx.fillText(txt, x, y);
  }
  var COL = {
    shoot: '#ff4a3a', pass: '#3aa0ff', lob: '#40d060', jump: '#ffc030', swap: '#c070ff', run: '#ffa040',
    back: '#ffffff', pause: '#ffffff',
    ord1: '#ff8040', ord2: '#40a0ff', ord3: '#ffe040'
  };
  function heldBtn(id) { for (var k in ptr) if (ptr[k].kind === 'btn' && ptr[k].id === id) return true; return false; }

  function draw() {
    requestAnimationFrame(draw);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, vw, vh);
    var md0 = mode();
    if ((md0 === 'menu') !== (shownMode === 'menu')) resize();   // menus and matches lay the screen out differently
    if (!T.active) return;
    var por = portrait();
    if (por !== wasPortrait) { wasPortrait = por; if (por) { releaseAll(); autoPause(); } }
    if (por) {
      cx.fillStyle = 'rgba(0,0,20,0.94)'; cx.fillRect(0, 0, vw, vh);
      var s = Math.min(vw, vh), px = vw / 2, py = vh / 2 - s * 0.12, pw = s * 0.22, ph = s * 0.38;
      var a = (Math.sin(performance.now() / 500) + 1) / 2 * Math.PI / 2;
      cx.save(); cx.translate(px, py); cx.rotate(-a);
      cx.lineWidth = 4; cx.strokeStyle = '#ffe040'; cx.strokeRect(-pw / 2, -ph / 2, pw, ph);
      cx.restore();
      label('TURN YOUR PHONE SIDEWAYS', vw / 2, vh / 2 + s * 0.22, Math.max(14, s * 0.055), '#ffffff');
      label('Street Kick League is played in landscape', vw / 2, vh / 2 + s * 0.32, Math.max(11, s * 0.035), '#a0c0ff');
      return;
    }
    var md = mode(), ids = visibleButtons(md);
    if ((md === 'menu') !== (shownMode === 'menu')) resize();   // menus use the whole width, matches leave room for the controls
    var ht = md === 'game' && SKL.scenes.match.match && SKL.scenes.match.match.humanTeam && SKL.scenes.match.match.humanTeam();
    // See-through: a faint tint, a coloured ring and the label; only a pressed button fills in.
    ids.forEach(function (id) {
      var b = L.btn[id], on = heldBtn(id), col = COL[id] || '#ffffff';
      var lit = on || (b.order && ht && ht.order === b.order);
      cx.globalAlpha = on ? 0.6 : lit ? 0.5 : 0.16;
      circle(b.x, b.y, b.r, col);
      cx.globalAlpha = on ? 0.95 : 0.6;
      circle(b.x, b.y, b.r, null, on ? '#ffffff' : col, Math.max(2, b.r * 0.07));
      cx.globalAlpha = on ? 1 : 0.8;
      var t = labelOf(id), sub = md === 'game' ? subLabelOf(id) : '';
      var size = b.r * (t.length > 5 ? 0.3 : t.length > 4 ? 0.34 : t.length > 2 ? 0.42 : 0.6);
      label(t, b.x, b.y + 1 - (sub ? size * 0.35 : 0), size, '#ffffff');
      if (sub) label(sub, b.x, b.y + size * 0.75, size * 0.55, '#ffff80');
      cx.globalAlpha = 1;
    });
    if (md !== 'game') return;         // menus and watch mode: no stick
    // stick: a faint ring, the knob shows where the thumb is
    var R = L.R, o = stick ? { x: stick.ox, y: stick.oy } : L.stickHome;
    cx.globalAlpha = stick ? 0.55 : 0.35;
    circle(o.x, o.y, R, 'rgba(255,255,255,0.08)', running ? '#ffa040' : '#ffffff', Math.max(2, R * 0.035));
    if (md === 'game') circle(o.x, o.y, R * 0.95, null, '#ffa040', 1);    // past this ring = run
    var kx = o.x, ky = o.y;
    if (stick) {
      var dx = stick.x - stick.ox, dy = stick.y - stick.oy, dd = Math.hypot(dx, dy), k = dd > R ? R / dd : 1;
      kx += dx * k; ky += dy * k;
    }
    cx.globalAlpha = stick ? 0.6 : 0.35;
    circle(kx, ky, R * 0.42, running ? '#ffa040' : '#ffffff', '#ffffff', 2);
    cx.globalAlpha = 0.9;
    if (running) label('RUN', kx, ky + 1, R * 0.2, '#000000');
    else if (!stick && md === 'game') label('MOVE', kx, ky + 1, R * 0.18, '#000000');
    cx.globalAlpha = 1;
  }

  // Help text in menus: keyboard keys become the touch buttons' names.
  T.hint = function (s) {
    if (!T.active) return s;
    return s.replace(/S \/ ENTER: OK/, 'OK: SELECT').replace(/ +F: FULLSCREEN +M: SOUND/, '   OR TAP AN ITEM')
      .replace(/S \/ ESC: BACK/, 'BACK: RETURN').replace(/A \/ ESC: BACK/, 'BACK: RETURN').replace(/ESC: RESUME/, 'BACK: RESUME')
      .replace(/\bS: /g, 'OK: ').replace(/\bD: /g, 'CAPT: ').replace(/\bA: /g, 'BACK: ').replace(/ARROWS/g, 'STICK');
  };

  resize();
  requestAnimationFrame(draw);
})();
