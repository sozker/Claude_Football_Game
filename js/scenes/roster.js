// Squad roster: big, detailed player cards (3 x 2 per page) with names underneath.
// Title menu > SQUADS.  Left/Right: page, Up/Down: team.  Dev: #scene=roster&team=TUR&page=1
(function () {
  var R = SKL.render, I = SKL.input, A = SKL.audio, VW = SKL.VIEW_W;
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

  SKL.scenes.roster = {
    enter: function () {
      var h = location.hash;
      var tid = (h.match(/team=(\w+)/) || [])[1];
      this.team = 0; this.page = parseInt((h.match(/page=(\d)/) || [])[1] || '0', 10);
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
      if (I.pressed('back') || I.pressed('confirm')) { A.play('menuBack'); SKL.loop.setScene(SKL.scenes.title); return; }
      var n = SKL.TEAMS.length;
      if (I.pressed('left') || I.pressed('right')) {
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
      R.text('\u2191\u2193 TEAM', 4, 3, '#8090b0', { shadow: false });
      R.text('\u2190\u2192 PAGE ' + (this.page + 1) + '/' + this.pages, VW - 4, 3, '#8090b0', { align: 'right', shadow: false });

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
        R.text(String(p.data.num), x + 4, y + 4, '#ffffff', { scale: 1 });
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
    }
  };
})();
