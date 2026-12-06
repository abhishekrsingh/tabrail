<p align="center">
  <img src="docs/images/logo.png" width="96" alt="TabRail logo">
</p>

<h1 align="center">TabRail</h1>
<p align="center"><b>A scrollable tab bar for Chrome.</b><br>Scroll with &lt; &gt; arrows, filter by title, and jump to any tab, even with 100+ open.</p>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-2563eb">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-7c3aed">
  <img alt="No tracking" src="https://img.shields.io/badge/data%20collected-none-16a34a">
</p>

<p align="center">
  <img src="docs/images/demo-bar.gif" alt="Animated demo: scrolling the tab bar with the arrows, switching tabs and closing a tab" width="900">
</p>

## Why TabRail?

Chrome squeezes tabs smaller and smaller as you open more, until you can't read a title or click the one you want. TabRail gives you a tab bar that scrolls, with readable titles and one-click access to every tab.

## Features

- **Scrollable tab bar** at the top of every page, with `<` and `>` arrows that appear only when your tabs overflow.
- **Click to scroll, hold to scroll continuously.** The mouse wheel also scrolls the bar sideways.
- **Full tab titles.** Hover any tab to read its whole title.
- **Close and open tabs** from the bar: an × on the active or hovered tab, middle-click to close, and a `+` button for a new tab.
- **Pinned tabs** stay compact.
- **Toolbar popup** with a filter box (search by title or URL), tab numbers, the full title and URL of the tab you hover, and a **Tabs 71+** button that jumps past the first 70.
- **Compact corner mode**: a small floating bar in the top-right corner that doesn't push the page down.
- **Tab count badge** on the toolbar icon (turns red above 70 tabs).
- **Keyboard shortcuts** and full keyboard navigation (arrows, Home, End, Enter, Delete).
- **Light and dark themes**, reduced-motion and high-contrast support.

### The toolbar popup

<p align="center">
  <img src="docs/images/demo-popup.gif" alt="Animated demo: scrolling the popup, jumping to tab 71 and filtering tabs" width="780">
</p>

![TabRail popup](docs/images/popup.png)

### Dark theme

![Dark theme](docs/images/bar-dark.png)

### Compact corner mode

![Compact corner mode](docs/images/bar-compact.png)

## Install (from source)

1. Download the latest zip from the [Releases](../../releases) page (**Source code (zip)**), or click **Code → Download ZIP** on this page. Unzip it.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. Click the puzzle-piece icon and pin **TabRail**.
6. Refresh any tabs that were already open. The bar appears after a page reloads.

## Keyboard shortcuts

| Default shortcut | Action |
|---|---|
| `Alt` + `Shift` + `T` | Open the TabRail popup |
| `Alt` + `Shift` + `→` | Jump 5 tabs to the right |
| `Alt` + `Shift` + `←` | Jump 5 tabs to the left |
| `Alt` + `Shift` + `↓` | Go to the last tab |

On a Mac, use `Option` in place of `Alt`.

### Shortcut doesn't work, or you want different keys?

On Windows, `Alt` + `Shift` is also the default way to switch input language, so Windows may take those keys before Chrome sees them. Other apps and extensions can also use the same keys. To choose your own:

1. Open `chrome://extensions/shortcuts` in Chrome.
2. Find **TabRail**.
3. Click the box next to an action and press the keys you want, for example `Ctrl` + `Shift` + `K`. Chrome shows a message if the keys are already taken.

Shortcuts work only when the browser window has focus. Click on the page first if you were typing in the address bar. To change how many tabs a jump covers, edit `STEP` in `background.js`.

## Settings

Open the toolbar popup:

- **Show bar on pages**: turn the on-page bar on or off.
- **Push page down**: move the page content below the bar so nothing is covered.
- **Compact corner mode**: use the small floating bar instead of the full-width bar.

## Troubleshooting

| Problem | Fix |
|---|---|
| The bar doesn't appear | Refresh the page. Tabs that were open before you installed TabRail need a reload. The bar never appears on `chrome://` pages, the New Tab page, the Chrome Web Store or PDFs. |
| The bar covers part of a website | Turn off **Push page down**, or switch on **Compact corner mode**, in the toolbar popup. |
| A shortcut does nothing | Set different keys at `chrome://extensions/shortcuts`. See the shortcuts section above. |
| Tab icons show as plain circles | Some sites block outside images with strict security rules. This is expected. |
| Error when loading the extension | Make sure you selected the folder that directly contains `manifest.json`. |

## FAQ

**Is there a limit on the number of tabs?**
No. TabRail does not cap the number of tabs, and Chrome itself has no fixed tab limit (your computer's memory is the limit). The number 70 appears in two places only: the red markers in the popup and the red badge color on the toolbar icon. Both are visual hints, not limits, and you can change them (`HIDDEN_AFTER` in `popup.js`, `LIMIT` in `background.js`).

In a local test with simulated tabs in headless Chromium, the popup and the bar rendered 3,000 tabs in well under half a second. Real-world speed depends on your computer and on Chrome.

**Does it slow Chrome down?**
The background script is idle until a tab opens, closes or changes. It does no polling and runs no timers while nothing happens.

**Does it work in other Chromium browsers?**
It is built for Chrome. Other Chromium browsers that support Manifest V3 extensions, such as Edge and Brave, may work but have not been tested.

## Limitations

- Chrome does not let extensions change its own tab strip, so TabRail draws its bar at the top of the web page, just below Chrome's tab strip.
- The bar does not appear on pages where Chrome blocks extensions: `chrome://` pages, the New Tab page, the Chrome Web Store and the built-in PDF viewer. Use the popup or the keyboard shortcuts there.
- A few sites have headers fixed to the top of the page that the bar may cover. Turn off **Push page down** or use **Compact corner mode** if a site looks wrong.
- Tab icons may not load on sites with very strict security policies. A plain circle is shown instead.

## Permissions and privacy

| Permission | Why it is needed |
|---|---|
| `tabs` | Read tab titles and icons, and switch, open and close tabs |
| `storage` | Save your three settings on your device |
| Access to http/https pages | Show the tab bar on web pages |

TabRail does **not** read page content, track browsing, use analytics, or send any data anywhere. Everything runs locally in your browser.

## Project structure

```
tabrail/
├── manifest.json     # Extension manifest (Manifest V3)
├── background.js     # Service worker: shortcuts, tab data, badge
├── bar.js            # On-page tab bar (Shadow DOM, content script)
├── popup.html/css/js # Toolbar popup
├── icons/            # Extension icons
└── docs/images/      # README screenshots
```

## Contributing

Issues and pull requests are welcome. To work on the code, load the folder as an unpacked extension, edit the files, and click the reload icon on the extension's card in `chrome://extensions`.

## License

[MIT](LICENSE)
