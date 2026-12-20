// Keyboard input. Game code asks for logical actions ("shoot", "up"...),
// never raw keys, so keys can be remapped or a 2nd player added later.
(function () {
  var KEYMAP = {
    up: ['ArrowUp', 'Pad1Up'],
    down: ['ArrowDown', 'Pad1Down'],
    left: ['ArrowLeft', 'Pad1Left'],
    right: ['ArrowRight', 'Pad1Right'],
    longPass: ['KeyA', 'Pad1Y'],   // with ball: lofted pass | without: sliding tackle
    shortPass: ['KeyS', 'Pad1X'],  // with ball: ground pass  | without: shoulder charge / punch
    shoot: ['KeyD', 'Pad1A'],
    run: ['KeyW', 'Pad1RB'],
    jump: ['KeyE', 'Pad1B'],
    order1: ['Digit1'],
    order2: ['Digit2'],
    order3: ['Digit3'],
    switchPlayer: ['KeyQ', 'Pad1LB'],     // control the teammate closest to the ball
    // player 2 (2-player modes): numpad, or the first gamepad
    p2Up: ['Numpad8', 'Pad0Up'], p2Down: ['Numpad5', 'Numpad2', 'Pad0Down'],
    p2Left: ['Numpad4', 'Pad0Left'], p2Right: ['Numpad6', 'Pad0Right'],
    p2LongPass: ['Numpad1', 'Pad0Y'], p2ShortPass: ['NumpadDecimal', 'Numpad0', 'Pad0X'], p2Shoot: ['Numpad3', 'Pad0A'],
    p2Run: ['Numpad7', 'Pad0RB'], p2Jump: ['Numpad9', 'Pad0B'], p2SwitchPlayer: ['NumpadAdd', 'Pad0LB'],
    pause: ['Escape', 'KeyP', 'Pad0Start', 'Pad1Start'],
    confirm: ['Enter', 'KeyS', 'Space', 'Pad0A', 'Pad1A'],
    back: ['Escape', 'KeyA', 'Backspace', 'Pad0B', 'Pad1B'],
    fullscreen: ['KeyF'],
    mute: ['KeyM'],
    debug: ['F2']
  };

  var held = {};        // code -> bool
  var pressed = {};     // code -> bool (since last consume)
  var PREVENT = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1, Backspace: 1, F2: 1 };

  // Gamepads (standard mapping) become virtual key codes: pad 0 = player 2, pad 1 = player 1.
  var PAD_BUTTONS = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 7: 'RB', 9: 'Start', 12: 'Up', 13: 'Down', 14: 'Left', 15: 'Right' };
  function pollPads() {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var n = 0; n < 2; n++) {
      var gp = pads && pads[n], pre = 'Pad' + n, now = {};
      if (gp) {
        for (var b in PAD_BUTTONS) if (gp.buttons[b] && gp.buttons[b].pressed) now[pre + PAD_BUTTONS[b]] = true;
        var ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
        if (ax < -0.5) now[pre + 'Left'] = true; if (ax > 0.5) now[pre + 'Right'] = true;
        if (ay < -0.5) now[pre + 'Up'] = true; if (ay > 0.5) now[pre + 'Down'] = true;
      }
      ['A', 'B', 'X', 'Y', 'RB', 'Start', 'Up', 'Down', 'Left', 'Right'].forEach(function (k) {
        var code = pre + k;
        if (now[code] && !held[code]) pressed[code] = true;
        held[code] = !!now[code];
      });
    }
  }

  window.addEventListener('keydown', function (e) {
    if (PREVENT[e.code]) e.preventDefault();
    if (!held[e.code]) pressed[e.code] = true;
    held[e.code] = true;
    SKL.audio && SKL.audio.unlock();
  });
  window.addEventListener('keyup', function (e) { held[e.code] = false; });
  window.addEventListener('blur', function () { held = {}; });
  window.addEventListener('mousedown', function () { SKL.audio && SKL.audio.unlock(); });
  window.addEventListener('touchend', function () { SKL.audio && SKL.audio.unlock(); });

  function anyOf(map, action) {
    var codes = KEYMAP[action];
    if (!codes) return false;
    for (var i = 0; i < codes.length; i++) if (map[codes[i]]) return true;
    return false;
  }

  SKL.input = {
    KEYMAP: KEYMAP,
    held: function (action) { return anyOf(held, action); },
    pressed: function (action) { return anyOf(pressed, action); },
    // Called once after every fixed update tick.
    endTick: function () { pressed = {}; },
    // Forget a press of one action (so it isn't handled twice).
    consume: function (action) {
      var codes = KEYMAP[action] || [];
      for (var i = 0; i < codes.length; i++) delete pressed[codes[i]];
    },
    // Direction vector from arrow keys.
    dir: function () {
      var x = 0, y = 0;
      if (anyOf(held, 'left')) x -= 1;
      if (anyOf(held, 'right')) x += 1;
      if (anyOf(held, 'up')) y -= 1;
      if (anyOf(held, 'down')) y += 1;
      return { x: x, y: y };
    },
    clear: function () { held = {}; pressed = {}; },
    // Virtual keys (the on-screen touch controls in touch.js press the same key codes as the keyboard).
    setKey: function (code, down) {
      if (down) { if (!held[code]) pressed[code] = true; held[code] = true; }
      else held[code] = false;
    },
    tapKey: function (code) { pressed[code] = true; },
    isHeld: function (code) { return !!held[code]; },
    poll: pollPads,
    // A controller for player 1 or 2: same action names ("shoot", "jump"...) for both.
    ctrl: function (n) {
      var pre = n === 2 ? 'p2' : '';
      function name(a) { return pre ? pre + a.charAt(0).toUpperCase() + a.slice(1) : a; }
      return {
        n: n,
        held: function (a) { return anyOf(held, name(a)); },
        pressed: function (a) { return anyOf(pressed, name(a)); },
        dir: function () {
          var x = 0, y = 0;
          if (anyOf(held, name('left'))) x -= 1;
          if (anyOf(held, name('right'))) x += 1;
          if (anyOf(held, name('up'))) y -= 1;
          if (anyOf(held, name('down'))) y += 1;
          return { x: x, y: y };
        }
      };
    }
  };
})();
