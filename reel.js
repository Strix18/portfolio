// Short films built from real interface parts. Each scene is a data-s value; CSS moves every part to its next place.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll(".reel").forEach((el) => {
    const plan = el.dataset.plan.split(" ").map((x) => { const [s, ms] = x.split(":"); return [s, +ms]; });
    const hold = el.querySelector(".r-hold");
    if (calm) { hold.hidden = true; return; }
    let i = -1, timer = 0, held = false, near = false;
    const rewind = () => { el.classList.add("cut"); el.dataset.s = "in"; void el.offsetWidth; el.classList.remove("cut"); };
    const next = () => {
      clearTimeout(timer);
      if (i === plan.length - 1) { el.dataset.s = "out"; i = -1; timer = setTimeout(() => { rewind(); timer = setTimeout(next, 60); }, 420); return; }
      i += 1; el.dataset.s = plan[i][0]; timer = setTimeout(next, plan[i][1]);
    };
    const run = () => { const on = near && !held; el.classList.toggle("off", !on); clearTimeout(timer); if (on) timer = setTimeout(next, i < 0 ? 60 : 500); };
    hold.addEventListener("click", () => { held = !held; hold.setAttribute("aria-pressed", held); hold.setAttribute("aria-label", held ? "Play animation" : "Pause animation"); run(); });
    rewind();
    new IntersectionObserver(([e]) => { if (e.isIntersecting !== near) { near = e.isIntersecting; run(); } }, { threshold: .35 }).observe(el);
  });
})();
