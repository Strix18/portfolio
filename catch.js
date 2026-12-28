// Butterfingers: a small neural network that learns to catch, trained here in the browser.
// 4 inputs (where the ball is at two early moments), 8 hidden cells, 1 output (where it will land).
const PLACES = { earth: 2.6, moon: 2.6 / 6 };
const FROM = { x: .07, y: .16 }, GLIMPSE = [.05, .15], REACH = .05;

function toss(g, target, random = Math.random) {
  const land = target ?? .34 + random() * .6, up = Math.sqrt(2 * g * (.3 + random() * .42));
  const time = (up + Math.sqrt(up * up + 2 * g * FROM.y)) / g;
  return { g, up, time, land, across: (land - FROM.x) / time };
}
const where = (b, t) => ({ x: FROM.x + b.across * t, y: FROM.y + b.up * t - b.g * t * t / 2 });
const sees = (b) => GLIMPSE.flatMap((t, i) => { const p = where(b, t); return [(p.x - FROM.x) * [24, 8][i] - .55, (p.y - FROM.y) * [9, 3.4][i] - .7]; });

class Net {
  constructor(random = Math.random, inputs = 4, hidden = 8) {
    this.n = inputs; this.h = hidden; this.t = 0;
    this.w = Float64Array.from({ length: hidden * (inputs + 2) + 1 }, () => (random() * 2 - 1) * .7);
    this.m = new Float64Array(this.w.length); this.v = new Float64Array(this.w.length);
  }
  run(x) {
    const { n, h, w } = this, a = []; let out = w[h * (n + 2)];
    for (let j = 0; j < h; j++) { let s = w[h * n + j]; for (let i = 0; i < n; i++) s += w[j * n + i] * x[i]; a[j] = Math.tanh(s); out += w[h * (n + 1) + j] * a[j]; }
    return { a, out };
  }
  guess(x) { return .64 + .2 * this.run(x).out; }
  // One pass over the examples: measure each miss, push the blame back through the layers, nudge every weight (Adam).
  learn(examples, rate) {
    const { n, h, w } = this, g = new Float64Array(w.length);
    for (const { x, land } of examples) {
      const { a, out } = this.run(x), miss = (out - (land - .64) / .2) * 2 / examples.length;
      g[h * (n + 2)] += miss;
      for (let j = 0; j < h; j++) {
        g[h * (n + 1) + j] += miss * a[j];
        const back = miss * w[h * (n + 1) + j] * (1 - a[j] * a[j]);
        g[h * n + j] += back;
        for (let i = 0; i < n; i++) g[j * n + i] += back * x[i];
      }
    }
    this.t++;
    for (let k = 0; k < w.length; k++) {
      this.m[k] = .9 * this.m[k] + .1 * g[k]; this.v[k] = .999 * this.v[k] + .001 * g[k] * g[k];
      w[k] -= rate * (this.m[k] / (1 - .9 ** this.t)) / (Math.sqrt(this.v[k] / (1 - .999 ** this.t)) + 1e-8);
    }
  }
}

class Catcher {
  constructor(random) { this.random = random; this.net = new Net(random); this.seen = []; this.log = []; }
  after(ball, guess) {
    this.seen.push({ x: sees(ball), land: ball.land }); if (this.seen.length > 36) this.seen.shift();
    for (let i = 0; i < 14; i++) this.net.learn(this.seen, .012);
    const caught = Math.abs(guess - ball.land) < REACH; this.log.push(caught); return caught;
  }
  practise(g, times) { for (let i = 0; i < times; i++) { const b = toss(g, undefined, this.random); this.after(b, this.net.guess(sees(b))); } }
}

// ---------- page
if (typeof document !== "undefined" && document.querySelector(".catch")) (() => {
  const root = document.querySelector(".catch"), $ = (s) => root.querySelector(s);
  const scene = $(".c-scene"), brain = $(".c-brain"), score = $(".c-score b"), key = (n) => $(`[data-do=${n}]`);
  const c = scene.getContext("2d"), k = brain.getContext("2d"), TAU = Math.PI * 2;
  let W, H, BW, BH, who = new Catcher(), place = "earth", paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ball = null, t = 0, guess = 0, looked = false, after = null, wait = .5, aim, rush = 0, arcs = [], once = false;
  let at = .62, goal = .62, speed = 0, squash = 0, stride = 0, seen = false, last = 0, live = [];

  const fit = (el, ctx) => {
    const d = Math.min(devicePixelRatio || 1, 2), w = el.clientWidth, h = el.clientHeight;
    el.width = w * d; el.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); return [w, h];
  };
  const size = () => { [W, H] = fit(scene, c); [BW, BH] = fit(brain, k); draw(); think(); };
  const unit = () => W * REACH, box = () => Math.max(30, unit() * 1.25), legs = () => box() * .42, soil = () => Math.max(46, H * .12);
  const rim = () => H - soil() - box() - legs();
  const px = (p) => [p.x * W, rim() - p.y * (rim() - 14) / .9];
  const css = (n) => getComputedStyle(root).getPropertyValue(n).trim();

  function tally() {
    const ten = who.log.slice(-10); score.textContent = ten.filter(Boolean).length;
  }
  function start() {
    ball = toss(PLACES[place], aim); aim = undefined; t = 0; looked = false; after = null;
  }
  function land() {
    const caught = who.after(ball, guess); tally(); think();
    if (caught) squash = 1;
    after = { caught, time: 0, x: ball.land, y: 0, vx: ball.across, vy: ball.up - ball.g * ball.time, turn: 0 };
  }
  function step(dt) {
    if (rush) {
      const b = toss(PLACES[place]), g = who.net.guess(sees(b)), ok = who.after(b, g);
      arcs.push({ b, ok, life: 1 }); goal = at = g; rush--; tally(); think(sees(b)); if (!rush) wait = .7;
    } else if (ball && !after) {
      t += dt;
      if (!looked && t >= GLIMPSE[1]) { looked = true; const x = sees(ball); guess = who.net.guess(x); goal = Math.min(1.05, Math.max(.16, guess)); think(x); }
      if (t >= ball.time) { at = goal; land(); }
    } else if (after) {
      after.time += dt;
      if (!after.caught) {
        const deep = -(box() + legs() - 8) * .9 / (rim() - 14);
        after.vy -= ball.g * dt; after.x += after.vx * dt; after.y += after.vy * dt;
        if (after.y < deep && after.vy < 0) { after.y = deep; after.vy *= -.52; after.vx *= .8; }
      }
      if (after.time > (after.caught ? .45 : .95)) { ball = after = null; wait = .15; once = false; }
    } else if (!paused || once) { wait -= dt; if (wait <= 0) start(); }
    const left = ball && looked && !after ? Math.max(.05, ball.time - t) : .3, before = at;
    at += (goal - at) * Math.min(1, dt / left * 2.6); speed = (at - before) / dt; stride += Math.abs(at - before) * W / box() * 5;
    squash *= Math.exp(-dt * 7); arcs.forEach((a) => (a.life -= dt * 1.1)); arcs = arcs.filter((a) => a.life > 0);
  }

  function draw() {
    if (!W) return;
    const on = css("--on"), floor = css("--floor"), dust = css("--on-floor"), moon = place === "moon", r = Math.max(9, unit() * .3);
    c.clearRect(0, 0, W, H);
    // sky
    if (moon) {
      c.fillStyle = "#fff"; for (let i = 0; i < 46; i++) { const s = (i * 7919 % 100) / 100; c.fillRect((i * .7548777 % 1) * W, (i * .5698403 % 1) * H * .72, 1.5 + s * 1.5, 1.5 + s * 1.5); }
      c.fillStyle = "#4d8dff"; c.beginPath(); c.arc(W * .86, H * .2, H * .1, 0, TAU); c.fill();
      c.fillStyle = "#45d483"; c.beginPath(); c.ellipse(W * .86 - H * .03, H * .18, H * .045, H * .03, .5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(W * .86 + H * .045, H * .24, H * .03, H * .02, -.4, 0, TAU); c.fill();
    }
    // ground
    c.fillStyle = floor; c.fillRect(0, H - soil(), W, soil() + 2);
    if (moon) { c.fillStyle = "rgba(0,0,0,.13)"; for (const [x, w] of [[.2, .05], [.47, .03], [.78, .065]]) { c.beginPath(); c.ellipse(W * x, H - soil() * .82, W * w, soil() * .09, 0, 0, TAU); c.fill(); } }
    // every throw so far
    const gap = Math.max(11, Math.min(20, W / 60)), pad = parseFloat(getComputedStyle($(".c-floor")).paddingLeft), room = Math.floor((W - pad * 2) / gap);
    c.lineWidth = 2; c.strokeStyle = c.fillStyle = dust;
    who.log.slice(-room).forEach((ok, i) => { c.beginPath(); c.arc(pad + gap * (i + .4), H - soil() * .34, gap * .29, 0, TAU); ok ? c.fill() : (c.globalAlpha = .55, c.stroke(), c.globalAlpha = 1); });
    // practice arcs
    for (const { b, ok, life } of arcs) {
      c.globalAlpha = life * .75; c.strokeStyle = ok ? "#fff" : "#e7652c"; c.lineWidth = 2.5; c.beginPath();
      for (let i = 0; i <= 26; i++) c.lineTo(...px(where(b, b.time * i / 26))); c.stroke();
    }
    c.globalAlpha = 1;
    // thrower
    const [fx, fy] = px(FROM), kick = ball && t < .25 && !after ? Math.sin(t / .25 * Math.PI) : 0, base = H - soil();
    c.strokeStyle = on; c.lineCap = "round"; c.lineWidth = r * .5;
    c.beginPath(); c.moveTo(fx - r * .6, base); c.quadraticCurveTo(fx - r * 1.4 - kick * 6, (fy + base) / 2, fx - kick * r, fy + r * 1.3); c.stroke();
    c.beginPath(); c.arc(fx - kick * r, fy + r * .1, r * 1.35, .25, Math.PI - .25); c.stroke();
    // the ball and where it has been
    const now = after ? null : ball && where(ball, t);
    if (ball) {
      const until = after ? ball.time : t;
      c.strokeStyle = on; c.lineWidth = 1.6; c.globalAlpha = after ? Math.max(0, .5 - after.time * .6) : .5;
      for (let s = 0; s < until; s += ball.time / 13) { c.beginPath(); c.arc(...px(where(ball, s)), r * .94, 0, TAU); c.stroke(); }
      c.globalAlpha = 1;
    }
    const dot = (p) => { c.fillStyle = "#e7652c"; c.beginPath(); c.arc(...px(p), r, 0, TAU); c.fill(); };
    if (after?.caught) dot({ x: at + (after.x - at) * Math.max(0, 1 - after.time * 6), y: -.02 - Math.min(.16, after.time * .7) });
    bucket(on);
    if (after && !after.caught) { c.globalAlpha = Math.min(1, (.95 - after.time) * 5); dot(after); c.globalAlpha = 1; }
    else if (!after) dot(now || FROM);

    function bucket(ink) {
      const w = unit() * 2 + r * .7, h = box(), x = at * W, y = rim(), lean = Math.max(-.22, Math.min(.22, speed * .16)), sad = after && !after.caught, joy = after?.caught;
      const run = Math.abs(speed) > .02 ? 1 : 0, foot = base - 3;
      c.strokeStyle = ink; c.lineWidth = Math.max(4, h * .09); c.lineJoin = "round";
      for (const side of [-1, 1]) {
        const swing = run * Math.sin(stride + (side > 0 ? Math.PI : 0)), lift = run * Math.max(0, Math.cos(stride + (side > 0 ? Math.PI : 0)));
        const hx = x + side * w * .17, tx = hx + swing * w * .2, ty = foot - lift * h * .2;
        c.beginPath(); c.moveTo(hx, y + h * .9); c.lineTo(tx, ty); c.lineTo(tx + w * .1 * (Math.sign(speed) || 1), ty); c.stroke();
      }
      c.save(); c.translate(x, y + h); c.rotate(lean); c.scale(1 + squash * .16, 1 - squash * .22);
      c.fillStyle = "#fff"; c.beginPath(); c.moveTo(-w / 2, -h); c.lineTo(w / 2, -h); c.lineTo(w * .37, -h * .1); c.quadraticCurveTo(w * .36, 0, w * .28, 0); c.lineTo(-w * .28, 0); c.quadraticCurveTo(-w * .36, 0, -w * .37, -h * .1); c.closePath(); c.fill();
      c.fillStyle = "#ffd21f"; c.beginPath(); c.roundRect(-w / 2 - 4, -h - h * .06, w + 8, h * .15, h * .08); c.fill();
      const p = after ? after : now || FROM, look = Math.atan2(px(p)[1] - (y + h * .4), px(p)[0] - x), e = Math.min(h * .15, w * .12);
      for (const side of [-1, 1]) {
        const ex = side * w * .16, ey = -h * .56; c.fillStyle = c.strokeStyle = "#000"; c.lineWidth = Math.max(2.5, e * .34);
        if (joy) { c.beginPath(); c.arc(ex, ey + e * .4, e * .8, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
        else { c.beginPath(); c.arc(ex + Math.cos(look) * e * .5, ey + Math.sin(look) * e * .5, e * .72, 0, TAU); c.fill(); }
      }
      c.beginPath(); const my = -h * .26;
      if (joy) c.arc(0, my - e * .5, e * 1.1, .15 * Math.PI, .85 * Math.PI); else if (sad) c.arc(0, my + e * .9, e * .9, 1.2 * Math.PI, 1.8 * Math.PI); else c.arc(0, my, e * .42, 0, TAU);
      c.stroke(); c.restore();
    }
  }

  // Its head: thicker lines are bigger numbers, white ones push right and dark ones push left.
  function think(x) {
    if (!BW) return;
    if (x) live = [...x]; const { net } = who, { a, out } = net.run(live.length ? live : [0, 0, 0, 0]), on = css("--on");
    const R = Math.max(5, BH * .042), col = (i) => R * 2.6 + (BW - R * 5.2) * i / 2, row = (i, n) => BH / 2 + (i - (n - 1) / 2) * (BH - R * 3.4) / 7 * (n === 4 ? 1.75 : 1);
    const wire = (x1, y1, x2, y2, w) => { k.strokeStyle = w > 0 ? "#fff" : place === "moon" ? "#e7652c" : "#0b5a35"; k.lineWidth = Math.min(8, .4 + Math.abs(w) * 2); k.beginPath(); k.moveTo(x1, y1); k.bezierCurveTo((x1 + x2) / 2, y1, (x1 + x2) / 2, y2, x2, y2); k.stroke(); };
    k.clearRect(0, 0, BW, BH);
    for (let j = 0; j < 8; j++) { for (let i = 0; i < 4; i++) wire(col(0), row(i, 4), col(1), row(j, 8), net.w[j * 4 + i]); wire(col(1), row(j, 8), col(2), BH / 2, net.w[40 + j]); }
    const cell = (x, y, v, r) => { k.fillStyle = on; k.beginPath(); k.arc(x, y, r * (.65 + .6 * Math.min(1, Math.abs(v))), 0, TAU); k.fill(); };
    for (let i = 0; i < 4; i++) cell(col(0), row(i, 4), live[i] || 0, R); for (let j = 0; j < 8; j++) cell(col(1), row(j, 8), a[j], R); cell(col(2), BH / 2, out, R * 1.9);
  }

  function loop(now) {
    if (!seen) return;
    const dt = Math.min(.034, (now - last) / 1000 || .016); last = now;
    step(dt); draw(); requestAnimationFrame(loop);
  }
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { last = performance.now(); requestAnimationFrame(loop); } }, { threshold: .15 }).observe(scene);

  const label = () => { key("pause").textContent = paused ? "Play" : "Pause"; key("moon").textContent = place === "moon" ? "Bring it home" : "Take it to the moon"; };
  const clear = () => { ball = after = null; wait = .35; };
  key("fifty").onclick = () => { clear(); rush = 50; };
  key("moon").onclick = () => { place = place === "moon" ? "earth" : "moon"; root.classList.toggle("moon", place === "moon"); rush = 0; clear(); wait = .8; if (paused) once = true; label(); think(); };
  key("over").onclick = () => { who = new Catcher(); live = []; arcs = []; rush = 0; goal = .62; clear(); if (paused) once = true; tally(); think(); };
  key("pause").onclick = () => { paused = !paused; label(); };
  scene.onclick = (e) => { aim = Math.min(.94, Math.max(.34, e.offsetX / W)); clear(); wait = 0; rush = 0; once = true; };
  new ResizeObserver(size).observe(scene); label(); size();
  root.addEventListener("transitionend", () => { draw(); think(); });
})();
