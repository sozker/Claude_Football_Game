// Boot the game.
(function () {
  var canvas = document.getElementById('screen');
  canvas.focus();
  window.addEventListener('click', function () { canvas.focus(); });

  // Developer self-test: open index.html#selftest to simulate CPU matches
  // and print statistics instead of starting the game normally.
  if (location.hash.indexOf('selftest') >= 0) { runSelfTest(); return; }

  // Developer shortcuts: #watch = CPU vs CPU match, #play = 1P match,
  // #scene=name opens a screen, #ticks=N fast-forwards N updates.
  var h = location.hash;
  var sceneArg = (h.match(/scene=(\w+)/) || [])[1];
  if (h.indexOf('watch') >= 0 || h.indexOf('play') >= 0) {
    SKL.session.mode = h.indexOf('watch') >= 0 ? 'CPU' : '1P';
    SKL.session.humanTeam = SKL.session.mode === 'CPU' ? null : 0;
    var hh = (h.match(/home=(\w+)/) || [])[1], aa = (h.match(/away=(\w+)/) || [])[1];   // e.g. &home=ENG&away=TUR
    if (hh && SKL.teamById(hh)) SKL.session.homeId = hh;
    if (aa && SKL.teamById(aa)) SKL.session.awayId = aa;
    SKL.scenes.match.start();
  } else if (sceneArg && SKL.scenes[sceneArg]) {
    SKL.loop.setScene(SKL.scenes[sceneArg]);
  } else {
    SKL.loop.setScene(SKL.scenes.title);
  }
  // #watch&subTest : play the substitution scene for the away team's #2 player right away
  if (h.indexOf('subTest') >= 0 && SKL.scenes.match.match) {
    var sm = SKL.scenes.match.match, st = sm.teams[1], outP = st.onField[1];
    var subPos = (h.match(/subPos=(\w+)/) || [])[1] || outP.data.pos;   // &subPos=MF: bring on a man of that position
    var inP = st.bench().filter(function (b) { return b.data.pos === subPos; })[0] || st.bench()[0];
    st.substitute(1, inP, sm);
  }
  var gkt = (h.match(/gkTest=(\w+)/) || [])[1];
  if (gkt && SKL.scenes.match.match) SKL.devKeeperShot(gkt);
  if (/[&#]upTest/.test(h) && SKL.scenes.match.match) SKL.devUppercut();
  var spId = (h.match(/special=(\w+)/) || [])[1];
  // #special=COMET&ss=TIDE_WALL : the keeper answers with that super save (screenshots)
  var ssId = (h.match(/[&#]ss=(\w+)/) || [])[1];
  if (ssId && SKL.SUPER_SAVES[ssId]) SKL.devSuperSave = ssId;
  // #special=COMET&stopTest : the keeper always stops it (no super save), to see the drop and the fall into the net
  if (/[&#]stopTest/.test(h)) { SKL.SUPER_STOP_MIN = SKL.SUPER_STOP_MAX = 1; SKL.MAX_SUPER_SAVES = 0; }
  if (spId && SKL.SPECIALS[spId]) {
    SKL.session.mode = '1P'; SKL.session.humanTeam = 0;
    var sh = (h.match(/home=(\w+)/) || [])[1], sa = (h.match(/away=(\w+)/) || [])[1];   // &home=..&away=.. (the away keeper faces it)
    if (sh && SKL.teamById(sh)) SKL.session.homeId = sh;
    if (sa && SKL.teamById(sa)) SKL.session.awayId = sa;
    SKL.scenes.match.start();
    SKL.devSpecial(spId);
  }
  // #watch&shootout : jump straight to a penalty shootout (screenshots)
  if (/[&#]shootout/.test(h) && SKL.scenes.match.match) { var pmm = SKL.scenes.match.match; pmm.half = 2; pmm.state = 'play'; pmm.endHalf(); }
  var ticks = parseInt((h.match(/ticks=(\d+)/) || [])[1] || '0', 10);
  if (ticks) SKL.loop.simulate(ticks);
  if (h.indexOf('freeze') >= 0) SKL.devFreeze = true;
  // #press=ArrowDown,ArrowRight,... : simulated key taps, one every 3 frames (for screenshots/tests)
  var press = (h.match(/press=([\w,]+)/) || [])[1];
  if (press) press.split(',').forEach(function (code) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: code }));
    SKL.loop.simulate(2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: code }));
    SKL.loop.simulate(1);
  });
  SKL.loop.start();

  function runSelfTest() {
    var errors = [];
    window.onerror = function (msg, src, line) { errors.push(msg + ' @' + line); };
    var out = { matches: [], errors: errors };
    // every CPU substitution must be like for like (GK/DF/MF/FW)
    out.subs = { made: 0, wrongPos: 0, pairs: [], inPlay: 0, maxTeam: 0, overLimit: 0, firstHalf: 0, firstHalfFresh: 0, mfForFw: 0 };
    // a CPU player who is the last man in range must never pass (it should shoot)
    out.lastManPasses = 0;
    out.alonePasses = 0;      // a CPU player alone in the opponents' half (no team-mate ahead) must never pass
    ['shortPass', 'longPass'].forEach(function (fn) {
      var orig = SKL.Player.prototype[fn];
      SKL.Player.prototype[fn] = function (match) {
        if (match && match.ball && match.ball.owner === this && !this.team.human && match.state === 'play' && !this.mustPass &&
            SKL.AI.lastManInRange(match, this, this.team)) out.lastManPasses++;
        if (match && match.ball && match.ball.owner === this && !this.team.human && match.state === 'play' && !this.mustPass &&
            SKL.AI.aloneAhead(match, this, this.team)) out.alonePasses++;
        return orig.apply(this, arguments);
      };
    });
    // nobody may take more than SKL.MAX_SUPERS_PER_HALF super shots in a half
    out.supersPerHalf = { max: 0, overLimit: 0 };
    var origSS = SKL.Player.prototype.specialShot;
    SKL.Player.prototype.specialShot = function (match) {
      var r = origSS.apply(this, arguments);
      if (match && match.state !== 'pk' && match.ball.special && match.ball.special.by === this) {
        out.supersPerHalf.max = Math.max(out.supersPerHalf.max, this.supersHalf || 0);
        if ((this.supersHalf || 0) > SKL.MAX_SUPERS_PER_HALF) out.supersPerHalf.overLimit++;
      }
      return r;
    };
    var origSub = SKL.Team.prototype.substitute;
    SKL.Team.prototype.substitute = function (i, inP, m) {
      var outP = this.onField[i], ok = origSub.apply(this, arguments);
      if (ok && !this.human) {
        out.subs.made++;
        if (outP.data.pos === 'FW' && inP.data.pos === 'MF' && m && m.half === 2 && m.state !== 'halftime') out.subs.mfForFw++;   // the allowed fallback
        else if (outP.data.pos !== inP.data.pos) out.subs.wrongPos++;
        if (m && m.state !== 'halftime') out.subs.inPlay++;          // made during the match, not at the break
        if (m && m.state !== 'halftime' && m.half === 1) {            // first half: only players who are nearly finished
          out.subs.firstHalf++;
          if (outP.staminaPct() >= SKL.SUB_FIRST_HALF) out.subs.firstHalfFresh++;
        }
        out.subs.maxTeam = Math.max(out.subs.maxTeam, this.subsMade);
        if (this.subsMade > SKL.MAX_SUBS) out.subs.overLimit++;
        if (out.subs.pairs.length < 8) out.subs.pairs.push(outP.data.pos + ':' + outP.data.short + '>' + inP.data.short);
      }
      return ok;
    };
    // who the human controls: always the man on the ball; the keeper only while he holds it
    out.control = { onBall: 0, onBallBad: 0, gkBad: 0, lostBall: 0, lostBallOk: 0, q: 0, qOk: 0, offPitch: 0 };
    var U2 = SKL.util;
    // an AI outfield player who stands still far from his spot for 4+ seconds of play is stuck
    out.stuck = { count: 0, worst: 0, who: [] };
    // a player who moves across the pitch for over 2 s while his pose is not run/walk is stuck in a pose (legs frozen)
    out.floatPose = { count: 0, who: [] };
    function trackFloat(m, s) {
      if (m.state !== 'play' || m.freezeT > 0 || m.superSave || m.subShow) return;
      m.allPlayers().forEach(function (p) {
        var ps = SKL.Draw.poseOf(p), mv = Math.abs(p.vx) + Math.abs(p.vy) > 0.5;
        var odd = mv && p.state === 'normal' && ps[0] !== 'run' && ps[0] !== 'walk' && ps[0] !== 'celebrate' && ps[0] !== 'gkhold';   // a keeper walks with the ball held
        p._floatT = odd ? (p._floatT || 0) + 1 : 0;
        if (p._floatT === 60) {
          s.count++;
          if (s.who.length < 12) s.who.push({ n: p.data.short, pose: ps[0], z: +p.z.toFixed(1), vz: +p.vz.toFixed(2), dive: p.dive, kick: p.kickPose,
            boost: p.boostPose, spec: p.specialPose, ss: !!p.ssPose, block: p.blockPose, punch: p.punchPose, skid: p.skidT, trap: p.trapT, gk: p.isGK, dej: p.dejected });
        }
      });
    }
    function trackStuck(m, s) {
      if (m.state !== 'play' || m.subShow || m.superSave || m.cutin || m.duel || m.freezeT > 0) return;   // paused frames don't count
      m.teams.forEach(function (t) {
        t.onField.forEach(function (p) {
          if (p.slot <= 0 || !t.isAIControlled(p) || p.isDown() || m.ball.owner === p) { p._stillT = 0; return; }
          var moved = Math.abs(p.x - (p._lx || 0)) + Math.abs(p.y - (p._ly || 0)) > 0.3;
          p._lx = p.x; p._ly = p.y;
          var h = t.homePos(p, m), far = U2.dist(p.x, p.y, h.x, h.y) > 40;
          p._stillT = !moved && far && p.state === 'normal' ? (p._stillT || 0) + 1 : 0;   // fights (punch, charge) don't count
          s.worst = Math.max(s.worst, p._stillT);
          if (p._stillT === 120) { s.count++; if (s.who.length < 6) s.who.push(p.data.short + ' ' + p.state + (p.mustPass ? ' mustPass' : '') + ' y' + Math.round(p.y) + ' x' + Math.round(p.x) +
            ' | ball ' + Math.round(m.ball.x) + ',' + Math.round(m.ball.y) + ',' + Math.round(m.ball.z) + (m.ball.special ? ' sp ' + m.ball.special.id + ' t' + m.ball.special.t : '') + (m.ball.owner ? ' own ' + m.ball.owner.data.short : '') + ' ai ' + (p.ai && p.ai.plan)); }
        });
      });
    }
    function trackControl(m, c) {
      m.teams.forEach(function (t) {
        if (!t.user) return;
        var o = m.ball.owner;
        if (t.onField.indexOf(t.user) < 0) c.offPitch++;
        if ((m.state === 'play' || m.state === 'restart') && o && o.team === t) {
          c.onBall++; if (t.user !== o) c.onBallBad++;
        }
        if (t.user.isGK && o !== t.user && m.state === 'play' && !(m.freezeT > 0) && !m.superSave && !m.duel) {   // frozen frames and after the whistle don't count
          c.gkBad++; c.gkBadWhy = (c.gkBadWhy || []).concat([m.state + (m.superSave ? ' ss' + m.superSave.t : '') + (m.freezeT > 0 ? ' frz' : '') + ' own:' + (o ? o.data.short : '-')]).slice(-6); }
        if (t._checkLost) {                     // the tick after losing the ball: the closest outfield player is now yours
          t._checkLost = false;
          var best = m.closestOutfield(t), b = m.ball;
          c.lostBall++;
          if (best && U2.dist(t.user.x, t.user.y, b.x, b.y) <= U2.dist(best.x, best.y, b.x, b.y) + 8) c.lostBallOk++;
        }
        if (o && o.team !== t && m._prevPoss === t && m.state === 'play') t._checkLost = true;
      });
      if (m.ball.owner) m._prevPoss = m.ball.owner.team;
    }
    // a crude "human": moves about, passes and shoots with the ball, tackles without it
    function autoUser(m, team, t) {
      var c = team.user;
      if (!c || t % 7) return;
      c.input.mx = [-1, 0, 1][(t / 50 | 0) % 3]; c.input.my = [-1, 0, 1][(t / 70 | 0) % 3];
      if (m.ball.owner === c) {
        if (c.holdT > 50 && t % 3 === 0) { if (c.isGK || c.mustPass || t % 2) c.shortPass(m, team.attackDir, 0); else c.shoot(m, 0); }
      } else {
        if (t % 63 === 0) c.slideTackle(m, 1, 0);
        if (t % 77 === 0) c.attack(m, 1, 0);
      }
    }
    var nMatches = parseInt((location.hash.match(/n=(\d+)/) || [])[1] || '4', 10);
    try {
      // render every screen once
      ['title', 'controls', 'mode', 'teamSelect', 'lineup'].forEach(function (name) {
        SKL.session.mode = '1P'; SKL.session.humanTeam = 0;
        SKL.loop.setScene(SKL.scenes[name]);
        SKL.loop.simulate(5);
        SKL.scenes[name].render(SKL.render.ctx);
      });
      for (var k = 0; k < nMatches; k++) {
        var human = k % 2 === 0 ? null : 0;
        // &teams=all rotates through every pairing; default stays JPN vs TUR
        var ids = /teams=all/.test(location.hash) ? SKL.TEAMS.map(function (t) { return t.id; }) : ['JPN', 'TUR'];
        var hId = ids[k % ids.length], aId = ids[(k + 1 + Math.floor(k / ids.length)) % ids.length];
        if (aId === hId) aId = ids[(k + 1) % ids.length];
        if (ids.length === 2) { hId = k % 3 === 2 ? 'TUR' : 'JPN'; aId = k % 3 === 2 ? 'JPN' : 'TUR'; }
        var m = new SKL.Match({ home: hId, away: aId, humanTeam: human, silent: true,
          difficulty: (location.hash.match(/diff=(\w+)/) || [])[1] || 'NORMAL',
          weather: (location.hash.match(/weather=(\w+)/) || [])[1] || 'CLEAR', pitch: (location.hash.match(/pitch=(\w+)/) || [])[1] || 'GRASS' });
        var stats = { specials: 0, restarts: 0, maxStill: 0, states: {}, knockdowns: 0, subsOk: true };
        m.logForm = true;
        var origSpecial = m.onSpecial, origRestart = m.setupRestart, origGoal = m.scoreGoal;
        stats.goalInfo = [];
        m.scoreGoal = function (team, scorer) {
          var b = this.ball, gk = this.otherTeam(team).gk();
          if (gk.saveCoolT > 0) stats.rebounds = (stats.rebounds || 0) + 1;   // scored while the keeper is still recovering
          stats.goalInfo.push((b.special || (b.shot && b.shot.duelGoal) ? 'SP' : b.shot ? 'SHOT' : 'LOOSE') +
            ' from=' + (b.shot ? Math.round(Math.abs(b.shot.fromX - this.otherTeam(team).ownGoalX())) : '-') +
            ' chk=' + (b.shot && b.shot.checked ? 1 : 0) + ' gk=' + gk.state + ' dy=' + Math.round(Math.abs(gk.y - b.y)) +
            ' spd=' + b.speed().toFixed(1) + ' z=' + Math.round(b.z));
          return origGoal.apply(this, arguments);
        };
        m.onSpecial = function (p, d) { stats.specials++; return origSpecial.call(this, p, d); };
        m.setupRestart = function () { stats.restarts++; return origRestart.apply(this, arguments); };
        var still = 0, lastX = 0, lastY = 0;
        for (var t = 0; t < 60 * 60 * 14; t++) {
          if (m.state === 'halftime') {
            if (k === 1) { var tm = m.teams[0]; tm.substitute(2, tm.bench()[1], m); tm.formation = '1-2-2'; }
            m.startSecondHalf();
          }
          if (m.state === 'fulltime') break;
          m.savePrev(); m.update();
          trackControl(m, out.control);          // check right after the game tick, before the fake player acts
          trackStuck(m, out.stuck);
          trackFloat(m, out.floatPose);
          if (human === 0) {
            autoUser(m, m.teams[0], t);
            if (t % 140 === 0) m.teams[0].setOrder(['ATTACK', 'DEFEND', 'PRESS'][(t / 140 | 0) % 3], m);
            var bo = m.ball.owner, me = m.teams[0].user;
            if (bo && bo.team !== me.team && t % 49 === 0) { var mt = m.nearestMate(me.team, bo, me); if (mt) m.teamCommand(me.team, mt, t % 98 ? 'slide' : 'charge'); }
            if (t % 900 === 450 && m.state === 'play' && bo !== me && !(m.freezeT > 0) && !m.superSave) {       // Q: switch to the closest other teammate
              var want = m.closestOutfield(me.team, me);
              window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' }));
              m.savePrev(); m.update(); t++;
              window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ' })); SKL.input.endTick();
              out.control.q++; if (m.teams[0].user === want || m.ball.owner === m.teams[0].user) out.control.qOk++;
            }
          }
          stats.states[m.state] = (stats.states[m.state] || 0) + 1;
          m.allPlayers().forEach(function (p) { if (p.state === 'down' && p.stateT === 1) stats.knockdowns++; });
          if (m.state === 'play') {
            var b = m.ball;
            if (Math.abs(b.x - lastX) + Math.abs(b.y - lastY) < 0.05) still++; else still = 0;
            stats.maxStill = Math.max(stats.maxStill, still);
            lastX = b.x; lastY = b.y;
            if (isNaN(b.x) || isNaN(b.y) || isNaN(b.z)) { errors.push('NaN ball at tick ' + t); break; }
          }
          if (t % 600 === 0) SKL.Draw.match(SKL.render.ctx, m, 0.5);
        }
        var r = m.result();
        out.matches.push({ score: r.home + ' ' + r.homeScore + '-' + r.awayScore + ' ' + r.away, shots: r.shots,
          events: r.events.map(function (e) { return e.scorer + (e.own ? '(og)' : '') + ' ' + e.minute; }),
          saves: m.saveStats, subsUsed: m.teams.map(function (t) { return t.human ? null : t.subsMade; }), benchLeft: m.teams.map(function (t) { return t.human || t.subsMade >= SKL.MAX_SUBS ? null : t.data.id + ':' + t.available().map(function (b) { return b.data.pos; }).join(',') + ' on:' + t.onField.map(function (p) { return p.data.pos + Math.round(p.staminaPct() * 100); }).join(','); }), alone: m.aloneStats, superStops: m.superStops, rebounds: stats.rebounds || 0, cmds: m.cmdStats, env: m.env.weather + '/' + m.env.pitch + (m.envStats ? ' bolts ' + m.envStats.bolts + ' zaps ' + (m.envStats.zaps || 0) + ' wet ' + (m.envStats.puddleZaps || 0) : ''), goalInfo: stats.goalInfo, specials: stats.specials, restarts: stats.restarts, knockdowns: stats.knockdowns,
          maxStillTicks: stats.maxStill, states: stats.states, endState: m.state, half: m.half,
          form: m.teams.map(function (t) { return t.data.id + ':' + (t.human ? 'human' : t.startFormation); }).join(' ') + (m.formLog ? ' | ' + m.formLog.join(', ') : ''),
          superSaves: m.teams.map(function (t) { return t.superSaves || 0; }), woodwork: m.woodworkHits || 0, lastMan: m.lastManStats || null, uppercuts: m.uppercutStats || null, superRoles: m.superRoles || null, fade: m.fadeStats || null });
        if (m.uppercutStats) { var uo = out.uppercut = out.uppercut || { n: 0, landedHalf: 0, notDown: 0 }; uo.n += m.uppercutStats.n; uo.landedHalf += m.uppercutStats.landedHalf; uo.notDown += m.uppercutStats.n - m.uppercutStats.downAfter; uo.air = (uo.air || 0) + (m.uppercutStats.air || 0); }
        m.teams.forEach(function (t) { if ((t.superSaves || 0) > SKL.MAX_SUPER_SAVES) out.superSaveOverCap = (out.superSaveOverCap || 0) + 1; });
        if (m.ssRepeat) out.superSaveRepeat = (out.superSaveRepeat || 0) + m.ssRepeat;   // same keeper, same shot, same half: must stay absent
      }
      // penalty shootouts (CPU vs CPU and with a human team that gives no input)
      // tournament mode: whole cups simulated with the real engine; the draw, every winner and the champion must make sense
      out.tournament = { runs: [], bad: 0, pitch: {}, weather: {} };
      for (var tr = 0; tr < 3; tr++) {
        var TS = SKL.Tournament.create('JPN');
        SKL.Tournament.simRoundsSync(4);
        var all = TS.rounds[0].concat(TS.rounds[1], TS.rounds[2], TS.rounds[3]), SZ = SKL.Tournament.SIZE;
        var qfIds = TS.rounds[0].reduce(function (a, m) { return a.concat([m.a, m.b]); }, []);
        var ok = all.length === SZ - 1 && all.every(function (m) { return m.winner && (m.winner === m.a || m.winner === m.b) && m.res; }) &&
          !!TS.champion && TS.champion === TS.rounds[3][0].winner && TS.slots[0] === 'JPN' && TS.rounds[0][0].a === 'JPN' &&
          qfIds.filter(function (id, i) { return qfIds.indexOf(id) === i; }).length === SZ &&
          [1, 2, 3].every(function (rd) { return TS.rounds[rd].length === SZ >> (rd + 1) &&
            TS.rounds[rd].every(function (m, i) { return m.a === TS.rounds[rd - 1][i * 2].winner && m.b === TS.rounds[rd - 1][i * 2 + 1].winner; }); });
        if (!ok) out.tournament.bad++;
        all.forEach(function (m) { out.tournament.pitch[m.pitch] = (out.tournament.pitch[m.pitch] || 0) + 1; out.tournament.weather[m.weather] = (out.tournament.weather[m.weather] || 0) + 1; });
        // top scorers: every goal of the cup counted once (own goals left out), sorted, at most 10
        var evN = all.reduce(function (n, m) { return n + m.res.events.filter(function (e) { return !e.own; }).length; }, 0);
        var tsAll = SKL.Tournament.topScorers(999), tsN = tsAll.reduce(function (n, e) { return n + e.goals; }, 0);
        var ts10 = SKL.Tournament.topScorers(10);
        if (tsN !== evN || ts10.length > 10 || ts10.some(function (e, i) { return i && e.goals > ts10[i - 1].goals; })) out.tournament.bad++;
        out.tournament.runs.push({ champion: TS.champion, eliminatedJPN: TS.eliminated, top: ts10.slice(0, 3).map(function (e) { return e.name + ' ' + e.team + ' ' + e.goals; }),
          games: all.map(function (m) { return m.a + ' ' + m.res.homeScore + '-' + m.res.awayScore + (m.res.pk ? ' p' + m.res.pk.join('-') : '') + ' ' + m.b; }) });
      }
      var cond = { pitch: {}, weather: {} };
      for (var cr = 0; cr < 2000; cr++) { var cc = SKL.Tournament.rollConditions(); cond.pitch[cc.pitch] = (cond.pitch[cc.pitch] || 0) + 1; cond.weather[cc.weather] = (cond.weather[cc.weather] || 0) + 1; }
      out.tournament.roll2000 = cond;
      // the real flow after your match: result screen -> CONTINUE -> the bracket plays the other three, frame by frame
      (function () {
        var TT = SKL.Tournament, st = TT.create('JPN'), um = TT.userMatch();
        TT.onUserMatch({ home: um.a, away: um.b, homeScore: 2, awayScore: 1, pk: null, events: [], shots: [3, 2],
          teamData: [SKL.teamById(um.a), SKL.teamById(um.b)], captains: [SKL.teamById(um.a).players[1], SKL.teamById(um.b).players[1]] });
        var onResult = SKL.loop.current() === SKL.scenes.result;
        SKL.loop.setScene(SKL.scenes.tournament);
        var frames = 0;
        while (st.sim && frames < 5000) { SKL.scenes.tournament.update(); frames++; }
        var qf = st.rounds[1];
        out.tournament.flow = { onResult: onResult, frames: frames, round: st.round, qfReady: qf.length === 4 && qf[0].a === 'JPN',
          nextIsUser: TT.userMatch() === qf[0], menu: SKL.scenes.tournament.menu.items[0].label };
        TT.state = null; SKL.session.tournament = null; SKL.session.onMatchEnd = null;
      })();
      SKL.Tournament.state = null;
      out.shootouts = [];
      [null, 0].forEach(function (hum) {
        var nPk = parseInt((location.hash.match(/pkN=(\d+)/) || [])[1] || '3', 10);
        for (var r = 0; r < nPk; r++) {
          var pm = new SKL.Match({ home: 'JPN', away: 'TUR', humanTeam: hum, silent: true });
          pm.half = 2; pm.state = 'play';
          pm.endHalf();
          var n = 0;
          while (pm.state !== 'fulltime' && n < 40000) {
            pm.savePrev(); pm.update(); n++;
            if (n % 500 === 0) SKL.Draw.match(SKL.render.ctx, pm, 0.5);
          }
          pm.pkStats = pm.pkStats || null;
          var kk = pm.pk.kicks.map(function (a) { return a.map(function (x) { return x ? 'o' : 'x'; }).join(''); });
          out.shootouts.push({ human: hum, ticks: n, state: pm.state, score: pm.pkScore, kicks: kk, result: pm.result().pk, superStops: pm.superStops, superSaves: (pm.saveStats || {}).superSaves || 0 });
        }
      });
      (function () {      // your throw-in taker loses the ball: he must walk back, not stay frozen on the line
        var sm = new SKL.Match({ home: 'JPN', away: 'TUR', humanTeam: 0, silent: true });
        sm.state = 'play';
        var tm0 = sm.teams[0];
        var ru = tm0.onField[3]; ru.x = 300; ru.y = 90;           // starts well infield: he must sprint over
        sm.setupRestart('throw', tm0, 300, 0);
        var taker = sm.restartRun ? sm.restartRun.taker : sm.ball.owner, runT = 0, stolen = false;
        while (sm.restartRun && runT < 200) { sm.savePrev(); sm.update(); runT++; if (sm.ball.owner && sm.ball.owner !== taker) stolen = true; }
        out.restartRun = { ticks: runT, arrived: sm.ball.owner === taker, onLine: Math.round(taker.y), stolen: stolen };
        for (var i = 0; i < 40; i++) { sm.savePrev(); sm.update(); }
        var thief = sm.teams[1].onField[3];
        thief.x = taker.x + 6; thief.y = taker.y + 4;
        sm.ball.setOwner(thief);
        var y0 = taker.y, x0 = taker.x;
        for (var j = 0; j < 150; j++) { sm.savePrev(); sm.update(); }
        out.throwInTakerFreed = { mustPass: taker.mustPass, movedIn: Math.round(taker.y - y0), moved: Math.round(Math.abs(taker.y - y0) + Math.abs(taker.x - x0)), isUser: tm0.user === taker };
      })();
      out.pkLog = SKL.pkLog;
      (function () {      // a knockdown keeps him on the turf for 5 s
        var km = new SKL.Match({ home: 'JPN', away: 'TUR', humanTeam: null, silent: true }); km.state = 'play';
        var kp = km.teams[0].onField[2]; kp.knockDown(km, 40, 1);
        var n = 0; while (kp.state === 'down' && n < 400) { kp.update(km); n++; }
        out.knockdownTicks = n;
      })();
      // mechanics checks
      out.checks = {};
      (function () {
        var cm = new SKL.Match({ home: 'JPN', away: 'TUR', humanTeam: 0, silent: true });
        cm.state = 'play';
        var c = cm.teams[0].captain, mate = cm.teams[0].onField.filter(function (q) { return q !== c && q.slot > 0; })[0];
        c.x = mate.x; c.y = mate.y; c.vx = c.vy = 0;
        c.jump(cm);
        for (var i = 0; i < 4; i++) c.update(cm);
        var ok = c.shoulderJump(cm);
        out.checks.shoulderJump = ok && c.vz === 4.6 && mate.boostPose > 0;
        var peak = 0; for (var j = 0; j < 80 && c.state === 'jump'; j++) { c.update(cm); peak = Math.max(peak, c.z); }
        out.checks.shoulderPeak = Math.round(peak);
        // special only near the top of the jump
        var p2 = cm.teams[0].onField[2]; cm.ball.setOwner(p2); p2.jump(cm); p2.update(cm);
        out.checks.earlyPressIsVolley = !p2.inSpecialWindow();
        // a mistimed jumping shot still becomes a super shot about 40% of the time
        var supers = 0, tries = 300;
        for (var q = 0; q < tries; q++) {
          var jm = new SKL.Match({ home: 'JPN', away: 'TUR', humanTeam: 0, silent: true }); jm.state = 'play';
          var js = jm.teams[0].onField[3]; jm.ball.setOwner(js); js.jump(jm); js.update(jm);
          js.shoot(jm, 0);
          if (jm.ball.special) supers++;
        }
        out.checks.earlyJumpSuperPct = Math.round(supers / tries * 100);
        // special paths: biggest per-tick sideways step
        out.checks.specialMaxStep = {};
        Object.keys(SKL.SPECIALS).forEach(function (id) {
          var b = new SKL.Ball(); var sh = cm.teams[0].onField[3];
          b.x = 400; b.y = 40; b.z = 14;
          b.startSpecial(sh, SKL.SPECIALS[id], SKL.FIELD_W + 12, 80);
          var mx = 0, py = b.y;
          for (var t = 0; t < 40; t++) { b.update(null); mx = Math.max(mx, Math.abs(b.y - py)); py = b.y; }
          out.checks.specialMaxStep[id] = Math.round(mx * 10) / 10;
        });
        // Turkey's signature shots: 30 shots each with two defenders in the lane; their own rules must fire
        out.checks.signature = {};
        ['WOLF', 'DRUM', 'EYE', 'FERRY', 'TB2', 'ROOSTER', 'TGV', 'GARGOYLE', 'GOLD', 'BAGUETTE', 'SUN', 'CONDOR', 'TANGO', 'JAGUAR', 'TAMBORIM', 'ARARA', 'WAVE', 'LION', 'BIGBEN', 'SWORD', 'FOG', 'SHIELD', 'VESUVIO', 'VESPA', 'GONDOLA', 'TORO', 'CAPE', 'FLAMENCO', 'SPIRE', 'KATANA', 'KOI', 'SHURIKEN', 'KITSUNE', 'ATLAS', 'BERRAD', 'KOUMMYA', 'ZELLIGE', 'EAGLE', 'PYRAMID', 'SCARAB', 'KHOPESH', 'CHEETAH', 'CARPET', 'SAMOVAR', 'SHAHED', 'ADLER', 'AUTOBAHN', 'MASSKRUG', 'TANK', 'DOLPHIN', 'DORIC', 'HOPLITE', 'SIPHON', 'IBWOLF', 'GALO', 'AZULEJO', 'ESPADA', 'BALDEAGLE', 'TORCH', 'QUILT', 'RAPTOR', 'GOLDEAGLE', 'TALAVERA', 'SOMBRERO', 'MACUAHUITL', 'SIPAHI'].forEach(function (id) {
          var r = { n: 0, goals: 0, superSaves: 0, pierced: 0, shoved: 0, snapped: 0, popped: 0, spiked: 0, orbited: 0, stalled: 0, bit: 0, cuts: 0, hops: 0, struck: 0, fogReveal: 0, sandwich: 0, tremor: 0, boosted: 0, gored: 0, whipped: 0, glints: 0, barIn: 0, slices: 0, climbed: 0, split: 0, warped: 0, bombs: 0, bombed: 0, grazed: 0, chest: 0, mauled: 0, spilled: 0, poured: 0, steamed: 0, splashed: 0, hooked: 0, slashes: 0, sheared: 0, geoBounce: 0, swooped: 0, wingtips: 0, ploughed: 0, carried: 0, burst: 0, ducked: 0, sickle: 0, clinks: 0, tails: 0, dipped: 0, tipped: 0, blown: 0, scalded: 0, loitered: 0, buzzed: 0, lively: 0, overdrive: 0, tugged: 0, slammed: 0, foamed: 0, armour: 0, fired: 0, skips: 0, slick: 0, bowled: 0, bounced: 0, ricochet: 0, heat: 0, prowled: 0, crowed: 0, pulsed: 0, chipped: 0, snapped2: 0, ringed: 0, dived: 0, gusted: 0, beacon: 0, glared: 0, frayed: 0, supersonic: 0, boomed: 0, blasted: 0, stooped: 0, dusted: 0, glazed: 0, ole: 0, brimmed: 0, cleaved: 0, chopped: 0, cavalry: 0, trembled: 0, charged: 0, sipSpill: 0 };
          for (var k = 0; k < 30; k++) {
            var sm = new SKL.Match({ home: 'JPN', away: 'TUR', humanTeam: null, silent: true }); sm.state = 'play';
            var tt = sm.teams[1], sh = tt.onField[4], dir = tt.attackDir, gx = tt.oppGoalX();
            sh.data = Object.create(sh.data); sh.data.special = id;
            sh.x = gx - dir * 130; sh.y = 40 + (k % 7) * 11; sh.facing = dir;
            [1, 2].forEach(function (j, n) { var d = sm.teams[0].onField[j]; d.x = gx - dir * (95 - n * 30); d.y = sh.y + (n ? 4 : -2); d.vx = d.vy = 0; });
            sm.ball.setOwner(sh); sm.ball.y = sh.y; sh.setState('jump'); sh.z = 14; sh.vz = 0.5; sh.stamina = sh.maxStamina;
            sh.specialShot(sm, 0);
            var s = sm.ball.special; if (!s) continue;
            r.n++;
            var hurtSeen = false, calm = 0;
            for (var t = 0; t < 400 && sm.state === 'play'; t++) {
              sm.update();
              if (sm.teams[0].onField.some(function (q) { return q.state === 'hurt'; })) hurtSeen = true;
              calm = !sm.ball.special && !sm.duel && !sm.superSave && !sm.cutin && !(sm.freezeT > 0) ? calm + 1 : 0;
              if (calm > 30) break;                       // the shot is over and the ball has settled
            }
            if (sm.state === 'goal') r.goals++;
            if (sm.saveStats && sm.saveStats.superSaves) r.superSaves++;
            if (s.pierced) r.pierced++;
            if (hurtSeen) r.shoved++;
            if (s.snapped) r.snapped++;
            if (s.popX) r.popped++;
            if (s.spiked) r.spiked++;
            if (s.orbited) r.orbited++;
            if (s.stalled) r.stalled++;
            if (s.committed) r.bit++;
            if (s.cuts >= 2) r.cuts++;
            if (s.hops >= 2) r.hops++;
            if (s.struck) r.struck++;
            if (s.snapDir) r.fogReveal++;
            if (s.sandwich) r.sandwich++;
            if (s.tremors) r.tremor++;
            if (s.boosted) r.boosted++;
            if (s.gored) r.gored++;
            if (s.whipped) r.whipped++;
            if (s.glints) r.glints++;
            if (sm.spireIn) r.barIn++;
            if (s.slices) r.slices++;
            if (s.climbed) r.climbed++;
            if (s.split) r.split++;
            if (s.warped) r.warped++;
            if (s.dropped) r.bombs += s.dropped;
            if (s.bombed) r.bombed++;
            if (s.grazes) r.grazed++;
            if (s.chest) r.chest++;
            if (s.mauled) r.mauled++;
            if (s.spilled) r.spilled++;
            if (s.poured) r.poured++;
            if (s.steamed) r.steamed++;
            if (s.splashed) r.splashed++;
            if (s.hooked) r.hooked++;
            if (s.slashes) r.slashes++;
            if (s.sheared) r.sheared++;
            if (s.geoBounce) r.geoBounce++;
            if (s.swooped) r.swooped++;
            if (s.wingtips) r.wingtips += s.wingtips;
            if (s.ploughed) r.ploughed += s.ploughed;
            if (s.carried) r.carried++;
            if (s.burst) r.burst++;
            if (s.ducked) r.ducked += s.ducked;
            if (s.sickle) r.sickle++;
            if (s.clinks) r.clinks += s.clinks;
            if (s.tails) r.tails += s.tails;
            if (s.dipped) r.dipped++;
            if (s.tipped) r.tipped++;
            if (s.blown) r.blown++;
            if (s.scalded) r.scalded += s.scalded;
            if (s.loitered) r.loitered++;
            if (s.buzzed) r.buzzed += s.buzzed;
            if (s.lively) r.lively++;
            if (s.overdrive) r.overdrive++;
            if (s.tugged) r.tugged += s.tugged;
            if (s.slammed) r.slammed++;
            if (s.foamed) r.foamed += s.foamed;
            if (s.armour) r.armour += s.armour;
            if (s.fired) r.fired++;
            if (s.skips) r.skips += s.skips;
            if (s.slick) r.slick += s.slick;
            if (s.bowled) r.bowled += s.bowled;
            if (s.bounced) r.bounced += s.bounced;
            if (s.ricochet) r.ricochet++;
            if (s.heat) r.heat += s.heat;
            if (s.prowled) r.prowled += s.prowled;
            if (s.crowed) r.crowed++;
            if (s.pulsed) r.pulsed += s.pulsed;
            if (s.chipped) r.chipped += s.chipped;
            if (s.snapped2) r.snapped2++;
            if (s.ringed) r.ringed += s.ringed;
            if (s.dived) r.dived++;
            if (s.gusted) r.gusted += s.gusted;
            if (s.beacon) r.beacon++;
            if (s.glared) r.glared += s.glared;
            if (s.frayed) r.frayed += s.frayed;
            if (s.supersonic) r.supersonic++;
            if (s.boomed) r.boomed += s.boomed;
            if (s.blasted) r.blasted++;
            if (s.stooped) r.stooped++;
            if (s.dusted) r.dusted += s.dusted;
            if (s.glazed) r.glazed += s.glazed;
            if (s.ole) r.ole++;
            if (s.brimmed) r.brimmed += s.brimmed;
            if (s.cleaved) r.cleaved++;
            if (s.chopped) r.chopped += s.chopped;
            if (s.cavalry) r.cavalry += s.cavalry;
            if (s.trembled) r.trembled += s.trembled;
            if (s.charged) r.charged++;
            if (s.sipSpill) r.sipSpill++;
          }
          out.checks.signature[id] = r;
        });
      })();
      // super shots lose power with distance: 30 shots from each range, nobody in the lane, the keeper on his line
      (function () {
        var ids = ['COMET', 'WOLF', 'LION', 'TANK', 'SAMOVAR', 'GALO'];
        out.checks.fadeRange = {};
        [100, 180, 240, 330].forEach(function (range) {
          var r = { n: 0, goals: 0, spent: 0, superSaves: 0 };
          for (var k = 0; k < 30; k++) {
            var sm = new SKL.Match({ home: 'JPN', away: 'TUR', humanTeam: null, silent: true }); sm.state = 'play';
            var tt = sm.teams[1], sh = tt.onField[4], dir = tt.attackDir, gx = tt.oppGoalX();
            sh.data = Object.create(sh.data); sh.data.special = ids[k % ids.length];
            sh.x = gx - dir * range; sh.y = 50 + (k % 5) * 12; sh.facing = dir;
            sm.teams[0].onField.forEach(function (q) { if (!q.isGK) { q.x = gx - dir * (range + 60); q.vx = q.vy = 0; } });
            sm.ball.setOwner(sh); sm.ball.y = sh.y; sh.setState('jump'); sh.z = 14; sh.vz = 0.5; sh.stamina = sh.maxStamina;
            sh.specialShot(sm, 0);
            var s = sm.ball.special; if (!s) continue;
            r.n++;
            var calm = 0;
            for (var t = 0; t < 500 && sm.state === 'play'; t++) {
              sm.update();
              calm = !sm.ball.special && !sm.duel && !sm.superSave && !sm.cutin && !(sm.freezeT > 0) ? calm + 1 : 0;
              if (calm > 30) break;
            }
            if (sm.state === 'goal') r.goals++;
            if (s.spent) r.spent++;
            if (sm.saveStats && sm.saveStats.superSaves) r.superSaves++;
          }
          out.checks.fadeRange[range] = r;
        });
      })();
      // pause + result screens
      SKL.loop.setScene(SKL.scenes.pause, { match: m, back: SKL.scenes.match });
      SKL.scenes.pause.render(SKL.render.ctx);
      SKL.scenes.pause.view = 'subs'; SKL.scenes.pause.render(SKL.render.ctx);
      SKL.loop.setScene(SKL.scenes.result, m.result());
      SKL.scenes.result.render(SKL.render.ctx);
    } catch (e) {
      errors.push(String(e && e.stack || e));
    }
    var pre = document.createElement('pre');
    pre.id = 'result';
    pre.textContent = JSON.stringify(out, null, 1);
    document.body.appendChild(pre);
    document.title = 'SELFTEST DONE';
  }
})();
