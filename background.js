// TabRail service worker. Stateless: wakes on tab events, does its work, goes idle.
const STEP = 5;      // tabs to jump with Alt+Shift+Left/Right
const LIMIT = 70;    // badge turns red above this many tabs

/* ---------- keyboard shortcuts ---------- */
async function goToTab(pick) {
  const tabs = (await chrome.tabs.query({ currentWindow: true })).sort((a, b) => a.index - b.index);
  const cur = tabs.findIndex((t) => t.active);
  if (cur === -1) return;
  const target = Math.min(Math.max(pick(cur, tabs.length), 0), tabs.length - 1);
  if (target !== cur) await chrome.tabs.update(tabs[target].id, { active: true });
}
chrome.commands.onCommand.addListener((c) => {
  if (c === "scroll-right") goToTab((i) => i + STEP);
  if (c === "scroll-left") goToTab((i) => i - STEP);
  if (c === "jump-last") goToTab((i, n) => n - 1);
});

/* ---------- data for the on-page bar ---------- */
async function snapshot(windowId) {
  const tabs = (await chrome.tabs.query({ windowId })).sort((a, b) => a.index - b.index);
  return tabs.map((t) => ({
    id: t.id,
    title: t.title || t.pendingUrl || t.url || "New Tab",
    fav: t.favIconUrl || "",
    active: t.active,
    pinned: t.pinned,
    audible: !!t.audible,
  }));
}

// Requests from the on-page bar (content script). Ignore anything not from our own tabs.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !sender.tab || !msg) return;
  const win = sender.tab.windowId;
  (async () => {
    if (msg.type === "getTabs") return reply({ tabs: await snapshot(win) });
    if (msg.type === "new") { await chrome.tabs.create({ windowId: win }); return reply({ ok: true }); }
    if ((msg.type === "activate" || msg.type === "close") && Number.isInteger(msg.id)) {
      const t = await chrome.tabs.get(msg.id);
      if (t.windowId === win) {
        if (msg.type === "activate") await chrome.tabs.update(msg.id, { active: true });
        else await chrome.tabs.remove(msg.id);
      }
    }
    reply({ ok: true });
  })().catch(() => reply({}));
  return true; // async reply
});

// Push fresh tab lists to the visible tab of every window (debounced).
let timer;
function refresh() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      const active = await chrome.tabs.query({ active: true, windowType: "normal" });
      for (const t of active) {
        snapshot(t.windowId).then((tabs) => chrome.tabs.sendMessage(t.id, { type: "tabs", tabs }).catch(() => {}));
      }
      const cur = await chrome.tabs.query({ lastFocusedWindow: true });
      await chrome.action.setBadgeText({ text: String(cur.length) });
      await chrome.action.setBadgeBackgroundColor({ color: cur.length > LIMIT ? "#d93025" : "#2563eb" });
    } catch (e) {}
  }, 100);
}
["onCreated", "onRemoved", "onMoved", "onActivated", "onAttached", "onDetached"].forEach((e) => chrome.tabs[e].addListener(refresh));
chrome.tabs.onUpdated.addListener((id, info) => {
  if ("title" in info || "favIconUrl" in info || "pinned" in info || "audible" in info) refresh();
});
chrome.windows.onFocusChanged.addListener(refresh);
chrome.runtime.onInstalled.addListener(refresh);
chrome.runtime.onStartup.addListener(refresh);
