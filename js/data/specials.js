// Special shots. Triggered by jumping (E) with the ball and shooting (D) in the air.
// path(progress 0..1, tick, side) returns offsets from the straight line to goal:
//   dy  – sideways offset, dz – height offset, z – absolute height override.
// Add new specials here and reference their id from a player in teams.js.
SKL.SPECIALS = {
  COMET: {
    name: 'COMET BLAST', speed: 8.2, power: 9, cost: 22, color: '#ff8020', trail: 'fire',
    path: function (p, t) { return { dy: 0, dz: 0 }; }
  },
  ZIGZAG: {
    name: 'LIGHTNING ZIGZAG', speed: 6.6, power: 8, cost: 20, color: '#ffff40', trail: 'spark',
    path: function (p, t) {
      var ph = (t % 24) / 24;                      // triangle wave
      var tri = ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4;
      return { dy: tri * 20 * (1 - p * 0.8), dz: 0 };
    }
  },
  PHOENIX: {
    name: 'RISING PHOENIX', speed: 7.2, power: 9, cost: 22, color: '#ff4040', trail: 'fire',
    path: function (p, t) {
      if (p < 0.6) return { z: 2 };
      return { z: 2 + (p - 0.6) / 0.4 * 20 };
    }
  },
  CANNON: {
    name: 'IRON CANNON', speed: 7.0, power: 10, cost: 26, color: '#c0c0d0', trail: 'smoke', pierce: true,
    path: function (p, t) { return { dy: 0, dz: 0 }; }
  },
  SPLIT: {
    name: 'MIRAGE SPLIT', speed: 7.0, power: 8, cost: 20, color: '#80ffff', trail: 'ghost', mirage: true,
    path: function (p, t) { return { dy: 0, dz: Math.sin(t * 0.2) * 2 }; }
  },
  DRILL: {
    name: 'DIVE DRILL', speed: 7.6, power: 9, cost: 22, color: '#ffa0ff', trail: 'spiral',
    path: function (p, t) {
      if (p < 0.4) return { z: 42 * (1 - p / 0.4) + 2 };
      return { z: 3 };
    }
  },
  BANANA: {
    name: 'BANANA BEND', speed: 7.0, power: 8, cost: 20, color: '#ffe040', trail: 'spark',
    path: function (p, t, side) { return { dy: Math.sin(p * Math.PI) * 46 * side, dz: 0 }; }
  },
  VANISH: {
    name: 'GHOST SHOT', speed: 7.0, power: 8, cost: 22, color: '#a0a0ff', trail: 'none', vanish: true,
    path: function (p, t) { return { dy: 0, dz: 0 }; }
  },
  HOP: {
    name: 'RABBIT HOP', speed: 6.6, power: 8, cost: 18, color: '#80ff80', trail: 'spark',
    path: function (p, t) { return { z: Math.abs(Math.sin(t * 0.22)) * 20 + 1 }; }
  },
  TORNADO: {
    name: 'TORNADO SPIRAL', speed: 7.2, power: 9, cost: 24, color: '#40ffc0', trail: 'spiral',
    path: function (p, t) {
      var k = 1 - p * 0.7;
      return { dy: Math.cos(t * 0.35) * 16 * k, z: 12 + Math.sin(t * 0.35) * 10 * k };
    }
  }
};

for (var _id in SKL.SPECIALS) SKL.SPECIALS[_id].id = _id;
