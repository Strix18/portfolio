// Which rental brands Google's AI Mode named or cited, one run per question on 29 December 2026.
(() => {
  const root = document.querySelector(".names"); if (!root) return;
  const BRANDS = [["Housing", "Housing<wbr>.com"], ["NoBroker", "No<wbr>Broker"], ["MagicBricks", "Magic<wbr>Bricks"], ["99acres", "99acres"], ["EYL", "Ease Your Lease"]];
  const BIG = ["NoBroker", "Housing", "MagicBricks", "99acres"];
  const ASKED = {
    where: [
      ["Best app to rent a flat without brokerage in Noida", BIG], ["Zero brokerage rental platforms in Greater Noida West", BIG],
      ["Where to find furnished flats without a broker in Noida", BIG], ["Best website to rent a flat in Delhi NCR", BIG],
      ["Safest rental app for women in Delhi NCR", ["NoBroker", "Housing"]], ["Alternatives to NoBroker in Noida", ["Housing", "MagicBricks", "99acres"]],
    ],
    how: [
      ["Is police verification mandatory for tenants in Noida", ["EYL"]], ["Can bachelors rent a flat in Noida, society rules", ["EYL"]],
      ["How much brokerage do tenants pay in Delhi NCR", ["EYL"]], ["How to get my security deposit back from landlord in Noida", ["EYL"]],
      ["How to register a rent agreement in Noida and Ghaziabad", ["EYL", "NoBroker"]], ["Rent agreement registration fee in Delhi", ["NoBroker"]],
    ],
  };
  const chart = root.querySelector(".n-chart"), list = root.querySelector(".n-asked"), tabs = [...root.querySelectorAll(".n-tabs button")], verdict = root.querySelector(".n-say");
  let picked = -1, touched = false;
  const light = (q) => {
    picked = picked === q ? -1 : q;
    [...list.querySelectorAll("button")].forEach((b, i) => b.setAttribute("aria-pressed", i === picked));
    chart.querySelectorAll(".b").forEach((b) => b.classList.toggle("dim", picked >= 0 && +b.dataset.q !== picked));
  };
  function show(name) {
    const rows = ASKED[name]; picked = -1;
    chart.innerHTML = BRANDS.map(([id, label], x) => {
      const hits = rows.map((r, q) => (r[1].includes(id) ? q : -1)).filter((q) => q >= 0);
      return `<div class="col${id === "EYL" ? " us" : ""}"><div class="pile">${hits.map((q, y) => `<i class="b" data-q="${q}" style="--y:${y};--d:${y * 95 + x * 60}ms;--r:${((q * 7 + x * 5) % 5) - 2}deg"></i>`).join("")}<b style="--y:${hits.length};--d:${hits.length * 95 + x * 60 + 160}ms">${hits.length}</b></div><span>${label}</span></div>`;
    }).join("");
    chart.setAttribute("aria-label", "Out of 6 answers: " + BRANDS.map(([id, l]) => l.replace("<wbr>", "") + " in " + rows.filter((r) => r[1].includes(id)).length).join(", "));
    list.innerHTML = rows.map((r) => `<li><button aria-pressed="false">${r[0]}</button></li>`).join("");
    list.querySelectorAll("button").forEach((b, i) => (b.onclick = () => { touched = true; light(i); }));
    tabs.forEach((t) => t.setAttribute("aria-pressed", t.dataset.n === name));
    verdict.textContent = name === "where" ? "It never names us." : "It cites us in 5 of 6, and lists us first in 4.";
  }
  tabs.forEach((t) => (t.onclick = () => { touched = true; show(t.dataset.n); }));
  show("where");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect(); if (calm) return;
    show("where"); setTimeout(() => touched || show("how"), 4600);
  }, { threshold: .5 }).observe(chart);
})();
