// Substitution scene: play stops for a moment, the fourth official raises the board,
// the player coming off walks away and the substitute runs on. S / Enter skips it.
(function () {
  var R = SKL.render, VW = SKL.VIEW_W;
  var LEN = 72;                       // sim ticks per substitution (about 2.4 s)

  SKL.Match.prototype.queueSubShow = function (team, out, inn) {
    if (this.silent) return;          // self-test matches skip the scene
    this.subQueue = this.subQueue || [];
    this.subQueue.push({ team: team, out: out, inn: inn });
    if (!this.subShow) this.nextSubShow();
  };
  SKL.Match.prototype.nextSubShow = function () {
    var q = this.subQueue && this.subQueue.shift();
    this.subShow = q ? { team: q.team, out: q.out, inn: q.inn, t: 0 } : null;
    if (q) this.sfx('whistle');
  };
  // returns true while the scene is running (the match is frozen)
  SKL.Match.prototype.subShowTick = function () {
    var s = this.subShow;
    s.t++;
    var I = SKL.input;
    if (s.t > 8 && (I.pressed('confirm') || I.pressed('pause'))) s.t = LEN;
    if (s.t >= LEN) { this.nextSubShow(); return !!this.subShow; }
    return true;
  };

  function ease(x) { x = Math.max(0, Math.min(1, x)); return 1 - (1 - x) * (1 - x); }

  function figure(ctx, p, x, y, pose, frame, facing) {
    var keep = p.facing; p.facing = facing;
    SKL.Draw.player(ctx, p, x, y, null, { pose: pose, frame: frame, scale: 2 });
    p.facing = keep;
  }

  function board(ctx, x, y, numOut, numIn, t) {
    R.rect(x + 18, y + 34, 3, 26, '#7c7c7c');                     // handle
    R.rect(x - 1, y - 1, 42, 38, '#fcfcfc');
    R.rect(x, y, 40, 36, '#000000');
    var blink = (t >> 2) % 6 !== 0;
    R.text(String(numOut), x + 20, y + 3, blink ? '#f83800' : '#881400', { align: 'center', scale: 2, shadow: false });
    R.text(String(numIn), x + 20, y + 20, blink ? '#58d854' : '#007800', { align: 'center', scale: 2, shadow: false });
    R.rect(x + 2, y + 17, 36, 1, '#545454');
  }

  SKL.SubShow = {
    draw: function (ctx, m) {
      var s = m.subShow, t = s.t, td = s.team.data;
      var open = ease(t / 8) * (t > LEN - 8 ? ease((LEN - t) / 8) : 1);
      var H = Math.round(104 * open), cy = 116, top = cy - H / 2;
      SKL.Draw.nesDim(ctx, 1);
      if (H < 4) return;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, top, VW, H); ctx.clip();
      R.rect(0, top, VW, H, '#0000bc');
      for (var gy = top + 58, k = 0; gy < top + H; gy += 6, k++) R.rect(0, gy, VW, 6, k % 2 ? '#00a800' : '#00b800');
      R.rect(0, top + 66, VW, 2, '#fcfcfc');
      var hud = SKL.UI ? SKL.UI.teamColor(td) : '#ffffff';
      R.rect(0, top, VW, 2, hud); R.rect(0, top + H - 2, VW, 2, hud);
      R.rect(0, top + 3, VW, 1, '#fcfcfc'); R.rect(0, top + H - 4, VW, 1, '#fcfcfc');
      R.text(td.name + '  -  SUBSTITUTION', VW / 2, top + 5, '#ffd84a', { align: 'center' });

      // board slides down from the top on the left
      board(ctx, 22, top + 18 + Math.round((1 - ease((t - 2) / 10)) * -50), s.out.data.num, s.inn.data.num, t);

      var fy = top + 86;
      // coming off: walks slowly toward the touchline (left), head down
      var ox = 170 - ease((t - 10) / 58) * 120;
      figure(ctx, s.out, ox, fy, 'walk', Math.floor(t / 5), -1);
      // coming on: sprints in from the right, then a fist pump
      var ix = VW + 24 - ease((t - 6) / 34) * (VW + 24 - 262);
      var arrived = t > 42;
      figure(ctx, s.inn, ix, fy, arrived ? 'celebrate' : 'run', arrived ? Math.floor(t / 8) : Math.floor(t / 3), -1);
      ctx.restore();

      // names
      if (t > 10) {
        R.text('OUT', 130 - R.nameWidth(SKL.displayName(s.out.data)) / 2 - 22, top + H - 13, '#ff6060');
        R.nameText(SKL.displayName(s.out.data), 130, top + H - 13, '#ff8080', { align: 'center' });
        R.text('IN', 270 - R.nameWidth(SKL.displayName(s.inn.data)) / 2 - 16, top + H - 13, '#70ff80');
        R.nameText(SKL.displayName(s.inn.data), 270, top + H - 13, '#90ff98', { align: 'center' });
      }
    }
  };
})();
