// Rendering: a low-res buffer canvas (384x224) scaled to fit any window,
// plus a small bitmap font so text stays crisp pixel art.
(function () {
  var W = SKL.VIEW_W, H = SKL.VIEW_H;
  var screen = document.getElementById('screen');
  var sctx = screen.getContext('2d');
  // The buffer has 2x the logical resolution: all game code draws in 384x224
  // logical units, while sprites and the ball are drawn with 2x pixel detail.
  var RES = 2;
  var buffer = document.createElement('canvas');
  buffer.width = W * RES; buffer.height = H * RES;
  var ctx = buffer.getContext('2d');
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  ctx.imageSmoothingEnabled = false;

  var view = { cssW: W, cssH: H, scale: 1 };

  // ---- Fit to any screen size -------------------------------------------
  function fit() {
    var ww = window.innerWidth || document.documentElement.clientWidth || W;
    var wh = window.innerHeight || document.documentElement.clientHeight || H;
    var dpr0 = window.devicePixelRatio || 1;
    // scale relative to the logical 384x224 screen; snap to whole multiples of the
    // 2x buffer (in device pixels) when there is room, so pixels stay crisp
    var scale = Math.min(ww / W, wh / H);
    if (scale >= 2) scale = Math.floor(scale);   // whole logical-pixel multiples stay crisp
    if (scale <= 0) scale = 1;
    var cssW = Math.floor(W * scale), cssH = Math.floor(H * scale);
    var dpr = window.devicePixelRatio || 1;
    screen.style.width = cssW + 'px';
    screen.style.height = cssH + 'px';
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
    '\u25B6': [16,24,28,30,28,24,16], '\u2665': [0,10,31,31,14,4,0]
  };
  // Letters with marks (Turkish & others): base glyph + extra pixels.
  var MARKS = {
    '\u00C7': ['C', 'cedilla'], '\u015E': ['S', 'cedilla'], '\u011E': ['G', 'breve'],
    '\u00D6': ['O', 'umlaut'], '\u00DC': ['U', 'umlaut'], '\u0130': ['I', 'dot'],
    '\u00C4': ['A', 'umlaut'], '\u00C9': ['E', 'acute'], '\u00C1': ['A', 'acute'],
    '\u00D3': ['O', 'acute'], '\u00DA': ['U', 'acute'], '\u00CD': ['I', 'acute'],
    '\u00D1': ['N', 'breve'], '\u0141': ['L', 'none'], '\u00D8': ['O', 'none'],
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
    toggleFullscreen: toggleFullscreen,
    text: text,
    textWidth: textWidth,
    rect: rect,
    box: box,
    clear: function (color) { rect(0, 0, W, H, color || '#000'); }
  };
})();
