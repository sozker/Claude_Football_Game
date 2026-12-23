// Rendering: a low-res buffer canvas (384x224) scaled to fit any window,
// plus a small bitmap font so text stays crisp pixel art.
(function () {
  var W = SKL.VIEW_W, H = SKL.VIEW_H;
  var screen = document.getElementById('screen');
  var sctx = screen.getContext('2d');
  // The buffer has 2x the logical resolution: all game code draws in 384x224
  // logical units, while sprites and the ball are drawn with 2x pixel detail.
  // The buffer has 4x the logical resolution (setRes can change it): all game code draws in 384x224 logical
  // units, while sprites, the ball and names are drawn with 4x pixel detail.
  var RES = 4;
  var buffer = document.createElement('canvas');
  buffer.width = W * RES; buffer.height = H * RES;
  var ctx = buffer.getContext('2d');
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  ctx.imageSmoothingEnabled = false;
  function setRes(n) {
    if (n === RES) return;
    RES = n;
    buffer.width = W * RES; buffer.height = H * RES;      // (resizing resets the context state)
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.imageSmoothingEnabled = false;
    SKL.render.RES = RES;
  }

  var view = { cssW: W, cssH: H, scale: 1, sideReserve: 0, topReserve: 0 };

  // ---- Fit to any screen size -------------------------------------------
  function fit() {
    var ww = window.innerWidth || document.documentElement.clientWidth || W;
    var wh = window.innerHeight || document.documentElement.clientHeight || H;
    var dpr0 = window.devicePixelRatio || 1;
    // scale relative to the logical 384x224 screen; snap to whole multiples of the
    // 2x buffer (in device pixels) when there is room, so pixels stay crisp
    // touch mode: keep a strip free at each side for the on-screen controls (touch.js sets view.sideReserve)
    var side = Math.floor(ww * (view.sideReserve || 0)), top = view.topReserve || 0;
    var scale = Math.min((ww - 2 * side) / W, (wh - top) / H);
    if (scale >= 2) scale = Math.floor(scale);   // whole logical-pixel multiples stay crisp
    if (scale <= 0) scale = 1;
    var cssW = Math.floor(W * scale), cssH = Math.floor(H * scale);
    var dpr = window.devicePixelRatio || 1;
    screen.style.width = cssW + 'px';
    screen.style.height = cssH + 'px';
    // touch menus on 16:9 phones: a band above the picture for the back arrow and the Fullscreen button
    // (the page centres the canvas; a top margin of m moves it down by m / 2)
    screen.style.marginTop = top && 2 * top > wh - cssH ? (2 * top - (wh - cssH)) + 'px' : '0px';
    screen.width = Math.max(1, Math.round(cssW * dpr));
    screen.height = Math.max(1, Math.round(cssH * dpr));
    sctx.imageSmoothingEnabled = false;
    view.cssW = cssW; view.cssH = cssH; view.scale = scale;
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 100); });
  document.addEventListener('fullscreenchange', fit);
  document.addEventListener('webkitfullscreenchange', fit);
  fit();

  function present() {
    sctx.imageSmoothingEnabled = false;
    sctx.fillStyle = '#000';
    sctx.fillRect(0, 0, screen.width, screen.height);
    sctx.drawImage(buffer, 0, 0, buffer.width, buffer.height, 0, 0, screen.width, screen.height);
  }

  function toggleFullscreen() {
    var d = document, el = d.documentElement;
    try {
      if (!(d.fullscreenElement || d.webkitFullscreenElement)) {
        if (el.requestFullscreen) el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (d.exitFullscreen) d.exitFullscreen();
        else if (d.webkitExitFullscreen) d.webkitExitFullscreen();
      }
    } catch (e) { /* not allowed – ignore */ }
    setTimeout(fit, 150);
  }

  // ---- Fullscreen button (every screen) + keep the screen awake while fullscreen ----
  // A small HTML button in the top-right corner: "Fullscreen" / "Exit Fullscreen". Hidden where the browser
  // has no fullscreen (iPhone Safari: there "Add to Home Screen" gives a full-screen game).
  function isFull() { var d = document; return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  var fsBtn = null;
  function makeFsButton() {
    var d = document;
    if (!(d.fullscreenEnabled || d.webkitFullscreenEnabled) || !d.body) return;
    fsBtn = d.createElement('button');
    fsBtn.id = 'fsbtn';
    fsBtn.type = 'button';
    fsBtn.tabIndex = -1;                               // keys stay with the game
    fsBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); });
    // pointerup, not click: touch.js cancels touchstart, which stops phones from sending clicks
    fsBtn.addEventListener('pointerup', function (e) {
      e.preventDefault(); e.stopPropagation();
      toggleFullscreen();
      var c = d.getElementById('screen'); if (c && c.focus) c.focus();
    });
    d.body.appendChild(fsBtn);
    fsLabel();
    // with a mouse it fades out after 3 s without movement (it can lie over the HUD), and comes back on a move
    var idleT = null;
    function wake(e) {
      if (e && e.pointerType && e.pointerType !== 'mouse') return;
      fsBtn.classList.remove('idle');
      clearTimeout(idleT);
      idleT = setTimeout(function () { if (!(SKL.touch && SKL.touch.active)) fsBtn.classList.add('idle'); }, 3000);
    }
    window.addEventListener('pointermove', wake);
    wake();
  }
  function fsLabel() { if (fsBtn) { fsBtn.textContent = isFull() ? 'Exit Fullscreen' : 'Fullscreen'; if (lastPlace) placeFsButton.apply(null, lastPlace); } }
  // touch.js places it (right/top in CSS px) and says how wide it may be (maxW): the font shrinks to fit,
  // and "Exit Fullscreen" goes onto two lines when one is too wide
  var lastPlace = null;
  function placeFsButton(right, top, maxW, maxH) {
    lastPlace = [right, top, maxW, maxH];
    if (!fsBtn) return;
    var st = fsBtn.style, label = fsBtn.textContent || 'Fullscreen';
    maxW = maxW || 160;
    var cw = 0.62, padX = 12;                          // monospace: about 0.62 em a character
    var fs = Math.max(8, Math.min(11, Math.floor((maxW - padX) / (10 * cw))));
    var oneLine = label.length * cw * fs + padX <= maxW;
    if (!oneLine && maxH && maxH < fs * 2.4 + 6) {      // no room for two lines: smaller, on one line
      fs = Math.max(7, Math.min(fs, Math.floor((maxW - padX) / (label.length * cw)))); oneLine = true;
    }
    st.fontSize = fs + 'px';
    st.whiteSpace = oneLine ? 'nowrap' : 'normal';
    st.maxWidth = Math.floor(maxW) + 'px';
    st.padding = (fs > 9 ? 3 : 2) + 'px ' + (fs > 9 ? 6 : 4) + 'px';
    st.right = Math.round(right) + 'px';
    st.top = Math.round(top) + 'px';
  }

  // Screen Wake Lock: phones dim and lock the screen when nobody touches it (e.g. watching CPU vs CPU).
  // While the game is fullscreen we hold a wake lock; the browser drops it when the tab is hidden,
  // so it is asked for again when the page comes back.
  var wakeLock = null;
  function wantWake() { return isFull() && document.visibilityState === 'visible'; }
  function syncWake() {
    var nav = navigator;
    if (wantWake()) {
      if (wakeLock || !(nav.wakeLock && nav.wakeLock.request)) return;
      wakeLock = 'pending';
      nav.wakeLock.request('screen').then(function (lock) {
        if (!wantWake()) { lock.release().catch(function () {}); wakeLock = null; return; }
        wakeLock = lock;
        lock.addEventListener('release', function () { if (wakeLock === lock) wakeLock = null; });
      }).catch(function () { wakeLock = null; });
    } else if (wakeLock && wakeLock !== 'pending') {
      var l = wakeLock; wakeLock = null;
      l.release().catch(function () {});
    }
  }
  function onFullChange() { fsLabel(); syncWake(); }
  document.addEventListener('fullscreenchange', onFullChange);
  document.addEventListener('webkitfullscreenchange', onFullChange);
  document.addEventListener('visibilitychange', syncWake);
  if (document.body) makeFsButton();                  // scripts run at the end of <body>
  else document.addEventListener('DOMContentLoaded', makeFsButton);

  // ---- 5x7 bitmap font ---------------------------------------------------
  var G = {
    'A': [14,17,17,31,17,17,17], 'B': [30,17,17,30,17,17,30], 'C': [14,17,16,16,16,17,14],
    'D': [30,17,17,17,17,17,30], 'E': [31,16,16,30,16,16,31], 'F': [31,16,16,30,16,16,16],
    'G': [14,17,16,23,17,17,15], 'H': [17,17,17,31,17,17,17], 'I': [14,4,4,4,4,4,14],
    'J': [7,2,2,2,2,18,12], 'K': [17,18,20,24,20,18,17], 'L': [16,16,16,16,16,16,31],
    'M': [17,27,21,21,17,17,17], 'N': [17,17,25,21,19,17,17], 'O': [14,17,17,17,17,17,14],
    'P': [30,17,17,30,16,16,16], 'Q': [14,17,17,17,21,18,13], 'R': [30,17,17,30,20,18,17],
    'S': [15,16,16,14,1,1,30], 'T': [31,4,4,4,4,4,4], 'U': [17,17,17,17,17,17,14],
    'V': [17,17,17,17,17,10,4], 'W': [17,17,17,21,21,21,10], 'X': [17,17,10,4,10,17,17],
    'Y': [17,17,10,4,4,4,4], 'Z': [31,1,2,4,8,16,31],
    '0': [14,17,19,21,25,17,14], '1': [4,12,4,4,4,4,14], '2': [14,17,1,2,4,8,31],
    '3': [31,2,4,2,1,17,14], '4': [2,6,10,18,31,2,2], '5': [31,16,30,1,1,17,14],
    '6': [6,8,16,30,17,17,14], '7': [31,1,2,4,8,8,8], '8': [14,17,17,14,17,17,14],
    '9': [14,17,17,15,1,2,12],
    ' ': [0,0,0,0,0,0,0], '!': [4,4,4,4,4,0,4], '?': [14,17,1,2,4,0,4],
    '.': [0,0,0,0,0,12,12], ',': [0,0,0,0,12,4,8], ':': [0,12,12,0,12,12,0],
    '-': [0,0,0,31,0,0,0], '/': [1,1,2,4,8,16,16], "'": [4,4,8,0,0,0,0],
    '+': [0,4,4,31,4,4,0], '(': [2,4,8,8,8,4,2], ')': [8,4,2,2,2,4,8],
    '>': [8,4,2,1,2,4,8], '<': [2,4,8,16,8,4,2], '%': [24,25,2,4,8,19,3],
    '*': [0,4,21,14,21,4,0], '=': [0,0,31,0,31,0,0], '#': [10,10,31,10,31,10,10],
    '&': [12,18,20,8,21,18,13], '"': [10,10,0,0,0,0,0],
    '\u2191': [4,14,21,4,4,4,4], '\u2193': [4,4,4,4,21,14,4],
    '\u2190': [0,4,8,31,8,4,0], '\u2192': [0,4,2,31,2,4,0],
    '\u25B6': [16,24,28,30,28,24,16], '\u25C0': [1,3,7,15,7,3,1], '\u25B2': [0,4,14,31,0,0,0], '\u25BC': [0,0,0,31,14,4,0], '\u2665': [0,10,31,31,14,4,0]
  };
  // Letters with marks (Turkish & others): base glyph + extra pixels.
  var MARKS = {
    '\u00C7': ['C', 'cedilla'], '\u015E': ['S', 'cedilla'], '\u011E': ['G', 'breve'],
    '\u00D6': ['O', 'umlaut'], '\u00DC': ['U', 'umlaut'], '\u0130': ['I', 'dot'],
    '\u00C4': ['A', 'umlaut'], '\u00C9': ['E', 'acute'], '\u00C1': ['A', 'acute'],
    '\u00D3': ['O', 'acute'], '\u00DA': ['U', 'acute'], '\u00CD': ['I', 'acute'],
    '\u00D1': ['N', 'tilde'], '\u0141': ['L', 'none'], '\u00D8': ['O', 'none'],
    '\u00C3': ['A', 'tilde'], '\u00D5': ['O', 'tilde'], '\u00C0': ['A', 'grave'], '\u00C8': ['E', 'grave'],
    '\u00CC': ['I', 'grave'], '\u00D2': ['O', 'grave'], '\u00D9': ['U', 'grave'], '\u00C2': ['A', 'circ'],
    '\u00CA': ['E', 'circ'], '\u00D4': ['O', 'circ'], '\u00CB': ['E', 'umlaut'], '\u00CF': ['I', 'umlaut'],
    '\u014C': ['O', 'macron'], '\u016A': ['U', 'macron']
  };

  function normalizeChar(c) {
    if (c === '\u0131') return 'I';        // dotless i
    if (c === '\u0130') return '\u0130';   // capital dotted I
    var u = c.toUpperCase();
    if (u.length !== 1) u = u.charAt(0);
    return u;
  }

  function drawChar(c, x, y, s, color) {
    var mark = MARKS[c];
    var g = G[mark ? mark[0] : c];
    if (!g) g = G['?'];
    ctx.fillStyle = color;
    for (var r = 0; r < 7; r++) {
      var row = g[r];
      if (!row) continue;
      for (var b = 0; b < 5; b++) {
        if (row & (16 >> b)) ctx.fillRect(x + b * s, y + r * s, s, s);
      }
    }
    if (mark) {
      var m = mark[1];
      if (m === 'umlaut') { ctx.fillRect(x + 1 * s, y - 2 * s, s, s); ctx.fillRect(x + 3 * s, y - 2 * s, s, s); }
      else if (m === 'dot') { ctx.fillRect(x + 2 * s, y - 2 * s, s, s); }
      else if (m === 'acute') { ctx.fillRect(x + 3 * s, y - 2 * s, s, s); }
      else if (m === 'breve') { ctx.fillRect(x + 1 * s, y - 2 * s, 3 * s, s); }
      else if (m === 'macron') { ctx.fillRect(x + 1 * s, y - 2 * s, 3 * s, s); }
      else if (m === 'grave') { ctx.fillRect(x + 1 * s, y - 2 * s, s, s); }
      else if (m === 'tilde') { ctx.fillRect(x + 1 * s, y - 2 * s, s, s); ctx.fillRect(x + 2 * s, y - 3 * s, s, s); ctx.fillRect(x + 3 * s, y - 2 * s, s, s); }
      else if (m === 'circ') { ctx.fillRect(x + 1 * s, y - 2 * s, s, s); ctx.fillRect(x + 2 * s, y - 3 * s, s, s); ctx.fillRect(x + 3 * s, y - 2 * s, s, s); }
      else if (m === 'cedilla') { ctx.fillRect(x + 2 * s, y + 7 * s, s, s); ctx.fillRect(x + 1 * s, y + 8 * s, s, s); }
    }
  }

  function textWidth(str, s) {
    s = s || 1;
    return str.length * 6 * s - s;
  }

  // opts: { scale, align: 'left'|'center'|'right', shadow: color|false }
  function text(str, x, y, color, opts) {
    str = String(str);
    opts = opts || {};
    var s = opts.scale || 1;
    var w = textWidth(str, s);
    if (opts.align === 'center') x -= Math.floor(w / 2);
    else if (opts.align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    var shadow = opts.shadow === undefined ? '#000' : opts.shadow;
    for (var pass = shadow ? 0 : 1; pass < 2; pass++) {
      var cx = x;
      for (var i = 0; i < str.length; i++) {
        var c = normalizeChar(str.charAt(i));
        if (pass === 0) drawChar(c, cx + s, y + s, s, shadow);
        else drawChar(c, cx, y, s, color || '#fff');
        cx += 6 * s;
      }
    }
    return w;
  }

  // Mixed-case name text (e.g. "Kane", "Çalhanoğlu"): a little smaller than the bitmap font.
  // Drawn once with the system font at buffer resolution, snapped to hard pixels and outlined,
  // then cached, so it stays crisp like the rest of the pixel art.
  var NAME_FONT = 'bold 13px Verdana, Tahoma, "DejaVu Sans", Arial, sans-serif';
  var nameCache = {};
  function hexToRgb(c) {
    if (c.charAt(0) === '#') { var n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    var m = c.match(/\d+/g); return [+m[0], +m[1], +m[2]];
  }
  // k: size factor (1 = the usual name size; 1.5 gives capitals as tall as the 7-px bitmap font)
  function nameCanvas(str, color, outline, k) {
    k = k || 1;
    var NR = RES, f = NR / 2;                 // built at the buffer's resolution (f = 2 on the 4x buffer)
    var key = str + '|' + color + '|' + outline + '|' + NR + (k !== 1 ? '|' + k : '');
    if (nameCache[key]) return nameCache[key];
    var font = NAME_FONT.replace('13px', Math.round(13 * f * k) + 'px');
    var m = document.createElement('canvas').getContext('2d');
    m.font = font;
    var w = Math.ceil(m.measureText(str).width) + 6 * f, h = Math.ceil(18 * f * k);
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d');
    g.font = font; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    g.fillText(str, 3 * f, Math.round(13 * f * k));
    var img = g.getImageData(0, 0, w, h), d = img.data, on = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) on[i] = d[i * 4 + 3] >= 120 ? 1 : 0;
    var col = hexToRgb(color), oc = outline ? hexToRgb(outline) : null;
    function near(x, y) {                     // outline: half a logical pixel thick at any resolution
      for (var dy = -f; dy <= f; dy++) for (var dx = -f; dx <= f; dx++) {
        if (dy === -f && dx > 0) continue;    // (the old 1-px outline skipped the top-right corners; keep its shape)
        var xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && on[yy * w + xx]) return true;
      }
      return false;
    }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var j = y * w + x, o = j * 4, c = null;
      if (on[j]) c = col;
      else if (oc && near(x, y)) c = oc;
      if (c) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; } else d[o + 3] = 0;
    }
    g.putImageData(img, 0, 0);
    return (nameCache[key] = cv);
  }
  function nameWidth(str, k) { return (nameCanvas(str, '#ffffff', '#000000', k).width - 3 * RES) / RES; }
  // y = top of the text in logical pixels (same convention as text())
  function nameText(str, x, y, color, opts) {
    opts = opts || {};
    var cv = nameCanvas(String(str), color || '#ffffff', opts.outline === false ? null : (opts.outline || '#101018'), opts.size);
    var NR = RES, pad = 1.5, w = cv.width / NR, tw = (cv.width - 3 * NR) / NR;   // 1.5 logical px of padding each side
    var lx = opts.align === 'center' ? x - tw / 2 : opts.align === 'right' ? x - tw : x;
    ctx.drawImage(cv, Math.round((lx - pad) * NR) / NR, Math.round((y - pad) * NR) / NR, w, cv.height / NR);
    return tw;
  }

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function box(x, y, w, h, fill, border) {
    rect(x, y, w, h, border || '#fff');
    rect(x + 1, y + 1, w - 2, h - 2, '#000');
    rect(x + 2, y + 2, w - 4, h - 4, fill || '#102050');
  }

  SKL.render = {
    ctx: ctx,
    RES: RES,
    view: view,
    fit: fit,
    present: present,
    toggleFullscreen: toggleFullscreen, placeFsButton: placeFsButton,
    setRes: setRes,
    text: text,
    textWidth: textWidth,
    nameText: nameText,
    nameWidth: nameWidth,
    rect: rect,
    box: box,
    clear: function (color) { rect(0, 0, W, H, color || '#000'); }
  };
})();
