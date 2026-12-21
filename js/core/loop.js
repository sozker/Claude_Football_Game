// Fixed-timestep loop (60 updates per second) and a simple scene manager.
(function () {
  var STEP = 1000 / 60;
  var acc = 0, last = 0, running = false;
  var current = null;
  var fps = 0, fpsFrames = 0, fpsTime = 0;

  function setScene(scene, arg) {
    if (current && current.exit) current.exit();
    current = scene;
    SKL.input.endTick();
    if (current && current.enter) current.enter(arg);
  }

  function globalKeys() {
    var I = SKL.input;
    if (I.pressed('fullscreen')) { I.consume('fullscreen'); SKL.render.toggleFullscreen(); }
    if (I.pressed('mute')) { I.consume('mute'); SKL.audio.toggleMute(); }
    if (I.pressed('debug')) { I.consume('debug'); SKL.debug = !SKL.debug; }
  }

  function frame(now) {
    if (!running) return;
    if (!last) last = now;
    var dt = now - last;
    last = now;
    if (dt > 250) dt = 250;           // tab was hidden – don't spiral
    acc += dt;
    var ticks = 0;
    if (SKL.devFreeze) acc = 0;          // developer screenshots: hold the current frame
    SKL.input.poll();
    while (acc >= STEP && ticks < 8) {
      globalKeys();
      var r = current && current.update ? current.update() : null;
      // A scene that skipped its simulation this frame keeps the key presses for the next one.
      if (r !== 'keepInput') SKL.input.endTick();
      acc -= STEP;
      ticks++;
    }
    if (ticks >= 8) acc = 0;
    SKL.render.setRes(current && current.hiRes ? 4 : 2);   // the match (and its pause screen) draws at 4x
    if (current && current.render) current.render(SKL.render.ctx);
    if (SKL.debug) SKL.render.text('FPS ' + fps, 2, SKL.VIEW_H - 9, '#0f0');
    SKL.render.present();

    fpsFrames++; fpsTime += dt;
    if (fpsTime >= 1000) { fps = fpsFrames; fpsFrames = 0; fpsTime = 0; }
    requestAnimationFrame(frame);
  }

  SKL.loop = {
    start: function () { if (running) return; running = true; requestAnimationFrame(frame); },
    setScene: setScene,
    current: function () { return current; },
    // Run N update ticks immediately (used by the headless self-test).
    simulate: function (n) {
      for (var i = 0; i < n; i++) { if (current && current.update) current.update(); SKL.input.endTick(); }
    }
  };
  SKL.scenes = {};
})();
