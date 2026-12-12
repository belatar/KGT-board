// The board's animated background: a pixel-art sky, the water's surface, and an ocean that gets darker the
// deeper you scroll, with rising bubbles, swimming sea life and a seabed at the bottom of the page.
// Drawn on a small canvas (one pixel = PX screen pixels, scaled up without smoothing). The canvas covers the
// window; scrolling moves the view through a "world" as tall as the page. Light and dark mode differ only in
// palette (day and night). All sprites are KGT's own. Paused while the tab is hidden. It also moves when the
// system asks for reduced motion (the owner's choice: slow pixel drift, nothing flashes).

const PX = 4;
const FPS = 12;

const PALETTES = {
  light: {
    sky: ["#6fbfe9", "#86cbee", "#9fd7f2", "#b9e3f6", "#d3eefa"],
    sun: "#ffe27a", sunCore: "#fff6c9", cloud: "#ffffff", cloudShade: "#dcefff", star: null,
    water: ["#3aaee0", "#2b9bd1", "#1f88c0", "#1675ad", "#10629a", "#0c5086", "#093f70", "#07305b", "#052346", "#041833", "#030f22"],
    foam: "#e6f9ff", bubble: "#c9f1ff", bubbleHi: "#ffffff", sand: ["#d9c58e", "#c4ae74", "#a8935c"], weed: ["#2f9e5b", "#237a46"],
    rock: "#55606e", glow: "#fff2a8"
  },
  dark: {
    sky: ["#070b24", "#0b1131", "#10183f", "#16204e", "#1d295c"],
    sun: "#e9e6c8", sunCore: "#fbfaee", cloud: "#2b355f", cloudShade: "#222b50", star: "#ffffff",
    water: ["#1a5d86", "#154f76", "#114366", "#0d3858", "#0a2e4a", "#08253d", "#061d31", "#051726", "#04111d", "#030c15", "#02070e"],
    foam: "#9fd2e8", bubble: "#7fc0dc", bubbleHi: "#d7f1ff", sand: ["#6d6247", "#5a503a", "#463e2d"], weed: ["#1c6a3e", "#14502f"],
    rock: "#2c333d", glow: "#ffe98a"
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
  let t = 0, last = 0, raf = 0;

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
            phase: rnd(0, 6.28), y0 });
        }
      }
    }
    bubbles = [...Array.from({ length: Math.round(W * ocean / 1300) }, () => newBubble(true)),
      ...Array.from({ length: Math.round(W / 8) + 3 }, () => newBubble(false, true))];
    clouds = Array.from({ length: Math.max(2, Math.round(W / 40)) }, () => ({ x: rnd(0, W), y: Math.round(rnd(Math.max(2, waterY - 18), waterY - 7)), w: Math.round(rnd(10, 20)), v: rnd(0.3, 0.8) / FPS }));
    stars = Array.from({ length: Math.round(W * waterY / 60) }, () => ({ x: Math.floor(rnd(0, W)), y: Math.floor(rnd(0, waterY - 4)), p: rnd(0, 6.28) }));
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
        const col = colorFor(c.sp, ch, c.colors);
        if (!col) continue;
        px(c.x + (flip ? w - 1 - i : i), sy + r, col);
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
      for (const c of clouds) {
        cloud(c.x, c.y - top, c.w);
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
    // the seabed: sand, rocks and swaying seaweed
    const fY = floorY - top;
    if (fY < H + 2) {
      for (let y = Math.max(0, fY); y < H; y++) {
        ctx.fillStyle = pal.sand[Math.min(2, Math.floor((y - fY) / 3))];
        ctx.fillRect(0, y, W, 1);
      }
      for (let x = 2; x < W; x += 6 + (x * 5) % 5) {
        const h = 6 + (x * 7) % 12;
        for (let y = 0; y < h; y++) px(x + Math.round(Math.sin(t / 6 + x + y / 3) * (y / h) * 2), fY - y, pal.weed[y % 2]);
      }
      for (let x = 9; x < W; x += 31) { ctx.fillStyle = pal.rock; ctx.fillRect(x, fY - 2, 5, 2); ctx.fillRect(x + 1, fY - 3, 3, 1); }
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
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 1000 / FPS) return;
    last = now;
    step();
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
