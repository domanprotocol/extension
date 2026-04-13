# WALLO Extension — Walkthrough

## Summary of Changes

Fixed two critical issues in the WALLO browser extension:
1. **Wallet connection was broken** — now works correctly via messaging architecture
2. **Auto dApp safety check** — new feature that checks every visited site for phishing/scams

---

## Architecture

```
┌──────────────┐  chrome.runtime.sendMessage  ┌─────────────────┐
│  popup.tsx   │ ────────────────────────────► │  background.ts  │
│  (Extension  │ ◄──────────────────────────── │  (Service       │
│   Popup UI)  │  chrome.storage.onChanged    │   Worker)       │
└──────────────┘                               └────────┬────────┘
                                                        │
                                               chrome.tabs.sendMessage
                                                        │
                                                        ▼
┌──────────────────────────────────────────────────────────────────┐
│                     Content Scripts (per tab)                    │
│                                                                  │
│  wallet-bridge.ts ──► Injects inline MAIN world script           │
│  (ISOLATED world)     (has window.ethereum access)               │
│                       ◄─── window.postMessage ───►               │
│                                                                  │
│  dapp-checker.tsx ──► Auto checks URL via background             │
│  (ISOLATED world)     Shows warning/danger banner if flagged     │
│                                                                  │
│  index.tsx ──────────► Shows "🛡️ WALLO" badge overlay            │
└──────────────────────────────────────────────────────────────────┘
```

---

## Files Changed

### New Files
| File | Purpose |
|------|---------|
| [wallet-bridge.ts](file:///e:/Project/wallo-extension/src/contents/wallet-bridge.ts) | Bridges popup ↔ MAIN world wallet provider via messaging + inline script injection |
| [dapp-checker.tsx](file:///e:/Project/wallo-extension/src/contents/dapp-checker.tsx) | Auto-checks every URL against GoPlus API + local blacklist, shows warning banners |

### Modified Files
| File | Changes |
|------|---------|
| [background.ts](file:///e:/Project/wallo-extension/src/background.ts) | Complete rewrite — message hub, wallet state in chrome.storage, GoPlus API integration |
| [popup.tsx](file:///e:/Project/wallo-extension/src/popup.tsx) | Complete rewrite — uses chrome.runtime.sendMessage instead of broken chrome.scripting |
| [constants/index.ts](file:///e:/Project/wallo-extension/src/constants/index.ts) | Added message types, GoPlus API URL, known scam/safe domain lists, wallet state types |
| [style.css](file:///e:/Project/wallo-extension/src/style.css) | Complete rewrite — premium dark UI with gradients, animations, and polished components |
| [contents/index.tsx](file:///e:/Project/wallo-extension/src/contents/index.tsx) | Updated to match all URLs with improved branding |
| [ethereum.d.ts](file:///e:/Project/wallo-extension/src/types/ethereum.d.ts) | Extended types for Coinbase Wallet support |
| [package.json](file:///e:/Project/wallo-extension/package.json) | Added `storage`, `activeTab` permissions + `http://*/*` host_permissions |
| [tailwind.config.js](file:///e:/Project/wallo-extension/tailwind.config.js) | Fixed content glob to exclude node_modules |

### Deleted Files
| File | Reason |
|------|--------|
| `contents/inpage.ts` | Replaced by inline injection in wallet-bridge.ts (Plasmo didn't register MAIN world .ts files in manifest) |

---

## Key Design Decisions

### Why inline MAIN world injection?
Plasmo v0.90.5 doesn't reliably auto-register `.ts` MAIN world content scripts in the manifest. Instead, `wallet-bridge.ts` injects the MAIN world code as an inline `<script>` tag that executes immediately and then self-removes. This is the same pattern MetaMask uses.

### Hybrid dApp Safety Check
The safety check uses a 3-tier approach:
1. **Local blacklist** (instant, offline) — ~40 known phishing domains
2. **Local safelist** (instant, offline) — ~30 verified dApp domains
3. **GoPlus API** (real-time, online) — `GET https://api.gopluslabs.io/api/v1/phishing_site?url=...`

Results are cached for 10 minutes. Common non-dApp sites (Google, YouTube, etc.) are skipped to reduce API calls.

### Wallet State Persistence
Wallet state is stored in `chrome.storage.local` and synced to the popup via `chrome.storage.onChanged` listener. This means the wallet stays connected across popup open/close.

---

## How to Test

### Load the Extension
1. Run `npm run build` (or use `npm run dev` for dev mode)
2. Open Chrome → `chrome://extensions`
3. Enable "Developer mode"
4. Click "Load unpacked" → select `build/chrome-mv3-prod` (or `build/chrome-mv3-dev`)

### Test Wallet Connection
1. Navigate to any webpage (not `chrome://` pages)
2. Click the WALLO extension icon
3. Click "Connect Wallet"
4. MetaMask popup should appear → approve connection
5. Wallet address should display in the popup
6. If not on Base network, "Switch to Base Network" button appears

### Test dApp Safety Check
1. Visit a known safe dApp like `https://app.uniswap.org` → no banner
2. Visit any site from the scam blacklist → red "Phishing / Scam Site Detected!" banner at top
3. The banner is dismissible but provides clear warning

---

## Build Output
- **Build status**: ✅ Success (exit code 0)
- **Build time**: ~63 seconds
- **Total bundle**: ~14 files in `build/chrome-mv3-prod/`
