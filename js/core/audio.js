// Chiptune audio generated with the Web Audio API – no sound files needed.
(function () {
  var ac = null, master = null, sfxGain = null, musicGain = null;
  var muted = false;
  var music = { track: null, step: 0, nextTime: 0, timer: null };

  function unlock() {
    if (!ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { ac = new AC(); } catch (e) { return; }
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
      sfxGain = ac.createGain(); sfxGain.gain.value = 0.6; sfxGain.connect(master);
      musicGain = ac.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);
      if (music.track) startScheduler();
    }
    if (ac.state === 'suspended') ac.resume();
  }

  function tone(type, freq, start, dur, vol, slideTo, dest) {
    if (!ac) return;
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + dur);
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(start); o.stop(start + dur + 0.02);
  }

  var noiseBuf = null;
  function noise(start, dur, vol, filterFreq, dest) {
    if (!ac) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var src = ac.createBufferSource(); src.buffer = noiseBuf;
    var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq || 3000;
    var g = ac.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(f); f.connect(g); g.connect(dest || sfxGain);
    src.start(start); src.stop(start + dur + 0.02);
  }

  var SFX = {
    kick: function (t) { tone('sine', 160, t, 0.12, 0.8, 50); noise(t, 0.05, 0.4, 2000); },
    pass: function (t) { tone('triangle', 520, t, 0.08, 0.5, 300); },
    shoot: function (t) { tone('square', 220, t, 0.18, 0.35, 60); noise(t, 0.12, 0.5, 4000); },
    bounce: function (t) { tone('sine', 120, t, 0.06, 0.4, 70); },
    hit: function (t) { noise(t, 0.15, 0.7, 1500); tone('square', 110, t, 0.12, 0.3, 50); },
    knock: function (t) { noise(t, 0.3, 0.8, 900); tone('sawtooth', 200, t, 0.3, 0.3, 40); },
    tackle: function (t) { noise(t, 0.2, 0.5, 2500); },
    jump: function (t) { tone('square', 300, t, 0.12, 0.2, 700); },
    catch: function (t) { tone('triangle', 330, t, 0.06, 0.5); tone('triangle', 440, t + 0.05, 0.06, 0.4); },
    whistle: function (t) {
      tone('sine', 2100, t, 0.25, 0.25); tone('sine', 2160, t, 0.25, 0.2);
    },
    longWhistle: function (t) {
      tone('sine', 2100, t, 0.2, 0.25); tone('sine', 2100, t + 0.28, 0.2, 0.25); tone('sine', 2100, t + 0.56, 0.6, 0.25);
    },
    special: function (t) {
      tone('square', 200, t, 0.5, 0.3, 1600); tone('sawtooth', 100, t, 0.6, 0.2, 800); noise(t + 0.1, 0.5, 0.4, 6000);
    },
    goal: function (t) {
      var n = [523, 659, 784, 1047, 784, 1047];
      for (var i = 0; i < n.length; i++) tone('square', n[i], t + i * 0.09, 0.12, 0.25);
      noise(t, 1.6, 0.35, 1200); noise(t + 0.4, 1.4, 0.25, 800);
    },
    save: function (t) { tone('triangle', 600, t, 0.1, 0.4, 900); noise(t, 0.08, 0.3, 3000); },
    menuMove: function (t) { tone('square', 880, t, 0.04, 0.15); },
    menuOk: function (t) { tone('square', 660, t, 0.06, 0.2); tone('square', 990, t + 0.06, 0.08, 0.2); },
    menuBack: function (t) { tone('square', 440, t, 0.06, 0.2, 220); },
    order: function (t) { tone('square', 740, t, 0.05, 0.2); tone('square', 990, t + 0.05, 0.05, 0.2); },
    ting: function (t) { tone('square', 1320, t, 0.05, 0.18); tone('square', 1760, t + 0.04, 0.07, 0.16); },
    refuse: function (t) { tone('square', 200, t, 0.12, 0.2, 150); }
  };

  function play(name) {
    if (!ac || muted) return;
    var f = SFX[name];
    if (f) f(ac.currentTime + 0.005);
  }

  // ---- Music: tiny step sequencer (original tunes) -------------------------
  // Notes as semitone offsets from A4 (0 = 440Hz); null = rest.
  function hz(n) { return 440 * Math.pow(2, n / 12); }
  var TRACKS = {
    title: {
      bpm: 150,
      lead: [3,null,7,10, 12,null,10,7, 8,null,7,5, 3,null,null,null,
             5,null,8,12, 15,null,12,8, 10,null,8,7, 5,null,null,null,
             3,null,7,10, 12,null,15,17, 15,null,12,10, 12,null,10,8,
             7,null,5,3, 5,null,7,8, 7,null,null,null, 3,null,null,null],
      bass: [-21,-21,-9,-21, -16,-16,-4,-16, -13,-13,-1,-13, -14,-14,-2,-14]
    },
    match: {
      bpm: 168,
      lead: [10,null,10,12, 15,null,12,10, 8,null,10,null, 7,null,5,null,
             10,null,10,12, 15,null,17,15, 19,null,17,null, 15,null,null,null,
             12,null,12,15, 17,null,15,12, 10,null,12,null, 8,null,7,null,
             5,null,7,8, 10,null,12,10, 8,null,7,null, 3,null,null,null],
      bass: [-14,-2,-14,-2, -11,1,-11,1, -16,-4,-16,-4, -18,-6,-18,-6]
    },
    win: {
      bpm: 140,
      lead: [3,7,10,15, null,15,14,15, 17,null,15,null, 19,null,null,null],
      bass: [-21,-9,-16,-4, -14,-2,-9,3],
      once: true
    }
  };

  function startScheduler() {
    if (!ac || music.timer) return;
    music.nextTime = ac.currentTime + 0.05;
    music.timer = setInterval(schedule, 25);
  }
  function schedule() {
    var tr = TRACKS[music.track];
    if (!ac || !tr) return;
    var stepDur = 60 / tr.bpm / 2;
    while (music.nextTime < ac.currentTime + 0.12) {
      var i = music.step;
      if (tr.once && i >= tr.lead.length) { stopMusic(); return; }
      var ln = tr.lead[i % tr.lead.length];
      if (ln !== null && ln !== undefined) tone('square', hz(ln), music.nextTime, stepDur * 0.9, 0.18, null, musicGain);
      if (i % 2 === 0) {
        var bn = tr.bass[(i / 2) % tr.bass.length];
        if (bn !== null && bn !== undefined) tone('triangle', hz(bn), music.nextTime, stepDur * 1.8, 0.5, null, musicGain);
      }
      if (i % 4 === 2) noise(music.nextTime, 0.03, 0.12, 8000, musicGain);
      music.step++;
      music.nextTime += stepDur;
    }
  }
  function playMusic(name) {
    if (music.track === name && music.timer) return;
    stopMusic();
    music.track = name; music.step = 0;
    if (ac) startScheduler();
  }
  function stopMusic() {
    if (music.timer) clearInterval(music.timer);
    music.timer = null;
    music.track = null;
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  SKL.audio = {
    unlock: unlock, play: play, playMusic: playMusic, stopMusic: stopMusic,
    toggleMute: toggleMute, isMuted: function () { return muted; }
  };
})();
