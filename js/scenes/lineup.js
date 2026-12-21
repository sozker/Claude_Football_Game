// Pre-match lineup: pick the starting six, the captain and the formation.
(function () {
  var R = SKL.render, I = SKL.input, U = SKL.util, A = SKL.audio, UI = SKL.UI;
  var VW = SKL.VIEW_W, VH = SKL.VIEW_H;
  var STAT_LABELS = [['speed', 'SPEED'], ['shoot', 'SHOOT'], ['tackle', 'TACKLE'], ['pass', 'PASS'], ['strength', 'STRENGTH'], ['stamina', 'STAMINA']];

  // Shared panel showing a player's stats (also used by the pause/subs screen).
  UI.playerCard = function (ctx, team, pd, x, y, liveStamina) {
    R.box(x, y, 196, 150, '#141c40', '#606080');
    R.text('#' + pd.num + ' ' + pd.name, x + 6, y + 6, '#ffff60');
    R.text(pd.pos + (pd.captain ? '' : ''), x + 6, y + 17, '#a0c0ff');
    var ov = SKL.playerOverall(pd);
    R.text('OVERALL', x + 40, y + 17, '#c0c0c0');
    R.text(String(ov), x + 86, y + 17, UI.ratingColor(ov));
    UI.figure(ctx, team, pd, x + 176, y + 44, pd.pos === 'GK', -1, 0);
    STAT_LABELS.forEach(function (s, i) {
      UI.statBar(s[1], pd.stats[s[0]], x + 6, y + 30 + i * 10, i === 5 ? '#40e040' : '#40c0ff');
    });
    var ty = y + 94;
    R.text('OBEY', x + 6, ty, '#c0c0c0'); R.text(String(pd.traits.obey), x + 36, ty, '#80ff80');
    R.text('AGGRO', x + 58, ty, '#c0c0c0'); R.text(String(pd.traits.aggro), x + 94, ty, '#ff8080');
    R.text('SELFISH', x + 116, ty, '#c0c0c0'); R.text(String(pd.traits.selfish), x + 162, ty, '#ffd040');
    var sp = SKL.SPECIALS[pd.special];
    R.text('SPECIAL:', x + 6, ty + 14, '#c0c0c0');
    R.text(sp ? sp.name : '-', x + 58, ty + 14, sp ? sp.color : '#fff');
    if (liveStamina !== undefined) {
      R.text('ENERGY', x + 6, ty + 28, '#c0c0c0');
      R.rect(x + 54, ty + 28, 102, 7, '#000');
      R.rect(x + 55, ty + 29, Math.round(100 * liveStamina), 5, liveStamina > 0.5 ? '#40e040' : liveStamina > 0.25 ? '#e0c040' : '#e04040');
    }
  };

  // Mini pitch showing the formation.
  UI.formationDiagram = function (formation, x, y, w, h, color) {
    R.rect(x, y, w, h, '#2f7f2f');
    R.rect(x, y, w, 1, '#fff'); R.rect(x, y + h - 1, w, 1, '#fff');
    R.rect(x, y, 1, h, '#fff'); R.rect(x + w - 1, y, 1, h, '#fff');
    R.rect(x + w / 2, y, 1, h, 'rgba(255,255,255,0.5)');
    R.rect(x + 2, y + h / 2 - 2, 3, 4, color);
    SKL.FORMATIONS[formation].forEach(function (s) {
      R.rect(x + s.fx * (w - 4) + 1, y + s.fy * (h - 4), 3, 3, color);
    });
  };

  SKL.scenes.lineup = {
    enter: function () {
      var s = SKL.session;
      this.teamData = s.humanTeam === 1 ? SKL.Match.awayKitFor(SKL.teamById(s.homeId), SKL.teamById(s.awayId)) : SKL.teamById(s.homeId);   // away side: light kit
      var def = SKL.defaultLineup(this.teamData);
      var all = this.teamData.players.map(function (p, i) { return i; });
      var bench = all.filter(function (i) { return def.lineup.indexOf(i) < 0; });
      this.order = def.lineup.concat(bench);          // 0..5 starters, 6..11 bench
      this.captain = def.captain;
      this.styles = {};                               // roster index -> FREE / PASS / SHOOT
      this.formation = def.formation;
      this.cursor = 13;                               // 0 formation, 1..12 players, 13 start (opens on START MATCH)
      this.picked = -1;
      this.msg = ''; this.msgT = 0;
      this.t = 0;
    },
    roleOf: function (i) {
      if (i === 0) return 'GK';
      if (i < 6) return SKL.FORMATIONS[this.formation][i - 1].role;
      return 'SUB';
    },
    flash: function (m) { this.msg = m; this.msgT = 120; },
    update: function () {
      this.t++;
      if (this.msgT > 0) this.msgT--;
      var n = 14;
      if (I.pressed('up')) { this.cursor = (this.cursor + n - 1) % n; A.play('menuMove'); }
      if (I.pressed('down')) { this.cursor = (this.cursor + 1) % n; A.play('menuMove'); }
      var c = this.cursor;
      if (c === 0 && (I.pressed('left') || I.pressed('right'))) {
        var names = SKL.FORMATION_NAMES, k = names.indexOf(this.formation);
        k = (k + (I.pressed('left') ? -1 : 1) + names.length) % names.length;
        this.formation = names[k];
        A.play('menuMove');
      }
      if (c >= 1 && c <= 12 && (I.pressed('left') || I.pressed('right'))) {   // play style
        var ri = this.order[c - 1];
        this.styles[ri] = SKL.nextStyle(this.styles[ri], I.pressed('left') ? -1 : 1);
        A.play('menuMove');
      }
      if (I.pressed('shoot') && c >= 2 && c <= 6) {           // D = make captain
        this.captain = this.order[c - 1];
        A.play('menuOk');
        this.flash('NEW CAPTAIN: ' + this.teamData.players[this.captain].short);
      }
      if (I.pressed('confirm')) {
        if (c === 13) { this.startMatch(); return; }
        if (c === 0) {
          var names2 = SKL.FORMATION_NAMES;
          this.formation = names2[(names2.indexOf(this.formation) + 1) % names2.length];
          A.play('menuMove');
        } else if (this.picked < 0) { this.picked = c - 1; A.play('menuOk'); }
        else {
          var a = this.picked, b = c - 1;
          var tmp = this.order[a]; this.order[a] = this.order[b]; this.order[b] = tmp;
          this.picked = -1;
          A.play('menuOk');
          if (this.order.indexOf(this.captain) === 0 || this.order.indexOf(this.captain) > 5) {
            this.captain = this.order[1];
            this.flash('CAPTAIN IS NOW ' + this.teamData.players[this.captain].short);
          }
        }
      } else if (I.pressed('back')) {
        if (this.picked >= 0) { this.picked = -1; A.play('menuBack'); }
        else { A.play('menuBack'); SKL.loop.setScene(SKL.scenes.teamSelect); }
      }
    },
    startMatch: function () {
      var gk = this.teamData.players[this.order[0]];
      if (gk.pos !== 'GK' && this.msg.indexOf('SURE') < 0) {
        this.flash('NO REAL KEEPER IN GOAL! PRESS S AGAIN IF SURE');
        this.msg += ' ';
        return;
      }
      var opts = { lineup: this.order.slice(0, 6), captain: this.captain, formation: this.formation, styles: [] };
      for (var ri = 0; ri < this.teamData.players.length; ri++) opts.styles[ri] = this.styles[ri] || 'FREE';
      var s = SKL.session;
      if (s.humanTeam === 1) s.awayOpts = opts; else s.homeOpts = opts;
      A.play('menuOk');
      SKL.scenes.match.start();
    },
    render: function (ctx) {
      UI.background(ctx, 'rgba(0,0,30,0.7)');
      var td = this.teamData, self = this;
      R.text(td.name + ' - LINEUP', 6, 4, UI.teamColor(td), { scale: 1 });
      // formation row
      var y0 = 18;
      var onF = this.cursor === 0;
      R.rect(4, y0 - 2, 170, 11, onF ? 'rgba(255,255,0,0.2)' : 'rgba(0,0,0,0.3)');
      R.text('FORMATION  \u2190 ' + this.formation + ' \u2192', 8, y0, onF ? '#ffff60' : '#ffffff');
      // players
      var y = 32;
      for (var i = 0; i < 12; i++) {
        if (i === 6) { R.text('BENCH', 8, y + 1, '#808080'); y += 10; }
        var pd = td.players[this.order[i]];
        var sel = this.cursor === i + 1, picked = this.picked === i;
        R.rect(4, y - 2, 170, 11, picked ? 'rgba(80,200,255,0.35)' : sel ? 'rgba(255,255,0,0.2)' : 'rgba(0,0,0,0.3)');
        var role = this.roleOf(i);
        R.text(role, 8, y, role === 'GK' ? '#ffd040' : role === 'SUB' ? '#808080' : '#80c0ff');
        R.text(String(pd.num), 44, y, '#c0c0c0', { align: 'right' });
        R.text(pd.short, 50, y, sel ? '#ffff60' : '#ffffff');
        if (this.order[i] === this.captain) R.text('(C)', 110, y, '#ffd800');
        var stl = this.styles[this.order[i]] || 'FREE';
        if (stl !== 'FREE') R.text(stl.charAt(0), 131, y, SKL.STYLE_COLOR[stl]);   // P / S (the card shows it in full)
        var ovr = SKL.playerOverall(pd);
        R.text(String(ovr), 152, y, UI.ratingColor(ovr), { align: 'right' });
        R.text(pd.pos, 159, y, '#a0a0a0');
        y += 11;
      }
      // start button
      var onS = this.cursor === 13;
      R.rect(4, 182, 170, 13, onS ? 'rgba(255,255,0,0.3)' : 'rgba(0,0,0,0.4)');
      R.text('\u25B6 START MATCH', 89, 185, onS ? '#ffff60' : '#80ff80', { align: 'center' });

      // details
      var cur = this.cursor >= 1 && this.cursor <= 12 ? td.players[this.order[this.cursor - 1]] : null;
      if (cur) {
        UI.playerCard(ctx, td, cur, 182, 16);
        var cs = this.styles[this.order[this.cursor - 1]] || 'FREE';
        var names = { FREE: 'FREE (OWN JUDGEMENT)', PASS: 'PASS FIRST', SHOOT: 'SHOOT ON SIGHT' };
        R.text('STYLE: ' + names[cs], 188, 152, SKL.STYLE_COLOR[cs] === '#808080' ? '#c0c0c0' : SKL.STYLE_COLOR[cs]);
      }
      else {
        R.box(182, 16, 196, 150, '#141c40', '#606080');
        R.text('FORMATION ' + this.formation, 280, 24, '#ffff60', { align: 'center' });
        UI.formationDiagram(this.formation, 200, 40, 160, 90, UI.teamColor(td));
        R.text('DEF - MID - FWD', 280, 140, '#c0c0c0', { align: 'center' });
      }
      if (this.msgT > 0) R.text(this.msg, 280, 172, '#ff8080', { align: 'center' });
      else UI.formationDiagram(this.formation, 250, 170, 60, 24, UI.teamColor(td));
      UI.hint(this.picked >= 0 ? 'CHOOSE A PLAYER TO SWAP WITH   A: CANCEL' : 'S: PICK / SWAP   D: CAPTAIN   \u2190\u2192: FORMATION / PLAY STYLE');
    }
  };
})();
