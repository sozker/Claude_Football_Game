// Overall ratings on a 0-100 scale, from the game stats (1-16), weighted by position.
// tools/build_squads.py uses the same weights to pick each team's starting six.
(function () {
  var W = {
    GK: { tackle: 0.5, strength: 0.2, speed: 0.12, pass: 0.1, stamina: 0.08 },
    DF: { tackle: 0.36, strength: 0.22, speed: 0.18, pass: 0.12, stamina: 0.08, shoot: 0.04 },
    MF: { pass: 0.3, stamina: 0.16, tackle: 0.16, speed: 0.14, shoot: 0.14, strength: 0.1 },
    FW: { shoot: 0.4, speed: 0.26, pass: 0.16, strength: 0.1, stamina: 0.08 }
  };
  function toHundred(v) { return Math.max(1, Math.min(99, Math.round(30 + (v - 1) * 4.6))); }

  // pData = a player from teams.js; pos defaults to his natural position
  SKL.playerOverall = function (pData, pos) {
    var w = W[pos || pData.pos] || W.MF, st = pData.stats, v = 0;
    for (var k in w) v += st[k] * w[k];
    return toHundred(v);
  };
  // attack / defence / speed / overall of a group of players (team strength on the 0-100 scale)
  SKL.groupRating = function (list) {
    var out = { ovr: 0, att: 0, def: 0, spd: 0 }, n = 0, f = 0;
    list.forEach(function (pd) {
      out.ovr += SKL.playerOverall(pd);
      if (pd.pos === 'GK') return;
      var s = pd.stats;
      out.att += (s.shoot * 0.6 + s.pass * 0.4); out.def += (s.tackle * 0.6 + s.strength * 0.4); out.spd += s.speed; f++;
    });
    n = list.length || 1; f = f || 1;
    return { ovr: Math.round(out.ovr / n), att: toHundred(out.att / f), def: toHundred(out.def / f), spd: toHundred(out.spd / f) };
  };
  // In-game name: the short name in the player's real spelling, e.g. KANE -> Kane, H.ITO -> H.Ito,
  // KADIO\u011eLU -> Kad\u0131o\u011flu, MAC ALLISTER -> Mac Allister.
  function fold(s) {
    var t = s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s;
    return t.replace(/\u0131/g, 'i').toUpperCase();
  }
  SKL.displayName = function (pd) {
    if (pd._disp) return pd._disp;
    var m = String(pd.short).match(/^((?:[^.\s]{1,2}\.)*)(.*)$/), prefix = m[1] || '', core = m[2] || pd.short;
    var words = String(pd.name).split(/\s+/), want = fold(core), out = null;
    for (var i = 0; i < words.length && !out; i++)
      for (var j = i + 1; j <= words.length && !out; j++)
        if (fold(words.slice(i, j).join(' ')) === want) out = words.slice(i, j).join(' ');
    if (!out) out = core.split(' ').map(function (w) { return w.charAt(0) + w.slice(1).toLowerCase(); }).join(' ');
    return (pd._disp = prefix + out);
  };

  // a team's default starting six (team data from teams.js)
  SKL.teamRating = function (td) {
    var six = td.players.filter(function (p) { return p.default; });
    return SKL.groupRating(six.length ? six : td.players.slice(0, 6));
  };
})();
