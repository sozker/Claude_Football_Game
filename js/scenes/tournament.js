// Tournament mode: a 16-team knockout cup (round of 16, quarter-finals, semi-finals, final).
// SKL.Tournament holds the draw and plays the CPU matches with the real match engine (silently, a slice per frame);
// SKL.scenes.tournament is the two-sided bracket view with the START MATCH / CONTINUE buttons.
(function () {
  var R = SKL.render, I = SKL.input, U = SKL.util, A = SKL.audio, UI = SKL.UI;
  var VW = SKL.VIEW_W, VH = SKL.VIEW_H;
  var ROUND_NAMES = ['ROUND OF 16', 'QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'];
  var ROUND_PLURAL = ['ROUND OF 16', 'QUARTER-FINALS', 'SEMI-FINALS', 'FINAL'];
  var SIZE = 16, LAST = 3;      // teams in the draw; index of the final round
  var SIM_MS = 12;              // time a frame may spend on simulated matches
  var SIM_CAP = 60000;          // safety: a match that never ends is decided on ratings

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function weighted(list) {     // [[value, weight], ...]
    var tot = 0, r; list.forEach(function (e) { tot += e[1]; });
    r = Math.random() * tot;
    for (var i = 0; i < list.length; i++) { r -= list[i][1]; if (r < 0) return list[i][0]; }
    return list[0][0];
  }

  var T = SKL.Tournament = {
    state: null,
    ROUND_NAMES: ROUND_NAMES, ROUND_PLURAL: ROUND_PLURAL, LAST: LAST,

    // Random match conditions, grass and clear weather the most likely.
    rollConditions: function () {
      return {
        pitch: weighted([['GRASS', 60], ['SAND', 20], ['STREET', 20]]),
        weather: weighted([['CLEAR', 50], ['RAIN', 20], ['WIND', 15], ['STORM', 15]])
      };
    },

    newMatch: function (a, b) {
      var c = T.rollConditions();
      return { a: a, b: b, pitch: c.pitch, weather: c.weather, res: null, winner: null };
    },

    // The user's team takes the top-left slot; 15 rivals are drawn at random from all the other teams.
    // Round-of-16 matches 0-3 fill the left half of the bracket (top to bottom), 4-7 the right half.
    SIZE: SIZE,
    create: function (userId) {
      var others = shuffle(SKL.TEAMS.map(function (t) { return t.id; }).filter(function (id) { return id !== userId; })).slice(0, SIZE - 1);
      var slots = [userId].concat(others);
      var r16 = [];
      for (var i = 0; i < slots.length / 2; i++) r16.push(T.newMatch(slots[i * 2], slots[i * 2 + 1]));
      T.state = { user: userId, slots: slots, rounds: [r16, [], [], []], round: 0, eliminated: false, champion: null, sim: null };
      return T.state;
    },

    current: function () { var S = T.state; return S && !S.champion ? S.rounds[S.round] : null; },
    userMatch: function () {
      var S = T.state, r = T.current();
      if (!r || S.eliminated) return null;
      for (var i = 0; i < r.length; i++) if ((r[i].a === S.user || r[i].b === S.user) && !r[i].winner) return r[i];
      return null;
    },

    winnerOf: function (res) {
      if (res.pk) return res.pk[0] > res.pk[1] ? res.home : res.away;
      return res.homeScore >= res.awayScore ? res.home : res.away;
    },

    record: function (mt, res) {
      mt.res = { home: res.home, away: res.away, homeScore: res.homeScore, awayScore: res.awayScore, pk: res.pk ? res.pk.slice() : null, events: res.events };
      mt.winner = T.winnerOf(res);
      var S = T.state;
      if ((mt.a === S.user || mt.b === S.user) && mt.winner !== S.user) S.eliminated = true;
    },

    // When every match of the round has a winner: pair the winners for the next round, or crown the champion.
    advance: function () {
      var S = T.state, r = S.rounds[S.round];
      if (!r.every(function (m) { return !!m.winner; })) return false;
      if (S.round === LAST) { S.champion = r[0].winner; return true; }
      var nx = [];
      for (var i = 0; i < r.length; i += 2) nx.push(T.newMatch(r[i].winner, r[i + 1].winner));
      S.rounds[S.round + 1] = nx;
      S.round++;
      return true;
    },

    // ---- simulated matches: the real engine, silent, both sides CPU
    makeSim: function (mt) {
      return new SKL.Match({ home: mt.a, away: mt.b, humanTeam: null, silent: true, pitch: mt.pitch, weather: mt.weather,
        difficulty: SKL.session.difficulty });
    },
    // Run a simulated match for up to `ms` milliseconds (or to the end if ms is 0). Returns true when it is over.
    stepSim: function (sim, ms) {
      var m = sim.m, t0 = Date.now();
      while (m.state !== 'fulltime') {
        if (m.state === 'halftime') m.startSecondHalf();
        m.savePrev(); m.update();
        if (++sim.ticks > SIM_CAP) break;
        if (ms && (sim.ticks & 63) === 0 && Date.now() - t0 > ms) return false;
      }
      var res = m.result();
      if (m.state !== 'fulltime') {           // never happens in practice: decide on the ratings
        var ra = SKL.teamRating(SKL.teamById(sim.mt.a)).ovr, rb = SKL.teamRating(SKL.teamById(sim.mt.b)).ovr;
        res.pk = ra >= rb ? [1, 0] : [0, 1];
      }
      T.record(sim.mt, res);
      return true;
    },
    // Queue every unplayed match of the round that does not involve the (still alive) user.
    queueRound: function () {
      var S = T.state, r = T.current();
      if (!r) return;
      S.sim = { queue: r.filter(function (m) { return !m.winner && m !== T.userMatch(); }), cur: null };
      if (!S.sim.queue.length) { S.sim = null; T.advance(); }
    },
    // One frame of simulation; true while matches are still running.
    tickSims: function () {
      var S = T.state;
      if (!S || !S.sim) return false;
      var sm = S.sim;
      if (!sm.cur) {
        var mt = sm.queue.shift();
        if (!mt) { S.sim = null; T.advance(); return false; }
        sm.cur = { mt: mt, m: T.makeSim(mt), ticks: 0 };
      }
      if (T.stepSim(sm.cur, SIM_MS)) { sm.cur = null; A.play('menuMove'); }
      return true;
    },
    // Everything at once (self-test and dev screenshots): play `rounds` rounds, the user's matches simulated too.
    simRoundsSync: function (rounds) {
      var S = T.state;
      for (var k = 0; k < rounds && !S.champion; k++) {
        T.current().forEach(function (mt) { if (!mt.winner) T.stepSim({ mt: mt, m: T.makeSim(mt), ticks: 0 }, 0); });
        T.advance();
      }
    },

    // Top scorers over every match of the cup so far (yours and the simulated ones); own goals don't count.
    topScorers: function (n) {
      var S = T.state, by = {}, list = [];
      if (!S) return list;
      S.rounds.forEach(function (r) {
        r.forEach(function (mt) {
          if (!mt.res || !mt.res.events) return;
          mt.res.events.forEach(function (e) {
            if (e.own) return;
            var team = e.team === 0 ? mt.res.home : mt.res.away, key = team + '|' + (e.name || e.scorer);
            if (!by[key]) { by[key] = { name: e.name || e.scorer, team: team, goals: 0 }; list.push(by[key]); }
            by[key].goals++;
          });
        });
      });
      list.sort(function (a, b) { return b.goals - a.goals || (a.name < b.name ? -1 : 1); });
      return list.slice(0, n || 10);
    },

    // The user's own match (played or watched).
    playUserMatch: function (watch) {
      var mt = T.userMatch(), s = SKL.session;
      if (!mt) return;
      s.tournament = true;
      s.homeId = mt.a; s.awayId = mt.b;
      s.homeOpts = null; s.awayOpts = null;
      s.pitch = mt.pitch; s.weather = mt.weather;
      s.mode = watch ? 'CPU' : '1P';
      s.humanTeam = watch ? null : (mt.a === T.state.user ? 0 : 1);
      s.onMatchEnd = T.onUserMatch;
      if (watch) SKL.scenes.match.start(null, s.onMatchEnd);
      else SKL.loop.setScene(SKL.scenes.lineup);
    },
    onUserMatch: function (res) {
      var mt = T.userMatch();
      var round = ROUND_NAMES[T.state.round];
      if (mt) T.record(mt, res);
      T.state.afterUser = true;                 // the bracket view plays the round's other matches next
      res.tournament = true; res.roundName = round;
      SKL.loop.setScene(SKL.scenes.result, res);
    }
  };

  // ------------------------------------------------------------- bracket view
  // Two-sided bracket, six columns of 56-wide boxes: round of 16 and quarter-finals on each side, the two semi-finals
  // side by side in the middle under the trophy, the final below them.
  var BW = 56, BH = 21, GAP = 8, X0 = 4;
  function colX(c) { return X0 + c * (BW + GAP); }
  var R16Y = [32, 60, 88, 116], QFY = [46, 102];
  var BOX = {
    0: [0, 1, 2, 3].map(function (i) { return { x: colX(0), y: R16Y[i] }; }).concat([0, 1, 2, 3].map(function (i) { return { x: colX(5), y: R16Y[i] }; })),
    1: [{ x: colX(1), y: QFY[0] }, { x: colX(1), y: QFY[1] }, { x: colX(4), y: QFY[0] }, { x: colX(4), y: QFY[1] }],
    2: [{ x: colX(2), y: 74 }, { x: colX(3), y: 74 }],
    3: [{ x: (VW - BW) / 2, y: 114 }]
  };

  function teamRow(id, x, y, score, state, isUser, pkWin) {
    var td = SKL.teamById(id);
    if (!td) { R.text('?', x + 12, y, '#606080', { shadow: false }); return; }
    var dim = state === 'lost';
    UI.flag(id, x + 3, y - 0.5, 11, 7.5);
    if (dim) R.rect(x + 2.5, y - 1, 12, 8.5, 'rgba(10,14,40,0.55)');        // knocked out: the flag fades
    R.text(id, x + 17, y, dim ? '#707088' : isUser ? '#ffff80' : '#ffffff');
    if (pkWin) R.text('P', x + 37, y, '#60e0ff');                            // won on penalties
    if (score != null) R.text(score, x + BW - 2, y, dim ? '#707088' : state === 'won' ? '#ffff60' : '#ffffff', { align: 'right' });
  }

  function matchBox(mt, x, y, live) {
    var S = T.state, userIn = mt && (mt.a === S.user || mt.b === S.user);
    var border = userIn ? '#ffff40' : live ? '#a0a0ff' : '#606080';
    R.box(x, y, BW, BH, live ? '#203070' : '#141c40', border);
    if (!mt) { R.text('?', x + BW / 2, y + 7, '#606080', { align: 'center', shadow: false }); return; }
    var r = mt.res, sa = null, sb = null;
    if (r) { sa = String(r.homeScore); sb = String(r.awayScore); }
    var pk = r && r.pk;
    teamRow(mt.a, x, y + 3, sa, mt.winner ? (mt.winner === mt.a ? 'won' : 'lost') : null, mt.a === S.user, pk && mt.winner === mt.a);
    teamRow(mt.b, x, y + 12, sb, mt.winner ? (mt.winner === mt.b ? 'won' : 'lost') : null, mt.b === S.user, pk && mt.winner === mt.b);
  }

  function lineH(x0, x1, y, c) { R.rect(Math.min(x0, x1), y, Math.abs(x1 - x0) + 1, 1, c); }
  function lineV(x, y0, y1, c) { R.rect(x, Math.min(y0, y1), 1, Math.abs(y1 - y0) + 1, c); }
  // join a pair of boxes into the next box (to the right on the left side, to the left on the right side)
  function joint(a, b, to, left, c) {
    var ax = left ? a.x + BW : a.x - 1, tx = left ? to.x - 1 : to.x + BW, mx = Math.round((ax + tx) / 2);
    var ay = a.y + BH / 2 | 0, by = b.y + BH / 2 | 0, ty = to.y + BH / 2 | 0;
    lineH(ax, mx, ay, c); lineH(ax, mx, by, c); lineV(mx, ay, by, c); lineH(mx, tx, ty, c);
  }
  // a semi-final drops into the side of the final below it
  function dropJoint(sf, fin, left, c) {
    var sx = left ? sf.x + 12 : sf.x + BW - 13, fy = fin.y + BH / 2 | 0;
    lineV(sx, sf.y + BH, fy, c); lineH(sx, left ? fin.x - 1 : fin.x + BW, fy, c);
  }

  // A gold cup drawn with rectangles.
  function trophy(cx, top, t) {
    var g = '#ffd040', d = '#b08018', l = '#fff4b0';
    R.rect(cx - 11, top, 22, 3, d);                      // rim
    R.rect(cx - 10, top + 3, 20, 10, g);                 // bowl
    R.rect(cx - 8, top + 13, 16, 4, g);
    R.rect(cx - 5, top + 17, 10, 3, g);
    R.rect(cx + 4, top + 4, 4, 12, d);                   // shade
    R.rect(cx - 7, top + 4, 2, 8, l);                    // shine
    R.rect(cx - 16, top + 4, 6, 2, g); R.rect(cx - 16, top + 4, 2, 8, g); R.rect(cx - 16, top + 10, 6, 2, g);   // handles
    R.rect(cx + 10, top + 4, 6, 2, g); R.rect(cx + 14, top + 4, 2, 8, d); R.rect(cx + 10, top + 10, 6, 2, d);
    R.rect(cx - 2, top + 20, 4, 5, d);                   // stem
    R.rect(cx - 8, top + 25, 16, 3, g);                  // base
    R.rect(cx - 10, top + 28, 20, 5, '#503010');
    R.rect(cx - 6, top + 29, 12, 2, '#c09040');          // plate
    if (((t >> 3) % 6) === 0) R.rect(cx - 6, top + 6, 2, 2, '#ffffff');   // glint
  }

  function renderScorersPage(ctx) {
    var S = T.state, list = T.topScorers(10);
    UI.background(ctx, 'rgba(0,0,30,0.7)');
    UI.title('TOP SCORERS', 6);
    R.text('SKL CUP - ALL MATCHES', VW / 2, 24, '#a0a0c0', { align: 'center', shadow: false });
    var x0 = 52, top = 40, step = 16;
    R.text('#', x0, top - 4, '#808098', { align: 'right', shadow: false });
    R.text('PLAYER', x0 + 30, top - 4, '#808098', { shadow: false });
    R.text('TEAM', 236, top - 4, '#808098', { shadow: false });
    R.text('GOALS', VW - 52, top - 4, '#808098', { align: 'right', shadow: false });
    R.rect(x0 - 12, top + 5, VW - 2 * (x0 - 12), 1, '#404870');
    if (!list.length) R.text('NO GOALS YET', VW / 2, top + 40, '#c0c0c0', { align: 'center' });
    var rank = 0, prev = -1;
    list.forEach(function (e, i) {
      if (e.goals !== prev) { rank = i + 1; prev = e.goals; }            // tied scorers share a place
      var y = top + 10 + i * step, mine = e.team === S.user, col = mine ? '#ffff80' : '#ffffff';
      if (i % 2 === 0) R.rect(x0 - 12, y - 3, VW - 2 * (x0 - 12), step, 'rgba(255,255,255,0.05)');
      R.text(String(rank), x0, y, rank === 1 ? '#ffd040' : '#c0c0c0', { align: 'right' });
      UI.flag(e.team, x0 + 10, y - 0.5, 12, 8);
      R.nameText(e.name, x0 + 30, y + 1, col);
      R.text(SKL.teamById(e.team).name, 236, y, mine ? '#ffff80' : '#c0c0c0');
      R.text(String(e.goals), VW - 52, y, rank === 1 ? '#ffd040' : col, { align: 'right' });
    });
    UI.hint('S / A / ESC: BACK TO THE BRACKET', 'TAP TO GO BACK TO THE BRACKET');
  }

  var CHAMP_X = 74, CHAMP_W = VW - 4 - 74;           // champion panel: the room right of the captain figure
  var scene = SKL.scenes.tournament = {
    renderScorers: renderScorersPage,
    enter: function () {
      this.t = 0;
      this.view = 'main';
      if (!T.state) {                                   // opened straight from a dev hash
        var h = location.hash;
        T.create((h.match(/tteam=(\w+)/) || [])[1] || 'JPN');
        var nr = parseInt((h.match(/tround=(\d+)/) || [])[1] || '0', 10);
        if (nr) T.simRoundsSync(nr);
        if (/tview=scorers/.test(h)) this.view = 'scorers';
      }
      if (T.state.afterUser) { T.state.afterUser = false; T.queueRound(); }
      A.playMusic('title');
      this.buildMenu();
    },
    buildMenu: function () {
      var S = T.state, self = this, items = [];
      if (S.champion) {
        items.push({ label: 'NEW TOURNAMENT', action: function () { SKL.session.tournament = true; SKL.loop.setScene(SKL.scenes.teamSelect); } });
        items.push({ label: 'TOP SCORERS', action: function () { self.view = 'scorers'; } });
        items.push({ label: 'MAIN MENU', action: function () { self.leave(); } });
      } else if (T.userMatch()) {
        items.push({ label: 'START MATCH', action: function () { self.view = 'choose'; self.choose.sel = 0; } });
        items.push({ label: 'TOP SCORERS', action: function () { self.view = 'scorers'; } });
        items.push({ label: 'MAIN MENU', action: function () { self.view = 'quit'; self.quit.sel = 0; } });
      } else {
        items.push({ label: 'CONTINUE', action: function () { T.queueRound(); self.buildMenu(); } });
        items.push({ label: 'TOP SCORERS', action: function () { self.view = 'scorers'; } });
        items.push({ label: 'MAIN MENU', action: function () { self.view = 'quit'; self.quit.sel = 0; } });
      }
      this.menu = new UI.Menu(items, S.champion ? { cols: 3, maxW: CHAMP_W, pad: 12 } : { cols: 3 });
      this.choose = new UI.Menu([
        { label: '1 PLAYER VS CPU', action: function () { T.playUserMatch(false); } },
        { label: 'CPU VS CPU (WATCH)', action: function () { T.playUserMatch(true); } },
        { label: 'BACK', action: function () { self.view = 'main'; } }
      ], { cols: 3 });
      this.quit = new UI.Menu([
        { label: 'NO, KEEP PLAYING', action: function () { self.view = 'main'; } },
        { label: 'YES, QUIT TOURNAMENT', action: function () { self.leave(); } }
      ], { cols: 2 });
    },
    leave: function () {
      T.state = null;
      SKL.session.tournament = null; SKL.session.onMatchEnd = null;
      SKL.loop.setScene(SKL.scenes.title);
    },
    update: function () {
      this.t++;
      var S = T.state;
      if (S.sim) {                                      // results coming in: no input meanwhile
        var hadChamp = !!S.champion;
        T.tickSims();
        if (!S.sim) { this.buildMenu(); if (!hadChamp && S.champion) A.play('goal'); }
        return;
      }
      if (this.view === 'scorers') {
        var T2 = SKL.touch;
        if (I.pressed('back') || I.pressed('confirm') || (T2 && T2.active && T2.taps.length)) { A.play('menuBack'); this.view = 'main'; }
        return;
      }
      if (this.view === 'choose') {
        if (I.pressed('back') && !I.pressed('confirm')) { A.play('menuBack'); this.view = 'main'; return; }
        this.choose.update(); return;
      }
      if (this.view === 'quit') {
        if (I.pressed('back') && !I.pressed('confirm')) { A.play('menuBack'); this.view = 'main'; return; }
        this.quit.update(); return;
      }
      if (I.pressed('back') && !I.pressed('confirm') && !S.champion) { A.play('menuBack'); this.view = 'quit'; this.quit.sel = 0; return; }
      if (this.t > 10) this.menu.update();
    },
    render: function (ctx) {
      var S = T.state, t = this.t;
      if (this.view === 'scorers') { this.renderScorers(ctx); return; }
      UI.background(ctx, 'rgba(0,0,30,0.6)');
      UI.title('SKL CUP', 6);
      var hc = '#a0a0c0', hy = 23;
      [[0, 'LAST 16'], [1, 'QUARTERS'], [4, 'QUARTERS'], [5, 'LAST 16']].forEach(function (h) {
        R.text(h[1], colX(h[0]) + BW / 2, hy, S.round === (h[1] === 'LAST 16' ? 0 : 1) && !S.champion ? '#ffffff' : hc, { align: 'center', shadow: false });
      });
      var line = '#8090c0';
      for (var j = 0; j < 4; j++) joint(BOX[0][j * 2], BOX[0][j * 2 + 1], BOX[1][j], j < 2, line);
      joint(BOX[1][0], BOX[1][1], BOX[2][0], true, line);
      joint(BOX[1][2], BOX[1][3], BOX[2][1], false, line);
      dropJoint(BOX[2][0], BOX[3][0], true, line);
      dropJoint(BOX[2][1], BOX[3][0], false, line);
      var live = S.sim && S.sim.cur ? S.sim.cur.mt : (T.userMatch() || null);
      for (var rd = 0; rd <= LAST; rd++) {
        for (var i = 0; i < BOX[rd].length; i++) {
          var mt = S.rounds[rd][i] || null;
          matchBox(mt, BOX[rd][i].x, BOX[rd][i].y, mt && mt === live);
        }
      }
      R.text('SEMI-FINALS', VW / 2, BOX[2][0].y - 9, S.round === 2 && !S.champion ? '#ffffff' : hc, { align: 'center', shadow: false });
      R.text('FINAL', VW / 2, BOX[3][0].y - 9, '#ffe060', { align: 'center', shadow: false });
      var anyPk = S.rounds.some(function (r) { return r.some(function (m) { return m.res && m.res.pk; }); });
      if (anyPk) {                                      // legend for the cyan P
        R.text('P', VW / 2 - 56, 140, '#60e0ff', { shadow: false });
        R.text('= WON ON PENALTIES', VW / 2 - 48, 140, '#8088a8', { shadow: false });
      }
      trophy(VW / 2, 30, t);

      // bottom panel
      var py = 150;
      R.rect(0, py, VW, VH - 12 - py, 'rgba(0,0,20,0.55)');
      if (S.champion) {
        var ct = SKL.teamById(S.champion), mine = S.champion === S.user;
        // the captain celebrates on the left; title, line and buttons share the room to his right
        var ctx2 = CHAMP_X + CHAMP_W / 2, touch = UI.touch();
        R.text(mine ? 'CHAMPIONS!' : ct.name, ctx2, py + (touch ? 2 : 3), '#ffd040', { align: 'center', scale: 2 });
        R.text(mine ? 'THE CUP IS YOURS' : 'ARE THE CHAMPIONS', ctx2, py + (touch ? 18 : 20), '#ffffff', { align: 'center' });
        if (!this.capFig || this.capFig.team !== S.champion) {
          var cap = ct.players.filter(function (p) { return p.captain; })[0] || ct.players[1];
          var p = new SKL.Player(cap, { data: ct }); p.isCaptain = true; p.facing = 1;
          this.capFig = { team: S.champion, p: p };
        }
        var bob = Math.abs(Math.sin(t * 0.1)) * 6;
        R.rect(40 - 12, 206, 24, 3, 'rgba(0,0,0,0.35)');
        SKL.Draw.player(ctx, this.capFig.p, 40, 206 - bob, null, { pose: 'celebrate', frame: (t >> 4) & 1, scale: 2 });
        this.menu.draw(ctx2, py + (touch ? 39 : 31), 11);
      } else if (S.sim) {
        var cur = S.sim.cur && S.sim.cur.mt;
        R.text('RESULTS COMING IN' + '...'.slice(0, (t >> 4) % 4), VW / 2, py + 10, '#ffff60', { align: 'center' });
        if (cur) R.text(SKL.teamById(cur.a).name + ' VS ' + SKL.teamById(cur.b).name, VW / 2, py + 24, '#ffffff', { align: 'center' });
      } else if (this.view === 'choose' || this.view === 'quit') {
        var mn = this.view === 'choose' ? this.choose : this.quit;
        if (this.view === 'quit') R.text('QUIT THIS TOURNAMENT?', VW / 2, py + 4, '#ff8080', { align: 'center' });
        mn.draw(VW / 2, this.view === 'choose' ? py + (UI.touch() ? 26 : 6) : py + 20, 12);
      } else {
        var um = T.userMatch(), rn = ROUND_NAMES[S.round];
        if (um) {
          R.text(rn + ': ' + SKL.teamById(um.a).name + ' VS ' + SKL.teamById(um.b).name, VW / 2, py + 4, '#ffffff', { align: 'center' });
          R.text(SKL.PITCHES[um.pitch].name + ' / ' + um.weather, VW / 2, py + 14, '#c0e0ff', { align: 'center' });
        } else {
          R.text(S.eliminated ? SKL.teamById(S.user).name + ' ARE OUT' : ROUND_PLURAL[S.round], VW / 2, py + 4, S.eliminated ? '#ff8080' : '#ffffff', { align: 'center' });
          R.text('CONTINUE TO PLAY THE ' + ROUND_PLURAL[S.round], VW / 2, py + 14, '#c0c0c0', { align: 'center' });
        }
        this.menu.draw(VW / 2, py + (UI.touch() ? 34 : 28), 11);
      }
      UI.hint(S.sim ? 'PLEASE WAIT' : 'ARROWS: CHOOSE   S: OK   A / ESC: BACK', S.sim ? 'PLEASE WAIT' : 'TAP TO CHOOSE');
    }
  };
})();
