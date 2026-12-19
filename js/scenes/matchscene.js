// The match screen: runs SKL.Match, handles half time, full time and pausing.
(function () {
  var R = SKL.render, I = SKL.input, A = SKL.audio, UI = SKL.UI;
  var VW = SKL.VIEW_W, VH = SKL.VIEW_H;

  var scene = SKL.scenes.match = {
    // Start a new match from the current session settings.
    // (A future tournament mode can call SKL.scenes.match.start(cfg, onFinish).)
    start: function (cfg, onFinish) {
      var s = SKL.session;
      cfg = cfg || {
        home: s.homeId, away: s.awayId, humanTeam: s.humanTeam,
        homeOpts: s.homeOpts ? clone(s.homeOpts) : null,
        awayOpts: s.awayOpts ? clone(s.awayOpts) : null,
        pitch: s.pitch, weather: s.weather, difficulty: s.difficulty,
        p2: s.mode === 'COOP' ? { team: 0, role: 'keeper' } : s.mode === 'VS' ? { team: 1, role: 'captain' } : null
      };
      var hw = (location.hash.match(/weather=(\w+)/) || [])[1], hp = (location.hash.match(/pitch=(\w+)/) || [])[1];
      if (hw) cfg.weather = hw;                                        // developer overrides
      if (hp) cfg.pitch = hp;
      var hs = (location.hash.match(/halfSeconds=(\d+)/) || [])[1];   // developer: short halves
      if (hs && !cfg.halfSeconds) cfg.halfSeconds = +hs;
      this.onFinish = onFinish || null;
      SKL.loop.setScene(scene, { cfg: cfg });
    },
    enter: function (arg) {
      if (arg && arg.resume) { A.playMusic('match'); return; }
      this.match = new SKL.Match(arg.cfg);
      this.acc = 0;
      this.endT = 0;
      this.halfT = 0;
      this.halfMenu = null;
      A.playMusic('match');
    },
    update: function () {
      var m = this.match;
      if (m.state === 'halftime') return this.updateHalftime();
      if (m.state === 'fulltime') {
        m.update();             // let effects finish
        if (++this.endT > 150) this.finish();
        return;
      }
      if (I.pressed('pause')) {
        A.play('menuOk');
        SKL.loop.setScene(SKL.scenes.pause, { match: m, back: scene });
        return;
      }
      // The simulation runs at GAME_SPEED (0.5 = every other frame); drawing
      // interpolates in between so movement stays smooth.
      this.acc += SKL.GAME_SPEED;
      if (this.acc < 1) return 'keepInput';
      while (this.acc >= 1) {
        this.acc -= 1;
        m.savePrev();
        m.update();
        if (m.state === 'halftime' || m.state === 'fulltime') { this.acc = 0; break; }
      }
      // a frozen tick (hit-stop / cut-in) didn't read the keys: keep the presses for the next one
      if (m.frozenTick) return 'keepInput';
    },
    updateHalftime: function () {
      var m = this.match;
      this.halfT++;
      m.updateEffects();
      if ((this.halfT & 1) === 0) m.walkOff();
      if (m.watchMode) {
        if (this.halfT > 200 || (this.halfT > 30 && I.pressed('confirm'))) this.secondHalf();
        return;
      }
      if (!this.halfMenu) {
        var self = this;
        var halfItems = [{ label: 'START 2ND HALF', action: function () { self.secondHalf(); } }];
        if (m.humanTeam()) halfItems.push({ label: 'SUBSTITUTIONS / FORMATION', action: function () {
          SKL.loop.setScene(SKL.scenes.pause, { match: m, back: scene, halftime: true });
        } });
        this.halfMenu = new UI.Menu(halfItems);
      }
      if (this.halfT > 40) this.halfMenu.update();
    },
    secondHalf: function () {
      this.halfMenu = null; this.halfT = 0;
      this.match.startSecondHalf();
    },
    finish: function () {
      var res = this.match.result();
      if (this.onFinish) this.onFinish(res);
      else SKL.loop.setScene(SKL.scenes.result, res);
    },
    render: function (ctx) {
      var m = this.match;
      SKL.Draw.match(ctx, m, m.state === 'play' || m.state === 'restart' || m.state === 'kickoff' || m.state === 'goal' || m.state === 'pk' ? this.acc : 1);
      if (m.state === 'halftime' && this.halfT > 40) {
        R.rect(0, 0, VW, VH, 'rgba(0,0,20,0.6)');
        R.box(VW / 2 - 110, 50, 220, 120, '#102050', '#ffffff');
        R.text('HALF TIME', VW / 2, 60, '#ffff60', { align: 'center', scale: 2 });
        var t0 = m.teams[0], t1 = m.teams[1];
        R.text(t0.data.name + '  ' + t0.score + ' - ' + t1.score + '  ' + t1.data.name, VW / 2, 84, '#ffffff', { align: 'center' });
        R.text('SHOTS ' + t0.shots + ' - ' + t1.shots, VW / 2, 96, '#c0c0c0', { align: 'center' });
        if (this.halfMenu) this.halfMenu.draw(VW / 2, 124, 16);
        else R.text('SECOND HALF STARTING...', VW / 2, 130, '#c0c0c0', { align: 'center' });
      }
      if (!m.watchMode && m.state === 'kickoff' && m.half === 1 && m.tick < 3 && m.stateT > 60) {
        R.text('1-4: TEAM ORDERS   ESC: PAUSE', VW / 2, 120, '#ffffff', { align: 'center' });
      }
    }
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
})();
