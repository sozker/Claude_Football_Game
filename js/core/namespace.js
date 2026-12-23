// Global namespace for the whole game. Every file adds itself to window.SKL.
window.SKL = {
  VIEW_W: 384,          // internal (low-res) screen width
  VIEW_H: 224,          // internal (low-res) screen height
  FIELD_W: 640,         // pitch length in world pixels
  FIELD_H: 146,         // pitch depth in world pixels
  PITCH_TOP: 62,        // screen y where the far touchline is drawn
  GOAL_TOP: 52,         // goal mouth (world y) – near post / far post
  GOAL_BOTTOM: 94,
  GOAL_HEIGHT: 28,      // crossbar height (world z)
  HALF_SECONDS: 150,    // 2 min 30 s per half (real time)
  GAME_SPEED: 0.5,      // simulation speed: 0.5 = half speed (sim runs at 30 Hz)
  SPECIAL_WINDOW_VZ: 0.9,   // |vertical speed| below this = top of the jump: a super shot for sure
  JUMP_SUPER_CHANCE: 0.4,  // any other jumping shot becomes a super shot this often
  KO_TICKS: 150,          // a knocked-down player stays on the turf 5 s (sim ticks at 30/s), stars over his head
  SUPER_STOP_MIN: 0.2,   // without a super save the keeper stops 20-30% of super shots
  SUPER_STOP_MAX: 0.3,
  PK_SUPER_STOP_MIN: 0.3,   // in penalty shootouts: 30-40%
  PK_SUPER_STOP_MAX: 0.4,
  SUPER_STOP_FALL: 30,   // ...and lies in his net for a second (30 sim ticks)
  KEEPER_SAVE_COOL: 45,  // after a parry he cannot save, catch or grab for 1.5 seconds: rebounds can be scored
  SUPER_FULL_RANGE: 140,   // super shots keep full power from this close to the goal line (world px)...
  SUPER_MAX_RANGE: 320,    // ...and their power is gone from this far (the halfway line): always stopped by the keeper
  SUPER_FADE_SLOW: 0.35,   // a long super shot loses up to this much speed as it travels past SUPER_FULL_RANGE
  MAX_SUPERS_PER_HALF: 2,   // super shots each player may take per half (penalty shootouts don't count)
  STAMINA_DRAIN: 0.67,    // running/jump/slide/charge stamina cost multiplier (33% slower drain)
  SUPER_COST: 20,           // stamina a super shot costs (every one of them)
  SUB_FIRST_HALF: 0.10,     // CPU: in the first half only a player below this stamina is taken off
  SUB_TIRED: 0.30,          // CPU, second half: a player below this stamina is taken off
  SUB_ALL_BY: 0.8,          // CPU: all subs used by this share of the second half
  MAX_SUBS: 5,              // substitutions per team per match
  debug: false,
  util: {}
};

(function (U) {
  U.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.dist = function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); };
  U.rand = function (a, b) { return a + Math.random() * (b - a); };
  U.randInt = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  U.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  U.chance = function (p) { return Math.random() < p; };
  U.sign = function (v) { return v < 0 ? -1 : (v > 0 ? 1 : 0); };
  U.hash = function (s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  U.fmtClock = function (sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  };
})(SKL.util);
