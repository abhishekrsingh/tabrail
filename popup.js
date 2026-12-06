const HIDDEN_AFTER = 70;     // Chrome squeezes/hides tabs after about this many
const HOLD_DELAY = 350, REPEAT_MS = 40;

const $ = (id) => document.getElementById(id);
const list = $("list"), left = $("left"), right = $("right"), jump = $("jump"), q = $("q"), info = $("info");
const dTitle = $("d-title"), dUrl = $("d-url");
let tabs = [];

async function load(keepScroll) {
  const prev = list.scrollLeft;
  tabs = (await chrome.tabs.query({ currentWindow: true })).sort((a, b) => a.index - b.index);
  build();
  applyFilter();
  const act = list.querySelector(".tab.active");
  if (keepScroll) list.scrollLeft = prev;
  else if (act) { list.style.scrollBehavior = "auto"; list.scrollLeft = act.offsetLeft - list.clientWidth / 2 + 85; list.style.scrollBehavior = ""; }
  const t = tabs.find((x) => x.active);
  if (t) showDetails(t);
  jump.hidden = tabs.length <= HIDDEN_AFTER;
  updateArrows();
}

function build() {
  const frag = document.createDocumentFragment();
  tabs.forEach((tab, i) => {
    const el = document.createElement("div");
    el.className = "tab" + (tab.active ? " active" : "") + (i >= HIDDEN_AFTER ? " beyond" : "") + (i === HIDDEN_AFTER ? " first-beyond" : "");
    el.dataset.id = tab.id; el.dataset.i = i;
    el.tabIndex = tab.active ? 0 : -1;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", `Tab ${i + 1} of ${tabs.length}: ${tab.title || "Untitled"}`);
    if (tab.active) el.setAttribute("aria-current", "true");

    const num = Object.assign(document.createElement("span"), { className: "num", textContent: i + 1 });
    el.appendChild(num);
    if (tab.favIconUrl) {
      const img = Object.assign(document.createElement("img"), { src: tab.favIconUrl, alt: "" });
      img.onerror = () => img.remove();
      el.appendChild(img);
    }
    el.appendChild(Object.assign(document.createElement("span"), {
      className: "t", textContent: (tab.pinned ? "📌 " : "") + (tab.title || tab.url || "Untitled")
    }));
    const x = Object.assign(document.createElement("button"), { className: "x", type: "button", textContent: "×", tabIndex: -1 });
    x.setAttribute("aria-label", "Close tab"); x.title = "Close tab";
    el.appendChild(x);
    frag.appendChild(el);
  });
  list.replaceChildren(frag);
}

function showDetails(tab) {
  const i = tabs.findIndex((t) => t.id === tab.id);
  dTitle.textContent = `#${i + 1} of ${tabs.length} · ${tab.title || "Untitled"}`;
  dUrl.textContent = tab.url || "";
}

function applyFilter() {
  const s = q.value.trim().toLowerCase();
  let shown = 0;
  list.querySelectorAll(".tab").forEach((el) => {
    const t = tabs[+el.dataset.i];
    const ok = !s || `${t.title} ${t.url}`.toLowerCase().includes(s);
    el.hidden = !ok;
    if (ok) shown++;
  });
  info.textContent = s ? `${shown} of ${tabs.length} tabs` : `${tabs.length} tabs`;
  updateArrows();
}

/* ----- scrolling ----- */
const scrollDir = (dir, amount = list.clientWidth * 0.75, behavior) => list.scrollBy({ left: dir * amount, behavior });
function updateArrows() {
  const max = list.scrollWidth - list.clientWidth;
  left.hidden = right.hidden = max <= 1;
  left.disabled = list.scrollLeft <= 1;
  right.disabled = list.scrollLeft >= max - 1;
}
function setupHold(btn, dir) {
  let d, r;
  const stop = () => { clearTimeout(d); clearInterval(r); };
  btn.addEventListener("pointerdown", (e) => {
    btn.setPointerCapture(e.pointerId);
    scrollDir(dir);
    d = setTimeout(() => { r = setInterval(() => scrollDir(dir, 40, "auto"), REPEAT_MS); }, HOLD_DELAY);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => btn.addEventListener(ev, stop));
  btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); scrollDir(dir); } });
}
setupHold(left, -1);
setupHold(right, 1);
list.addEventListener("scroll", updateArrows, { passive: true });
list.addEventListener("wheel", (e) => {
  if (e.deltaY) { e.preventDefault(); list.scrollBy({ left: e.deltaY, behavior: "auto" }); }
}, { passive: false });

jump.addEventListener("click", () => {
  q.value = ""; applyFilter();
  const el = list.querySelector(`.tab[data-i="${HIDDEN_AFTER}"]`);
  if (el) { list.scrollTo({ left: el.offsetLeft - 8 }); el.focus({ preventScroll: true }); showDetails(tabs[HIDDEN_AFTER]); }
});

/* ----- interaction ----- */
list.addEventListener("click", async (e) => {
  const el = e.target.closest(".tab"); if (!el) return;
  const id = +el.dataset.id;
  if (e.target.closest(".x")) { e.stopPropagation(); await chrome.tabs.remove(id); load(true); return; }
  await chrome.tabs.update(id, { active: true });
  window.close();
});
list.addEventListener("auxclick", async (e) => {          // middle-click closes
  const el = e.target.closest(".tab");
  if (el && e.button === 1) { e.preventDefault(); await chrome.tabs.remove(+el.dataset.id); load(true); }
});
list.addEventListener("pointerover", (e) => {              // hover shows full title + URL
  const el = e.target.closest(".tab"); if (el) showDetails(tabs[+el.dataset.i]);
});
list.addEventListener("focusin", (e) => {
  const el = e.target.closest(".tab"); if (el) showDetails(tabs[+el.dataset.i]);
});
list.addEventListener("keydown", async (e) => {
  const el = e.target.closest(".tab"); if (!el) return;
  const items = [...list.querySelectorAll(".tab:not([hidden])")];
  const i = items.indexOf(el);
  const rtl = getComputedStyle(document.body).direction === "rtl";
  let n = null;
  if (e.key === "ArrowRight") n = i + (rtl ? -1 : 1);
  if (e.key === "ArrowLeft") n = i + (rtl ? 1 : -1);
  if (e.key === "Home") n = 0;
  if (e.key === "End") n = items.length - 1;
  if (n !== null && items[n]) {
    e.preventDefault();
    items.forEach((x) => (x.tabIndex = -1)); items[n].tabIndex = 0;
    items[n].focus();
  }
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); await chrome.tabs.update(+el.dataset.id, { active: true }); window.close(); }
  if (e.key === "Delete") { e.preventDefault(); await chrome.tabs.remove(+el.dataset.id); load(true); }
});
q.addEventListener("input", applyFilter);
q.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") { const f = list.querySelector(".tab:not([hidden])"); if (f) { e.preventDefault(); f.focus(); } }
});

load(false);

/* ----- on-page bar settings ----- */
const optBar = $("opt-bar"), optPush = $("opt-push"), optCompact = $("opt-compact");
const syncDisabled = () => { optPush.disabled = !optBar.checked || optCompact.checked; optCompact.disabled = !optBar.checked; };
chrome.storage.local.get({ showBar: true, pushDown: true, compact: false }).then((s) => {
  optBar.checked = s.showBar; optPush.checked = s.pushDown; optCompact.checked = s.compact; syncDisabled();
});
optBar.addEventListener("change", () => { chrome.storage.local.set({ showBar: optBar.checked }); syncDisabled(); });
optPush.addEventListener("change", () => chrome.storage.local.set({ pushDown: optPush.checked }));
optCompact.addEventListener("change", () => { chrome.storage.local.set({ compact: optCompact.checked }); syncDisabled(); });
