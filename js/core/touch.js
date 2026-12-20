// On-screen touch controls for phones and tablets.
// Layout (landscape): the direction stick is on the RIGHT, the action buttons on the LEFT.
// Every control presses the same key code as the keyboard (SKL.input.setKey), so the game,
// the menus and the self-test see exactly the same input either way.
// The controls appear on touch screens (or with #touch in the URL) and hide again when a key is pressed.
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
    SKL.render.view.sideReserve = T.active ? 0.14 : 0;
    SKL.render.fit();
    layout();
  }

  // ---- control positions (CSS px). r = button radius, R = stick radius.
  var L = {};
  function layout() {
    var m = Math.max(8, Math.min(vw, vh) * 0.025);
    var bar = vw * 0.14 - safe.l;                       // the free strip beside the game screen
    var r = Math.max(20, Math.min(40, (bar - m) / 4.3, vh / 14));
    var R = Math.max(34, Math.min(70, bar * 0.45, vh * 0.15));
    var left = m + safe.l, right = vw - m - safe.r, bottom = vh - m - safe.b, top = m + safe.t;
    // left thumb: two columns, SHOOT (the big one) bottom right, nearest the thumb's natural arc
    var c1 = left + r, c2 = left + r * 3.25;
    L.r = r; L.R = R; L.m = m;
    var o = r * 0.62;
    L.btn = {
      shoot:  { x: c2, y: bottom - r * 1.55, r: r * 1.12, code: 'KeyD' },
      pass:   { x: c1, y: bottom - r,        r: r,        code: 'KeyS' },
      lob:    { x: c1, y: bottom - r * 3.3,  r: r,        code: 'KeyA' },
      jump:   { x: c2, y: bottom - r * 3.95, r: r,        code: 'KeyE' },
      swap:   { x: c1 + r * 0.2, y: bottom - r * 5.6, r: r * 0.78, code: 'KeyQ' },
      ord1:   { x: left + o, y: top + o,           r: o, code: 'Digit1', order: 'ATTACK' },
      ord2:   { x: left + o, y: top + o * 3.35,    r: o, code: 'Digit2', order: 'DEFEND' },
      ord3:   { x: left + o, y: top + o * 5.7,     r: o, code: 'Digit3', order: 'PRESS' },
      pause:  { x: right - r * 0.7, y: top + r * 0.7, r: r * 0.7, code: 'Escape' },
      // menus
      ok:     { x: c2, y: bottom - r * 1.55, r: r * 1.12, code: 'Enter' },
      back:   { x: c1, y: bottom - r,        r: r,        code: 'Escape' },
      capt:   { x: c2, y: bottom - r * 3.95, r: r,        code: 'KeyD' },
      full:   { x: right - r * 0.7, y: top + r * 0.7, r: r * 0.7, fullscreen: true }
    };
    // right thumb: the stick rests here (in a match it follows the thumb anywhere on the right)
    L.stickHome = { x: right - R * 1.05, y: bottom - R * 1.15 };
  }

  // ---- which controls are showing
  function mode() {
    var sc = SKL.loop && SKL.loop.current(), S = SKL.scenes;
    if (sc && sc === S.match && sc.match) {
      var mt = sc.match;
      if (mt.state === 'halftime' || mt.state === 'fulltime') return 'menu';
      return mt.watchMode ? 'watch' : 'game';
    }
    return 'menu';
  }
  function visibleButtons(md) {
    var S = SKL.scenes, sc = SKL.loop.current();
    if (md === 'game') return ['shoot', 'pass', 'lob', 'jump', 'swap', 'ord1', 'ord2', 'ord3', 'pause'];
    if (md === 'watch') return ['pause'];
    var list = ['ok', 'back', 'full'];
    if (sc === S.lineup || (sc === S.pause && sc.view === 'subs')) list.push('capt');   // D = make captain
    return list;
  }
  function labelOf(id) {
    var mt = SKL.scenes.match && SKL.scenes.match.match;
    var att = true;
    if (mt && mt.ball) { var o = mt.ball.owner, ht = mt.humanTeam && mt.humanTeam(); att = !!(o && ht && o.team === ht); }
    return {
      shoot: 'SHOOT', pass: att ? 'PASS' : 'CHARGE', lob: att ? 'LOB' : 'SLIDE', jump: 'JUMP', swap: 'SWITCH',
      ord1: 'ATK', ord2: 'DEF', ord3: 'PRS', pause: 'II', ok: 'OK', back: 'BACK', capt: 'CAPT', full: 'FULL'
    }[id];
  }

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

  function press(id) {
    var b = L.btn[id];
    if (b.code) I.setKey(b.code, true);
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
  }
  function release(id) { var b = L.btn[id]; if (b.code) I.setKey(b.code, false); }

  function setDir(x, y, run) {
    var md = mode();
    if (md !== 'game') run = false;
    if (x !== curDir.x || y !== curDir.y) {
      I.setKey(dirCodes.left, x < 0); I.setKey(dirCodes.right, x > 0);
      I.setKey(dirCodes.up, y < 0); I.setKey(dirCodes.down, y > 0);
      curDir = { x: x, y: y };
      repeatAt = performance.now() + 380;       // menus: hold the stick to scroll
    }
    if (run !== running) { I.setKey('KeyW', run); running = run; }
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
    if (e.pointerType === 'mouse' && !forced) return;
    if (!T.active) { T.active = true; resize(); }
    e.preventDefault();
    var x = e.clientX, y = e.clientY;
    if (portrait()) { ptr[e.pointerId] = { kind: 'none' }; return; }
    var id = hitButton(x, y);
    if (id) { ptr[e.pointerId] = { kind: 'btn', id: id }; press(id); return; }
    var md = mode(), cr = canvasRect();
    var onCanvas = cr && x >= cr.left && x <= cr.right && y >= cr.top && y <= cr.bottom;
    // the stick: anywhere on the right half in a match; in menus only beside the screen (taps pick menu items)
    var stickZone = md === 'game' ? x > vw * 0.5 : (x > vw * 0.5 && (!onCanvas || x > cr.right));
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
    if (p.kind === 'btn') {
      release(p.id);
      if (L.btn[p.id].fullscreen && e.type === 'pointerup') SKL.render.toggleFullscreen();
    } else if (p.kind === 'stick') { stick = null; updateStick(); }
    else if (p.kind === 'tap' && e.type === 'pointerup') { T.taps.push({ x: p.lx, y: p.ly }); }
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
    shoot: '#ff4a3a', pass: '#3aa0ff', lob: '#40d060', jump: '#ffc030', swap: '#c070ff',
    ok: '#40d060', back: '#ff6a4a', capt: '#ffc030', pause: '#ffffff', full: '#ffffff',
    ord1: '#ff8040', ord2: '#40a0ff', ord3: '#ffe040'
  };
  function heldBtn(id) { for (var k in ptr) if (ptr[k].kind === 'btn' && ptr[k].id === id) return true; return false; }

  function draw() {
    requestAnimationFrame(draw);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, vw, vh);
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
    var ht = md === 'game' && SKL.scenes.match.match && SKL.scenes.match.match.humanTeam && SKL.scenes.match.match.humanTeam();
    ids.forEach(function (id) {
      var b = L.btn[id], on = heldBtn(id), col = COL[id] || '#ffffff';
      var lit = on || (b.order && ht && ht.order === b.order);
      circle(b.x, b.y, b.r, lit ? col : 'rgba(0,0,0,0.38)', on ? '#ffffff' : col, Math.max(2, b.r * 0.09));
      if (lit && !on) circle(b.x, b.y, b.r * 0.82, 'rgba(0,0,0,0.35)');
      var t = labelOf(id), size = b.r * (t.length > 4 ? 0.36 : t.length > 2 ? 0.44 : 0.62);
      label(t, b.x, b.y + 1, size, on ? '#000000' : '#ffffff');
    });
    if (md === 'watch') return;
    // stick
    var R = L.R, o = stick ? { x: stick.ox, y: stick.oy } : L.stickHome;
    circle(o.x, o.y, R, 'rgba(0,0,0,0.3)', running ? '#ffa040' : 'rgba(255,255,255,0.55)', Math.max(2, R * 0.05));
    if (md === 'game') circle(o.x, o.y, R * 0.95, null, 'rgba(255,160,64,0.35)', 1);    // past this ring = run
    var kx = o.x, ky = o.y;
    if (stick) {
      var dx = stick.x - stick.ox, dy = stick.y - stick.oy, dd = Math.hypot(dx, dy), k = dd > R ? R / dd : 1;
      kx += dx * k; ky += dy * k;
    }
    circle(kx, ky, R * 0.45, stick ? (running ? '#ffa040' : 'rgba(255,255,255,0.85)') : 'rgba(255,255,255,0.4)', '#ffffff', 2);
    if (running) label('RUN', kx, ky + 1, R * 0.22, '#000000');
    else if (!stick) label(md === 'game' ? 'MOVE' : '', kx, ky + 1, R * 0.2, '#000000');
    // menus: holding the stick scrolls
    if (md !== 'game' && (curDir.x || curDir.y) && performance.now() >= repeatAt) {
      if (curDir.x) I.tapKey(curDir.x < 0 ? dirCodes.left : dirCodes.right);
      if (curDir.y) I.tapKey(curDir.y < 0 ? dirCodes.up : dirCodes.down);
      repeatAt = performance.now() + 130;
    }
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
