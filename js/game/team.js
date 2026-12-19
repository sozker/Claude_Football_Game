// A team in a match: roster, the six on the pitch, formation, captain and orders.
(function () {
  var U = SKL.util;

  SKL.ORDERS = {
    NORMAL: { key: 'NORMAL', label: 'NORMAL', color: '#ffffff' },
    ATTACK: { key: 'ATTACK', label: 'ALL ATTACK', color: '#ff6060' },
    DEFEND: { key: 'DEFEND', label: 'ALL DEFEND', color: '#60a0ff' },
    PRESS:  { key: 'PRESS',  label: 'PRESS & MARK', color: '#ffd040' },
    PASSME: { key: 'PASSME', label: 'PASS TO ME!', color: '#60ff60' }
  };

  // Default lineup for a team: [gk, 5 outfield] roster indices, captain index.
  SKL.defaultLineup = function (teamData) {
    var starters = [], bench = [], captain = -1, gk = -1;
    teamData.players.forEach(function (p, i) {
      if (p.default) starters.push(i); else bench.push(i);
      if (p.captain) captain = i;
    });
    // goalkeeper first
    for (var i = 0; i < starters.length; i++) {
      if (teamData.players[starters[i]].pos === 'GK') { gk = starters.splice(i, 1)[0]; break; }
    }
    if (gk < 0) gk = starters.shift();
    var lineup = [gk].concat(starters).slice(0, 6);
    while (lineup.length < 6 && bench.length) lineup.push(bench.shift());
    if (captain < 0 || lineup.indexOf(captain) <= 0) captain = lineup[1];
    return { lineup: lineup, captain: captain, formation: teamData.defaultFormation || '2-1-2' };
  };

  function Team(data, index, opts) {
    opts = opts || {};
    var def = SKL.defaultLineup(data);
    this.data = data;
    this.index = index;                       // 0 = home, 1 = away
    this.human = !!opts.human;
    this.formation = opts.formation || def.formation;
    this.roster = data.players.map(function (pd) { return new SKL.Player(pd, this); }, this);
    var lineup = opts.lineup || def.lineup;
    this.onField = lineup.map(function (i) { return this.roster[i]; }, this);
    this.captain = this.roster[opts.captain !== undefined ? opts.captain : def.captain];
    // play styles: FREE / PASS (pass first) / SHOOT (shoot on sight)
    var styles = opts.styles;
    this.roster.forEach(function (p, i) {
      if (styles) p.style = styles[i] || 'FREE';
      else if (!opts.human) p.style = p.tr.selfish >= 12 ? 'SHOOT' : (p.tr.obey >= 14 && p.tr.selfish <= 5 ? 'PASS' : 'FREE');
    });
    this.score = 0;
    this.attackDir = index === 0 ? 1 : -1;
    this.order = 'NORMAL';
    this.prevOrder = 'NORMAL';
    this.orderT = 0;
    this.subsMade = 0;
    this.applyLineup();
  }

  Team.prototype.applyLineup = function () {
    this.roster.forEach(function (p) { p.slot = -1; p.isGK = false; p.isCaptain = false; });
    this.onField.forEach(function (p, i) { p.slot = i; p.isGK = i === 0; });
    if (this.onField.indexOf(this.captain) <= 0) this.captain = this.onField[1];
    this.captain.isCaptain = true;
  };

  Team.prototype.bench = function () {
    var on = this.onField;
    return this.roster.filter(function (p) { return on.indexOf(p) < 0; });
  };
  // bench players who may still come on (a player taken off can't return)
  Team.prototype.available = function () { return this.bench().filter(function (p) { return !p.subbedOff; }); };
  Team.prototype.subsLeft = function () { return Math.max(0, SKL.MAX_SUBS - this.subsMade); };

  Team.prototype.gk = function () { return this.onField[0]; };
  Team.prototype.ownGoalX = function () { return this.attackDir > 0 ? 0 : SKL.FIELD_W; };
  Team.prototype.oppGoalX = function () { return this.attackDir > 0 ? SKL.FIELD_W : 0; };
  Team.prototype.slotInfo = function (p) { return SKL.FORMATIONS[this.formation][p.slot - 1]; };
  Team.prototype.role = function (p) { return p.slot === 0 ? 'GK' : this.slotInfo(p).role; };
  // world x for a "fraction of the pitch towards the opponent goal"
  Team.prototype.fxToX = function (fx) { return this.ownGoalX() + this.attackDir * fx * SKL.FIELD_W; };
  Team.prototype.xToFx = function (x) { return (x - this.ownGoalX()) * this.attackDir / SKL.FIELD_W; };
  // A human side controls one player at a time (team.user): whoever has the ball, or the one picked to defend.
  Team.prototype.isAIControlled = function (p) {
    if (this.user && p === this.user) return false;
    if (this.p2role === 'keeper' && p === this.onField[0]) return false;
    return true;
  };
  // The player that player 2 controls on this team (or null).
  Team.prototype.p2Player = function () {
    return this.p2role === 'captain' ? (this.user || this.captain) : this.p2role === 'keeper' ? this.onField[0] : null;
  };
  Team.prototype.activeOrder = function () { return SKL.ORDERS[this.order]; };

  // Starting position for kickoff (own half).
  Team.prototype.kickoffPos = function (p, kicking) {
    if (p.slot === 0) return { x: this.fxToX(0.03), y: SKL.FIELD_H / 2 };
    var s = this.slotInfo(p);
    var fx = Math.min(s.fx * 0.75, 0.42);
    var pos = { x: this.fxToX(fx), y: s.fy * SKL.FIELD_H };
    return pos;
  };

  // Where an AI player wants to stand when not chasing the ball.
  Team.prototype.homePos = function (p, match) {
    var ball = match.ball;
    if (p.slot === 0) return { x: this.fxToX(0.02), y: SKL.FIELD_H / 2 };
    var s = this.slotInfo(p);
    var bfx = U.clamp(this.xToFx(ball.x), 0, 1);
    var fx = s.fx + (bfx - 0.5) * 0.55;
    var poss = match.possessionTeam();
    if (poss === this) fx += s.role === 'FW' ? 0.16 : 0.1;
    else if (poss) fx -= 0.06;
    var follows = p.ai.obeys || p === this.captain;
    if (follows) {
      if (this.order === 'ATTACK') fx += s.role === 'DF' ? 0.28 : 0.2;
      else if (this.order === 'DEFEND') fx = Math.min(fx, 0.3) - (s.role === 'DF' ? 0.08 : 0);
    }
    fx = U.clamp(fx, 0.06, 0.9);
    var fy = s.fy * 0.75 + (ball.y / SKL.FIELD_H) * 0.25;
    return { x: this.fxToX(fx), y: U.clamp(fy, 0.05, 0.95) * SKL.FIELD_H };
  };

  // Chance that player p follows the captain's order right now.
  Team.prototype.obeyChance = function (p) {
    return U.clamp((0.3 + p.tr.obey * 0.042) * (0.65 + 0.35 * p.staminaPct()), 0.05, 0.98);
  };

  Team.prototype.setOrder = function (order, match) {
    if (this.order === order && order !== 'PASSME' && order !== 'NORMAL') order = 'NORMAL';
    if (order === 'PASSME') {
      if (this.order !== 'PASSME') this.prevOrder = this.order;
      this.orderT = 300;
    }
    this.order = order;
    var self = this;
    this.onField.forEach(function (p) {
      if (p === self.captain) return;
      if (p.isGK && order !== 'PASSME') return;
      p.ai.obeys = U.chance(self.obeyChance(p));
      p.ai.reroll = 240;
      if (order !== 'NORMAL') p.say(p.ai.obeys ? 'OK!' : 'NO!', p.ai.obeys ? '#80ff80' : '#ff6060');
    });
    if (match) {
      match.sfx('order');
      if (this.human || match.watchMode) match.notice(this.data.shortName + ' ORDER: ' + SKL.ORDERS[order].label, SKL.ORDERS[order].color, 90);
    }
  };

  Team.prototype.tickOrders = function (match) {
    var self = this;
    if (this.cmdCool > 0) this.cmdCool--;
    if (this.order === 'PASSME' && --this.orderT <= 0) {
      this.order = this.prevOrder || 'NORMAL';
    }
    // Players who refused may change their mind later (less likely).
    this.onField.forEach(function (p) {
      if (p === self.captain || p.ai.obeys || self.order === 'NORMAL') return;
      if (--p.ai.reroll <= 0) {
        p.ai.reroll = 240;
        if (U.chance(self.obeyChance(p) * 0.5)) { p.ai.obeys = true; p.say('OK...', '#c0ffc0'); }
      }
    });
  };

  // Swap an on-field player for a bench player. Captaincy moves with the swap.
  Team.prototype.substitute = function (fieldIdx, benchPlayer, match) {
    var out = this.onField[fieldIdx];
    if (!out || !benchPlayer || this.onField.indexOf(benchPlayer) >= 0) return false;
    if (this.subsMade >= SKL.MAX_SUBS || benchPlayer.subbedOff) return false;
    out.subbedOff = true;
    benchPlayer.resetState(out.x, out.y);
    benchPlayer.facing = out.facing;
    benchPlayer.ai.obeys = out.ai.obeys;
    if (match && match.ball.owner === out) match.ball.setOwner(benchPlayer);
    if (match && match.ball.passTo === out) match.ball.passTo = null;
    this.onField[fieldIdx] = benchPlayer;
    if (out === this.user) this.user = benchPlayer;
    var wasCaptain = out === this.captain;
    if (wasCaptain) this.captain = benchPlayer;
    if (fieldIdx === 0 && wasCaptain) this.captain = this.onField[1];
    this.applyLineup();
    this.subsMade++;
    if (match) {
      match.notice('SUB: ' + benchPlayer.data.short + ' IN, ' + out.data.short + ' OUT', '#ffff80', 120);
      if (match.queueSubShow) match.queueSubShow(this, out, benchPlayer);
    }
    return true;
  };

  SKL.STYLES = ['FREE', 'PASS', 'SHOOT'];
  SKL.STYLE_TAG = { FREE: '', PASS: 'PASS', SHOOT: 'SHOT' };
  SKL.STYLE_COLOR = { FREE: '#808080', PASS: '#80e0ff', SHOOT: '#ff9060' };
  SKL.nextStyle = function (s, d) { var L = SKL.STYLES, i = L.indexOf(s || 'FREE'); return L[(i + d + L.length) % L.length]; };

  SKL.Team = Team;
})();
