// The board's animated background: a pixel-art sky, the water's surface, and an ocean that gets darker the
// deeper you scroll, with rising bubbles, swimming sea life and a seabed at the bottom of the page.
// Drawn on a small canvas (one pixel = PX screen pixels, scaled up without smoothing). The canvas covers the
// window; scrolling moves the view through a "world" as tall as the page. Light and dark mode differ only in
// palette (day and night). All sprites are KGT's own. Paused while the tab is hidden. It also moves when the
// system asks for reduced motion (the owner's choice: slow pixel drift, nothing flashes).
// Holiday season (1 December to 6 January, see holidaySeason): snow falls from the sky, the sun or moon wears a Santa
// hat, an ice floe with a decorated tree and a snowman drifts on the water, some fish, the turtles and the whale wear
// Santa hats, jellyfish and seaweed carry fairy lights, the anglerfish's lure is a bauble and presents lie in the
// sand. Easter egg: the big present on the seabed hops now and then; move the mouse onto it (tap it on a phone) and
// the lid swings open on a hinge and the owner's party parrot rises out and dances.
// New Year (31 December and 1 January, see fireworksDay): underwater fireworks. Glowing shells rise through the water
// on a trail of bubbles and burst into rings, jellyfish and starfish of light that drift and slowly fade (nothing
// flashes); right after midnight on 1 January they come thick and fast for a few minutes.

const PX = 4;
const FPS = 12;

// The holiday look is on from 1 December to 6 January (local date).
export function holidaySeason(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return m === 11 || (m === 0 && day <= 6);
}
// The underwater fireworks are on from 31 December to 1 January (local date).
export function fireworksDay(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return (m === 11 && day === 31) || (m === 0 && day === 1);
}
// Fairy-light colours, cycled slowly (nothing flashes).
const LIGHTS = ["#ff4d4d", "#ffd84d", "#4dd2ff", "#7dff6a"];
// A Santa hat; the brim is the last row and sits on the head. Sprites face left, so the pompom hangs back.
const HAT = ["...w", ".rr.", "rrrr", "wwww"];
const HAT_ON = { fish: { x: 2, y: -3 }, turtle: { x: -1, y: -2 }, whale: { x: 3, y: -3 } }; // the hat's top left
// The easter egg: a party parrot (the owner's GIF, scaled down to fit inside the present: 10 frames of 17×12 in a
// row), the same as in LGT.
const PARROT = { w: 17, h: 12, frames: 10, src: "data:image/png;base64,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" };

const PALETTES = {
  light: {
    sky: ["#6fbfe9", "#86cbee", "#9fd7f2", "#b9e3f6", "#d3eefa"],
    sun: "#ffe27a", sunCore: "#fff6c9", cloud: "#ffffff", cloudShade: "#dcefff", star: null,
    water: ["#3aaee0", "#2b9bd1", "#1f88c0", "#1675ad", "#10629a", "#0c5086", "#093f70", "#07305b", "#052346", "#041833", "#030f22"],
    foam: "#e6f9ff", bubble: "#c9f1ff", bubbleHi: "#ffffff", sand: ["#d9c58e", "#c4ae74", "#a8935c"], weed: ["#2f9e5b", "#237a46"],
    rock: "#55606e", glow: "#fff2a8",
    snow: "#ffffff", snowShade: "#b7dcef", ice: "#f2fbff", iceShade: "#b9e2f2"
  },
  dark: {
    sky: ["#070b24", "#0b1131", "#10183f", "#16204e", "#1d295c"],
    sun: "#e9e6c8", sunCore: "#fbfaee", cloud: "#2b355f", cloudShade: "#222b50", star: "#ffffff",
    water: ["#1a5d86", "#154f76", "#114366", "#0d3858", "#0a2e4a", "#08253d", "#061d31", "#051726", "#04111d", "#030c15", "#02070e"],
    foam: "#9fd2e8", bubble: "#7fc0dc", bubbleHi: "#d7f1ff", sand: ["#6d6247", "#5a503a", "#463e2d"], weed: ["#1c6a3e", "#14502f"],
    rock: "#2c333d", glow: "#ffe98a",
    snow: "#e6eef8", snowShade: "#8fa3c4", ice: "#cfe2ee", iceShade: "#7fa6bf"
  }
};

// Sprites face left; a "." is transparent. Two frames each (tail or bell movement).
const SPRITES = {
  fish: { colors: { o: "body", e: "#10151c", w: "stripe" }, frames: [
    ["..oooo...", ".oowooo.o", "oeowoooooo".slice(0, 9), ".oowooo.o", "..oooo..."],
    ["..oooo...", ".oowoooo.", "oeowooooo", ".oowoooo.", "..oooo..."]] },
  minnow: { colors: { o: "body", e: "#10151c" }, frames: [
    [".ooo..", "oeoooo", ".ooo.."], [".ooo..", "oeooo.", ".ooo.o"]] },
  jelly: { colors: { j: "body", h: "#ffffff", t: "tentacle" }, frames: [
    ["..jjj..", ".jhjjj.", "jjjjjjj", "jjjjjjj", ".t.t.t.", "t.t.t..", ".t.t.t.", "..t...t"],
    [".jjjjj.", "jhjjjjj", "jjjjjjj", ".t.t.t.", ".t.t.t.", "..t.t.t", ".t.t.t.", "t...t.."]] },
  turtle: { colors: { s: "#6b8e3a", d: "#4f6d2a", g: "#9cc35a", e: "#10151c" }, frames: [
    ["....ssss..", "gg.sdsdss.", "geggssssssg", "....sssss.", "...g....g."].map(r => r.slice(0, 10)),
    ["....ssss..", "gg.sdsdss.", "geggsssss.", "...gsssssg", ".........."]] },
  krill: { colors: { k: "#ff7aa2", e: "#10151c" }, frames: [
    ["..kkk.", "kekkkk", ".k.k.k"], ["..kkk.", "kekkkk", "k.k.k."]] },
  angler: { colors: { a: "body", e: "#ffffff", t: "#e8e8e8", l: "glow", s: "stalk" }, frames: [
    ["l.........", ".s........", "..saaaa...", ".aaeaaaaa.a", "aataaaaaaaa", ".aaaaaaa.a", "..aaaa...."].map(r => r.slice(0, 11)),
    ["l.........", ".s........", "..saaaa...", ".aaeaaaaaa.", "aataaaaaaaa", ".aaaaaaaaa.", "..aaaa...."].map(r => r.slice(0, 11))] },
  whale: { colors: { b: "body", u: "belly", e: "#0b0f14" }, frames: [
    [".....bbbbbbbbbb...........", "...bbbbbbbbbbbbbbbb.....bb", ".bbebbbbbbbbbbbbbbbbb.bbb.", "bbbbbbbbbbbbbbbbbbbbbbbb..", "uuuuuuubbbbbbbbbbbbbbb.bbb", ".uuuuuuuuubbbbbbbbbb....bb", "....b.......bb............"],
    [".....bbbbbbbbbb...........", "...bbbbbbbbbbbbbbbb.......", ".bbebbbbbbbbbbbbbbbbb.....", "bbbbbbbbbbbbbbbbbbbbbbbbbb", "uuuuuuubbbbbbbbbbbbbbb....", ".uuuuuuuuubbbbbbbbbb......", "....b.......bb............"]] },
  crab: { colors: { c: "#e0503a", e: "#10151c" }, frames: [
    ["c.e..e.c", "cc....cc", ".cccccc.", "c.c..c.c"], ["c.e..e.c", ".c....c.", ".cccccc.", ".c.cc.c."]] }
};

// Pad every sprite row to the frame's width, so flipped sprites stay aligned.
for (const s of Object.values(SPRITES)) {
  s.frames = s.frames.map(f => { const w = Math.max(...f.map(r => r.length)); return f.map(r => r.padEnd(w, ".")); });
}

// Which creatures live how deep (0 = surface, 1 = seabed), their colours per scheme, speed and how many per
// 1000 ocean pixels (in world pixels: a fraction of the page height).
// Open water: "per" creatures (or schools) per 1000 world pixels of depth and 100 of width, between the
// depths "from" and "to" (0 = surface, 1 = seabed). Kept sparse: the cards sit on top.
const SPECIES = [
  { kind: "fish", from: 0.02, to: 0.35, per: 6, speed: [3, 6], colors: [{ body: "#ff8a3d", stripe: "#ffffff" }, { body: "#ffd23f", stripe: "#3b82f6" }, { body: "#f25f8a", stripe: "#ffe0ea" }] },
  { kind: "minnow", from: 0.05, to: 0.5, per: 9, speed: [5, 9], school: 4, colors: [{ body: "#bfe3ef" }, { body: "#9ad0e0" }] },
  { kind: "turtle", from: 0.15, to: 0.45, per: 1, speed: [2, 3] },
  { kind: "krill", from: 0.1, to: 0.8, per: 5, speed: [1, 3], school: 5 },
  { kind: "jelly", from: 0.3, to: 0.75, per: 2, speed: [0, 0], drift: true, colors: [{ body: "#c99cff", tentacle: "#e7d3ff" }, { body: "#ff9ccf", tentacle: "#ffd3ea" }, { body: "#8fe3ff", tentacle: "#d6f6ff" }] },
  { kind: "whale", from: 0.5, to: 0.75, per: 0.5, speed: [1, 2], colors: [{ body: "shade1", belly: "shade2" }] },
  { kind: "angler", from: 0.78, to: 0.95, per: 1, speed: [1, 2], colors: [{ body: "#3d2f4f", glow: "glow", stalk: "#6a5a80" }] }
];
// Around the seaweed: the busiest part, since the seabed is in view whenever the page is short (locked,
// Today). "per" is per 100 world pixels of width; "band" is the height above the sand, in world pixels.
const SEABED = [
  { kind: "fish", band: [8, 55], per: 1.5, speed: [2, 4], colors: SPECIES[0].colors },
  { kind: "minnow", band: [6, 45], per: 1, speed: [3, 6], school: 4, colors: SPECIES[1].colors },
  { kind: "krill", band: [5, 35], per: 1, speed: [1, 2], school: 5 },
  { kind: "crab", band: [3, 3], floor: true, per: 2, speed: [1, 2] }
];

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

export function startOcean(canvas) {
  const ctx = canvas.getContext("2d");
  const darkMq = matchMedia("(prefers-color-scheme: dark)");
  let pal = PALETTES[darkMq.matches ? "dark" : "light"];
  let W = 0, H = 0, worldH = 0, waterY = 40, floorY = 0;
  let creatures = [], bubbles = [], clouds = [], stars = [];
  let t = 0, last = 0, raf = 0, beat = 0; // beat: draws, for the parrot (twice per step while it's out)
  const holiday = holidaySeason();
  let flakes = [], floe = null, gift = null;
  const fireworks = fireworksDay();
  let shells = [], sparks = [], nextShell = 0;
  const parrot = new Image();
  if (holiday) { parrot.src = PARROT.src; document.body.classList.add("holiday"); } // the CSS leaves room at the seabed

  // The waterline sits a little below the header, so some sky shows above the first card.
  function measure() {
    W = Math.ceil(innerWidth / PX);
    H = Math.ceil(innerHeight / PX);
    canvas.width = W;
    canvas.height = H;
    const top = document.querySelector(".top");
    waterY = Math.round(((top ? top.offsetHeight : 120) + 44) / PX);
    worldH = Math.max(H, Math.ceil(document.documentElement.scrollHeight / PX));
    floorY = worldH - 8;
    populate();
  }

  function populate() {
    const ocean = floorY - waterY;
    creatures = [];
    const groups = [...SPECIES.map(sp => [sp, Math.round(sp.per * ocean / 1000 * W / 100)]),
      ...SEABED.map(sp => [sp, Math.max(1, Math.round(sp.per * W / 100))])];
    for (const [sp, n] of groups) {
      for (let i = 0; i < n; i++) {
        const y0 = sp.band ? floorY - Math.round(rnd(...sp.band)) : waterY + ocean * rnd(sp.from, sp.to);
        const colors = sp.colors ? pick(sp.colors) : {};
        const dir = Math.random() < 0.5 ? -1 : 1;
        const speed = rnd(...sp.speed) / FPS;
        for (let k = 0; k < (sp.school || 1); k++) {
          creatures.push({ sp, colors, dir, speed, x: rnd(0, W) + k * 7 * dir * -1, y: y0 + (sp.school ? rnd(-6, 6) : 0),
            phase: rnd(0, 6.28), y0, hat: holiday && HAT_ON[sp.kind] && (sp.kind !== "fish" || Math.random() < 0.5) });
        }
      }
    }
    bubbles = [...Array.from({ length: Math.round(W * ocean / 1300) }, () => newBubble(true)),
      ...Array.from({ length: Math.round(W / 8) + 3 }, () => newBubble(false, true))];
    clouds = Array.from({ length: Math.max(2, Math.round(W / 40)) }, () => ({ x: rnd(0, W), y: Math.round(rnd(Math.max(2, waterY - 18), waterY - 7)), w: Math.round(rnd(10, 20)), v: rnd(0.3, 0.8) / FPS }));
    stars = Array.from({ length: Math.round(W * waterY / 60) }, () => ({ x: Math.floor(rnd(0, W)), y: Math.floor(rnd(0, waterY - 4)), p: rnd(0, 6.28) }));
    if (holiday) {
      flakes = Array.from({ length: Math.round(W * waterY / 45) }, () => newFlake(true));
      floe = { x: floe ? floe.x : rnd(0, W * 0.6), v: 0.6 / FPS };
      gift = Object.assign({ k: 0, want: false, until: 0 }, gift, { x: 6, y: floorY });
    }
  }
  function newFlake(anywhere) {
    return { x: rnd(0, W), y: anywhere ? rnd(0, waterY) : -1, v: rnd(1.5, 3.5) / FPS, p: rnd(0, 6.28), big: Math.random() < 0.15 };
  }

  // "low" bubbles rise from the seaweed and pop after a short way, so the seabed fizzes.
  function newBubble(anywhere, low = false) {
    return { x: rnd(0, W), y: anywhere ? rnd(waterY, floorY) : floorY - rnd(0, low ? 24 : 4), r: Math.random() < 0.25 ? 2 : 1,
      v: rnd(2, 5) / FPS, p: rnd(0, 6.28), low, top: low ? floorY - rnd(20, 50) : waterY + 1 };
  }

  const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };

  function colorFor(sp, key, colors) {
    const c = SPRITES[sp.kind].colors[key];
    const v = c && !c.startsWith("#") ? colors[c] : c;
    if (v === "shade1") return mix(pal.water[6], "#ffffff", 0.08);
    if (v === "shade2") return mix(pal.water[6], "#ffffff", 0.16);
    if (v === "glow") return pal.glow;
    return v;
  }

  function sprite(c, sy) {
    const s = SPRITES[c.sp.kind];
    const frame = s.frames[Math.floor(t / 4 + c.phase) % s.frames.length];
    const flip = c.dir > 0;
    const w = frame[0].length;
    for (let r = 0; r < frame.length; r++) {
      for (let i = 0; i < frame[r].length; i++) {
        const ch = frame[r][i];
        if (ch === ".") continue;
        let col = colorFor(c.sp, ch, c.colors);
        if (holiday && c.sp.kind === "jelly" && ch === "t" && (i + r) % 2) col = LIGHTS[(i + r + Math.floor(t / 18 + c.phase)) % 4];
        if (holiday && c.sp.kind === "angler" && ch === "l") col = LIGHTS[Math.floor(t / 18 + c.phase) % 4];
        if (!col) continue;
        px(c.x + (flip ? w - 1 - i : i), sy + r, col);
      }
    }
    if (c.hat) {
      const o = HAT_ON[c.sp.kind];
      for (let r = 0; r < HAT.length; r++) for (let i = 0; i < 4; i++) {
        const ch = HAT[r][i];
        if (ch === ".") continue;
        const x = o.x + i;
        px(c.x + (flip ? w - 1 - x : x), sy + o.y + r, ch === "r" ? "#d42a2a" : "#ffffff");
      }
    }
    if (c.sp.kind === "angler") { // the lure's glow
      ctx.fillStyle = hexA(pal.glow, 0.18 + 0.08 * Math.sin(t / 3 + c.phase));
      ctx.fillRect(Math.round(c.x + (flip ? w - 1 : 0)) - 2, Math.round(sy) - 2, 5, 5);
    }
  }

  function draw() {
    const top = Math.floor(scrollY / PX);
    // sky
    const bandH = Math.max(1, Math.ceil(waterY / pal.sky.length));
    for (let y = 0; y < H; y++) {
      const wy = y + top;
      if (wy >= waterY) break;
      const b = Math.min(pal.sky.length - 1, Math.floor(wy / bandH));
      ctx.fillStyle = pal.sky[b];
      ctx.fillRect(0, y, W, 1);
      // dither the band edges for the pixel look
      if (wy % bandH === bandH - 1 && b + 1 < pal.sky.length) for (let x = (wy & 1); x < W; x += 2) px(x, y, pal.sky[b + 1]);
    }
    if (top < waterY) {
      for (const s of stars) if (pal.star && Math.sin(t / 5 + s.p) > -0.3) px(s.x, s.y - top, pal.star);
      const sx = W - 18, sy = waterY - 7 - top; // low over the water, in the strip of sky below the header
      disc(sx, sy, 5, pal.sun); disc(sx - 1, sy - 1, 3, pal.sunCore);
      if (holiday) santaHat(sx, sy - 5);
      for (const c of clouds) {
        cloud(c.x, c.y - top, c.w);
      }
      for (const f of flakes) {
        const fy = Math.round(f.y) - top;
        if (f.big) { px(f.x - 1, fy, pal.snowShade); px(f.x + 1, fy, pal.snowShade); px(f.x, fy - 1, pal.snowShade); px(f.x, fy + 1, pal.snowShade); }
        px(f.x, fy, pal.snow);
      }
    }
    // ocean: bands getting darker with depth
    const ocean = floorY - waterY;
    for (let y = 0; y < H; y++) {
      const wy = y + top;
      if (wy < waterY) continue;
      const d = Math.min(0.9999, (wy - waterY) / ocean);
      const f = d * (pal.water.length - 1);
      const b = Math.floor(f);
      ctx.fillStyle = pal.water[b];
      ctx.fillRect(0, y, W, 1);
      const frac = f - b;
      if (frac > 0.75 && b + 1 < pal.water.length) for (let x = (wy & 1); x < W; x += 2) px(x, y, pal.water[b + 1]);
    }
    // the surface: a moving wave line with foam
    const sY = waterY - top;
    if (sY > -4 && sY < H + 4) {
      for (let x = 0; x < W; x++) {
        const h = Math.round(Math.sin((x + t * 0.8) / 5) * 1.2 + Math.sin((x - t * 0.5) / 9));
        ctx.fillStyle = pal.water[0];
        ctx.fillRect(x, sY + h, 1, 3 - h);
        px(x, sY + h, pal.foam);
        if ((x + Math.floor(t)) % 23 === 0) px(x, sY + h + 2, pal.foam);
      }
    }
    if (holiday && sY > -16 && sY < H + 4) iceFloe(floe.x, sY + Math.round(Math.sin(t / 9))); // bobbing on the waves
    // light rays just below the surface
    if (sY < H) {
      ctx.fillStyle = hexA("#ffffff", 0.05);
      for (let i = 0; i < W; i += 26) {
        const x0 = i + Math.sin(t / 20 + i) * 3;
        for (let y = 0; y < 40; y++) if (sY + y >= 0) ctx.fillRect(Math.round(x0 + y * 0.4), sY + y, 4, 1);
      }
    }
    // creatures
    for (const c of creatures) {
      const sy = c.y - top;
      if (sy > -10 && sy < H + 2) sprite(c, sy);
    }
    // bubbles
    for (const b of bubbles) {
      const sy = b.y - top;
      if (sy < -2 || sy > H + 2) continue;
      if (b.r === 1) px(b.x, sy, pal.bubble);
      else { px(b.x, sy - 1, pal.bubble); px(b.x - 1, sy, pal.bubble); px(b.x + 1, sy, pal.bubble); px(b.x, sy + 1, pal.bubble); px(b.x, sy, pal.bubbleHi); }
    }
    if (fireworks) drawFireworks(top);
    // the seabed: sand, rocks and swaying seaweed
    const fY = floorY - top;
    if (fY < H + 2) {
      for (let y = Math.max(0, fY); y < H; y++) {
        ctx.fillStyle = pal.sand[Math.min(2, Math.floor((y - fY) / 3))];
        ctx.fillRect(0, y, W, 1);
      }
      for (let x = 2; x < W; x += 6 + (x * 5) % 5) {
        const h = 6 + (x * 7) % 12;
        for (let y = 0; y < h; y++) {
          const wx = x + Math.round(Math.sin(t / 6 + x + y / 3) * (y / h) * 2);
          px(wx, fY - y, holiday && y % 4 === 3 ? LIGHTS[(x + y / 4 + Math.floor(t / 18)) % 4] : pal.weed[y % 2]);
          if (holiday && y === h - 1 && h >= 16) star(wx, fY - y - 2);
        }
      }
      for (let x = 9; x < W; x += 31) { ctx.fillStyle = pal.rock; ctx.fillRect(x, fY - 2, 5, 2); ctx.fillRect(x + 1, fY - 3, 3, 1); }
      if (holiday) {
        for (let x = 30, n = 0; x < W - 6; x += 37, n++) present(x, fY, 5, 4, ["#d42a2a", "#2f9e5b", "#3b82f6"][n % 3], n % 2 ? "#ffffff" : "#ffd84d");
        drawGift(fY);
      }
      for (const c of creatures) if (c.sp.floor) sprite(c, c.y - top); // crabs on top of the sand
    }
  }

  function disc(cx, cy, r, c) {
    ctx.fillStyle = c;
    for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
  }
  function cloud(x, y, w) {
    x = Math.round(x);
    ctx.fillStyle = pal.cloudShade; ctx.fillRect(x, y + 2, w, 2);
    ctx.fillStyle = pal.cloud; ctx.fillRect(x + 1, y + 1, w - 2, 2); ctx.fillRect(x + 3, y, Math.round(w / 2), 1); ctx.fillRect(x + Math.round(w / 2), y - 1, Math.round(w / 4), 1);
  }

  // Holiday decorations (in screen pixels of the canvas).
  function santaHat(cx, y) { // on the sun or moon, tilted to the right
    ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - 4, y, 9, 1);
    ctx.fillStyle = "#d42a2a"; ctx.fillRect(cx - 3, y - 1, 7, 1); ctx.fillRect(cx - 2, y - 2, 5, 1); ctx.fillRect(cx - 1, y - 3, 4, 1); ctx.fillRect(cx + 1, y - 4, 3, 1); ctx.fillRect(cx + 3, y - 5, 2, 1);
    px(cx + 5, y - 5, "#ffffff"); px(cx + 5, y - 4, "#ffffff");
  }
  function star(x, y) {
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) px(x + dx, y + dy, dx || dy ? "#ffd84d" : "#fff6c9");
  }
  function present(x, floor, w, h, box, ribbon) {
    const top = floor - h, mid = Math.floor(w / 2);
    ctx.fillStyle = box; ctx.fillRect(x, top, w, h);
    ctx.fillStyle = ribbon; ctx.fillRect(x + mid, top, 1, h); ctx.fillRect(x, top + 1, w, 1);
    px(x + mid - 1, top - 1, ribbon); px(x + mid + 1, top - 1, ribbon);
  }
  // A drifting ice floe with a decorated tree and a snowman. y is the waterline.
  function iceFloe(x0, y) {
    const x = Math.round(x0);
    ctx.fillStyle = pal.iceShade; ctx.fillRect(x, y, 24, 2); ctx.fillRect(x + 2, y + 2, 19, 1);
    ctx.fillStyle = pal.ice; ctx.fillRect(x + 1, y - 2, 22, 2); ctx.fillRect(x + 3, y - 3, 17, 1);
    // the tree: a dithered green triangle with lights and a star
    const tx = x + 7, ty = y - 4;
    ctx.fillStyle = "#6b4a2b"; ctx.fillRect(tx, ty, 1, 1);
    for (let r = 0; r < 9; r++) {
      const half = Math.floor(r / 2);
      for (let dx = -half; dx <= half; dx++) {
        const light = (r + dx) % 3 === 0 && r > 1;
        px(tx + dx, ty - 9 + r, light ? LIGHTS[(r + dx + 8 + Math.floor(t / 18)) % 4] : (dx + r) % 2 ? "#1f7a3e" : "#2f9e5b");
      }
    }
    star(tx, ty - 10);
    // the snowman
    const sx = x + 16, sy = y - 4;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(sx - 2, sy - 2, 5, 3); ctx.fillRect(sx - 1, sy - 3, 3, 1); ctx.fillRect(sx - 1, sy - 6, 3, 3);
    px(sx - 2, sy, pal.snowShade); px(sx + 2, sy, pal.snowShade);
    px(sx - 1, sy - 5, "#10151c"); px(sx + 1, sy - 5, "#10151c"); px(sx - 2, sy - 4, "#ff8a3d"); // facing left: the carrot
    px(sx, sy - 2, "#10151c"); px(sx, sy - 1, "#10151c");
    ctx.fillStyle = "#d42a2a"; ctx.fillRect(sx - 1, sy - 3, 3, 1); px(sx + 2, sy - 2, "#d42a2a"); // the scarf
    ctx.fillStyle = "#10151c"; ctx.fillRect(sx - 2, sy - 7, 5, 1); ctx.fillRect(sx - 1, sy - 9, 3, 2); // the top hat
  }

  // The easter egg (18×9 on the sand, like LGT's). Closed it hops now and then; opening swings the lid open on a hinge
  // at its right edge (the present sits at the left edge of the page), then the parrot rises out of the box and dances.
  // The lid ends up beside the box, clear of the parrot. Bubbles trail up while it's open.
  const GIFT = { w: 18, h: 9 }, OPEN_STEPS = 12, LID_STEPS = 5;
  // The lid in its own pixels: u along it from the hinge, v up from its bottom edge (3 rows of lid, 2 of bow).
  function lidColor(u, v, closed) {
    const n = GIFT.w + 2;
    if (u < 0 || u >= n || v < 0) return null;
    if (v < 3) return u === 9 || u === 10 ? "#ffd84d" : "#d42a2a";
    if (v < 4) return u === 6 || u === 13 ? "#ffd84d" : null;
    if (v < 5) return u === 5 || u === 14 ? "#ffd84d" : null;
    if (v < 6) return closed && u === 4 && t % (FPS * 4) < 3 ? "#ffffff" : null; // a glint on the bow
    return null;
  }
  // hx, hy: the hinge (the lid's bottom right corner); ang: how far it's open.
  function drawLid(hx, hy, ang) {
    const c = Math.cos(ang), s = Math.sin(ang), n = GIFT.w + 8;
    for (let Y = hy - n; Y < hy + 4; Y++) for (let X = hx - n; X < hx + n; X++) {
      const up = hx - (X + 0.5), vp = hy - (Y + 0.5); // turned back to the closed lid
      const col = lidColor(Math.floor(up * c + vp * s), Math.floor(-up * s + vp * c), !ang);
      if (col) px(X, Y, col);
    }
  }
  function drawGift(fY) {
    const g = gift, { w, h } = GIFT;
    const lid = Math.min(g.k, LID_STEPS) / LID_STEPS, rise = Math.max(0, g.k - LID_STEPS) / (OPEN_STEPS - LID_STEPS);
    const hop = !g.k && t % (FPS * 9) < 4 ? (t % 2 ? 1 : 0) : 0; // something's inside
    const bx = g.x, top = fY - h - hop;
    if (rise > 0 && parrot.complete && parrot.naturalWidth) {
      const vis = Math.round(rise * PARROT.h), f = g.k >= OPEN_STEPS ? beat % PARROT.frames : 0;
      ctx.drawImage(parrot, f * PARROT.w, 0, PARROT.w, vis, bx + Math.round((w - PARROT.w) / 2), top + 1 - vis, PARROT.w, vis);
    }
    ctx.fillStyle = "#b81d2a"; ctx.fillRect(bx, top, w, h);
    ctx.fillStyle = "#8e1420"; ctx.fillRect(bx, top + h - 2, w, 2);
    ctx.fillStyle = "#ffd84d"; ctx.fillRect(bx + 8, top, 2, h);
    ctx.fillStyle = "#ffe9a0"; ctx.fillRect(bx, top + 4, w, 1);
    drawLid(bx + w + 1, top, lid * lid * (3 - 2 * lid) * Math.PI * 0.6); // eased, to 108°
  }
  function stepGift() {
    const g = gift;
    if (g.until && t > g.until) { g.want = false; g.until = 0; }
    if (g.want && g.k < OPEN_STEPS) g.k++;
    else if (!g.want && g.k > 0) g.k--;
    if (g.k >= OPEN_STEPS && t % 6 === 0) bubbles.push({ ...newBubble(false), x: g.x + rnd(2, GIFT.w - 2), y: floorY - GIFT.h - 2, once: true });
  }
  // New Year's underwater fireworks (world pixels). A shell rises from below the view on a trail of bubbles and bursts
  // in the water: a ring, a double ring, a jellyfish (a dome with trailing tendrils) or a starfish. The water slows
  // the sparks quickly; they sink a little and fade from white through their colour to nothing.
  const FW_COLORS = ["#ff5a7a", "#ffd84d", "#4dd2ff", "#7dff6a", "#c78bff", "#ff9a3d"];
  // The burst aims for water that isn't behind a card or the header (on a phone the cards cover most of it): the
  // freest of a few random spots in the view.
  function launch(top) {
    const lo = Math.max(top + 4, waterY + 6), hi = Math.min(top + H - 8, floorY - 14);
    if (hi <= lo) return;
    const rects = [...document.querySelectorAll(".card, .top")].map(e => e.getBoundingClientRect())
      .map(r => ({ l: r.left / PX, r: r.right / PX, t: r.top / PX + top, b: r.bottom / PX + top }));
    const free = (x, y) => Math.min(30, ...rects.map(r => Math.max(r.l - x, x - r.r, r.t - y, y - r.b)));
    let best = null;
    for (let i = 0; i < 16; i++) {
      const c = { x: rnd(W * 0.08, W * 0.92), y: rnd(lo, hi) };
      c.f = free(c.x, c.y);
      if (!best || c.f > best.f) best = c;
    }
    shells.push({ x: best.x, y: top + H + 2, v: rnd(2.6, 3.6), at: best.y,
      type: pick(["ring", "ring", "double", "jelly", "star"]), col: pick(FW_COLORS), col2: pick(FW_COLORS) });
  }
  function spark(x, y, vx, vy, col, life, extra) {
    sparks.push({ x, y, ox: x, oy: y, vx, vy, col, life, max: life, drag: 0.89, sink: 0.03, ...extra });
  }
  function burst(s) {
    const { x, y, col, col2 } = s;
    if (s.type === "ring" || s.type === "double") {
      const n = Math.round(rnd(28, 36)), sp = rnd(2.6, 3.4);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283; spark(x, y, Math.cos(a) * sp, Math.sin(a) * sp, col, Math.round(rnd(34, 42))); }
      if (s.type === "double") for (let i = 0; i < 18; i++) { const a = (i + 0.5) / 18 * 6.283; spark(x, y, Math.cos(a) * sp * 0.5, Math.sin(a) * sp * 0.5, col2, 38); }
    } else if (s.type === "jelly") {
      for (let i = 0; i <= 20; i++) { const a = Math.PI + i / 20 * Math.PI; spark(x, y, Math.cos(a) * 3.2, Math.sin(a) * 2.4, col, 40); } // the bell
      for (let k = 0; k < 6; k++) { // tendrils: they keep drifting down and sway
        const tx = x - 15 + k * 6;
        for (let j = 0; j < 5; j++) spark(tx, y + 1, 0, 0.45 + j * 0.16, col2, 46 + j * 3, { drag: 0.97, sink: 0, sway: rnd(0, 6.28) });
      }
    } else { // starfish: five arms of sparks
      const rot = rnd(0, 1.2);
      for (let k = 0; k < 5; k++) for (let j = 1; j <= 5; j++) {
        const a = rot + k / 5 * 6.283;
        spark(x, y, Math.cos(a) * j * 0.7, Math.sin(a) * j * 0.7, j > 3 ? col2 : col, 38);
      }
    }
    for (let i = 0; i < 6; i++) spark(x + rnd(-6, 6), y + rnd(-4, 4), 0, -rnd(0.3, 0.6), pal.bubble, Math.round(rnd(14, 22)), { drag: 1, sink: 0, bubble: true });
  }
  function stepFireworks() {
    const top = Math.floor(scrollY / PX), now = new Date();
    const finale = now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0 && now.getMinutes() < 5;
    if (t >= nextShell) { launch(top); nextShell = t + Math.round((finale ? rnd(0.3, 0.9) : rnd(1.5, 4)) * FPS); }
    for (const s of shells) {
      s.y -= s.v;
      if (t % 2) spark(s.x + rnd(-0.5, 0.5), s.y + 2, 0, -0.2, pal.bubble, 8, { drag: 1, sink: 0, bubble: true }); // the trail
      if (s.y <= s.at) { burst(s); s.done = true; }
    }
    shells = shells.filter(s => !s.done);
    for (const p of sparks) {
      p.ox = p.x; p.oy = p.y;
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.sink;
      p.x += p.vx + (p.sway != null ? Math.sin(t / 3 + p.sway + p.y / 4) * 0.25 : 0); p.y += p.vy;
      p.life--;
    }
    sparks = sparks.filter(p => p.life > 0);
  }
  function drawFireworks(top) {
    for (const s of shells) {
      const sy = s.y - top;
      px(s.x, sy, "#ffffff"); px(s.x, sy + 1, s.col);
    }
    for (const p of sparks) {
      const sy = p.y - top, f = p.life / p.max;
      if (sy < -2 || sy > H + 2) continue;
      if (p.bubble) { px(p.x, sy, p.col); continue; }
      const c = f > 0.75 ? mix(p.col, "#ffffff", (f - 0.75) * 3) : p.col, x = Math.round(p.x), y = Math.round(sy);
      if (f > 0.4) { ctx.fillStyle = hexA(p.col, 0.22 * f); ctx.fillRect(x - 2, y - 2, 5, 5); } // a soft glow
      const ox = Math.round(p.ox), oy = Math.round(p.oy - top); // a short streak back to where it was
      if (ox !== x || oy !== y) px((x + ox) / 2, (y + oy) / 2, hexA(p.col, 0.6 * f));
      ctx.fillStyle = f > 0.3 ? c : hexA(p.col, f / 0.3);
      ctx.fillRect(x, y, f > 0.5 ? 2 : 1, f > 0.5 ? 2 : 1);
    }
  }

  // Whether the pointer is on the present, not on a card or the header in front of it.
  function overGift(e) {
    if (!gift || (e.target && e.target.closest && e.target.closest(".card, .top, a, button, input, label, form"))) return false;
    const sx = e.clientX * W / innerWidth, wy = e.clientY * H / innerHeight + Math.floor(scrollY / PX);
    return sx >= gift.x - 3 && sx <= gift.x + GIFT.w + 3 && wy >= gift.y - GIFT.h - 6 && wy <= gift.y + 1;
  }

  // One animation step: everything moves. draw() only paints, so scrolling doesn't speed anything up.
  function step() {
    t++;
    for (const c of clouds) { c.x += c.v; if (c.x > W + 2) c.x = -c.w - 2; }
    for (const c of creatures) {
      c.x += c.speed * c.dir;
      if (c.sp.drift) c.y = c.y0 + Math.sin(t / 10 + c.phase) * 4;
      else if (!c.sp.floor) c.y += Math.sin(t / 8 + c.phase) * 0.08;
      if (c.x > W + 30) c.x = -30;
      if (c.x < -30) c.x = W + 30;
    }
    for (const b of bubbles) {
      b.y -= b.v;
      b.x += Math.sin(t / 4 + b.p) * 0.15;
      if (b.y < b.top) Object.assign(b, newBubble(false, b.low));
    }
    if (holiday) {
      bubbles = bubbles.filter(b => !b.once || b.y > floorY - 60); // the present's bubbles pop on the way up
      for (const f of flakes) {
        f.y += f.v;
        f.x += Math.sin(t / 7 + f.p) * 0.12;
        if (f.y > waterY) Object.assign(f, newFlake(false)); // melts in the sea
      }
      floe.x += floe.v;
      if (floe.x > W + 4) floe.x = -28;
      stepGift();
    }
    if (fireworks) stepFireworks();
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    // While the present is open the scene is drawn twice as often, so the parrot dances at 24 frames a second
    // (like LGT); everything else still moves once per FPS step.
    const fast = gift && gift.k > 0;
    const iv = 1000 / (fast ? FPS * 2 : FPS);
    if (now - last < iv) return;
    last = now - last > iv * 3 ? now : last + iv; // keeps the average rate on 60 Hz screens; resyncs after a pause
    if (!fast || ++beat % 2 === 0) step(); else return draw();
    if (!fast) beat++;
    draw();
  }
  function run() {
    cancelAnimationFrame(raf);
    if (document.hidden) draw(); else raf = requestAnimationFrame(loop);
  }

  measure();
  draw();
  run();
  addEventListener("resize", () => { measure(); draw(); });
  addEventListener("scroll", () => draw(), { passive: true });
  const ro = new ResizeObserver(() => { const h = Math.ceil(document.documentElement.scrollHeight / PX); if (Math.abs(h - worldH) > 2) { measure(); draw(); } });
  ro.observe(document.body);
  // The header grows after unlocking (tabs, reset time): move the waterline with it.
  const topEl = document.querySelector(".top");
  let topH = topEl ? topEl.offsetHeight : 0;
  if (topEl) new ResizeObserver(() => { if (topEl.offsetHeight !== topH) { topH = topEl.offsetHeight; measure(); draw(); } }).observe(topEl);
  document.addEventListener("visibilitychange", run);
  if (holiday) { // the easter egg: open while the mouse is on it; on touch screens a tap opens it for a few seconds
    addEventListener("pointermove", e => { if (e.pointerType === "mouse") gift.want = overGift(e); }, { passive: true });
    document.addEventListener("pointerleave", () => { if (!gift.until) gift.want = false; });
    addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" && overGift(e)) { gift.want = true; gift.until = t + 6 * FPS; } }, { passive: true });
  }
  darkMq.addEventListener("change", e => { pal = PALETTES[e.matches ? "dark" : "light"]; draw(); });
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
function mix(a, b, f) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * f).toString(16).padStart(2, "0")).join("")}`;
}
