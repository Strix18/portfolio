// The animator's desk: a bouncing ball, sheets that flip on their pegs, and a timeline.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const fit = (cv, box) => {
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = box.clientWidth * d; cv.height = box.clientHeight * d;
    const c = cv.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); return c;
  };

  // ---------- hero: the ball trips on a crooked letter ----------
  const hero = $(".hero"), h1 = $(".hero h1");
  if (hero && h1) {
    const cv = $("canvas", hero), ball = $(".ball", hero), stop = $(".stop", h1);
    const FRAME = 1000 / 12; // animators shoot "on twos": one drawing every 1/12 second
    // word, where along it the ball lands, height of the letter there (in em), hop height (in em)
    const small = matchMedia("(max-width:560px)");
    const wide = [["find", .86, .755, 0], ["what", .3, .755, .3], ["trips", .56, .81, .3], ["then", .34, .755, .16], ["up", .72, .57, .3], ["people", .73, .755, .34], ["ship", .38, .755, .12], ["the", .5, .755, .26], ["fix", .16, .755, .28], ["stop", 0, 0, .3]];
    const narrow = [["find", .86, .755, 0], ["what", .5, .755, .3], ["people", .5, .755, .2], ["trips", .56, .81, .3], ["up", .3, .57, .16], ["then", .5, .755, .3], ["ship", .5, .755, .25], ["fix", .3, .755, .16], ["stop", 0, 0, .3]];
    let route = wide;
    let raf = 0, plan = null, ctx;

    const build = () => {
      route = small.matches ? narrow : wide;
      const H = hero.getBoundingClientRect(), em = parseFloat(getComputedStyle(h1).fontSize);
      const s = stop.getBoundingClientRect(), r = s.width / 2;
      const words = Object.fromEntries($$(".w", h1).map((w) => [w.dataset.w, w]));
      const base = s.bottom - words.fix.getBoundingClientRect().top; // baseline, measured from a word's top
      const dot = $(".mark i:nth-child(2)").getBoundingClientRect();
      const pts = [{ x: dot.left + dot.width / 2 - H.left, y: dot.top + dot.height / 2 - H.top }];
      route.forEach(([w, at, tall]) => {
        if (w === "stop") return pts.push({ x: s.left + r - H.left, y: s.top + r - H.top });
        const b = words[w].getBoundingClientRect();
        pts.push({ x: b.left + b.width * at - H.left, y: b.top + base - tall * em - r - H.top, el: words[w] });
      });
      const g = em * 11.5; let t = 0;
      const hops = pts.slice(1).map((b, i) => {
        const a = pts[i], up = route[i][3] * em, top = Math.min(a.y, b.y) - up;
        const t1 = Math.sqrt(2 * (a.y - top) / g), t2 = Math.sqrt(2 * (b.y - top) / g), T = Math.max(t1 + t2, .16);
        const hop = { a, b, top, g, t0: t, t1, T, el: b.el, w: route[i][0] }; t += T; return hop;
      });
      return { hops, total: t, r, em };
    };
    const where = (h, t) => ({ x: h.a.x + (h.b.x - h.a.x) * clamp(t / h.T), y: h.top + .5 * h.g * (t - h.t1) ** 2 });
    const nb = $(innerWidth <= 900 ? ".top" : ".top .name").getBoundingClientRect(), nh = hero.getBoundingClientRect();
    const name = { r: nb.right - nh.left + 14, b: nb.bottom - nh.top };
    const clear = (p) => p.x > name.r || p.y > name.b; // keep the drawing off my name and, on small screens, the menu
    // ghosts at equal time steps, so their spacing shows the speed
    const trace = (now) => {
      const { hops, r } = plan; ctx.clearRect(0, 0, hero.clientWidth, hero.clientHeight);
      ctx.strokeStyle = css("--pencil"); ctx.lineWidth = 1.6;
      for (const h of hops) {
        if (now <= h.t0) break;
        const end = Math.min(now - h.t0, h.T);
        ctx.setLineDash([5, 6]); ctx.beginPath();
        for (let t = 0; t <= end; t += .012) { const p = where(h, t); if (clear(p)) ctx.lineTo(p.x, p.y); }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (let t = FRAME / 1000; t < Math.min(now, plan.total - .02); t += FRAME / 1000) {
        const h = hops.findLast((k) => k.t0 <= t), p = where(h, t - h.t0);
        if (!clear(p)) continue; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
      }
    };
    const squash = (el, k = 1) => el.animate([{ transform: "none" }, { transform: `scale(${1 + .05 * k},${1 - .15 * k})`, offset: .2 }, { transform: `scale(${1 - .02 * k},${1 + .05 * k})`, offset: .55 }, { transform: "none" }], { duration: 430, easing: "ease-out" });
    const finish = () => { h1.classList.add("fixed"); hero.classList.remove("flying"); ball.hidden = true; trace(1e9); };
    const play = () => {
      cancelAnimationFrame(raf); h1.classList.remove("fixed");
      ctx = fit(cv, hero); plan = build();
      if (calm) return finish();
      hero.classList.add("flying"); ball.hidden = false;
      ball.style.width = ball.style.height = plan.r * 2 + "px";
      const from = performance.now() + 350; let last = -1;
      const step = (ts) => {
        const now = Math.max(0, (ts - from) / 1000);
        let i = plan.hops.findLastIndex((h) => h.t0 <= now); const h = plan.hops[i];
        if (i !== last) {
          const hit = plan.hops[i - 1];
          if (hit?.el) squash(hit.el, hit.w === "trips" ? 1.5 : 1);
          if (hit?.w === "fix") h1.classList.add("fixed");
          last = i;
        }
        if (now >= plan.total) {
          finish();
          return stop.animate([{ transform: "scale(1.5,.55)", transformOrigin: "50% 100%" }, { transform: "scale(.88,1.16)", transformOrigin: "50% 100%", offset: .45 }, { transform: "none", transformOrigin: "50% 100%" }], { duration: 380, easing: "ease-out" });
        }
        const p = where(h, now - h.t0), v = h.g * (now - h.t0 - h.t1), near = Math.min(now - h.t0, h.T - (now - h.t0));
        const sq = i && near < .035 ? 1 - near / .035 : 0, st = clamp(Math.abs(v) / (plan.em * 9)) * .16 * (1 - sq);
        const sx = 1 + .32 * sq - st, sy = 1 - .3 * sq + st;
        ball.style.transform = `translate(${p.x - plan.r}px,${p.y - plan.r + sq * .3 * plan.r}px) scale(${sx},${sy})`;
        trace(now); raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    let nudges = 0;
    const nudge = () => { if (nudges++ > 2 || calm) return; if (!hero.classList.contains("flying") && scrollY < 300) { stop.style.animation = "hop .52s linear"; setTimeout(() => { stop.style.animation = ""; }, 540); } setTimeout(nudge, 4200); };
    setTimeout(nudge, 7600);
    stop.addEventListener("click", () => { nudges = 9; play(); });
    let w = innerWidth;
    addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; cancelAnimationFrame(raf); ctx = fit(cv, hero); h1.classList.add("fixed"); plan = build(); finish(); } });
    document.fonts.load("850 40px Anybody").then(() => document.fonts.ready).then(play);
  }

  // ---------- work: sheets flip up over the pegs ----------
  const stack = $(".stack"), sheets = $$(".sheet");
  const flips = matchMedia("(min-width:1000px) and (min-height:640px)");
  const seg = () => innerHeight * 1.15;
  const flipping = () => stack && !calm && flips.matches;
  if (stack) {
    stack.style.setProperty("--n", sheets.length - 1);
    sheets.forEach((s, i) => { s.style.zIndex = sheets.length - i; s.append(Object.assign(document.createElement("div"), { className: "shade" })); });
    const mode = () => { document.documentElement.classList.toggle("flip", flipping()); if (!flipping()) sheets.forEach((s) => { s.style.transform = s.style.opacity = s.style.pointerEvents = ""; $(".shade", s).style.opacity = 0; }); };
    flips.addEventListener("change", mode); mode();
    stack.addEventListener("focusin", (e) => {
      if (!flipping()) return; const i = sheets.indexOf(e.target.closest(".sheet")); if (i < 0) return;
      const y = -stack.getBoundingClientRect().top;
      if (y < i * seg() - 40 || y > (i + .45) * seg()) scrollTo({ top: stack.offsetTop + i * seg() + 4, behavior: "instant" });
    });
  }
  const turn = () => {
    if (!flipping()) return;
    const y = -stack.getBoundingClientRect().top; let before = 1;
    sheets.forEach((s, i) => {
      const f = i === sheets.length - 1 ? 0 : clamp((y / seg() - i - .4) / .6), e = f * f * (3 - 2 * f);
      s.style.transform = `rotateX(${e * 100}deg)`;
      s.style.opacity = f > .88 ? (1 - f) / .12 : 1;
      s.style.pointerEvents = f > .5 ? "none" : "";
      $(".shade", s).style.opacity = f ? e * .34 : (1 - before) * .3;
      before = f;
    });
  };

  // ---------- timeline ----------
  const line = $(".line"); let keys = [], head;
  const spot = (a) => {
    const el = $(a.hash); if (!el) return 0;
    const i = sheets.indexOf(el);
    if (i >= 0 && flipping()) return stack.offsetTop + i * seg() + 2;
    return el.getBoundingClientRect().top + scrollY;
  };
  const measure = () => {
    if (!line) return; const max = Math.max(1, document.documentElement.scrollHeight - innerHeight), W = line.clientWidth - 48; let edge = -99;
    keys = $$("a", line).map((a) => { const y = Math.min(spot(a), max), x = 24 + y / max * W; a.style.left = x + "px"; return { a, y, x }; });
    keys.forEach((k) => { const t = $("span", k.a); if (!t) return; t.style.visibility = ""; const end = k.x + k.a.offsetWidth > line.clientWidth; k.a.classList.toggle("end", end); if (end) { const b = keys[keys.indexOf(k) - 1]; if (b && b.x + b.a.offsetWidth > k.x - k.a.offsetWidth) $("span", b.a).style.visibility = "hidden"; if (b && b.x + 16 > k.x - k.a.offsetWidth) t.style.visibility = "hidden"; return; } const next = keys[keys.indexOf(k) + 1]; if (k.x < edge || (next && k.x + k.a.offsetWidth - 4 > next.x)) t.style.visibility = "hidden"; else edge = k.x + k.a.offsetWidth - 14; });
  };
  const move = () => {
    turn(); if (!line) return;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    head.style.transform = `translateX(${24 + clamp(scrollY / max) * (line.clientWidth - 48)}px)`;
    keys.forEach((k) => k.a.classList.toggle("past", scrollY >= k.y - 4));
  };
  if (line) {
    head = $(".ph", line);
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => { if (!a.hash || a.className === "skip" || !$(a.hash)) return; e.preventDefault(); scrollTo({ top: spot(a), behavior: calm ? "instant" : "smooth" }); history.replaceState(null, "", a.hash); }));
  }
  let queued = 0; const tick = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; move(); }); };
  addEventListener("scroll", tick, { passive: true });
  new ResizeObserver(() => { measure(); tick(); }).observe(document.body);
  addEventListener("load", () => { measure(); move(); if (location.hash && $(location.hash)) scrollTo({ top: spot(location), behavior: "instant" }); });

  // ---------- SteadyTap: the list moves, the old position goes stale ----------
  const dev = $(".dev>div");
  if (dev) {
    const run = () => { dev.classList.remove("moved"); void dev.offsetWidth; setTimeout(() => dev.classList.add("moved"), calm ? 0 : 500); };
    $(".again").addEventListener("click", run);
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (!flipping()) return run(); const id = setInterval(() => { const i = sheets.indexOf(dev.closest(".sheet")); if (-stack.getBoundingClientRect().top > (i - .25) * seg()) { clearInterval(id); run(); } }, 200); } }, { threshold: .4 }).observe(dev);
  }

  // ---------- Crawlgap: 55 pages, one finding at a time ----------
  const pages = $(".pages");
  if (pages) {
    pages.innerHTML = Array.from({ length: 55 }, (_, i) => `<i style="--d:${i}"></i>`).join("");
    const cells = $$("i", pages), out = $(".count"), btns = $$(".pick button");
    const show = (b) => { btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b))); cells.forEach((c, i) => c.classList.toggle("on", i < +b.dataset.n)); out.innerHTML = `<strong>${b.dataset.n}</strong> of 55 pages. ${b.dataset.t}`; };
    btns.forEach((b) => b.addEventListener("click", () => show(b))); show(btns[0]);
  }

  // ---------- before and after slider ----------
  $$(".compare input").forEach((r) => r.addEventListener("input", () => r.parentElement.style.setProperty("--at", r.value + "%")));

  // ---------- footer: throw the ball ----------
  const toy = $(".throw");
  if (toy) {
    const box = toy.parentElement, cv = $("canvas", box); let c, x, y, vx = 0, vy = 0, held = false, live = false, seen = 0, trail = [], prev = 0, grab = [0, 0], sq = 0;
    const size = () => toy.offsetWidth, floor = () => box.clientHeight - size() - 14;
    const paint = () => { toy.style.transform = `translate(${x}px,${y + sq * size() * .14}px) scale(${1 + sq * .2},${1 - sq * .26})`; c.clearRect(0, 0, box.clientWidth, box.clientHeight); c.strokeStyle = css("--pencil"); c.lineWidth = 1.6; trail.forEach((p, i) => { c.globalAlpha = (i + 1) / trail.length * .8; c.beginPath(); c.arc(p[0] + size() / 2, p[1] + size() / 2, size() / 2 - 1, 0, 7); c.stroke(); }); c.globalAlpha = 1; };
    const loop = (ts) => {
      if (!live) return; const dt = Math.min((ts - prev) / 1000 || .016, .032); prev = ts;
      if (!held) {
        vy += 2600 * dt; x += vx * dt; y += vy * dt; const W = box.clientWidth - size();
        if (x < 0 || x > W) { x = clamp(x, 0, W); vx *= -.72; }
        if (y < 0) { y = 0; vy *= -.6; }
        if (y > floor()) { y = floor(); if (vy > 90) sq = clamp(vy / 1600); vy = vy > 90 ? -vy * .68 : 0; vx *= .9; }
        sq *= Math.exp(-dt * 16);
      }
      if (ts - seen > 83) { seen = ts; const l = trail.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - y) > 6) trail.push([x, y]); else trail.shift(); if (trail.length > 16) trail.shift(); }
      paint();
      if (!held && Math.abs(vx) < 6 && !vy && y >= floor() - 1 && !trail.length) { live = false; sq = 0; return paint(); }
      requestAnimationFrame(loop);
    };
    const go = () => { if (!live) { live = true; prev = performance.now(); requestAnimationFrame(loop); } };
    const place = () => { c = fit(cv, box); x = box.clientWidth * .8 - size() / 2; y = floor(); trail = []; paint(); }; place();
    let bw = box.clientWidth; new ResizeObserver(() => { if (box.clientWidth !== bw || Math.abs(y - floor()) > 2 && !live) { bw = box.clientWidth; place(); } }).observe(box);
    if (!calm) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); y = -size(); x = box.clientWidth * .62; vx = 210; go(); } }, { threshold: .45 }).observe(box);
    let pts = [];
    toy.addEventListener("pointerdown", (e) => { held = true; toy.setPointerCapture(e.pointerId); grab = [e.clientX - x, e.clientY - y]; pts = [[e.clientX, e.clientY, e.timeStamp]]; sq = 0; go(); });
    toy.addEventListener("pointermove", (e) => { if (!held) return; x = clamp(e.clientX - grab[0], 0, box.clientWidth - size()); y = clamp(e.clientY - grab[1], 0, floor()); pts.push([e.clientX, e.clientY, e.timeStamp]); pts = pts.filter((p) => e.timeStamp - p[2] < 90); });
    const drop = (e) => { if (!held) return; held = false; const a = pts[0], b = pts.at(-1), t = Math.max((b[2] - a[2]) / 1000, .016); const still = pts.length < 3; vx = still ? 0 : clamp((b[0] - a[0]) / t, -2600, 2600); vy = still ? -1050 : clamp((b[1] - a[1]) / t, -2600, 2600); go(); };
    toy.addEventListener("pointerup", drop); toy.addEventListener("pointercancel", drop);
    toy.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (calm) return; vy = -1150; vx = x > box.clientWidth / 2 ? -240 : 240; go(); } });
  }

  // Unicaa: a card turns over to show its surprise; the rarest one turns itself once
  const turnCard = (b) => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", b.dataset.n + (on ? ": " + b.dataset.s : "")); };
  $$(".flip-card").forEach((b) => b.addEventListener("click", () => { b.dataset.used = 1; turnCard(b); }));
  const rarest = $(".c-ultra");
  if (rarest) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); setTimeout(() => { if (!rarest.dataset.used) turnCard(rarest); }, calm ? 0 : 500); } }, { threshold: .8 }).observe(rarest);

  // Novae Avenue: the dashboard's own cards change its map
  const maps = $$(".n-dash img"), kinds = $$(".n-dash button");
  kinds.forEach((b, i) => b.addEventListener("click", () => { maps.forEach((m, j) => { m.hidden = i !== j; m.alt = i === j ? b.dataset.alt : ""; }); kinds.forEach((k, j) => k.setAttribute("aria-pressed", i === j)); }));

  // The app and camera films play while they are on screen, and a click pauses them
  $$(".n-phone, .n-film").forEach((film) => {
    const vid = $("video", film), playBtn = $("button", film);
    let paused = calm;
    const show = () => { film.classList.toggle("on", !vid.paused); playBtn.setAttribute("aria-label", vid.paused ? "Play video" : "Pause video"); };
    vid.addEventListener("play", show); vid.addEventListener("pause", show);
    playBtn.addEventListener("click", () => { paused = !vid.paused; paused ? vid.pause() : vid.play().catch(show); });
    new IntersectionObserver(([e]) => { e.isIntersecting ? paused || vid.play().catch(show) : vid.pause(); }, { threshold: .4 }).observe(film);
  });

  // Live, Playback, Day, Night: moves on by itself until someone picks one
  const track = $(".n-track"), modes = $$(".n-track li button");
  if (track) {
    let at = 0, timer = 0, chosen = calm;
    const set = (i) => { at = i; track.dataset.mode = modes[i].dataset.m; modes.forEach((b, j) => b.setAttribute("aria-pressed", i === j)); };
    modes.forEach((b, i) => { b.addEventListener("click", () => { chosen = true; clearInterval(timer); set(i); }); b.addEventListener("focus", () => { if (b.matches(":focus-visible")) { chosen = true; clearInterval(timer); } }); });
    new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting && !chosen) timer = setInterval(() => set((at + 1) % modes.length), 3400); }, { threshold: .35 }).observe(track);
  }
})();
