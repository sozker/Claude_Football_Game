// Pause menu with substitutions (any time, up to SKL.MAX_SUBS per match; a player taken off can't return) and formation changes.
(function () {
  var R = SKL.render, I = SKL.input, A = SKL.audio, UI = SKL.UI, U = SKL.util;
  var VW = SKL.VIEW_W, VH = SKL.VIEW_H;

  SKL.scenes.pause = {
    enter: function (arg) {
      if (arg && arg.resume) { return; }        // back from the controls screen
      this.match = arg.match;
      this.back = arg.back;
      this.halftime = !!arg.halftime;
      this.team = this.match.humanTeam();
      this.view = this.halftime && this.team ? 'subs' : 'menu';
      this.subSel = 0; this.subPicked = -1; this.subCol = 0;
      var self = this, m = this.match;
      var items = [
        { label: this.halftime ? 'BACK' : 'RESUME', action: function () { self.close(); } }
      ];
      if (this.team) {
        items.push({ label: 'SUBSTITUTIONS', action: function () { self.view = 'subs'; self.subSel = 0; self.subPicked = -1; } });
        items.push({
          label: function () { return 'FORMATION  \u2190 ' + self.team.formation + ' \u2192'; },
          left: function () { self.cycleFormation(-1); }, right: function () { self.cycleFormation(1); },
          action: function () { self.cycleFormation(1); }
        });
      }
      items.push({ label: 'CONTROLS', action: function () { SKL.loop.setScene(SKL.scenes.controls, SKL.scenes.pause); } });
      items.push({ label: function () { return 'SOUND: ' + (A.isMuted() ? 'OFF' : 'ON'); }, action: function () { A.toggleMute(); } });
      items.push({ label: 'QUIT TO TITLE', action: function () { self.view = 'quit'; self.quitSel = 1; } });
      this.menu = new UI.Menu(items);
    },
    cycleFormation: function (d) {
      var names = SKL.FORMATION_NAMES, k = names.indexOf(this.team.formation);
      this.team.formation = names[(k + d + names.length) % names.length];
    },
    close: function () {
      A.play('menuBack');
      SKL.loop.setScene(this.back, { resume: true });
    },
    update: function () {
      if (this.view === 'menu') {
        if (I.pressed('pause') && !I.pressed('confirm')) { this.close(); return; }
        this.menu.update();
      } else if (this.view === 'quit') {
        var tq = false;
        if (UI.touch()) {
          if (SKL.touch.tapIn(VW / 2 - 60, 100, 56, 22)) { this.quitSel = 0; tq = true; }
          else if (SKL.touch.tapIn(VW / 2 + 4, 100, 56, 22)) { this.quitSel = 1; tq = true; }
        }
        if (I.pressed('left') || I.pressed('right') || I.pressed('up') || I.pressed('down')) { this.quitSel = 1 - this.quitSel; A.play('menuMove'); }
        if (I.pressed('confirm') || tq) {
          if (this.quitSel === 0) { A.stopMusic(); SKL.loop.setScene(SKL.scenes.title); }
          else { this.view = 'menu'; A.play('menuBack'); }
        } else if (I.pressed('back')) { this.view = 'menu'; A.play('menuBack'); }
      } else if (this.view === 'subs') {
        if (this.team) this.updateSubs(); else this.view = 'menu';
      }
    },
    // two columns: on-field (0) and bench (1); index 6 in column 0 = formation, 7 = done
    updateSubs: function () {
      var t = this.team;
      var bench = t.bench();
      var rows = this.subCol === 0 ? 8 : bench.length;
      // touch: tap a player on the pitch (then one on the bench), the formation row's ends, DONE, MAKE CAPTAIN
      var tapOk = false, tapCapt = false;
      if (UI.touch()) {
        var T = SKL.touch, i;
        for (i = 0; i < 6; i++) if (T.tapIn(4, 28 + i * 12, 176, 11)) {
          // first tap: show him (and MAKE CAPTAIN); a second tap on him: take him off
          if (this.subCol === 0 && this.subSel === i) tapOk = true;
          else { this.subCol = 0; this.subPicked = -1; this.subSel = i; A.play('menuMove'); }
        }
        var ft = T.tapIn(4, 104, 176, 11);
        if (ft) { this.subCol = 0; this.subPicked = -1; this.subSel = 6; this.cycleFormation(ft.x < 92 ? -1 : 1); A.play('menuMove'); return; }
        if (T.tapIn(4, 118, 176, 11)) { this.subCol = 0; this.subSel = 7; tapOk = true; }
        for (i = 0; i < bench.length; i++) if (T.tapIn(200, 28 + i * 12, 176, 11) && this.subCol === 1) { this.subSel = i; tapOk = true; }
        tapCapt = UI.touchTap('captain');
      }
      if (I.pressed('up')) { this.subSel = (this.subSel + rows - 1) % rows; A.play('menuMove'); }
      if (I.pressed('down')) { this.subSel = (this.subSel + 1) % rows; A.play('menuMove'); }
      if (this.subCol === 0 && this.subSel === 6 && (I.pressed('left') || I.pressed('right'))) {
        this.cycleFormation(I.pressed('left') ? -1 : 1); A.play('menuMove'); return;
      }
      if (I.pressed('confirm') || tapOk) {
        if (this.subCol === 0) {
          if (this.subSel === 7) { this.doneSubs(); return; }
          if (this.subSel === 6) { this.cycleFormation(1); A.play('menuMove'); return; }
          if (t.subsLeft() <= 0) { this.subMsg = 'NO SUBSTITUTIONS LEFT (' + SKL.MAX_SUBS + ' USED)'; this.subMsgT = 90; A.play('menuBack'); return; }
          this.subPicked = this.subSel; this.subCol = 1; this.subSel = 0; A.play('menuOk');
        } else {
          var incoming = bench[this.subSel];
          if (incoming && incoming.subbedOff) { this.subMsg = incoming.data.short + ' WAS TAKEN OFF - CAN\'T RETURN'; this.subMsgT = 90; A.play('menuBack'); return; }
          if (incoming) {
            t.substitute(this.subPicked, incoming, this.match);
            A.play('menuOk');
          }
          this.subCol = 0; this.subSel = this.subPicked; this.subPicked = -1;
        }
      } else if ((I.pressed('shoot') || tapCapt) && this.subCol === 0 && this.subSel >= 1 && this.subSel <= 5) {
        // D: make this on-field player the captain
        t.captain = t.onField[this.subSel];
        t.applyLineup();
        A.play('menuOk');
      } else if (I.pressed('back')) {
        A.play('menuBack');
        if (this.subCol === 1) { this.subCol = 0; this.subSel = this.subPicked; this.subPicked = -1; }
        else this.doneSubs();
      }
    },
    doneSubs: function () {
      if (this.halftime) { this.close(); return; }
      this.view = 'menu';
    },
    render: function (ctx) {
      SKL.Draw.match(ctx, this.match);
      R.rect(0, 0, VW, VH, 'rgba(0,0,20,0.65)');
      if (this.view === 'menu') {
        R.box(VW / 2 - 100, 40, 200, 130, '#102050', '#ffffff');
        R.text('PAUSED', VW / 2, 48, '#ffff60', { align: 'center', scale: 2 });
        this.menu.draw(VW / 2, 74, 15);
        UI.hint('ARROWS: CHOOSE   S: OK   ESC: RESUME', 'TAP TO CHOOSE   \u2190 TOP LEFT: RESUME');
      } else if (this.view === 'quit') {
        R.box(VW / 2 - 100, 70, 200, 70, '#102050', '#ffffff');
        R.text('QUIT THIS MATCH?', VW / 2, 84, '#ffffff', { align: 'center' });
        if (UI.touch()) {                                  // two big buttons to tap
          R.rect(VW / 2 - 58, 102, 52, 18, this.quitSel === 0 ? 'rgba(255,255,64,0.3)' : 'rgba(255,255,255,0.1)');
          R.rect(VW / 2 + 6, 102, 52, 18, this.quitSel === 1 ? 'rgba(255,255,64,0.3)' : 'rgba(255,255,255,0.1)');
        }
        R.text('YES', VW / 2 - 32, 108, this.quitSel === 0 ? '#ffff40' : '#808080', { align: 'center' });
        R.text('NO', VW / 2 + 32, 108, this.quitSel === 1 ? '#ffff40' : '#808080', { align: 'center' });
      } else if (this.team) this.renderSubs(ctx);
      else this.view = 'menu';
    },
    renderSubs: function (ctx) {
      var t = this.team, td = t.data, self = this;
      var bench = t.bench();
      R.rect(0, 0, VW, VH, 'rgba(0,0,30,0.6)');
      R.text('SUBSTITUTIONS  ' + t.subsMade + '/' + SKL.MAX_SUBS, 6, 4, t.subsLeft() > 0 ? '#ffff60' : '#ff8060');
      if (this.subMsgT > 0) { this.subMsgT--; R.text(this.subMsg, VW / 2, 124, '#ff8060', { align: 'center' }); }
      // both teams' strength (players on the pitch, 0-100)
      var opp = this.match && this.match.otherTeam ? this.match.otherTeam(t) : null;
      function onPitch(team) { return SKL.groupRating(team.onField.map(function (q) { return q.data; })).ovr; }
      var mine = onPitch(t), RC = SKL.UI.ratingColor;
      var hx = VW - 6;
      if (opp) {
        var theirs = onPitch(opp);
        R.text(String(theirs), hx, 4, RC(theirs), { align: 'right' });
        hx -= R.textWidth(String(theirs)) + 4;
        R.text(opp.data.shortName, hx, 4, '#c0c0c0', { align: 'right' });
        hx -= R.textWidth(opp.data.shortName) + 4;
        R.text('VS', hx, 4, '#808080', { align: 'right' });
        hx -= R.textWidth('VS') + 4;
      }
      R.text(String(mine), hx, 4, RC(mine), { align: 'right' });
      hx -= R.textWidth(String(mine)) + 4;
      R.text(td.shortName, hx, 4, '#c0c0c0', { align: 'right' });
      R.text('OVR', 141, 18, '#808080'); R.text('OVR', 337, 18, '#808080');
      function row(p, x, y, label, sel, picked) {
        R.rect(x, y - 2, 176, 11, picked ? 'rgba(80,200,255,0.35)' : sel ? 'rgba(255,255,0,0.22)' : 'rgba(0,0,0,0.35)');
        R.text(label, x + 3, y, label === 'GK' ? '#ffd040' : '#80c0ff');
        R.text(p.data.short, x + 24, y, p.subbedOff ? '#707070' : sel ? '#ffff60' : '#ffffff');
        if (p.subbedOff) R.text('OFF', x + 78, y, '#e06060');
        if (p === t.captain) R.text('C', x + 86, y, '#ffd800');
        var pct = p.staminaPct();
        R.rect(x + 100, y, 36, 7, '#000');
        R.rect(x + 101, y + 1, Math.round(34 * pct), 5, pct > 0.5 ? '#40e040' : pct > 0.25 ? '#e0c040' : '#e04040');
        var ovr = SKL.playerOverall(p.data);
        R.text(String(ovr), x + 139, y, SKL.UI.ratingColor(ovr));
        R.text(p.data.pos, x + 156, y, '#a0a0a0');
      }
      R.text('ON THE PITCH', 6, 18, '#c0c0c0');
      t.onField.forEach(function (p, i) {
        var role = i === 0 ? 'GK' : t.role(p);
        row(p, 4, 30 + i * 12, role, self.subCol === 0 && self.subSel === i, self.subPicked === i);
      });
      var onForm = this.subCol === 0 && this.subSel === 6;
      R.rect(4, 104, 176, 11, onForm ? 'rgba(255,255,0,0.22)' : 'rgba(0,0,0,0.35)');
      R.text('FORMATION \u2190 ' + t.formation + ' \u2192', 8, 106, onForm ? '#ffff60' : '#ffffff');
      var onDone = this.subCol === 0 && this.subSel === 7;
      R.rect(4, 118, 176, 11, onDone ? 'rgba(255,255,0,0.3)' : 'rgba(0,0,0,0.35)');
      R.text(this.halftime ? '\u25B6 DONE - START 2ND HALF MENU' : '\u25B6 DONE', 8, 120, onDone ? '#ffff60' : '#80ff80');

      R.text('BENCH', 200, 18, '#c0c0c0');
      bench.forEach(function (p, i) {
        row(p, 200, 30 + i * 12, 'SUB', self.subCol === 1 && self.subSel === i, false);
      });
      // details of the highlighted player
      var cur = null;
      if (this.subCol === 0 && this.subSel < 6) cur = t.onField[this.subSel];
      else if (this.subCol === 1) cur = bench[this.subSel];
      if (cur) {
        var pd = cur.data;
        R.box(4, 136, 376, 72, '#141c40', '#606080');
        R.text('#' + pd.num + ' ' + pd.name + '  (' + pd.pos + ')', 10, 142, '#ffff60');
        var ov = SKL.playerOverall(pd);
        R.text('OVERALL', 372 - 22 - R.textWidth('OVERALL') - 4, 144, '#c0c0c0');
        R.text(String(ov), 372, 140, SKL.UI.ratingColor(ov), { align: 'right', scale: 2 });
        var st = pd.stats;
        R.text('SPD ' + st.speed + '  SHT ' + st.shoot + '  TCK ' + st.tackle + '  PAS ' + st.pass + '  STR ' + st.strength + '  STA ' + st.stamina, 10, 156, '#ffffff');
        R.text('OBEY ' + pd.traits.obey + '  AGGRO ' + pd.traits.aggro + '  SELFISH ' + pd.traits.selfish, 10, 168, '#c0c0c0');
        var sp = SKL.SPECIALS[pd.special];
        R.text('SPECIAL: ' + (sp ? sp.name : '-'), 10, 180, sp ? sp.color : '#fff');
        R.text('ENERGY ' + Math.round(cur.staminaPct() * 100) + '%', 10, 192, '#80ff80');
      }
      if (this.subCol === 0 && this.subSel >= 1 && this.subSel <= 5 && t.onField[this.subSel] !== t.captain)
        UI.touchButton('captain', 'MAKE CAPTAIN', 272, 189, 100, 13, '#ffc030');
      UI.hint(t.subsLeft() <= 0 && this.subCol === 0 ? 'NO SUBS LEFT  D: CAPTAIN  A: DONE'
        : this.subCol === 1 ? 'CHOOSE WHO COMES ON   A: CANCEL'
        : 'S: TAKE OFF  D: CAPTAIN  A: DONE',
        this.subCol === 1 ? 'TAP WHO COMES ON (BENCH, RIGHT)' : t.subsLeft() <= 0 ? 'NO SUBS LEFT   TAP DONE WHEN READY'
        : this.subSel < 6 ? 'TAP ' + t.onField[this.subSel].data.short + ' AGAIN TO TAKE HIM OFF' : 'TAP A PLAYER ON THE PITCH');
    }
  };
})();
