// Squad roster: big, detailed player cards (3 x 2 per page) with names underneath, each with its
// overall rating and position; S / OK switches to a STATS table of the whole squad, sorted by any column.
// Title menu > SQUADS.  Cards: Left/Right page.  Table: Left/Right sort column.  Up/Down: team.
// Dev: #scene=roster&team=TUR&page=1 (&list for the table)
(function () {
  var R = SKL.render, I = SKL.input, A = SKL.audio, VW = SKL.VIEW_W, VH = SKL.VIEW_H;
  var PER_PAGE = 6, CARD_W = 124, CARD_H = 104, TOP = 14, ART = 72;

  function upper(str, teamId) {
    try { return teamId === 'TUR' ? str.toLocaleUpperCase('tr-TR') : str.toUpperCase(); }
    catch (e) { return str.toUpperCase(); }
  }

  // pick a pose that suits the player, like a trading card
  function cardPose(pd, i) {
    var L = pd.look || {};
    if (pd.pos === 'GK') return { pose: 'gk', ball: 0 };
    if (pd.captain) return { pose: 'hips', ball: 0 };
    if (L.expr === 'grit' || L.expr === 'shout' || pd.traits.aggro >= 13) return { pose: 'fists', ball: 21 };
    return i % 2 ? { pose: 'run', ball: 17 } : { pose: 'dribble', ball: 17 };
  }

  function stadium(x, y, w, h) {
    R.rect(x, y, w, 36, '#1b2a4a');                    // stand
    for (var px = x + 4; px < x + w; px += 14) R.rect(px, y + 8, 2, 28, '#2a3e68');
    R.rect(x, y + 8, w, 2, '#33507e');
    R.rect(x, y + 22, w, 1, '#2a3e68');
    R.rect(x, y + 34, w, 2, '#33507e');                 // pitch-side wall top
    for (var gy = y + 36, k = 0; gy < y + h; gy += 6, k++) R.rect(x, gy, w, Math.min(6, y + h - gy), k % 2 ? '#3f8c3c' : '#47983f');
    R.rect(x, y + 46, w, 1, '#d8ecd0');                 // touchline
    R.rect(x + w * 0.62, y + 46, 1, h - 46, 'rgba(216,236,208,0.55)');
  }

  // the stats table's columns (key into pd.stats, or 'ovr')
  var COLS = [['ovr', 'OVR'], ['speed', 'SPD'], ['shoot', 'SHT'], ['tackle', 'TKL'], ['pass', 'PAS'], ['strength', 'STR'], ['stamina', 'STA']];
  var POS_COL = { GK: '#ffd040', DF: '#60a0ff', MF: '#60e060', FW: '#ff7060' };
  function colVal(pd, key) { return key === 'ovr' ? SKL.playerOverall(pd) : pd.stats[key]; }
  function statColor(v) { return v >= 15 ? '#40ff80' : v >= 13 ? '#a0ff50' : v >= 11 ? '#ffe040' : v >= 9 ? '#ffa040' : '#ff6060'; }

  SKL.scenes.roster = {
    enter: function () {
      var h = location.hash;
      var tid = (h.match(/team=(\w+)/) || [])[1];
      this.team = 0; this.page = parseInt((h.match(/page=(\d)/) || [])[1] || '0', 10);
      this.list = /[&#]list\b/.test(h); this.sortCol = this.sortCol || 0;
      for (var i = 0; i < SKL.TEAMS.length; i++) if (SKL.TEAMS[i].id === tid) this.team = i;
      this.build();
    },
    build: function () {
      var td = SKL.TEAMS[this.team], team = { data: td };
      this.pages = Math.ceil(td.players.length / PER_PAGE);
      if (this.page >= this.pages) this.page = 0;
      this.figs = td.players.map(function (pd, i) {
        var p = new SKL.Player(pd, team);
        p.isGK = pd.pos === 'GK'; p.isCaptain = !!pd.captain;
        p.card = cardPose(pd, i);
        p.cardLook = SKL.Sprites.lookFor(td, p.isGK, p.isCaptain, p.ap);
        return p;
      });
    },
    update: function () {
      if (I.pressed('back')) { A.play('menuBack'); SKL.loop.setScene(SKL.scenes.title); return; }
      var n = SKL.TEAMS.length;
      // touch: the STATS / CARDS pill, the arrows beside the team name, the page / sort label, the table's column heads
      if (SKL.UI.touch()) {
        var T = SKL.touch, d = 0;
        if (SKL.UI.touchTap('view')) { this.list = !this.list; A.play('menuMove'); return; }
        if (T.tapIn(VW / 2 - 100, 0, 100, TOP)) d = -1; else if (T.tapIn(VW / 2, 0, 100, TOP)) d = 1;
        if (d) { this.team = (this.team + d + n) % n; this.page = 0; this.build(); A.play('menuMove'); return; }
        if (T.tapIn(VW - 84, 0, 84, TOP)) {
          if (this.list) this.sortCol = (this.sortCol + 1) % COLS.length; else this.page = (this.page + 1) % this.pages;
          A.play('menuMove'); return;
        }
        if (this.list) for (var ci = 0; ci < COLS.length; ci++) {
          var hx = 162 + ci * 25 + (ci ? 14 : 0);
          if (T.tapIn(hx - 22, TOP, 25, 14)) { this.sortCol = ci; A.play('menuMove'); return; }
        }
      }
      if (I.pressed('confirm')) { this.list = !this.list; A.play('menuMove'); return; }
      if (this.list && (I.pressed('left') || I.pressed('right'))) {
        this.sortCol = (this.sortCol + (I.pressed('left') ? COLS.length - 1 : 1)) % COLS.length; A.play('menuMove');
      } else if (I.pressed('left') || I.pressed('right')) {
        this.page = (this.page + (I.pressed('left') ? this.pages - 1 : 1)) % this.pages; A.play('menuMove');
      }
      if (I.pressed('up') || I.pressed('down')) {
        this.team = (this.team + (I.pressed('up') ? n - 1 : 1)) % n; this.page = 0; this.build(); A.play('menuMove');
      }
    },
    render: function (ctx) {
      var td = SKL.TEAMS[this.team];
      R.clear('#0e1830');
      // header
      R.rect(0, 0, VW, TOP - 2, '#14203a');
      R.rect(0, TOP - 2, VW, 1, '#3a5a8a');
      var title = td.name + ' - SQUAD';
      R.text(td.name, VW / 2 - R.textWidth(title, 1) / 2 - 2, 3, SKL.UI.teamColor(td), { scale: 1 });
      R.text(' - SQUAD', VW / 2 - R.textWidth(title, 1) / 2 - 2 + R.textWidth(td.name, 1), 3, '#ffd84a');
      var keys = '\u2191\u2193 TEAM  S: ' + (this.list ? 'CARDS' : 'STATS');
      if (SKL.UI.touch()) {                              // touch: a pill to switch views, arrows to change team
        SKL.UI.touchButton('view', this.list ? 'CARDS' : 'STATS', 22, 1, 44, 10, '#ffd84a');
        R.text('\u25C0', VW / 2 - 76, 3, '#ffd84a', { shadow: false });
        R.text('\u25B6', VW / 2 + 70, 3, '#ffd84a', { shadow: false });
      } else R.text(keys, 4, 3, '#8090b0', { shadow: false });
      if (this.list) { this.renderList(ctx, td); return; }
      R.text((SKL.UI.touch() ? 'PAGE ' : '\u2190\u2192 PAGE ') + (this.page + 1) + '/' + this.pages + (SKL.UI.touch() ? ' \u25B6' : ''), VW - 4, 3, SKL.UI.touch() ? '#ffd84a' : '#8090b0', { align: 'right', shadow: false });

      SKL.Draw.setCtx(ctx);
      for (var k = 0; k < PER_PAGE; k++) {
        var idx = this.page * PER_PAGE + k, p = this.figs[idx];
        if (!p) continue;
        var col = k % 3, row = Math.floor(k / 3);
        var x = 4 + col * (CARD_W + 2), y = TOP + row * (CARD_H + 2);
        R.rect(x - 1, y - 1, CARD_W + 2, CARD_H + 2, '#3a5a8a');
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, CARD_W, ART); ctx.clip();
        stadium(x, y, CARD_W, ART);
        var cx = x + CARD_W / 2 - 4, fy = y + ART - 4, face = col === 2 ? -1 : 1, c = p.card;
        p.facing = face;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(cx - 14, fy - 1.5, 28, 3); ctx.fillRect(cx - 11, fy - 2.5, 22, 5);
        SKL.Sprites.drawCard(ctx, p.cardLook, c.pose, face, cx, fy, 2.5);
        if (c.ball) SKL.Sprites.drawBall(ctx, cx + face * c.ball, fy - 9, 3, null, 1.9);
        if (p.isCaptain) {
          R.rect(x + CARD_W - 13, y + 3, 10, 10, '#ffd800'); R.text('C', x + CARD_W - 10, y + 5, '#402800', { shadow: false });
        }
        var ov = SKL.playerOverall(p.data);           // rating badge: overall over position, like a trading card
        R.rect(x + 2, y + 2, 29, 27, 'rgba(8,12,28,0.82)');
        R.rect(x + 2, y + 2, 29, 1, POS_COL[p.data.pos] || '#fff');
        R.text(String(ov), x + 16.5, y + 6, SKL.UI.ratingColor(ov), { scale: 2, align: 'center' });
        R.text(p.data.pos, x + 16.5, y + 21, POS_COL[p.data.pos] || '#fff', { align: 'center' });
        R.text('#' + p.data.num, x + 34, y + 4, '#ffffff', { scale: 1 });
        ctx.restore();
        // name plate
        R.rect(x, y + ART, CARD_W, CARD_H - ART, '#16213a');
        // surname line = the words of the short name (e.g. DI LORENZO), first-name line = the rest
        var words = p.data.name.split(' '), disp = SKL.displayName(p.data).replace(/^(?:[^.\s]{1,2}\.)+/, '');
        var dw = disp.split(' ').length, at = -1;
        for (var wi = 0; wi + dw <= words.length; wi++) if (words.slice(wi, wi + dw).join(' ') === disp) at = wi;
        if (at < 0 || dw === 1) { at = words.length - 1; dw = 1; }
        if (words.length === 1) at = 0;
        var last = upper(words.slice(at, at + dw).join(' '), td.id), first = upper(words.slice(0, at).concat(words.slice(at + dw)).join(' '), td.id);
        if (first) R.text(first, x + CARD_W / 2, y + ART + 1, '#ffffff', { align: 'center' });
        var big = R.textWidth(last, 2) <= CARD_W - 6;
        R.text(last, x + CARD_W / 2, y + ART + (big ? 16 : 15), '#ffffff', { align: 'center', scale: big ? 2 : 1 });
      }
    },

    // the whole squad in one table, best first (by the chosen column)
    renderList: function (ctx, td) {
      var key = COLS[this.sortCol][0];
      R.text((SKL.UI.touch() ? 'SORT: ' : '\u2190\u2192 SORT BY ') + COLS[this.sortCol][1], VW - 4, 3, SKL.UI.touch() ? '#ffd84a' : '#8090b0', { align: 'right', shadow: false });
      var rows = td.players.slice().sort(function (a, b) {
        return colVal(b, key) - colVal(a, key) || SKL.playerOverall(b) - SKL.playerOverall(a);
      });
      var best = COLS.map(function (c) {                 // the squad's best in each column
        return Math.max.apply(null, td.players.filter(function (pd) { return c[0] === 'ovr' || pd.pos !== 'GK'; }).map(function (pd) { return colVal(pd, c[0]); }));
      });
      var X0 = 162, DX = 25, y0 = TOP + 4, RH = 14;
      // header
      R.text('#', 22, y0, '#8090b0', { align: 'right', shadow: false });
      R.text('NAME', 30, y0, '#8090b0', { shadow: false });
      R.text('POS', 118, y0, '#8090b0', { shadow: false });
      COLS.forEach(function (c, i) {
        var on = i === this.sortCol, cx = X0 + i * DX + (i ? 14 : 0);
        if (on) R.rect(cx - 21, y0 - 2, 23, 11, '#2a4a80');
        R.text(c[1], cx, y0, on ? '#ffd84a' : '#8090b0', { align: 'right', shadow: false });
      }, this);
      R.text('SPECIAL', 332, y0, '#8090b0', { shadow: false });
      R.rect(4, y0 + 10, VW - 8, 1, '#3a5a8a');
      rows.forEach(function (pd, r) {
        var y = y0 + 15 + r * RH;
        if (r % 2) R.rect(4, y - 3, VW - 8, RH, '#13203c');
        if (pd.default) R.rect(4, y - 3, 2, RH, '#ffd84a');   // in the starting six
        R.text(String(pd.num), 22, y, '#c0c8e0', { align: 'right' });
        R.nameText(SKL.displayName(pd) + (pd.captain ? ' (C)' : ''), 30, y, pd.captain ? '#ffd84a' : '#ffffff');
        R.text(pd.pos, 118, y, POS_COL[pd.pos] || '#fff');
        COLS.forEach(function (c, i) {
          var v = colVal(pd, c[0]), cx = X0 + i * DX + (i ? 14 : 0);
          var top = v === best[i] && (i === 0 || pd.pos !== 'GK');
          if (top) R.rect(cx - (i ? 13 : 13), y - 2, i ? 15 : 15, 11, 'rgba(255,216,74,0.22)');
          R.text(String(v), cx, y, i === 0 ? SKL.UI.ratingColor(v) : statColor(v), { align: 'right', scale: 1 });
        });
        var sp = SKL.SPECIALS[pd.special];
        R.text(sp ? sp.id : '-', 332, y, sp ? sp.color : '#606880');
      });
      var hint = SKL.UI.touch() ? 'TAP A COLUMN TO SORT' : 'A: BACK';
      R.text(hint, 6, VH - 9, '#8090b0', { shadow: false });
      R.rect(VW - 210, VH - 10, 2, 9, '#ffd84a');
      R.text('STARTING SIX', VW - 204, VH - 9, '#8090b0', { shadow: false });
      R.rect(VW - 120, VH - 11, 12, 11, 'rgba(255,216,74,0.22)');
      R.text('BEST OUTFIELD', VW - 104, VH - 9, '#8090b0', { shadow: false });
    }
  };
})();
