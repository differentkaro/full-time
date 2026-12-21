<img src="icons/icon128.png" width="64" alt="Full Time logo">

# Full Time

*Formerly Iframe Extractor & Player Pro.*

Live football in a clean, ad-free player. A Chrome side panel that lists live matches from supported streaming sites and opens the stream in a clean, ad-free player tab.

<p>
  <img src="docs/screenshots/side-panel.png" width="360" alt="Side panel listing matches grouped by league">
  <img src="docs/screenshots/player.png" width="480" alt="Player tab while the stream loads">
</p>

## Why

The supported sites are full of ads. Clicking almost anything opens ad tabs or redirects. This extension loads the match page in a hidden, locked tab, extracts the player iframe, and plays it in its own tab, so you never interact with the source page.

## Features

**Side panel**
- Search, plus All / Live / Next filters with counts
- Matches grouped by competition under black bands with country flags, with collapsible groups
- Finished results from the last 24 hours under a collapsed "Earlier today" group, and a clear offline/error state with Retry when the feed is unreachable
- Auto-refresh every 60 seconds while the panel is visible
- Keyboard accessible

**Ad protection**
- The hidden match tab is locked to the site's domains using tab-scoped `declarativeNetRequest` rules
- Ad tabs and popups opened by the match tab or the player tab are closed automatically
- `window.open` and off-site `target="_blank"` links are neutralized
- The player iframe is sandboxed without popups or top-navigation

**Player hosts**
- Referer and Origin headers are set as the player hosts expect, scoped to extension-owned tabs

**Design**
- Swiss grid layout with bundled fonts (no network font requests)

<p>
  <img src="docs/screenshots/side-panel-hover.png" width="360" alt="Side panel with a match row hovered">
  <img src="docs/screenshots/player-blocked.png" width="480" alt="Player tab showing a blocked-stream message">
</p>

## Supported sites

- livesports088.is
- 808ball16.com
- livesports077.com

Detail pages are served from `www.808ball16.com`. 808ball12.com has been retired and is routed to 808ball16. Mirrors rotate, so this list may need updating.

## Install

Requires Chrome 116 or later.

1. Clone or download this repository.
2. Open `chrome://extensions/` and enable Developer mode.
3. Click Load unpacked and select the folder containing `manifest.json`.
4. Optionally pin the extension to the toolbar.

## Usage

1. Click the toolbar icon to open the side panel. It stays open while you browse.
2. Find a match and click Watch.
3. A hidden tab extracts the stream, then the player opens in a new tab.
4. The player may show a slider verification. Complete it yourself.

Use Reload in the player to re-run extraction, and Close to leave.

## Adding a mirror

Edit `SITE_CONFIG` at the top of `background.js`:

```js
const SITE_CONFIG = {
    'example-mirror.com': { d: 'afr.example-mirror.com', detailHost: 'www.808ball16.com' },
    // ...
};
```

Also add `*://*.example-mirror.com/*` to `host_permissions` in `manifest.json` (and to the 403 listener list in `background.js`), then reload the extension.

Mirrors are listed explicitly and are never auto-discovered. The `d` value and detail host feed request-header rewriting rules, so deriving them from untrusted page content would let a hostile page steer Referer/Origin spoofing.

## Security and privacy

- No data collection. Nothing is sent anywhere except the requests needed to list and play matches.
- Header rewriting and navigation locks are scoped by tab ID to tabs the extension owns. Other tabs are unaffected.
- Scripts are injected only when you click Watch.
- Detail hosts, `d` values and player hosts are checked against allowlists before use.
- The manifest requests `<all_urls>` host access, because player streams are served from rotating third-party domains. The code applies it only to the stream you are watching.

## Project structure

| Path | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (MV3) |
| `background.js` | Service worker: site config, list API, tab locking, ad blocking, header rules |
| `content.js` | Extraction script injected into the hidden match tab |
| `bypass.js` | Page-level script that neutralizes popups and off-site links |
| `sidepanel.html/.css/.js` | Side panel UI |
| `player.html/.css/.js` | Player tab UI |
| `fonts/` | Bundled Archivo Black and Inter Tight, with license |
| `icons/` | FT logo (`logo.svg`) and extension icons |
| `flags.js`, `flags/` | League-to-country mapping and bundled flag SVGs |
| `docs/screenshots/` | README images |

## Credits and licenses

Fonts: Archivo Black and Inter Tight, licensed under SIL OFL 1.1 (see `fonts/OFL.txt`).

Flags: [flag-icons](https://github.com/lipis/flag-icons), MIT (see `flags/LICENSE`).

## Disclaimer

For personal use. Respect the terms of the sites involved and your local law.
