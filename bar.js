// TabRail on-page tab bar: a scrollable tab strip rendered at the top of web pages.
// Lives in a closed Shadow DOM so page CSS cannot affect it (and it cannot affect the page).
(() => {
  if (window.top !== window || window.__tabrail) return;
  window.__tabrail = true;

  const H = 38;
  const settings = { showBar: true, pushDown: true, compact: false };
  const map = new Map();           // tabId -> element
  let host, bar, scroller, left, right, activeId = null, firstRender = true, savedMargin = null;

  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box}
  .bar{--bar:#f0f0f4;--bd:#d0d0d8;--hover:#dcdce1;--act:#fff;--fg:#15141a;--mut:#5b5b66;--acc:#0060df;
    position:fixed;top:0;left:0;right:0;height:${H}px;z-index:2147483647;display:flex;align-items:center;gap:2px;
    padding:0 6px;background:var(--bar);color:var(--fg);border-bottom:1px solid var(--bd);
    font:12.5px/1 system-ui,-apple-system,"Segoe UI",sans-serif;user-select:none}
  @media (prefers-color-scheme:dark){.bar{--bar:#1c1b22;--bd:#34333c;--hover:#35343c;--act:#42414d;--fg:#fbfbfe;--mut:#b0b0bb;--acc:#80b6ff}}
  .bar.compact{left:auto;right:12px;top:8px;width:min(460px,calc(100vw - 24px));height:36px;padding:0 4px;
    border:1px solid var(--bd);border-radius:10px;box-shadow:0 6px 20px rgb(0 0 0/.28)}
  .scroller{position:relative;flex:1;min-width:0;height:30px;display:flex;gap:2px;overflow-x:auto;overflow-y:hidden;
    scrollbar-width:none;overscroll-behavior:contain}
  .scroller::-webkit-scrollbar{display:none}
  .tab{position:relative;flex:1 1 225px;min-width:100px;max-width:225px;height:30px;display:flex;align-items:center;gap:7px;
    padding:0 5px 0 9px;border-radius:6px;cursor:default;color:var(--fg)}
  .tab:hover{background:var(--hover)}
  .tab.active{background:var(--act);outline:1.5px solid var(--acc);outline-offset:-1.5px}
  .tab.pinned{flex:0 0 36px;min-width:36px;padding:0;justify-content:center}
  .tab.pinned .title,.tab.pinned .x{display:none}
  .fav{flex:none;width:16px;height:16px;border-radius:3px;object-fit:contain}
  .fav.none{border:1.5px solid var(--mut);border-radius:50%;opacity:.7}
  .title{flex:1;min-width:0;white-space:nowrap;overflow:hidden;
    -webkit-mask-image:linear-gradient(to right,#000 calc(100% - 22px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 22px),transparent)}
  .x{flex:none;width:20px;height:20px;border:0;padding:0;border-radius:4px;background:transparent;color:var(--mut);
    cursor:pointer;display:none;align-items:center;justify-content:center}
  .tab:hover .x,.tab.active .x,.tab:focus-within .x{display:flex}
  .x:hover{background:rgb(128 128 128/.3);color:var(--fg)}
  .btn{flex:none;width:28px;height:28px;border:0;padding:0;border-radius:6px;background:transparent;color:var(--fg);
    cursor:pointer;display:flex;align-items:center;justify-content:center}
  .btn:hover:not(:disabled){background:var(--hover)}
  .btn:disabled{opacity:.35;cursor:default}
  .btn[hidden]{display:none}
  svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
  .tab:focus-visible,.btn:focus-visible,.x:focus-visible{outline:2px solid var(--acc);outline-offset:-2px}
  @media (forced-colors:active){.tab.active{outline-color:Highlight}}
  @media (prefers-reduced-motion:no-preference){.scroller{scroll-behavior:smooth}}`;

  const svg = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;

  function build() {
    host = document.createElement("tabrail-bar");
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>${CSS}</style>
      <div class="bar" role="toolbar" aria-label="Browser tabs">
        <button class="btn" data-dir="-1" aria-label="Scroll tabs left" title="Scroll tabs left" hidden>${svg("M10 3 5 8l5 5")}</button>
        <div class="scroller" role="tablist" aria-label="Open tabs"></div>
        <button class="btn" data-dir="1" aria-label="Scroll tabs right" title="Scroll tabs right" hidden>${svg("M6 3l5 5-5 5")}</button>
        <button class="btn new" aria-label="Open new tab" title="Open new tab">${svg("M8 3v10M3 8h10")}</button>
      </div>`;
    bar = root.querySelector(".bar");
    scroller = root.querySelector(".scroller");
    [left, right] = root.querySelectorAll("[data-dir]");

    for (const b of [left, right]) {                       // click + press-and-hold
      const dir = +b.dataset.dir; let d, r;
      const stop = () => { clearTimeout(d); clearInterval(r); };
      b.addEventListener("pointerdown", (e) => {
        b.setPointerCapture(e.pointerId);
        scroller.scrollBy({ left: dir * scroller.clientWidth * 0.75 });
        d = setTimeout(() => { r = setInterval(() => scroller.scrollBy({ left: dir * 40, behavior: "auto" }), 30); }, 350);
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => b.addEventListener(ev, stop));
      b.addEventListener("click", (e) => { if (e.detail === 0) scroller.scrollBy({ left: dir * scroller.clientWidth * 0.75 }); });
    }
    root.querySelector(".new").addEventListener("click", () => send({ type: "new" }));

    scroller.addEventListener("scroll", updateArrows, { passive: true });
    new ResizeObserver(updateArrows).observe(scroller);
    scroller.addEventListener("wheel", (e) => {
      if (e.deltaX || !e.deltaY) return;
      e.preventDefault(); scroller.scrollBy({ left: e.deltaY, behavior: "auto" });
    }, { passive: false });

    scroller.addEventListener("click", (e) => {
      const el = e.target.closest(".tab"); if (!el) return;
      if (e.target.closest(".x")) { e.stopPropagation(); closeTab(+el.dataset.id); }
      else if (+el.dataset.id !== activeId) send({ type: "activate", id: +el.dataset.id });
    });
    scroller.addEventListener("mousedown", (e) => { if (e.button === 1) e.preventDefault(); });
    scroller.addEventListener("auxclick", (e) => {         // middle-click closes
      const el = e.target.closest(".tab");
      if (el && e.button === 1) { e.preventDefault(); closeTab(+el.dataset.id); }
    });
    scroller.addEventListener("keydown", (e) => {
      const el = e.target.closest(".tab"); if (!el) return;
      const items = [...scroller.children], i = items.indexOf(el);
      const rtl = getComputedStyle(scroller).direction === "rtl";
      let n = null;
      if (e.key === "ArrowRight") n = i + (rtl ? -1 : 1);
      if (e.key === "ArrowLeft") n = i + (rtl ? 1 : -1);
      if (e.key === "Home") n = 0;
      if (e.key === "End") n = items.length - 1;
      if (n !== null && items[n]) { e.preventDefault(); items.forEach((x) => (x.tabIndex = -1)); items[n].tabIndex = 0; items[n].focus(); }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); send({ type: "activate", id: +el.dataset.id }); }
      if (e.key === "Delete") { e.preventDefault(); closeTab(+el.dataset.id); }
      e.stopPropagation();                                  // keep keystrokes away from the page
    });
    document.documentElement.appendChild(host);
  }

  function makeTab(t) {
    const el = document.createElement("div");
    el.className = "tab"; el.dataset.id = t.id; el.setAttribute("role", "tab");
    el.innerHTML = `<img class="fav" alt=""><span class="title"></span>
      <button class="x" tabindex="-1" aria-label="Close tab" title="Close tab">${svg("M4 4l8 8M12 4l-8 8")}</button>`;
    const img = el.querySelector(".fav");
    img.addEventListener("error", () => { img.removeAttribute("src"); img.classList.add("none"); });
    return el;
  }

  function updateTab(el, t) {
    el.classList.toggle("active", t.active);
    el.classList.toggle("pinned", t.pinned);
    el.setAttribute("aria-selected", t.active);
    el.tabIndex = t.active ? 0 : -1;
    el.title = t.title;                                    // full title on hover
    el.querySelector(".title").textContent = (t.audible ? "🔊 " : "") + t.title;
    el.querySelector(".x").setAttribute("aria-label", "Close " + t.title);
    const img = el.querySelector(".fav");
    img.classList.toggle("none", !t.fav);
    if (t.fav) { if (img.dataset.src !== t.fav) { img.dataset.src = t.fav; img.src = t.fav; } }
    else { img.removeAttribute("src"); delete img.dataset.src; }
  }

  function render(tabs) {
    if (!host) return;
    const seen = new Set(), prevActive = activeId;
    tabs.forEach((t, i) => {
      let el = map.get(t.id);
      if (!el) { el = makeTab(t); map.set(t.id, el); }
      updateTab(el, t);
      if (scroller.children[i] !== el) scroller.insertBefore(el, scroller.children[i] || null);
      seen.add(t.id);
      if (t.active) activeId = t.id;
    });
    for (const [id, el] of map) if (!seen.has(id)) { el.remove(); map.delete(id); }

    const act = map.get(activeId);
    if (act && (firstRender || prevActive !== activeId)) {
      requestAnimationFrame(() => {                         // bring the active tab into view
        const target = act.offsetLeft - scroller.clientWidth / 2 + act.offsetWidth / 2;
        scroller.scrollTo({ left: target, behavior: "auto" });
        updateArrows();
      });
      firstRender = false;
    }
    updateArrows();
  }

  function closeTab(id) {
    const el = map.get(id);
    if (el && id !== activeId) { el.remove(); map.delete(id); updateArrows(); }   // instant feedback
    send({ type: "close", id });
  }

  function updateArrows() {
    if (!scroller) return;
    const max = scroller.scrollWidth - scroller.clientWidth;
    left.hidden = right.hidden = max <= 1;                 // arrows only when tabs overflow
    left.disabled = scroller.scrollLeft <= 1;
    right.disabled = scroller.scrollLeft >= max - 1;
  }

  function send(msg) {
    try { return chrome.runtime.sendMessage(msg).catch(() => {}); }
    catch (e) { teardown(); }                              // extension was reloaded/updated
  }

  function applyPush() {
    const s = document.documentElement.style;
    if (settings.showBar && settings.pushDown && !settings.compact) {
      if (savedMargin === null) savedMargin = [s.getPropertyValue("margin-top"), s.getPropertyPriority("margin-top")];
      s.setProperty("margin-top", H + "px", "important");
    } else if (savedMargin) {
      savedMargin[0] ? s.setProperty("margin-top", savedMargin[0], savedMargin[1]) : s.removeProperty("margin-top");
      savedMargin = null;
    }
  }

  function apply() {
    if (settings.showBar && !host) { build(); firstRender = true; fetchTabs(); }
    if (!settings.showBar && host) { host.remove(); host = bar = null; map.clear(); }
    if (bar) bar.classList.toggle("compact", settings.compact);
    applyPush();
  }

  function fetchTabs() {
    const p = send({ type: "getTabs" });
    p && p.then((r) => r && r.tabs && render(r.tabs));
  }

  function teardown() {
    if (host) host.remove(); host = bar = null; settings.showBar = false; applyPush();
  }

  chrome.runtime.onMessage.addListener((msg) => { if (msg && msg.type === "tabs") render(msg.tabs); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && host) fetchTabs(); });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== "local") return;
    if (ch.showBar) settings.showBar = ch.showBar.newValue !== false;
    if (ch.pushDown) settings.pushDown = ch.pushDown.newValue !== false;
    if (ch.compact) settings.compact = ch.compact.newValue === true;
    apply();
  });
  chrome.storage.local.get({ showBar: true, pushDown: true, compact: false }).then((s) => { Object.assign(settings, s); apply(); });
})();
