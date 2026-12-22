// Character & ball sprites, generated as 2x-detail pixel art.
// NES mode (SKL.Sprites.nes, switched on while a match is drawn): the same skeletons are rasterized at half
// resolution with flat two-tone shading, a thick outline and colours snapped to the NES palette, so players look
// like 8-bit sprites. Menus keep the detailed figures.
// Each pose is a small skeleton (lean, arm/leg angles). The rasterizer paints shaded,
// outlined body parts onto a pixel grid; results are cached per look/pose/frame.
// Angles: 0 = limb pointing down, +PI/2 = pointing forward (the way the player faces).
(function () {
  var CW = 72, CH = 64, OX = 36, OY = 60;   // sprite canvas (real pixels) and foot origin
  var OUTLINE = [22, 16, 28];
  // chibi proportions (real pixels): big head, short body, ~2.2 heads tall
  var HEAD_R = 11, NECK = 13, THIGH = 7.2, SHIN = 6.6, UPARM = 5.2, FOREARM = 4.6;
  var LIGHT = norm(-0.45, -0.9);

  function norm(x, y) { var l = Math.sqrt(x * x + y * y); return [x / l, y / l]; }
  function hexRgb(h) {
    if (h.charAt(0) === 'r') { var m = h.match(/\d+/g); return [+m[0], +m[1], +m[2]]; }
    return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)];
  }
  function mix(c, t, f) { return [c[0] + (t[0] - c[0]) * f | 0, c[1] + (t[1] - c[1]) * f | 0, c[2] + (t[2] - c[2]) * f | 0]; }
  // base, shade, highlight triple
  function tone(hex, shadeAmt, hiAmt) {
    var c = hexRgb(hex);
    return { base: c, shade: mix(c, [10, 8, 30], shadeAmt || 0.35), hi: mix(c, [255, 255, 255], hiAmt || 0.3) };
  }

  // The NES (2C02) palette, without its duplicate blacks: NES-mode sprites snap every colour to it.
  var NES_PAL = ['7c7c7c', '0000fc', '0000bc', '4428bc', '940084', 'a80020', 'a81000', '881400', '503000', '007800', '006800',
    '005800', '004058', '000000', 'bcbcbc', '0078f8', '0058f8', '6844fc', 'd800cc', 'e40058', 'f83800', 'e45c10', 'ac7c00',
    '00b800', '00a800', '00a844', '008888', 'f8f8f8', '3cbcfc', '6888fc', '9878f8', 'f878f8', 'f85898', 'f87858', 'fca044',
    'f8b800', 'b8f818', '58d854', '58f898', '00e8d8', '787878', 'fcfcfc', 'a4e4fc', 'b8b8f8', 'd8b8f8', 'f8b8f8', 'f8a4c0',
    'f0d0b0', 'fce0a8', 'f8d878', 'd8f878', 'b8f8b8', 'b8f8d8', '00fcfc', 'f8d8f8'].map(function (h) { return hexRgb('#' + h); });
  var nesMemo = {};
  function nesColor(c) {
    var k = c[0] + ',' + c[1] + ',' + c[2];
    if (nesMemo[k]) return nesMemo[k];
    var best = null, bd = 1e9;
    for (var i = 0; i < NES_PAL.length; i++) {
      var q = NES_PAL[i], dr = c[0] - q[0], dg = c[1] - q[1], db = c[2] - q[2];
      var d = dr * dr * 3 + dg * dg * 4 + db * db * 2;           // rough perceptual weights
      if (d < bd) { bd = d; best = q; }
    }
    return (nesMemo[k] = best);
  }

  // ---------------------------------------------------------------- poses
  var P = Math.PI;
  function stance(o) {
    o.legF = o.legF || [0.08, 0.05]; o.legB = o.legB || [-0.08, 0.05];
    o.armF = o.armF || [0.25, 0.35]; o.armB = o.armB || [-0.2, 0.35];
    return o;
  }
  function cycle(f, n, amp, lean, armAmp) {
    var ph = f / n * P * 2;
    return {
      lean: lean,
      legF: [amp * Math.sin(ph), 0.25 + 1.0 * Math.max(0, Math.sin(ph + 1.7))],
      legB: [amp * Math.sin(ph + P), 0.25 + 1.0 * Math.max(0, Math.sin(ph + P + 1.7))],
      armF: [-armAmp * Math.sin(ph), 1.3], armB: [armAmp * Math.sin(ph), 1.3]
    };
  }
  var POSES = {
    stand: { frames: 2, get: function (f) { return stance({ lean: 0.02, legF: [0.1, f ? 0.22 : 0.05], legB: [-0.1, f ? 0.22 : 0.05] }); } },
    // the idle stance with the eyes shut for a moment: a blink
    blink: { frames: 2, get: function (f) { return stance({ lean: 0.02, legF: [0.1, f ? 0.22 : 0.05], legB: [-0.1, f ? 0.22 : 0.05], face: 'closed' }); } },
    walk: { frames: 6, get: function (f) { return cycle(f, 6, 0.5, 0.08, 0.5); } },
    run: { frames: 6, get: function (f) { return cycle(f, 6, 1.0, 0.24, 1.25); } },
    // jump: 0 = going up (knees tucked, arms thrown up), 1 = coming down (legs reaching for the ground, arms out)
    jump: { frames: 2, get: function (f) { return f === 0
      ? { lean: 0.1, legF: [0.7, 1.4], legB: [0.15, 1.1], armF: [2.3, 0.4], armB: [1.8, 0.4] }
      : { lean: 0.04, legF: [0.35, 0.45], legB: [-0.15, 0.35], armF: [1.7, 0.3], armB: [-1.2, 0.4] }; } },
    // header: 0 = neck cocked back, 1 = forehead driven through the ball, arms swung back
    header: { frames: 2, get: function (f) { return f === 0
      ? { rot: -0.25, lean: -0.15, legF: [0.5, 0.9], legB: [-0.2, 0.6], armF: [1.4, 0.5], armB: [1.2, 0.5], face: 'fierce' }
      : { rot: 0.42, lean: 0.3, legF: [0.2, 0.5], legB: [-0.45, 0.7], armF: [-0.9, 0.3], armB: [-1.1, 0.3], face: 'shout' }; } },
    // landing: knees give, arms out for balance
    land: { frames: 1, get: function () { return { lean: 0.28, legF: [0.75, 1.45], legB: [-0.35, 1.3], armF: [1.0, 0.6], armB: [-0.8, 0.5] }; } },
    // a sharp turn at full speed: plants the front foot and leans back against it
    skid: { frames: 1, get: function () { return { lean: -0.32, legF: [0.85, 0.05], legB: [-0.4, 0.7], armF: [1.7, 0.3], armB: [-1.1, 0.4], face: 'grit' }; } },
    // shot / long ball: 0 = strike (boot through the ball), 1 = big follow-through (leg high), 2 = recover
    kick: { frames: 3, get: function (f) { return [
      { lean: -0.12, legF: [1.25, 0.35], legB: [-0.2, 0.3], armF: [-0.8, 0.4], armB: [1.5, 0.3], face: 'shout' },
      { lean: -0.38, legF: [2.15, 0.05], legB: [-0.1, 0.25], armF: [-1.1, 0.2], armB: [1.9, 0.2], face: 'shout' },
      { lean: -0.1, legF: [0.9, 0.7], legB: [-0.25, 0.3], armF: [-0.5, 0.5], armB: [1.0, 0.5] }][f]; } },
    // ground pass: a short side-foot push with the arms out for balance
    pass: { frames: 2, get: function (f) { return f === 0
      ? { lean: 0.05, legF: [0.95, 0.15], legB: [-0.25, 0.35], armF: [-0.9, 0.3], armB: [1.1, 0.3] }
      : { lean: 0.12, legF: [1.25, 0.05], legB: [-0.3, 0.35], armF: [-1.0, 0.3], armB: [1.3, 0.3] }; } },
    overhead: { frames: 1, get: function () { return { rot: -1.9, lean: 0, legF: [0.15, 0], legB: [-0.7, 1.1], armF: [1.7, 0.1], armB: [-1.3, 0.2], face: 'shout' }; } },
    windup: { frames: 1, get: function () { return { lean: -0.35, legF: [-0.6, 1.6], legB: [0.5, 1.2], armF: [2.6, 0.3], armB: [1.4, 0.5], face: 'shout' }; } },
    // slide tackle: 0 = dropping in, 1 = low on the turf, front leg out along the ground, back leg tucked
    slide: { frames: 2, get: function (f) { return f === 0
      ? { rot: -0.35, lean: 0, legF: [1.2, 0.2], legB: [-0.2, 1.3], armF: [1.6, 0.4], armB: [-0.7, 0.4], face: 'shout' }
      : { rot: -0.8, lean: 0, legF: [0.72, 0.0], legB: [-0.35, 1.7], armF: [1.5, 0.3], armB: [-1.1, 0.2], face: 'shout' }; } },
    down: { frames: 1, get: function () { return { rot: -1.57, lean: 0, legF: [0.2, 0.3], legB: [-0.1, 0.45], armF: [2.2, 0.6], armB: [2.8, 0.3], face: 'ko' }; } },
    tumble: { frames: 2, get: function (f) { return { rot: f ? -1.2 : -0.7, lean: 0, legF: [1.2, 0.8], legB: [-0.4, 1.3], armF: [2.8, 0.9], armB: [-2.0, 0.6], face: 'hurt' }; } },
    gkblock: { frames: 2, get: function (f) { return { lean: -0.32 - f * 0.05, legF: [0.75, 0.3], legB: [-0.55, 0.25], armF: [1.75, 0.15], armB: [1.6, 0.25], face: 'shout' }; } },
    // getting up: 0 = sits up, propped on the hands; 1 = on one knee, pushing; 2 = rising
    getup: { frames: 3, get: function (f) { return [
      { rot: -1.0, lean: 0, legF: [0.55, 0.5], legB: [0.45, 0.9], armF: [-1.6, 0.2], armB: [-1.8, 0.2], face: 'hurt' },
      { lean: 0.6, legF: [1.6, 2.4], legB: [0.9, 2.2], armF: [0.8, 0.6], armB: [0.6, 0.5], face: 'hurt' },
      { lean: 0.3, legF: [0.55, 1.0], legB: [-0.2, 0.8], armF: [0.6, 0.7], armB: [0.3, 0.6], face: 'grit' }][f]; } },
    // punch: 0 = fist cocked back, 1 = full-reach jab below the head (long arm, big fist), 2 = recoil
    punch: { frames: 3, get: function (f) { return [
      { lean: -0.12, legF: [0.35, 0.15], legB: [-0.4, 0.2], armF: [-0.9, 2.0], armB: [1.0, 1.9], face: 'fierce' },
      { lean: 0.38, legF: [0.7, 0.1], legB: [-0.65, 0.15], armF: [1.32, 0.0], armB: [-0.8, 1.5], reachF: 1.7, fistF: 3.9, face: 'shout' },
      { lean: 0.25, legF: [0.55, 0.1], legB: [-0.55, 0.15], armF: [1.25, 0.25], armB: [-0.5, 1.4], reachF: 1.3, fistF: 3.3, face: 'shout' }][f]; } },
    // shoulder charge: body low and leaning hard into it, arm tucked, shoulder first
    // 0 = drive (body low, shoulder first), 1 = stride between pushes, 2 = pulling up at the end
    charge: { frames: 3, get: function (f) { return [
      { lean: 0.62, legF: [0.7, 0.7], legB: [-0.85, 0.3], armF: [0.5, 2.1], armB: [-1.0, 0.6], face: 'shout' },
      { lean: 0.58, legF: [-0.3, 0.9], legB: [0.6, 0.6], armF: [0.55, 2.0], armB: [-0.8, 0.7], face: 'shout' },
      { lean: 0.15, legF: [0.65, 0.3], legB: [-0.4, 0.4], armF: [0.6, 1.2], armB: [-0.5, 0.6], face: 'grit' }][f]; } },
    // hit: 0 = head snaps back, arms flung; 1 = doubled over, clutching
    hurt: { frames: 2, get: function (f) { return f === 0
      ? { rot: -0.15, lean: -0.5, legF: [0.4, 0.1], legB: [-0.3, 0.2], armF: [2.5, 0.5], armB: [-1.2, 0.3], face: 'hurt' }
      : { lean: 0.38, legF: [0.3, 0.45], legB: [-0.25, 0.55], armF: [0.7, 1.9], armB: [0.5, 1.7], face: 'hurt' }; } },
    celebrate: { frames: 2, get: function (f) {
      // arms flung up in a V (one up in front of the head, one up behind it) so they clear the big head
      return f === 0 ? stance({ lean: -0.08, armF: [2.0, 0.05], armB: [3.95, 0.1], reachF: 1.95, reachB: 1.65, face: 'shout' })
                     : stance({ lean: -0.12, armF: [1.85, 0.5], armB: [4.1, 0.2], reachF: 1.8, reachB: 1.6, legF: [0.6, 1.5], face: 'shout' });
    } },
    // throw-in: 0 = ball held back behind the head, 1 = release, arms snapping forward
    throw: { frames: 2, get: function (f) { return f === 0
      ? stance({ lean: -0.28, armF: [3.45, 0.3], armB: [3.35, 0.35], reachF: 2.0, reachB: 2.0, legF: [0.35, 0.1], legB: [-0.3, 0.3] })
      : { lean: 0.28, legF: [0.45, 0.15], legB: [-0.45, 0.35], armF: [1.95, 0.1], armB: [1.8, 0.15], reachF: 1.5, reachB: 1.5, face: 'shout' }; } },
    // keeper set: a little bounce on the knees (frame 1 = lower)
    gkready: { frames: 2, get: function (f) { return f === 0
      ? { lean: 0.3, legF: [0.4, 0.7], legB: [-0.3, 0.7], armF: [1.0, 0.5], armB: [0.8, 0.5] }
      : { lean: 0.36, legF: [0.5, 1.05], legB: [-0.38, 1.0], armF: [1.15, 0.45], armB: [0.95, 0.45] }; } },
    // keeper's underarm throw-out: 0 = arm swung back low, 1 = release out in front, stepping into it
    gkroll: { frames: 2, get: function (f) { return f === 0
      ? { lean: 0.45, legF: [0.75, 0.9], legB: [-0.55, 0.5], armF: [-1.3, 0.2], armB: [0.9, 0.6], reachF: 1.2, face: 'grit' }
      : { lean: 0.35, legF: [0.85, 0.8], legB: [-0.6, 0.4], armF: [1.45, 0.05], armB: [-0.6, 0.5], reachF: 1.3 }; } },
    // conceded: hands on the head (2 frames, a slow sway), or down on the knees
    headhands: { frames: 2, get: function (f) { return stance({ lean: f ? -0.12 : -0.05, armF: [2.75, 1.75], armB: [2.6, 1.8], reachF: 1.15, reachB: 1.15, face: 'hurt' }); } },
    // conceded: stands where he is, fists rubbing his eyes, shoulders heaving (2 frames; tears in the face)
    cry: { frames: 2, get: function (f) { return stance({ lean: f ? 0.16 : 0.08, armF: [f ? 2.05 : 1.95, 1.15], armB: [0.25, 0.5], reachF: 1.3,
      legF: [0.05, f ? 0.2 : 0.08], legB: [-0.05, f ? 0.2 : 0.08], face: f ? 'cry2' : 'cry' }); } },
    kneel: { frames: 1, get: function () { return { lean: 0.32, legF: [0.05, 1.62], legB: [-0.05, 1.62], armF: [0.15, 0.25], armB: [-0.1, 0.25], face: 'closed' }; } },
    // first touch: the foot comes up to cushion a hard pass
    trap: { frames: 1, get: function () { return { lean: -0.1, legF: [1.15, 0.75], legB: [-0.05, 0.15], armF: [1.3, 0.3], armB: [-1.0, 0.35] }; } },
    // out of puff: hands on the knees, chest heaving (2 frames)
    tired: { frames: 2, get: function (f) { return { lean: f ? 0.5 : 0.58, legF: [0.28, 0.4], legB: [-0.18, 0.4], armF: [0.95, 0.25], armB: [0.75, 0.3], face: 'hurt' }; } },
    // keeper dives. frame 0 = take-off, 1 = full stretch. 'gkdiveup' = toward the top of the screen (far post),
    // 'gkdivedown' = toward the bottom (near post), 'gkjump' = straight up for a high ball, 'gkland' = on the turf after.
    gkdiveup: { frames: 2, get: function (f) { return f === 0
      ? { rot: 0.15, lean: 0.1, legF: [0.5, 1.1], legB: [-0.3, 0.6], armF: [2.6, 0.2], armB: [2.3, 0.3], face: 'shout' }
      : { rot: 0.45, lean: 0, legF: [-0.15, 0.2], legB: [-0.5, 0.6], armF: [3.1, 0.0], armB: [2.8, 0.05], face: 'shout' }; } },
    gkdivedown: { frames: 2, get: function (f) { return f === 0
      ? { rot: 0.6, lean: 0.1, legF: [0.6, 1.0], legB: [-0.4, 0.7], armF: [2.4, 0.2], armB: [2.1, 0.3], face: 'shout' }
      : { rot: 1.25, lean: 0, legF: [-0.05, 0.15], legB: [-0.35, 0.5], armF: [2.95, 0.0], armB: [2.7, 0.1], face: 'shout' }; } },
    gkjump: { frames: 1, get: function () { return { lean: 0.05, legF: [0.45, 1.0], legB: [-0.1, 0.5], armF: [3.05, 0.05], armB: [2.85, 0.1], face: 'shout' }; } },
    gkland: { frames: 1, get: function () { return { rot: 1.5, lean: 0, legF: [0.05, 0.3], legB: [-0.15, 0.5], armF: [2.9, 0.15], armB: [2.6, 0.3], face: 'grit' }; } },
    gkdive: { frames: 1, get: function () { return { rot: 1.25, lean: 0, legF: [-0.05, 0.15], legB: [-0.35, 0.5], armF: [2.95, 0], armB: [2.7, 0.1], face: 'shout' }; } },
    // keeper punching clear: 0 = fist driven up through the ball (long arm, big glove), 1 = coming back down
    gkpunch: { frames: 2, get: function (f) { return f === 0
      ? { lean: -0.2, legF: [0.55, 1.0], legB: [-0.25, 0.4], armF: [2.3, 0.0], armB: [0.6, 1.6], reachF: 2.2, fistF: 3.9, face: 'shout' }
      : { lean: -0.05, legF: [0.4, 0.6], legB: [-0.2, 0.4], armF: [2.0, 0.3], armB: [0.7, 1.4], reachF: 1.7, fistF: 3.3, face: 'grit' }; } },
    // keeper's rising fist: 0 = deep crouch, fist cocked low; 1 = driving up, fist straight overhead, knee raised;
    // 2 = top of the climb, body tilted back, arm fully stretched
    uppercut: { frames: 3, get: function (f) { return [
      { lean: 0.45, legF: [0.7, 1.7], legB: [-0.45, 1.5], armF: [-0.5, 1.9], armB: [0.9, 1.6], face: 'fierce' },
      { rot: -0.12, lean: -0.08, legF: [1.15, 1.7], legB: [-0.15, 0.15], armF: [2.95, 0.0], armB: [0.3, 1.8], reachF: 2.2, fistF: 3.9, face: 'shout' },
      { rot: -0.3, lean: -0.15, legF: [0.9, 1.3], legB: [-0.3, 0.6], armF: [3.1, 0.0], armB: [0.5, 1.6], reachF: 2.35, fistF: 3.9, face: 'shout' }][f]; } },
    kneeslide: { frames: 1, get: function () { return { lean: -0.3, legF: [0.45, 2.1], legB: [0.25, 2.0], armF: [2.9, 0.25], armB: [3.0, 0.2], face: 'shout' }; } },
    airplane: { frames: 1, get: function (f) { return { lean: 0.35, legF: [0.6, 0.5], legB: [-0.5, 0.6], armF: [1.9, 0.0], armB: [-1.3, 0.0], face: 'shout' }; } },
    flip: { frames: 4, get: function (f) { return { rot: -f * Math.PI / 2, lean: 0, legF: [1.7, 2.3], legB: [1.5, 2.3], armF: [1.3, 1.6], armB: [1.1, 1.6], face: 'shout' }; } },
    boost: { frames: 1, get: function () { return { lean: 0.15, legF: [1.0, 1.8], legB: [0.6, 1.6], armF: [2.9, 0.3], armB: [2.7, 0.4], face: 'shout' }; } },
    hips: { frames: 1, get: function () { return stance({ lean: -0.04, legF: [0.28, 0.05], legB: [-0.28, 0.05], armF: [0.6, -1.9], armB: [-0.55, 1.9] }); } },
    fists: { frames: 1, get: function () { return stance({ lean: 0.1, legF: [0.4, 0.15], legB: [-0.4, 0.2], armF: [1.0, 1.9], armB: [0.6, 2.2] }); } },
    dribble: { frames: 1, get: function () { return { lean: 0.18, legF: [0.75, 0.35], legB: [-0.5, 0.9], armF: [-0.6, 1.2], armB: [0.9, 1.1] }; } },
    // keeper with the ball: 0 = the catch (arms out to meet it), 1 = held to the chest
    gkhold: { frames: 2, get: function (f) { return f === 0
      ? stance({ lean: 0.15, armF: [1.55, 0.2], armB: [1.4, 0.25], reachF: 1.35, reachB: 1.35, face: 'grit' })
      : stance({ armF: [1.2, 1.5], armB: [1.0, 1.6] }); } }
  };

  // ------------------------------------------------------------- rasterizer
  // Z = detail factor: 1 for the pitch, 2-3 for close-ups (roster cards, cut-ins).
  // All geometry stays in base units; the raster maps it onto a Z-times finer grid.
  function Raster(Z, nes) {
    this.Z = Z = Z || 1;
    this.nes = !!nes;
    this.W = CW * Z; this.H = CH * Z; this.ox = OX * Z; this.oy = OY * Z;
    this.c = new Array(this.W * this.H);   // [r,g,b] or undefined
    this.part = new Int8Array(this.W * this.H).fill(-1);
  }
  Raster.prototype.set = function (x, y, col, part) {
    if (x < 0 || y < 0 || x >= this.W || y >= this.H) return;
    var i = y * this.W + x; this.c[i] = col; this.part[i] = part;
  };
  // capsule from (ax,ay) to (bx,by) with radius r; coords relative to origin
  Raster.prototype.cap = function (ax, ay, bx, by, r, t, part, clip) {
    var Z = this.Z, ox = this.ox, oy = this.oy;
    var minX = Math.floor((Math.min(ax, bx) - r) * Z) + ox, maxX = Math.ceil((Math.max(ax, bx) + r) * Z) + ox;
    var minY = Math.floor((Math.min(ay, by) - r) * Z) + oy, maxY = Math.ceil((Math.max(ay, by) + r) * Z) + oy;
    var vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
    for (var py = minY; py <= maxY; py++) {
      for (var px = minX; px <= maxX; px++) {
        var x = (px - ox + 0.5) / Z, y = (py - oy + 0.5) / Z;
        var tt = l2 ? ((x - ax) * vx + (y - ay) * vy) / l2 : 0;
        tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
        var dx = x - (ax + vx * tt), dy = y - (ay + vy * tt);
        var d2 = dx * dx + dy * dy;
        if (d2 > r * r) continue;
        if (clip && !clip(x, y)) continue;
        var d = Math.sqrt(d2) || 1;
        var l = (dx * LIGHT[0] + dy * LIGHT[1]) / r;
        var col = t.base;
        if (this.nes) { if (Math.sqrt(d2) > r * 0.5 && l < -0.3) col = t.shade; }     // NES: base + one shade, no highlight
        else if (Math.sqrt(d2) > r * 0.45 && l < -0.25) col = t.shade;
        else if (r >= 2.5 && l > 0.55 && Math.sqrt(d2) > r * 0.35) col = t.hi;
        this.set(px, py, col, part);
      }
    }
  };
  Raster.prototype.dot = function (x, y, w, h, col, part) {
    var Z = this.Z, X = Math.round(x * Z) + this.ox, Y = Math.round(y * Z) + this.oy;
    for (var j = 0; j < h * Z; j++) for (var i = 0; i < w * Z; i++) this.set(X + i, Y + j, col, part);
  };
  // add dark outline around the figure and between overlapping parts
  Raster.prototype.outline = function () {
    var c = this.c, part = this.part, out = [], CW = this.W, CH = this.H;
    var NO_SEP = { '3_4': 1, '2_3': 1 };    // shorts/thigh joins look better without a line
    for (var y = 0; y < CH; y++) for (var x = 0; x < CW; x++) {
      var i = y * CW + x;
      var nb = [x > 0 ? i - 1 : -1, x < CW - 1 ? i + 1 : -1, y > 0 ? i - CW : -1, y < CH - 1 ? i + CW : -1];
      if (!c[i]) {
        for (var k = 0; k < 4; k++) if (nb[k] >= 0 && c[nb[k]]) { out.push(i); break; }
      } else {
        for (var k2 = 0; k2 < 4; k2++) {
          var j = nb[k2];
          if (j < 0 || !c[j]) continue;
          var a = part[i], b = part[j];
          if (b > a && !NO_SEP[a + '_' + b] && a !== 7) { out.push(i); break; }
        }
      }
    }
    for (var n = 0; n < out.length; n++) c[out[n]] = OUTLINE;
    // outer rings: bold silhouette (one more ring on detailed close-ups)
    for (var ring = 0; ring < (this.Z > 1 && !this.nes ? 2 : 1); ring++) {
      var out2 = [];
      for (var y2 = 0; y2 < CH; y2++) for (var x2 = 0; x2 < CW; x2++) {
        var i2 = y2 * CW + x2;
        if (c[i2]) continue;
        if ((x2 > 0 && c[i2 - 1]) || (x2 < CW - 1 && c[i2 + 1]) || (y2 > 0 && c[i2 - CW]) || (y2 < CH - 1 && c[i2 + CW])) out2.push(i2);
      }
      for (var n2 = 0; n2 < out2.length; n2++) c[out2[n2]] = OUTLINE;
    }
  };
  Raster.prototype.toCanvas = function (flip) {
    var cv = document.createElement('canvas'), CW = this.W, CH = this.H;
    cv.width = CW; cv.height = CH;
    var g = cv.getContext('2d'), img = g.createImageData(CW, CH), d = img.data;
    for (var y = 0; y < CH; y++) for (var x = 0; x < CW; x++) {
      var col = this.c[y * CW + x];
      if (!col) continue;
      if (this.nes) col = nesColor(col);
      var dx = flip ? CW - 1 - x : x;
      var o = (y * CW + dx) * 4;
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return cv;
  };

  // ------------------------------------------------------------- the figure
  function rot2(x, y, a) { var c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }

  function buildFigure(look, pose, Z, nes) {
    var R = new Raster(Z, nes);
    if (nes) { var nl = {}; for (var lk in look) nl[lk] = look[lk]; nl.skin = look.skinNes; look = nl; }
    var rot = pose.rot || 0, lean = pose.lean || 0;
    var td = [Math.sin(lean), -Math.cos(lean)];
    var hip = [0, 0];
    var neck = [td[0] * NECK, td[1] * NECK];
    var prims = [];
    function L(p) { return rot2(p[0], p[1], rot); }
    function capP(a, b, r, t, part, clip) { prims.push({ a: L(a), b: L(b), r: r, t: t, part: part, clip: clip }); }

    function leg(def, part) {
      var a = def[0], k = def[1];
      var knee = [Math.sin(a) * THIGH, Math.cos(a) * THIGH];
      var sa = a - k;
      var ank = [knee[0] + Math.sin(sa) * SHIN, knee[1] + Math.cos(sa) * SHIN];
      var toe = [Math.cos(sa), -Math.sin(sa)];
      capP(hip, knee, 3.3, look.skin, part);
      capP(hip, [knee[0] * 0.6, knee[1] * 0.6], 4.0, look.shorts, part);
      if (look.stripe) capP([knee[0] * 0.08, knee[1] * 0.08], [knee[0] * 0.72, knee[1] * 0.72], 0.75, look.stripe, part);
      function onShin(f) { return [knee[0] + (ank[0] - knee[0]) * f, knee[1] + (ank[1] - knee[1]) * f]; }
      capP(onShin(0.2), ank, 3.0, look.socks, part);
      if (look.sockBand) capP(onShin(0.3), onShin(0.42), 3.05, look.sockBand, part);
      capP([ank[0] - toe[0] * 0.6, ank[1] - toe[1] * 0.6], [ank[0] + toe[0] * 3.6, ank[1] + toe[1] * 3.6], 2.8, look.boot, part);
    }
    function arm(def, part, front) {
      var a = def[0], e = def[1];
      var sh = [neck[0] - td[0] * 2.4, neck[1] - td[1] * 2.4];
      var reach = (front ? pose.reachF : pose.reachB) || 1;          // action poses may stretch the arm (a smear)
      var el = [sh[0] + Math.sin(a) * UPARM * reach, sh[1] + Math.cos(a) * UPARM * reach];
      var fa = a + e;
      var hand = [el[0] + Math.sin(fa) * FOREARM * reach, el[1] + Math.cos(fa) * FOREARM * reach];
      capP(sh, el, 2.8, look.shirt, part);
      if (look.cuff) capP([sh[0] + (el[0] - sh[0]) * 0.8, sh[1] + (el[1] - sh[1]) * 0.8], el, 2.85, look.cuff, part);
      capP(el, hand, 2.3, look.skin, part);
      if (look.wrist && !look.gk && front) {
        capP([el[0] + (hand[0] - el[0]) * 0.55, el[1] + (hand[1] - el[1]) * 0.55], [el[0] + (hand[0] - el[0]) * 0.8, el[1] + (hand[1] - el[1]) * 0.8], 2.45, look.wristT, part);
      }
      capP(hand, hand, look.gk ? 3.4 : ((front && pose.fistF) || 2.8), look.gk ? look.glove : look.skin, part);
      if (front && look.captain) {
        var mid = [sh[0] + (el[0] - sh[0]) * 0.6, sh[1] + (el[1] - sh[1]) * 0.6];
        capP(mid, mid, 2.3, look.armband, part);
      }
    }
    // back arm, back leg, torso, front leg, head, front arm
    arm(pose.armB, 1, false);
    leg(pose.legB, 2);
    capP([td[0] * 4.2, td[1] * 4.2], [neck[0] - td[0] * 1.2, neck[1] - td[1] * 1.2], 7.4, look.shirt, 3);
    if (look.stripes) {       // vertical stripes across the torso
      capP([td[0] * 4.2, td[1] * 4.2], [neck[0] - td[0] * 1.2, neck[1] - td[1] * 1.2], 7.4, look.stripes, 3, function (x, y) {
        var q = rot2(x, y, -rot), a = q[0] * -td[1] + q[1] * td[0];
        return Math.floor((a + 30) / 2.6) % 2 === 0;
      });
    }
    if (look.band) {          // chest band: the torso, clipped to a strip across the chest
      capP([td[0] * 4.2, td[1] * 4.2], [neck[0] - td[0] * 1.2, neck[1] - td[1] * 1.2], 7.4, look.band, 3, function (x, y) {
        var q = rot2(x, y, -rot), a = q[0] * td[0] + q[1] * td[1];
        return a > look.bandLo && a < look.bandHi;
      });
    }
    if (look.emblem) {        // badge on the chest, a little toward the front
      var fr = [-td[1], td[0]];
      var ec = [td[0] * look.emblemAt + fr[0] * 2.6, td[1] * look.emblemAt + fr[1] * 2.6];
      if (look.emblem === 'crescent') {
        capP(ec, ec, 1.45, look.emblemT, 3);
        var cc = [ec[0] + fr[0] * 0.55, ec[1] + fr[1] * 0.55];
        capP(cc, cc, 1.12, look.band || look.shirt, 3);
        var st = [ec[0] + fr[0] * 1.35, ec[1] + fr[1] * 1.35];
        capP(st, st, 0.5, look.emblemT, 3);
      } else if (look.emblem === 'cross') {   // red cross on a white roundel
        capP(ec, ec, 1.7, look.roundel, 3);
        capP([ec[0], ec[1] - 1.1], [ec[0], ec[1] + 1.1], 0.42, look.emblemT, 3);
        capP([ec[0] - 1.1, ec[1]], [ec[0] + 1.1, ec[1]], 0.42, look.emblemT, 3);
      } else {                // 'disc': coloured disc on a white roundel
        capP(ec, ec, 1.7, look.roundel, 3);
        capP(ec, ec, 1.0, look.emblemT, 3);
      }
    }
    capP([0, 0.5], [td[0] * 1.6, td[1] * 1.6], 6.4, look.shorts, 3);
    capP([neck[0] + td[0] * 0.5, neck[1] + td[1] * 0.5], [neck[0] + td[0] * 0.5, neck[1] + td[1] * 0.5], 2.6, look.collar, 3);
    leg(pose.legF, 4);
    var hr = rot + lean * 0.4;
    var hOff = rot2(1.6, -HEAD_R * 0.9, lean * 0.4);
    var H = [neck[0] + hOff[0], neck[1] + hOff[1]];
    capP([neck[0], neck[1] + 1], [neck[0] + td[0] * 3, neck[1] + td[1] * 3], 2.4, look.skin, 5);
    var Hr = L(H);
    prims.push({ head: true, H: Hr, hr: hr });
    arm(pose.armF, 6, true);

    // align lowest point with the ground (y = 0)
    var maxY = -1e9;
    prims.forEach(function (p) {
      if (p.head) { maxY = Math.max(maxY, p.H[1] + HEAD_R); return; }
      maxY = Math.max(maxY, p.a[1] + p.r, p.b[1] + p.r);
    });
    var sy = -maxY;

    prims.forEach(function (p) {
      if (p.head) { drawHead(R, look, p.H[0], p.H[1] + sy, p.hr, pose.face || 'normal', Z || 1); return; }
      R.cap(p.a[0], p.a[1] + sy, p.b[0], p.b[1] + sy, p.r, p.t, p.part,
        p.clip ? function (x, y) { return p.clip(x, y - sy); } : null);
    });
    R.outline();
    return R;
  }

  // ------------------------------------------------- front-facing card figure
  // Used on roster cards: body faces the viewer, head turned three-quarters.
  // Joint positions in base units (y down, hip centre = 0,0). Each leg: [hip, knee, ankle, toeDir];
  // each arm (viewer's left 'L', right 'R'): [elbow, hand].
  var CARD_POSES = {
    stand:   { L: [[-9.5, -6.5], [-9.6, -1.5]], R: [[9.5, -6.5], [9.6, -1.5]],
               legs: [[[-3, 0], [-3.4, 7], [-3.8, 13.6], -1], [[3, 0], [3.4, 7], [3.8, 13.6], 1]] },
    fists:   { L: [[-11.2, -7.0], [-9.6, -13.2]], R: [[11.2, -7.0], [9.6, -13.2]],
               legs: [[[-3, 0], [-5.2, 6.6], [-6.6, 13.2], -1], [[3, 0], [5.2, 6.6], [6.6, 13.2], 1]] },
    hips:    { L: [[-11.6, -7.4], [-6.6, -3.2]], R: [[11.6, -7.4], [6.6, -3.2]],
               legs: [[[-3, 0], [-4.4, 7], [-5.4, 13.6], -1], [[3, 0], [4.4, 7], [5.4, 13.6], 1]] },
    dribble: { L: [[-10.8, -7.6], [-13.2, -3.2]], R: [[10.4, -8.4], [13.4, -11.6]],
               legs: [[[-3, 0], [-3.6, 7], [-4.2, 13.6], -1], [[3, 0], [6.2, 5.6], [8.6, 11.4], 1]] },
    run:     { L: [[-10.4, -7.0], [-11.2, -1.6]], R: [[9.6, -8.6], [6.4, -12.6]],
               legs: [[[-3, 0], [-4.0, 7.2], [-5.0, 13.8], -1], [[3, 0], [4.6, 4.2], [5.4, 10.6], 1]] },
    gk:      { L: [[-11.4, -5.6], [-8.6, -1.8]], R: [[11.4, -5.6], [8.6, -1.8]],
               legs: [[[-3, 0], [-6.4, 5.8], [-6.8, 12.6], -1], [[3, 0], [6.4, 5.8], [6.8, 12.6], 1]] }
  };

  function buildFront(look, name, Z) {
    var R = new Raster(Z), pose = CARD_POSES[name] || CARD_POSES.stand, prims = [];
    function cp(a, b, r, t, part, clip) { prims.push({ a: a, b: b, r: r, t: t, part: part, clip: clip }); }
    function lerp2(a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
    var SHY = -12.2;
    // legs (behind the shorts)
    pose.legs.forEach(function (lg, i) {
      var hip = lg[0], knee = lg[1], ank = lg[2], side = lg[3], part = i ? 4 : 2;
      cp(hip, knee, 3.2, look.skin, part);
      cp(lerp2(knee, ank, 0.2), ank, 2.9, look.socks, part);
      if (look.sockBand) cp(lerp2(knee, ank, 0.3), lerp2(knee, ank, 0.43), 2.95, look.sockBand, part);
      cp(ank, [ank[0] + side * 1.6, ank[1] + 1.4], 2.6, look.boot, part);
      cp(hip, lerp2(hip, knee, 0.55), 4.0, look.shorts, 3);
      if (look.stripe) cp([hip[0] + side * 3.3, hip[1] - 1], lerp2([hip[0] + side * 3.3, hip[1]], [knee[0] + side * 3.0, knee[1]], 0.5), 0.6, look.stripe, 3);
    });
    cp([-3, -0.4], [3, -0.4], 4.4, look.shorts, 3);
    if (look.stripe) { cp([-7.2, -1], [-7.4, 2.6], 0.6, look.stripe, 3); cp([7.2, -1], [7.4, 2.6], 0.6, look.stripe, 3); }
    // torso: flat colour with a soft shade down the far side (no banding between the two shapes)
    var sideShade = function (x, y) { return x > 4.6 - y * 0.08; };
    function torso(t, clip) {
      var f = flat(t.base), sh = flat(mix(t.base, t.shade, 0.7));
      cp([-2.8, -4.6], [2.8, -4.6], 4.4, f, 3, clip);
      cp([-3.4, -9.6], [3.4, -9.6], 4.8, f, 3, clip);
      cp([-2.8, -4.6], [2.8, -4.6], 4.4, sh, 3, function (x, y) { return sideShade(x, y) && (!clip || clip(x, y)); });
      cp([-3.4, -9.6], [3.4, -9.6], 4.8, sh, 3, function (x, y) { return sideShade(x, y) && (!clip || clip(x, y)); });
    }
    torso(look.shirt);
    if (look.stripes) torso(look.stripes, function (x, y) { return Math.floor((x + 30) / 2.6) % 2 === 0; });
    if (look.band) torso(look.band, function (x, y) { return y > -9.8 && y < -6.6; });
    if (look.emblem === 'crescent') {
      cp([0.4, -8.2], [0.4, -8.2], 1.45, look.emblemT, 3);
      cp([0.95, -8.25], [0.95, -8.25], 1.12, look.band || look.shirt, 3);
      cp([1.95, -8.2], [1.95, -8.2], 0.5, look.emblemT, 3);
    } else if (look.emblem === 'cross') {
      cp([-3.6, -10.6], [-3.6, -10.6], 1.9, flat([30, 40, 80]), 3);
      cp([-3.6, -10.6], [-3.6, -10.6], 1.6, look.roundel, 3);
      cp([-3.6, -11.8], [-3.6, -9.4], 0.42, look.emblemT, 3);
      cp([-4.8, -10.6], [-2.4, -10.6], 0.42, look.emblemT, 3);
    } else if (look.emblem) {
      cp([-3.6, -10.6], [-3.6, -10.6], 1.7, look.roundel, 3);
      cp([-3.6, -10.6], [-3.6, -10.6], 1.0, look.emblemT, 3);
    }
    cp([-2.0, -13.6], [2.8, -13.6], 1.0, look.collar, 3);
    // arms
    [['L', -1], ['R', 1]].forEach(function (a) {
      var def = pose[a[0]], side = a[1], sh = [side * 6.8, SHY], el = def[0], hand = def[1];
      cp(sh, lerp2(sh, el, 0.62), 3.0, look.shirt, 6);
      if (look.cuff) cp(lerp2(sh, el, 0.52), lerp2(sh, el, 0.62), 3.05, look.cuff, 6);
      if (look.captain && side > 0) cp(lerp2(sh, el, 0.3), lerp2(sh, el, 0.45), 3.1, look.armband, 6);
      cp(lerp2(sh, el, 0.5), el, 2.4, look.skin, 6);
      cp(el, hand, 2.3, look.skin, 6);
      if (look.wrist && !look.gk && side > 0) cp(lerp2(el, hand, 0.6), lerp2(el, hand, 0.82), 2.5, look.wristT, 6);
      cp(hand, hand, look.gk ? 3.6 : 2.8, look.gk ? look.glove : look.skin, 6);
    });
    // ground alignment
    var maxY = -1e9;
    prims.forEach(function (p) { maxY = Math.max(maxY, p.a[1] + p.r, p.b[1] + p.r); });
    var sy = -maxY;
    prims.forEach(function (p) {
      R.cap(p.a[0], p.a[1] + sy, p.b[0], p.b[1] + sy, p.r, p.t, p.part, p.clip ? function (x, y) { return p.clip(x, y - sy); } : null);
    });
    drawHead(R, look, 0.9, -24.2 + sy, 0, 'normal', Z);
    R.outline();
    return R;
  }

  // ------------------------------------------------------------- the head
  // Head art is designed in "head units": radius 9, face toward +x, up = -y.
  // Eyes sit at x 1.0 (near eye) and 5.6 (far eye); the nose is between them.
  function flat(c) { return { base: c, shade: c, hi: c }; }
  var DARK = OUTLINE, WHITE = [250, 250, 250], MOUTH = [120, 28, 30];

  // Hair styles: each draws into the head with blob(x1,y1,x2,y2,r,tone[,clip]) and base(r,cx,cy,clip).
  // a hairline that eases from the top height (back) to the front height around x = at, instead of a hard step
  function hl(x, at, front, back) { var f = Math.max(0, Math.min(1, (x - at + 1.2) / 2.4)); f = f * f * (3 - 2 * f); return back + (front - back) * f; }
  var HAIR = {
    bald: function () {},
    buzz: function (h) {          // fade: short shaved sides, a little more on top
      h.base(9.35, -0.2, -0.4, function (q) { return q[1] < hl(q[0], 3, -5.9, -4.6) || (q[0] < -4.6 && q[1] < 2.6); }, h.buzzT);
      h.base(9.45, -0.2, -0.6, function (q) { return q[1] < hl(q[0], 3, -6.6, -6.2); }, h.hair);
    },
    short: function (h) {         // short, side parting with a small front tuft
      h.base(9.6, -0.5, -0.9, function (q) { return q[1] < hl(q[0], 3.5, -4.8, -3.8) || (q[0] < -5.0 && q[1] < 1.4); });
      h.blob(2.5, -8.8, 7.2, -6.8, 2.0, h.hair);
      h.strand(-5, -6.5, 2, -9.2); h.strand(-2, -8.4, 5, -8.4);
    },
    quiff: function (h) {         // short sides, volume brushed up at the front
      HAIR.short(h);
      h.blob(-0.5, -9.6, 5.6, -10.0, 2.9, h.hair);
      h.blob(5.0, -9.7, 7.6, -7.4, 2.3, h.hair);
      h.strand(0, -11.2, 6.5, -10.5); h.strand(-3, -9.5, 3, -11);
    },
    swept: function (h) {         // medium length, combed back
      h.base(9.6, -0.6, -1.0, function (q) { return q[1] < hl(q[0], 4, -4.6, -3.4) || (q[0] < -5.2 && q[1] < 1.2); });
      h.blob(-1.5, -10.0, 5.0, -9.4, 2.6, h.hair);
      h.blob(-5.4, -7.2, -7.4, -2.6, 2.0, h.hair);
      h.strand(5, -9.5, -4, -10.5); h.strand(4, -7.5, -6, -8.6); h.strand(-3, -10.6, -8.5, -4.5);
    },
    wavy: function (h) {          // fuller, wavy hair with a big front wave
      h.base(9.7, -0.7, -1.1, function (q) { return q[1] < hl(q[0], 4, -4.0, -3.0) || (q[0] < -5.0 && q[1] < 1.6); });
      h.blob(0.5, -10.2, 6.4, -9.2, 3.0, h.hair);
      h.blob(6.2, -8.4, 8.6, -5.0, 2.1, h.hair);
      h.blob(-6.6, -5.6, -8.4, -1.0, 2.4, h.hair);
      h.strand(1, -11.5, 7, -9.5); h.strand(-2, -9.5, 4.5, -8.0); h.strand(-6.5, -7.5, -9, 1);
    },
    curly: function (h) {         // big curly mop
      h.base(9.8, -0.8, -1.3, function (q) { return q[1] < hl(q[0], 4, -4.0, -2.6) || (q[0] < -4.6 && q[1] < 2.6); });
      for (var a = -200; a <= -25; a += 19) {
        var r = a * Math.PI / 180;
        h.blob(-0.6 + Math.cos(r) * 9.3, -1.4 + Math.sin(r) * 9.3, -0.6 + Math.cos(r) * 9.3, -1.4 + Math.sin(r) * 9.3, 3.2, h.hair);
      }
      h.blob(5.4, -6.0, 5.4, -6.0, 2.3, h.hair); h.blob(7.6, -4.6, 7.6, -4.6, 1.8, h.hair);
      h.curls(-200, -25, 9.3, 3.2);
    },
    curlytop: function (h) {      // faded sides, a pile of (lighter) curls on top
      h.base(9.35, -0.2, -0.4, function (q) { return q[1] < hl(q[0], 3, -5.4, -4.4) || (q[0] < -4.6 && q[1] < 2.6); }, h.sideT);
      for (var a = -160; a <= -30; a += 16) {
        var r = a * Math.PI / 180;
        h.blob(0.2 + Math.cos(r) * 8.2, -1.8 + Math.sin(r) * 8.2, 0.2 + Math.cos(r) * 8.2, -1.8 + Math.sin(r) * 8.2, 3.0, h.hair);
      }
      h.blob(1.5, -9.5, 1.5, -9.5, 2.8, h.hair);
      h.curls(-160, -30, 8.2, 3.0);
    },
    spiky: function (h) {
      HAIR.short(h);
      [[-3, -8, -7, -14], [0.5, -9, -0.5, -15.5], [4, -8, 5.5, -13], [-7, -4, -12.5, -6.5]].forEach(function (s) {
        h.blob(s[0], s[1], s[2], s[3], 2.2, h.hair);
      });
    },
    fringe: function (h) {        // bowl cut with a fringe over the forehead
      h.base(9.8, -0.8, -1.3, function (q) { return q[1] < hl(q[0], 4, -3.4, -2.4) || q[0] < -4.2 || (q[0] < -1.5 && q[1] < 2); });
      h.blob(2.0, -6.2, 7.8, -4.4, 2.2, h.hair);
      h.strand(3, -5, 4, -8); h.strand(5.5, -4.5, 6.5, -7.5);
    },
    long: function (h) {
      HAIR.wavy(h);
      h.blob(-5.5, -3, -6.8, 5, 3.2, h.hair);
    },
    fade: function (h) {          // skin fade at the sides, a neat combed-up top
      h.base(9.35, -0.2, -0.4, function (q) { return q[1] < hl(q[0], 3, -5.6, -4.4) || (q[0] < -4.6 && q[1] < 2.4); }, h.buzzT);
      h.base(9.6, -0.4, -0.8, function (q) { return q[1] < hl(q[0], 3, -7.0, -6.6); }, h.hair);
      h.blob(-0.5, -9.4, 5.2, -9.9, 2.4, h.hair);
      h.blob(4.8, -9.6, 7.0, -7.8, 1.9, h.hair);
      h.strand(-1, -10.6, 6, -10.4); h.strand(-3, -9.2, 3, -10.8);
    },
    receding: function (h) {      // clipped very short, with a high, receding hairline
      h.base(9.3, -0.2, -0.4, function (q) { return (q[1] < -5.6 && q[0] < 2.2) || (q[1] < -7.6 && q[0] < 3.6) || (q[0] < -4.6 && q[1] < 2.4); }, h.buzzT);
    },
    sidepart: function (h) {      // medium length, combed over from a side parting
      h.base(9.7, -0.6, -1.0, function (q) { return q[1] < hl(q[0], 4, -4.0, -3.0) || (q[0] < -5.0 && q[1] < 1.6); });
      h.blob(-1.0, -10.0, 6.2, -9.2, 2.7, h.hair);
      h.blob(6.0, -8.6, 8.0, -5.6, 1.9, h.hair);
      h.blob(-6.4, -5.8, -8.2, -1.0, 2.2, h.hair);
      h.strand(-3.5, -10.9, 1.5, -11.6); h.strand(1.5, -11.0, 7.5, -8.0); h.strand(0, -9.0, 6.5, -7.0);
    },
    messy: function (h) {         // tousled medium hair falling forward over the forehead
      h.base(9.7, -0.7, -1.1, function (q) { return q[1] < hl(q[0], 4, -3.6, -2.8) || (q[0] < -4.8 && q[1] < 1.8); });
      h.blob(1.5, -9.0, 7.6, -5.4, 2.3, h.hair);
      [[-4.5, -8.6, -5.6, -9.9], [-1.2, -9.4, -0.6, -10.8], [2.2, -9.2, 3.4, -10.4], [5.0, -8.0, 6.6, -8.6], [-6.8, -6.4, -8.0, -7.0]].forEach(function (t) { h.blob(t[0], t[1], t[2], t[3], 1.15, h.hair); });
      h.strand(5, -6, 7.5, -3.8); h.strand(2, -8, 4.5, -4.8); h.strand(-2, -10, 2, -8);
    },
    longwavy: function (h) {      // wavy hair down to the neck, tucked behind the ear
      HAIR.wavy(h);
      h.blob(-5.0, -5.5, -8.4, 3.5, 3.0, h.hair);
      h.blob(-7.2, 3.0, -5.6, 7.0, 2.3, h.hair);
      h.blob(-3.4, 5.6, -3.4, 5.6, 1.6, h.hair);
      h.strand(-6, -4, -7.5, 5); h.strand(-4, -2, -5, 6.5);
    }
  };
  var HAIR_LIST = ['short', 'spiky', 'fringe', 'buzz', 'quiff', 'swept', 'wavy', 'curly'];

  // Beards: regions of the lower face in head units.
  var BEARD = {
    full: function (q) { return (q[0] > -3.4 && q[1] > 2.5 + 0.05 * (q[0] - 2.5) * (q[0] - 2.5)) || (q[0] > -4.4 && q[0] < -2.8 && q[1] > -0.5); },
    short: function (q) { return (q[0] > -3.2 && q[1] > 3.4 + 0.05 * (q[0] - 2.5) * (q[0] - 2.5)) || (q[0] > -4.2 && q[0] < -3.0 && q[1] > 0.5); },
    stubble: function (q) { return (q[0] > -3.0 && q[1] > 3.6 + 0.05 * (q[0] - 2.5) * (q[0] - 2.5)) || (q[0] > -4.2 && q[0] < -3.0 && q[1] > 1.0); },
    goatee: function (q) { return (q[0] > 2.4 && q[1] > 4.3) || (q[0] > 2.4 && q[1] > 3.5 && q[1] < 4.4); },
    moustache: function (q) { return q[0] > 2.6 && q[0] < 6.4 && q[1] > 3.7 && q[1] < 4.6; },
    chin: function (q) {          // a thin moustache and a short beard on the chin
      return (q[0] > 2.6 && q[0] < 6.4 && q[1] > 3.8 && q[1] < 4.5) || (q[0] > 1.8 && q[1] > 6.1);
    },
    thick: function (q) {         // a big full beard, up the cheeks and below the jaw
      return (q[0] > -3.8 && q[1] > 1.8 + 0.04 * (q[0] - 2.5) * (q[0] - 2.5)) || (q[0] > -4.6 && q[0] < -2.6 && q[1] > -1.2);
    }
  };

  function drawHead(R, look, hx, hy, hr, face, Z) {
    var S = HEAD_R / 9;
    var detail = Z >= 2;
    function W(lx, ly) { var p = rot2(lx * S, ly * S, hr); return [hx + p[0], hy + p[1]]; }
    function local(x, y) { var q = rot2(x - hx, y - hy, -hr); return [q[0] / S, q[1] / S]; }
    function blob(x1, y1, x2, y2, r, t, clip) {
      var a = W(x1, y1), b = W(x2, y2);
      R.cap(a[0], a[1], b[0], b[1], r * S, t, 5, clip ? function (x, y) { return clip(local(x, y)); } : null);
    }
    var skin = look.skin, F = look.face || {};
    // skull and jaw (per player: jaw width, chin length, cheek width, ear size)
    var jw = F.jaw || 1, ch = F.chin || 0, hw = F.head || 1, er = F.ear || 1;
    var JAW = [1.2 - (jw - 1) * 1.5, 4.4 + ch * 0.5, 5.0, 5.4 + ch, 3.7 * jw];
    var skinF = flat(skin.base);
    blob(0, 0, 0, 0, 9, skinF);
    if (hw !== 1) blob(-0.5, 0.8, 1.5, 1.6, 8.6 * hw, skinF);
    blob(JAW[0], JAW[1], JAW[2], JAW[3], JAW[4], skinF);
    var soft = flat(mix(skin.base, skin.shade, 0.6));      // crescent of shade at the back / under the jaw
    blob(0, 0, 0, 0, 9, soft, function (q) { return (q[0] - 2.4) * (q[0] - 2.4) + (q[1] + 1.2) * (q[1] + 1.2) > 96; });
    blob(JAW[0], JAW[1], JAW[2], JAW[3], JAW[4], soft, function (q) { return (q[0] - 2.4) * (q[0] - 2.4) + (q[1] + 1.2) * (q[1] + 1.2) > 96 + ch * 14; });
    blob(-5.6, 1.8, -5.6, 1.8, 1.8 * er, { base: skin.shade, shade: mix(skin.shade, DARK, 0.2), hi: skin.base });
    if (detail) blob(-5.4, 1.9, -5.4, 1.9, 0.8 * er, flat(mix(skin.shade, DARK, 0.3)));
    function htone(c) { return c === 'd' ? flat(look.hair.shade) : c === 'l' ? flat(look.hair.hi) : c === 's' ? look.buzzT : c === 'b' ? look.beardT : look.hair; }

    // beard (before the hair, so sideburns meet the hairline)
    if (look.beard && BEARD[look.beard]) {
      var reg = BEARD[look.beard];
      var bt = look.beard === 'stubble' ? look.stubbleT : look.beardT;
      blob(0, 0, 0, 0, 9.25, bt, reg);
      blob(JAW[0], JAW[1], JAW[2], JAW[3], JAW[4] + 0.25, bt, reg);
      if (look.beard === 'thick') {                       // the volume below the jaw line
        blob(0.4, 6.4, 4.6, 7.6, 2.5, bt);
        blob(-2.4, 4.0, 0.4, 7.0, 1.9, bt);
        if (detail && !R.nes) [[1.2, 7.4], [3.2, 8.2], [-1.2, 5.8], [5.0, 7.0]].forEach(function (c) { blob(c[0], c[1], c[0] + 0.6, c[1] - 0.9, 0.3, flat(bt.shade)); });
      }
    }

    // hair
    var h = {
      hair: look.hair, buzzT: look.buzzT, sideT: look.sideT || look.buzzT,
      blob: blob,
      base: function (r, cx, cy, clip, t) { blob(cx, cy, cx, cy, r, t || look.hair, clip); },
      strand: function (x1, y1, x2, y2) { if (detail && !R.nes) blob(x1, y1, x2, y2, 0.32, flat(look.hair.shade)); },
      curls: function (a0, a1, rad, br) {     // little dark crescents that read as curls
        if (!detail || R.nes) return;
        for (var a = a0; a <= a1; a += 19) {
          var r = a * Math.PI / 180, cx = -0.6 + Math.cos(r) * rad, cy = -1.4 + Math.sin(r) * rad;
          blob(cx - br * 0.45, cy + br * 0.2, cx + br * 0.1, cy + br * 0.55, 0.38, flat(look.hair.shade));
        }
      }
    };
    (look.beardX || []).forEach(function (b) { blob(b[0], b[1], b[2], b[3], b[4], b[5] === 'd' ? flat(look.beardT.shade) : look.beardT); });   // his own beard shapes
    if (look.cap) {                                       // his own hairline: [r, frontX, frontY, topY, napeX, napeY, tone]
      var c = look.cap;
      h.base(c[0], -0.4, -0.8, function (q) { return q[1] < hl(q[0], c[1], c[2], c[3]) || (q[0] < c[4] && q[1] < c[5]); }, c[6] ? htone(c[6]) : null);
    }
    (HAIR[look.hairStyle] || HAIR.short)(h);
    (look.hairX || []).forEach(function (b) {            // his own hair shapes: [x1, y1, x2, y2, r, tone]
      if (b[4] < 0.5 && (!detail || R.nes)) return;       // fine strands only in close-ups
      blob(b[0], b[1], b[2], b[3], b[4], htone(b[5]));
    });

    // face
    var expr = face === 'normal' ? (look.expr || 'calm') : face;
    var brow = look.browT;
    if (R.nes && Z < 1) nesFace(R, W, look, expr);
    else if (detail && !R.nes) detailFace(blob, look, expr, brow);
    else pixelFace(R, W, look, expr, brow);
  }

  // NES-size face (half resolution): eyes are short dark dashes, a mouth only when it is open.
  function nesFace(R, W, look, expr) {
    var D = [0, 0, 0], TEAR = [60, 188, 252];
    function px(p, dx, dy, col) {         // one raster pixel at base-unit point p, offset in raster pixels
      R.set(Math.round(p[0] * R.Z) + R.ox + dx, Math.round(p[1] * R.Z) + R.oy + dy, col, 5);
    }
    var e1 = W(5.4, 0.2), e2 = W(1.2, 0.2), m = W(4.3, 5.2);
    var shut = expr === 'hurt' || expr === 'closed' || expr === 'cry' || expr === 'cry2' || expr === 'ko';
    [e1, e2].forEach(function (e) {
      if (shut) { px(e, 0, 1, D); px(e, -1, 1, D); }
      else { px(e, 0, 0, D); px(e, 0, 1, D); }
      if (expr === 'cry' || expr === 'cry2') { px(e, 0, 2, TEAR); if (expr === 'cry2') px(e, 0, 3, TEAR); }
    });
    if (expr === 'shout' || expr === 'cry2' || expr === 'ko') { px(m, 0, 0, [168, 16, 0]); px(m, -1, 0, [168, 16, 0]); }
    else if (expr === 'grit' || expr === 'grin') { px(m, 0, 0, [248, 248, 248]); px(m, -1, 0, [248, 248, 248]); }
  }

  // in-game size: a few hand-placed pixels
  function pixelFace(R, W, look, expr, brow) {
    var white = WHITE, pupil = [24, 24, 60];
    var e1 = W(5.6, 0.6), e2 = W(1.0, 0.6);
    if (expr === 'ko') {
      [e1, e2].forEach(function (e) {
        R.dot(e[0] - 1, e[1] - 1, 1, 1, OUTLINE, 5); R.dot(e[0] + 1, e[1] - 1, 1, 1, OUTLINE, 5);
        R.dot(e[0], e[1], 1, 1, OUTLINE, 5);
        R.dot(e[0] - 1, e[1] + 1, 1, 1, OUTLINE, 5); R.dot(e[0] + 1, e[1] + 1, 1, 1, OUTLINE, 5);
      });
    } else if (expr === 'cry' || expr === 'cry2') {      // squeezed-shut eyes, streams of tears
      var TEAR = [120, 200, 255], drop = expr === 'cry2' ? 1 : 0;
      [e1, e2].forEach(function (e) {
        R.dot(e[0] - 1, e[1] - 1, 1, 1, OUTLINE, 5); R.dot(e[0], e[1], 1, 1, OUTLINE, 5); R.dot(e[0] + 1, e[1] - 1, 1, 1, OUTLINE, 5);
        R.dot(e[0], e[1] + 1, 1, 2 + drop, TEAR, 5);
        R.dot(e[0] + (drop ? -1 : 1), e[1] + 4 + drop, 1, 1, TEAR, 5);
      });
    } else if (expr === 'hurt' || expr === 'closed') {
      R.dot(e1[0] - 1, e1[1], 3, 1, OUTLINE, 5); R.dot(e2[0] - 1, e2[1], 3, 1, OUTLINE, 5);
      if (expr === 'hurt') { R.dot(e1[0], e1[1] - 1, 1, 1, OUTLINE, 5); R.dot(e2[0], e2[1] - 1, 1, 1, OUTLINE, 5); }
    } else {
      var angry = expr === 'shout' || expr === 'fierce' || expr === 'grit';
      [e1, e2].forEach(function (e, i) {
        R.dot(e[0] - 1, e[1] - 2, 3, 4, white, 5);
        R.dot(e[0], e[1] - 1, 2, 3, pupil, 5);
        R.dot(e[0], e[1] - 1, 1, 1, white, 5);
        if (angry) {                         // slanted brow: inner end lower
          R.dot(e[0] - 1, e[1] - 4, 3, 1, brow.base, 5);
          R.dot(i === 0 ? e[0] - 1 : e[0] + 1, e[1] - 3, 1, 1, brow.base, 5);
        } else R.dot(e[0] - 1, e[1] - 4, 3, 1, brow.base, 5);
      });
    }
    var m = W(4.3, 5.2);
    if (expr === 'shout') { R.dot(m[0] - 1, m[1] - 1, 3, 3, [110, 20, 20], 5); R.dot(m[0] - 1, m[1] - 1, 3, 1, white, 5); }
    else if (expr === 'grit') { R.dot(m[0] - 2, m[1] - 1, 4, 2, white, 5); R.dot(m[0] - 1, m[1] - 1, 1, 2, [150, 140, 140], 5); }
    else if (expr === 'grin') { R.dot(m[0] - 1, m[1] - 1, 3, 2, MOUTH, 5); R.dot(m[0] - 1, m[1] - 1, 3, 1, white, 5); }
    else if (expr === 'smile') { R.dot(m[0] - 1, m[1], 3, 1, look.mouthC, 5); R.dot(m[0] - 2, m[1] - 1, 1, 1, look.mouthC, 5); R.dot(m[0] + 2, m[1] - 1, 1, 1, look.mouthC, 5); }
    else if (expr === 'ko' || expr === 'hurt') R.dot(m[0] - 1, m[1], 3, 2, [110, 20, 20], 5);
    else if (expr === 'cry' || expr === 'cry2') R.dot(m[0] - 1, m[1] - (expr === 'cry2' ? 1 : 0), 3, 2 + (expr === 'cry2' ? 1 : 0), [110, 20, 20], 5);   // wailing
    else R.dot(m[0] - 1, m[1], 2, 1, look.mouthC, 5);
  }

  // close-up size: drawn with shapes, so it scales with the detail factor
  function detailFace(blob, look, expr, brow) {
    var skin = look.skin, iris = look.irisC, F = look.face || {}, nz = F.nose || 1, es = F.eye || 1, by = F.browY || 0;
    if (expr === 'ko') {
      [5.4, 1.0].forEach(function (x) {
        blob(x - 1.1, -0.5, x + 1.1, 1.7, 0.4, flat(DARK)); blob(x - 1.1, 1.7, x + 1.1, -0.5, 0.4, flat(DARK));
      });
    } else if (expr === 'cry' || expr === 'cry2') {
      var tear = flat([120, 200, 255]), dl = expr === 'cry2' ? 0.8 : 0;
      [5.4, 1.0].forEach(function (x) {
        blob(x - 1.2, 0.3, x, 1.0, 0.4, flat(DARK)); blob(x, 1.0, x + 1.2, 0.3, 0.4, flat(DARK));
        blob(x, 1.6, x - 0.2, 3.6 + dl, 0.45, tear);
        blob(x - 0.3, 5.0 + dl, x - 0.3, 5.0 + dl, 0.5, tear);
      });
    } else if (expr === 'hurt' || expr === 'closed') {
      [5.4, 1.0].forEach(function (x, i) {
        blob(x - 1.2, 0.8, x + 1.2, 0.8, 0.42, flat(DARK));
        if (expr === 'hurt') blob(x + (i ? 1.2 : -1.2), -0.2, x + (i ? -1.2 : 1.2), 0.8, 0.35, flat(DARK));
      });
    } else {
      var slant = expr === 'shout' || expr === 'fierce' || expr === 'grit' ? 1 : expr === 'grin' || expr === 'smile' ? -0.95 : -0.72;   // calm: level brows
      [[5.5, 0.7, 1], [1.0, 0.7, 0]].forEach(function (e) {
        var x = e[0], y = e[1], far = e[2], w = (far ? 1.0 : 1.25) * es, inner = far ? -1 : 1;
        blob(x, y - 0.55, x, y + 0.7, w + 0.42, flat(DARK));          // eye outline / lashes
        blob(x, y - 0.4, x, y + 0.7, w, flat(WHITE));
        blob(x + 0.35, y - 0.2, x + 0.35, y + 0.7, w * 0.72, flat(iris));
        blob(x + 0.45, y + 0.05, x + 0.45, y + 0.45, w * 0.36, flat(DARK));
        blob(x + 0.05, y - 0.45, x + 0.05, y - 0.45, 0.3, flat(WHITE));
        blob(x - 1.4, y - 1.05, x + 1.4, y - 1.05, 0.34, flat(DARK));   // upper lid
        var bi = [x + inner * 1.6, y - 2.0 + slant * 0.75 + by], bo = [x - inner * 1.6, y - 2.7 - slant * 0.15 + by];
        blob(bi[0], bi[1], bo[0], bo[1], look.browW || 0.62, brow);    // the brow (thick / thin per player)
      });
    }
    // nose
    blob(3.3, 1.6, 3.6 + (nz - 1) * 0.6, 3.4 + (nz - 1) * 0.5, 0.5 * nz, flat(skin.shade));
    blob(3.9, 3.4 + (nz - 1) * 0.5, 4.5 + (nz - 1) * 0.8, 3.4 + (nz - 1) * 0.5, 0.35 * nz, flat(mix(skin.shade, DARK, 0.25)));
    // mouth
    var line = flat(mix(skin.shade, DARK, 0.55));
    if (expr === 'shout') {
      blob(3.9, 5.0, 4.3, 6.1, 1.75, flat(DARK));
      blob(3.9, 5.2, 4.3, 6.1, 1.3, flat(MOUTH));
      blob(3.0, 4.2, 5.2, 4.2, 0.45, flat(WHITE));
    } else if (expr === 'grit') {
      blob(2.7, 5.3, 5.7, 5.3, 1.3, flat(DARK));
      blob(2.8, 5.3, 5.6, 5.3, 0.88, flat(WHITE));
      blob(3.7, 4.5, 3.7, 6.1, 0.16, flat([150, 150, 160]));
      blob(4.7, 4.5, 4.7, 6.1, 0.16, flat([150, 150, 160]));
    } else if (expr === 'grin') {
      blob(3.0, 5.0, 5.5, 5.0, 1.25, flat(DARK));
      blob(3.1, 5.1, 5.4, 5.1, 0.9, flat(MOUTH));
      blob(3.2, 4.4, 5.3, 4.4, 0.5, flat(WHITE));
    } else if (expr === 'fierce') {
      blob(3.0, 5.6, 4.3, 5.2, 0.36, line); blob(4.3, 5.2, 5.5, 5.6, 0.36, line);
    } else if (expr === 'smile') {                       // closed-mouth smile: upturned corners, a hint of teeth
      blob(2.7, 4.6, 3.5, 5.4, 0.36, line); blob(3.5, 5.4, 5.0, 5.4, 0.42, line); blob(5.0, 5.4, 5.8, 4.6, 0.36, line);
      blob(3.6, 5.0, 4.9, 5.0, 0.28, flat(WHITE));
    } else {
      blob(3.1, 5.3, 5.4, 5.2, 0.36, line);
    }
  }

  // ------------------------------------------------------------------- cache
  var cache = {};

  // ap = the player's appearance: { skin, hair, hairStyle, beard, expr, wrist, hairSide }
  function lookFor(teamData, isGK, captain, ap) {
    var k = teamData.kit, hairT = tone(ap.hair, 0.4, 0.25), skinT = tone(ap.skin, 0.28, 0.2);
    var skinC = hexRgb(ap.skin), hairC = hexRgb(ap.hair), beardC = ap.beardColor ? hexRgb(ap.beardColor) : hairC;
    return {
      key: [teamData.id + (teamData.kitTag || ''), isGK ? 'G' : 'P', captain ? 'C' : '', ap.skin, ap.hair, ap.hairStyle,
            ap.beard || '', ap.expr || '', ap.wrist ? 'w' : '', ap.hairSide || '', ap.beardColor || '', ap.brow || '', ap.browColor || '', ap.custom ? JSON.stringify(ap.custom) : ''].join(','),
      gk: isGK, captain: captain,
      shirt: tone(isGK ? k.gkShirt : k.shirt, 0.4),
      shorts: tone(isGK ? '#303038' : k.shorts, 0.3),
      socks: tone(isGK ? k.gkShirt : k.socks, 0.4),
      band: !isGK && k.band ? tone(k.band, 0.25) : null, stripes: !isGK && k.stripes ? tone(k.stripes, 0.25) : null, bandLo: k.bandLo || 9.6, bandHi: k.bandHi || 12.4,
      emblem: k.emblem || null, emblemAt: (k.bandLo || 9.6) / 2 + (k.bandHi || 12.4) / 2,
      emblemT: flat(hexRgb(k.emblemColor || '#ffffff')), roundel: flat([250, 250, 250]),
      stripe: !isGK && k.stripe ? flat(hexRgb(k.stripe)) : null,
      sockBand: k.sockBand ? tone(isGK ? '#ffffff' : k.sockBand, 0.25) : null,
      cuff: !isGK && k.cuff ? tone(k.cuff, 0.25) : null,
      skin: skinT,
      // NES mode: skin shades toward warm orange-brown (the palette has no warm greys), like 8-bit faces
      skinNes: { base: skinC, shade: mix(skinC, [136, 20, 0], 0.4), hi: skinC },
      hair: hairT,
      buzzT: tone('#' + mix(hairC, skinC, 0.26).map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''), 0.35, 0.2),
      sideT: ap.hairSide ? tone(ap.hairSide, 0.35, 0.2) : null,
      beardT: tone('#' + mix(beardC, skinC, ap.beardColor ? 0.12 : 0.3).map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''), 0.3, 0.12),
      stubbleT: flat(mix(skinT.base, beardC, ap.custom && ap.custom.face && ap.custom.face.stub || 0.26)),
      browT: flat(mix(ap.browColor ? hexRgb(ap.browColor) : hairC, OUTLINE, 0.45)),
      browW: ap.brow === 'thick' ? 0.66 : ap.brow === 'thin' ? 0.34 : 0.48,
      irisC: ap.custom && ap.custom.eyes ? hexRgb(ap.custom.eyes) : [72, 44, 26], mouthC: [150, 60, 50],
      face: ap.custom && ap.custom.face || null, cap: ap.custom && ap.custom.cap || null,
      hairX: ap.custom && ap.custom.hairX || null, beardX: ap.custom && ap.custom.beardX || null,
      boot: tone('#2a2a34', 0.4, 0.35),
      glove: tone('#f4f4f4', 0.25),
      collar: tone(isGK ? k.gkDark : (k.collar || k.number || '#ffffff'), 0.25),
      armband: tone('#ffd800', 0.3),
      wrist: !!ap.wrist, wristT: tone('#f4f4f4', 0.25),
      hairStyle: ap.hairStyle, beard: ap.beard || null, expr: ap.expr || 'calm'
    };
  }

  // A player's appearance: hand-made 'look' data when the team file has it, else derived from the name.
  function appearance(pData, teamData) {
    var h = SKL.util.hash(pData.name), L = pData.look || {};
    return {
      skin: L.skin || teamData.skin[h % teamData.skin.length],
      hair: L.hair || teamData.hair[(h >>> 3) % teamData.hair.length],
      hairStyle: L.style || HAIR_LIST[(h >>> 6) % HAIR_LIST.length],
      hairSide: L.side || null,
      beard: L.beard || null,
      expr: L.expr || 'calm',
      wrist: !!L.wrist,
      beardColor: L.beardColor || null, brow: L.brow || null, browColor: L.browColor || null,
      custom: L.face || L.cap || L.hairX || L.beardX || L.eyes ? { face: L.face, cap: L.cap, hairX: L.hairX, beardX: L.beardX, eyes: L.eyes } : null
    };
  }

  function get(look, pose, frame, facing, white, Z, nes) {
    Z = Z || 1;
    var def = POSES[pose] || POSES.stand;
    frame = ((frame | 0) % def.frames + def.frames) % def.frames;
    var key = look.key + '|' + pose + '|' + frame + '|' + (facing < 0 ? 'L' : 'R') + '|' + Z + (nes ? '|N' : '');
    if (white) {                       // hit flash: a white silhouette of the same frame
      var wk = key + '|W';
      if (!cache[wk]) {
        var src = get(look, pose, frame, facing, false, Z, nes), wc = document.createElement('canvas');
        wc.width = src.width; wc.height = src.height;
        var wg = wc.getContext('2d');
        wg.drawImage(src, 0, 0);
        wg.globalCompositeOperation = 'source-atop';
        wg.fillStyle = '#ffffff'; wg.fillRect(0, 0, wc.width, wc.height);
        cache[wk] = wc;
      }
      return cache[wk];
    }
    var c = cache[key];
    if (!c) {
      var R = buildFigure(look, def.get(frame), Z, nes);
      c = cache[key] = R.toCanvas(facing < 0);
    }
    return c;
  }

  // Draw a sprite so its feet are at logical (sx, sy). scale 1 = normal size.
  function draw(ctx, look, pose, frame, facing, sx, sy, scale, white) {
    scale = scale || 1;
    var nes = SKL.Sprites.nes, Z;
    // NES: half-resolution raster, so one sprite pixel is one logical pixel in play (1.5-2 in close-ups)
    if (nes) Z = 0.5 * Math.max(1, Math.round(scale / 2));
    // close-ups get a finer raster instead of blown-up pixels; on the 4x match buffer everything gets twice the detail
    else Z = (scale >= 1.5 ? Math.min(4, Math.round(scale * 2) / 2) : 1) * ((SKL.render.RES || 2) / 2);
    var c = get(look, pose, frame, facing, white, Z, nes);
    var w = CW / 2 * scale, h = CH / 2 * scale;
    var RS = SKL.render.RES || 2;      // snap to whole buffer pixels
    var x = Math.round((sx - OX / 2 * scale) * RS) / RS, y = Math.round((sy - OY / 2 * scale) * RS) / RS;
    ctx.drawImage(c, x, y, w, h);
  }

  // Roster-card figure: front-facing, drawn with its feet at (sx, sy).
  function drawCard(ctx, look, poseName, facing, sx, sy, scale) {
    var Z = Math.max(1, Math.round(scale * 2) / 2) * ((SKL.render.RES || 2) / 2);   // 4x buffer: twice the detail
    var key = look.key + '|card|' + poseName + '|' + (facing < 0 ? 'L' : 'R') + '|' + Z;
    var c = cache[key];
    if (!c) c = cache[key] = buildFront(look, poseName, Z).toCanvas(facing < 0);
    var w = CW / 2 * scale, h = CH / 2 * scale;
    ctx.drawImage(c, Math.round((sx - OX / 2 * scale) * 2) / 2, Math.round((sy - OY / 2 * scale) * 2) / 2, w, h);
  }

  // --------------------------------------------------------------- the ball
  var ballCache = {};
  function ballCanvas(frame, tint, nes, res) {
    var q = res || 1;                        // q = 2 on the 4x match buffer: same ball, twice the pixels
    var key = frame + (tint || '') + (nes ? 'N' : '') + '|' + q;
    if (ballCache[key]) return ballCache[key];
    if (nes) return (ballCache[key] = nesBall(frame, tint));
    var N = 22 * q, cv = document.createElement('canvas');
    cv.width = N; cv.height = N;
    var g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    var base = tint ? hexRgb(tint) : [250, 250, 250];
    var shadeC = mix(base, [40, 40, 80], 0.35), panel = tint ? mix(base, [0, 0, 0], 0.6) : [36, 36, 44];
    var r = 9.5, c0 = 11;
    var spots = [];
    for (var k = 0; k < 5; k++) {
      var ang = frame * (Math.PI / 8) + k * (Math.PI * 2 / 5);
      spots.push([Math.sin(ang) * 6, (k % 2 ? -3.2 : 2.8) + (k === 4 ? -5 : 0), Math.cos(ang)]);
    }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var dx = (x + 0.5) / q - c0, dy = (y + 0.5) / q - c0, dd = Math.sqrt(dx * dx + dy * dy);
      var o = (y * N + x) * 4, col = null;
      if (dd <= r) {
        col = base;
        var l = (dx * LIGHT[0] + dy * LIGHT[1]) / r;
        if (l < -0.35 && dd > r * 0.5) col = shadeC;
        for (var s = 0; s < spots.length; s++) {
          var sp = spots[s];
          if (sp[2] < -0.1) continue;
          var sx = dx - sp[0], sy = dy - sp[1];
          if (sx * sx + sy * sy < 5.5 * (0.5 + sp[2] * 0.5)) { col = panel; break; }
        }
        if (l > 0.6 && dd > 4 && dd < 7.5) col = [255, 255, 255];
      } else if (dd <= r + (q > 1 ? 1.1 : 1.2)) col = OUTLINE;
      if (col) { d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
    }
    g.putImageData(img, 0, 0);
    ballCache[key] = cv;
    return cv;
  }
  // NES ball: 11x11 pixels, white with a few black patches that roll round, black outline
  function nesBall(frame, tint) {
    var N = 11, cv = document.createElement('canvas');
    cv.width = N; cv.height = N;
    var g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    var base = tint ? nesColor(hexRgb(tint)) : [248, 248, 248], panel = tint ? nesColor(mix(base, [0, 0, 0], 0.6)) : [0, 0, 0];
    var shadeC = tint ? nesColor(mix(base, [0, 0, 60], 0.35)) : [188, 188, 188];
    var r = 4.6, c0 = N / 2, spots = [];
    for (var k = 0; k < 4; k++) {
      var ang = frame * (Math.PI / 4) + k * (Math.PI / 2);
      spots.push([Math.sin(ang) * 2.6, k % 2 ? -1.6 : 1.4, Math.cos(ang)]);
    }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var dx = x + 0.5 - c0, dy = y + 0.5 - c0, dd = Math.sqrt(dx * dx + dy * dy), col = null;
      if (dd <= r - 0.2) {
        col = (dx + dy > 2.6) ? shadeC : base;
        for (var s = 0; s < spots.length; s++) {
          var sp = spots[s];
          if (sp[2] < 0) continue;
          var ex = dx - sp[0], ey = dy - sp[1];
          if (ex * ex + ey * ey < 1.3) { col = panel; break; }
        }
      } else if (dd <= r + 0.75) col = [0, 0, 0];
      if (col) { var o = (y * N + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
    }
    g.putImageData(img, 0, 0);
    return cv;
  }

  // ball centre at logical (sx, sy); diameter about 10 logical pixels * scale
  function drawBall(ctx, sx, sy, spin, tint, scale) {
    scale = scale || 1;
    var frame = ((Math.floor(spin) % 8) + 8) % 8;
    var c = ballCanvas(frame, tint, SKL.Sprites.nes, Math.min(8, Math.max(1, Math.round((SKL.render.RES || 2) / 2 * scale))));   // built at the drawn size
    var s = 11 * scale;
    ctx.drawImage(c, Math.round((sx - s / 2) * 2) / 2, Math.round((sy - s / 2) * 2) / 2, s, s);
  }

  SKL.Sprites = { nes: false, nesColor: function (hex) { var c = nesColor(hexRgb(hex)); return 'rgb(' + c.join(',') + ')'; }, POSES: POSES, lookFor: lookFor, appearance: appearance, HAIR_STYLES: HAIR_LIST, get: get, draw: draw, drawCard: drawCard, drawBall: drawBall, W: CW / 2, H: CH / 2 };
})();
