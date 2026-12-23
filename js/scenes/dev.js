// Developer helpers: sprite gallery (#scene=gallery) and special-shot demo (#special=ID).
(function () {
  var R = SKL.render, I = SKL.input, VW = SKL.VIEW_W;

  // #scene=squad : every player of both teams, to check faces and hair
  SKL.scenes.squad = {
    enter: function () {
      var self = this; this.figs = [];
      ['JPN', 'TUR'].forEach(function (id) {
        var td = SKL.teamById(id), team = { data: td };
        td.players.forEach(function (pd, i) {
          var p = new SKL.Player(pd, team); p.isGK = pd.pos === 'GK'; p.isCaptain = !!pd.captain;
          self.figs.push(p);
        });
      });
    },
    update: function () { if (I.pressed('back') || I.pressed('confirm')) SKL.loop.setScene(SKL.scenes.title); },
    render: function (ctx) {
      R.clear('#3a8a3a');
      this.figs.forEach(function (p, i) {
        var x = 16 + (i % 12) * 31, y = 70 + Math.floor(i / 12) * 100;
        SKL.Draw.player(ctx, p, x, y, null, { pose: 'stand', frame: 0 });
        SKL.Draw.player(ctx, p, x, y + 40, null, { pose: 'run', frame: 1 });
        R.text(p.data.short.substr(0, 6), x, y + 44, '#ffffff', { align: 'center' });
      });
    }
  };

  // #scene=faces&team=TUR : each player's head big, front (card) and profile (match), to compare with photos
  SKL.scenes.faces = {
    enter: function () {
      var tid = (location.hash.match(/team=(\w+)/) || [])[1] || 'TUR', td = SKL.teamById(tid), team = { data: td };
      this.figs = td.players.map(function (pd) {
        var p = new SKL.Player(pd, team); p.isGK = pd.pos === 'GK';
        p.lk = SKL.Sprites.lookFor(td, false, false, p.ap);   // outfield kit for everyone: the face is what counts
        return p;
      });
    },
    update: function () { if (I.pressed('back') || I.pressed('confirm')) SKL.loop.setScene(SKL.scenes.title); },
    render: function (ctx) {
      R.clear('#2a3a4a');
      this.figs.forEach(function (p, i) {
        var cx = 32 + (i % 6) * 64, top = Math.floor(i / 6) * 112;
        ctx.save(); ctx.beginPath(); ctx.rect(cx - 32, top, 64, 98); ctx.clip();
        SKL.Sprites.draw(ctx, p.lk, 'stand', 0, 1, cx - 4, top + 140, 4.6);
        ctx.restore();
        R.text(p.data.short.substr(0, 9), cx, top + 104, '#ffffff', { align: 'center' });
      });
    }
  };

  // #scene=fxsheet&team=MAR (or &ids=ATLAS,TORO) : each transformed special shot big (left) and at in-play size on
  // grass (right), to judge the drawings. &t=N sets the animation tick.
  SKL.scenes.fxsheet = {
    enter: function () {
      var h = location.hash, ids = (h.match(/ids=([\w,]+)/) || [])[1];
      if (ids) this.ids = ids.split(',');
      else {
        var td = SKL.teamById((h.match(/team=(\w+)/) || [])[1] || 'MAR'), seen = {};
        this.ids = td.players.map(function (p) { return p.special; }).filter(function (id) {
          var fx = SKL.SpecialFX[id], ok = fx && fx.hidden && !seen[id]; seen[id] = true; return ok;
        });
      }
      this.t0 = parseInt((h.match(/[&#]t=(\d+)/) || [])[1] || '40', 10);
      this.t = 0;
      if (/bench/.test(h)) {                          // &bench: ms per in-play draw of each shot (texture caches warm)
        var out = [], FX = SKL.SpecialFX, ctx = SKL.render.ctx, self = this;
        this.ids.forEach(function (id) {
          var fx = FX[id], def = SKL.SPECIALS[id], n = 200, t0;
          var ball = { x: 0, y: 0, z: 0, vx: 4, vy: 0, spin: 0, trail: [], special: { id: id, def: def, t: 24, dir: 1, travel: 60, drift: 1, hook: 1, far: 1 } };
          for (var w = 0; w < 5; w++) FX.drawFront(ctx, { tick: w, particles: [] }, ball, fx, 100, 100, 0, 0, 0);
          t0 = performance.now();
          for (var i = 0; i < n; i++) FX.drawFront(ctx, { tick: i, particles: [] }, ball, fx, 100, 100, 0, 0, 0);
          out.push(id + ' ' + ((performance.now() - t0) / n).toFixed(3) + ' ms');
        });
        var pre = document.createElement('pre'); pre.id = 'bench'; pre.textContent = out.join('\n'); document.body.appendChild(pre);
      }
    },
    update: function () { this.t++; if (I.pressed('back') || I.pressed('confirm')) SKL.loop.setScene(SKL.scenes.title); },
    render: function (ctx) {
      R.clear('#1c2438');
      var FX = SKL.SpecialFX, tick = this.t0 + this.t;
      this.ids.slice(0, 4).forEach(function (id, i) {
        var def = SKL.SPECIALS[id], fx = FX[id], cx = (i % 2) * 192, cy = Math.floor(i / 2) * 112;
        var ball = { x: 0, y: 0, z: 0, vx: 4, vy: 0, spin: tick, trail: [],
          special: { id: id, def: def, t: 24, dir: 1, travel: 60, drift: 1, hook: 1, far: 1 } };
        var m = { tick: tick, particles: [] };
        ctx.save(); ctx.beginPath(); ctx.rect(cx, cy, 192, 112); ctx.clip();
        R.rect(cx + 132, cy + 52, 60, 60, '#3a8a3a');                    // grass swatch for the in-play size
        try { FX.drawFront(ctx, m, ball, fx, cx + 70, cy + 60, 0, 0, 0, 3.6); } catch (e) { R.text('ERR', cx + 60, cy + 50, '#f00'); }
        try { FX.drawFront(ctx, m, ball, fx, cx + 162, cy + 84, 0, 0, 0); } catch (e) { R.text('ERR', cx + 150, cy + 80, '#f00'); }
        ctx.restore();
        R.rect(cx, cy, 192, 1, '#405070'); R.rect(cx, cy, 1, 112, '#405070');
        R.text(def.name, cx + 4, cy + 4, def.color);
      });
    }
  };

  SKL.scenes.gallery = {
    enter: function () {
      this.t = 0;
      var self = this;
      this.figs = [];
      [['JPN', false], ['JPN', true], ['TUR', false], ['TUR', true]].forEach(function (c) {
        var td = SKL.teamById(c[0]);
        var team = { data: td };
        var p = new SKL.Player(td.players[c[1] ? 0 : 3], team);
        p.isGK = c[1]; p.isCaptain = !c[1];
        self.figs.push(p);
      });
    },
    update: function () {
      this.t++;
      this.show = this.show || 0;
      if (I.pressed('left')) this.show = (this.show + 3) % 4;
      if (I.pressed('right')) this.show = (this.show + 1) % 4;
      if (I.pressed('back') || I.pressed('confirm')) SKL.loop.setScene(SKL.scenes.title);
    },
    render: function (ctx) {
      R.clear('#3a8a3a');
      var poses = [['stand', 0], ['stand', 1], ['walk', 0], ['walk', 2], ['run', 0], ['run', 1], ['run', 2], ['run', 3], ['run', 4], ['run', 5],
        ['jump', 0], ['jump', 1], ['land', 0], ['skid', 0], ['kick', 0], ['kick', 1], ['kick', 2], ['pass', 0], ['pass', 1], ['header', 0], ['header', 1], ['windup', 0], ['overhead', 0], ['slide', 0], ['slide', 1],
        ['down', 0], ['getup', 0], ['getup', 1], ['getup', 2], ['punch', 0], ['punch', 1], ['punch', 2],
        ['charge', 0], ['hurt', 0], ['hurt', 1], ['celebrate', 0], ['celebrate', 1], ['throw', 0], ['throw', 1], ['gkready', 0], ['gkdiveup', 0], ['gkdiveup', 1], ['gkdivedown', 0], ['gkdivedown', 1], ['gkjump', 0], ['gkland', 0], ['gkhold', 0], ['gkhold', 1],
        ['gkblock', 0], ['gkpunch', 0], ['uppercut', 0], ['uppercut', 1], ['uppercut', 2], ['tumble', 0], ['tumble', 1], ['kneeslide', 0], ['airplane', 0], ['flip', 1], ['flip', 2], ['boost', 0]];
      var self = this, fig = this.figs[this.show || 0];
      poses.forEach(function (ps, i) {
        var col = i % 16, row = Math.floor(i / 16);
        var x = 13 + col * 23.8, y0 = 40 + row * 44;
        SKL.Draw.player(ctx, fig, x, y0, null, { pose: ps[0], frame: ps[1] });
        R.text(ps[0].substr(0, 3) + (ps[1] || ''), x, y0 + 3, '#ffffff', { align: 'center' });
      });
      // animated run cycle, both teams, plus the ball
      this.figs.forEach(function (p, k) {
        p.facing = k % 2 ? -1 : 1;
        SKL.Draw.player(ctx, p, 250 + k * 30, 214, null, { pose: 'run', frame: Math.floor(self.t / 4) });
      });
      SKL.Sprites.drawBall(ctx, 200, 206, self.t / 3);
      SKL.Sprites.drawBall(ctx, 220, 206, self.t / 3, '#6a6a7c');
      R.text('\u2190 \u2192: SWITCH FIGURE', 8, 202, '#c0ffc0');
      R.text('SPRITE GALLERY', VW / 2, 2, '#ffff60', { align: 'center' });
    }
  };

  // Set up the human captain in front of goal and fire a given special.
  // #watch&gkTest=up|down|high|mid : a plain shot at the away keeper, to look at his dive
  SKL.devKeeperShot = function (kind) {
    var m = SKL.scenes.match.match, team = m.teams[0], p = team.onField[5], gkT = m.teams[1], gk = gkT.gk();
    m.state = 'play'; m.banner = null;
    var gx = team.oppGoalX(), cy = SKL.FIELD_H / 2;
    gk.x = gx - team.attackDir * 10; gk.y = cy; gk.setState('normal'); gk.vx = gk.vy = 0;
    p.x = gx - team.attackDir * 70; p.y = cy; p.facing = team.attackDir;
    gkT.onField.forEach(function (q) { if (q !== gk) { q.x = gx - team.attackDir * 150; } });
    var ty = kind === 'up' ? cy - 19 : kind === 'down' ? cy + 19 : kind === 'post' ? SKL.GOAL_TOP : cy, tz = kind === 'high' ? 3.2 : 1.0;
    if (kind === 'post') gk.y = SKL.GOAL_BOTTOM + 20;            // keeper beaten: only the woodwork can save him
    var b = m.ball; b.reset(p.x + team.attackDir * 8, p.y);
    b.kick(p, team.attackDir * 7, (ty - p.y) / 8.5, tz);
    b.shot = { by: p, team: team, power: 6, special: null, fromX: b.x };
    m.camX = gx - (team.attackDir > 0 ? SKL.VIEW_W - 60 : 60);
  };

  // #watch&upTest : a home forward with the ball in the six-yard box: the keeper's rising fist
  SKL.devUppercut = function () {
    var m = SKL.scenes.match.match, team = m.teams[0], opp = m.teams[1], gk = opp.gk();
    var p = team.onField.filter(function (q) { return q.data.pos === 'FW'; })[0] || team.onField[1];
    var gx = team.oppGoalX();
    m.state = 'play'; m.banner = null;
    gk.x = gx - team.attackDir * 4; gk.y = SKL.FIELD_H / 2 - 8; gk.setState('normal');
    p.x = gx - team.attackDir * 24; p.y = SKL.FIELD_H / 2 + 4; p.facing = team.attackDir; p.setState('normal');
    m.ball.setOwner(p);
    m.camX = SKL.util.clamp(gx - SKL.VIEW_W / 2, -56, SKL.FIELD_W + 56 - SKL.VIEW_W);
  };

  SKL.devSpecial = function (id) {
    var sc = SKL.scenes.match, m = sc.match;
    var team = m.teams[0], p = team.captain;
    p.data = Object.create(p.data); p.data.special = id;
    m.state = 'play'; m.banner = null;
    var near = parseInt((location.hash.match(/[&#]near=(\d+)/) || [])[1] || '130', 10);   // &near=N: shoot from N px out
    p.x = team.oppGoalX() - team.attackDir * near; p.y = SKL.FIELD_H / 2 + 10;
    p.facing = team.attackDir;
    m.ball.setOwner(p);
    p.setState('jump'); p.z = 14; p.vz = 0.5;
    m.camX = p.x - SKL.VIEW_W / 2 + team.attackDir * 60;
    m.resolveBall();
    p.specialShot(m, 0);
  };
})();
