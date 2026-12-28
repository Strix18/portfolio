// A small copy of a real Ease Your Lease bug: opening a home saved "recently viewed"
// to the same store the filters listened to, so going back reset the filters.
const homes = [
  ["Kadamb", "Noida", "1 BHK", 17000, "kadamb"],
  ["Amaltas", "Gurgaon", "2 BHK", 34000, "amaltas"],
  ["Mogra", "Greater Noida", "2 BHK", 15000, "mogra"],
  ["Gulmohar", "Delhi", "2 BHK", 38000, "gulmohar"],
];
const $ = (s) => document.querySelector(s);
const screen = $(".screen"), chips = [...document.querySelectorAll(".chips button")];
const modes = [...document.querySelectorAll(".tabs button")];
const list = $(".homes"), detail = $(".detail"), back = $(".back"), say = $(".say");
let fixed = false, max = 0, last = null;

const rent = (n) => "₹" + n.toLocaleString("en-IN");
const tell = (title, text) => { say.innerHTML = `<strong>${title}</strong>${text}`; };

function draw() {
  chips.forEach((c) => c.setAttribute("aria-pressed", String(+c.dataset.max === max)));
  list.innerHTML = homes.map((h, i) => !max || h[3] <= max
    ? `<li><button data-i="${i}"><img src="img/${h[4]}.webp" alt="" width="112" height="96"><span><b>${h[0]}</b><small>${h[1]}, ${h[2]}</small><span class="rent">${rent(h[3])}<i>/month</i></span></span></button></li>` : "").join("");
}
function start() {
  screen.classList.remove("open");
  detail.inert = true; $(".list").inert = false;
  max = 0; draw();
  tell("Pick a budget on the phone.", "Say you can spend up to ₹20,000 a month.");
}
chips.forEach((c) => c.addEventListener("click", () => {
  max = +c.dataset.max; draw();
  if (max) tell("Now open a home.", "Any one will do.");
  else tell("Pick a budget on the phone.", "Say you can spend up to ₹20,000 a month.");
}));
list.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const h = homes[last = +b.dataset.i];
  $(".detail img").src = `img/${h[4]}.webp`;
  $(".detail .in").innerHTML = `<span class="kind">${h[2]}</span><b>${h[0]}</b><span class="meta">${h[1]}</span><span class="free">Available now</span><span class="rent">${rent(h[3])}<i> /month</i></span><span class="today">Book for ${rent(h[3] / 5)} today</span>`;
  $(".pay").innerHTML = `<span>${rent(h[3])}<small>₹0 brokerage</small></span><em>Book for ${rent(h[3] / 5)}</em>`;
  screen.classList.add("open"); detail.inert = false; $(".list").inert = true;
  back.focus({ preventScroll: true });
  tell("Press back.", max ? "You’re only looking. You still want your budget." : "Then try it again with a budget set.");
});
back.addEventListener("click", () => {
  const had = max;
  if (!fixed) max = 0;
  screen.classList.remove("open"); detail.inert = true; $(".list").inert = false; draw();
  list.querySelector(`[data-i="${last}"]`)?.focus({ preventScroll: true });
  if (!had) return tell("Pick a budget on the phone.", "Say you can spend up to ₹20,000 a month.");
  if (fixed) return tell("Your budget is still there.", "The filters now react only when the filters change. Nothing on the screen looks different, but the list works the way people expect.");
  const row = $(".chips"); row.classList.remove("lost"); void row.offsetWidth; row.classList.add("lost");
  tell("Your budget is gone.", "Opening a home saved it as recently viewed. The filters were listening to that same storage, so they reset. Open “After the fix” and try again.");
});
modes.forEach((m) => m.addEventListener("click", () => {
  fixed = m.dataset.fixed === "1";
  $(".bug").classList.toggle("fixed", fixed);
  modes.forEach((x) => x.setAttribute("aria-pressed", String(x === m)));
  start();
}));
start();
