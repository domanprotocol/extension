# DOMAN — End-to-End Documentation

> **Browser Extension: Community-Powered Security Layer for Base Chain**
> Version 0.0.1 | Last Updated: 26 April 2026

---

## Daftar Isi

1. [Pengantar](#1-pengantar)
2. [Arsitektur Sistem](#2-arsitektur-sistem)
3. [Tech Stack](#3-tech-stack)
4. [Struktur Proyek](#4-struktur-proyek)
5. [Instalasi & Build](#5-instalasi--build)
6. [Manifest & Permissions](#6-manifest--permissions)
7. [Komponen Extension](#7-komponen-extension)
   - 7.1 [Background Service Worker](#71-background-service-worker)
   - 7.2 [Popup UI](#72-popup-ui)
   - 7.3 [Options / Settings Page](#73-options--settings-page)
   - 7.4 [Content Scripts](#74-content-scripts)
8. [Modul Utilitas](#8-modul-utilitas)
9. [Konstanta & Tipe](#9-konstanta--tipe)
10. [Alur Data & Messaging](#10-alur-data--messaging)
11. [Sistem Keamanan dApp](#11-sistem-keamanan-dapp)
12. [Sistem Wallet](#12-sistem-wallet)
13. [Address Tagging](#13-address-tagging)
14. [Contract Scanner](#14-contract-scanner)
15. [API Client](#15-api-client)
16. [Styling & UI Design System](#16-styling--ui-design-system)
17. [Backend API Contract](#17-backend-api-contract)
18. [Database Schema](#18-database-schema)
19. [Testing & Debug](#19-testing--debug)
20. [Roadmap](#20-roadmap)

---

## 1. Pengantar

### 1.1 Apa itu DOMAN?

DOMAN (sebelumnya DOMAN) adalah browser extension yang memberikan **community-powered security layer** untuk ekosistem Base chain. Extension ini melindungi user dari:

- **Phishing sites** — deteksi otomatis saat user mengunjungi site berbahaya
- **Scam addresses** — database komunitas yang menandai wallet mencurigakan
- **Risky contracts** — scanner yang menganalisis smart contract sebelum interaksi

### 1.2 Masalah yang Dipecahkan

User wallet di Base chain bisa kena **auto-drain oleh bot** — malicious bot yang auto-approve transaksi. Setiap ada uang masuk >$1 langsung transfer ke wallet attacker. Tidak ada security layer yang memperingatkan user sebelum transaksi berbahaya dieksekusi.

### 1.3 Target User

- User Base chain (DeFi user, trader, airdrop hunter)
- Komunitas Web3 yang aktif di Base
- Developer dApp di Base

---

## 2. Arsitektur Sistem

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        BROWSER EXTENSION (MV3)                         │
│                                                                         │
│  ┌──────────────┐   chrome.runtime.sendMessage   ┌──────────────────┐  │
│  │              │ ──────────────────────────────► │                  │  │
│  │  Popup UI    │                                 │  Background      │  │
│  │  (popup.tsx) │ ◄────────────────────────────  │  Service Worker  │  │
│  │              │   chrome.storage.onChanged      │  (background.ts) │  │
│  └──────────────┘                                 └────────┬─────────┘  │
│                                                            │             │
│  ┌──────────────┐   chrome.runtime.sendMessage            │             │
│  │  Options UI  │ ──────────────────────────────────────► │             │
│  │ (options.tsx)│                                         │             │
│  └──────────────┘                                         │             │
│                                                           │             │
│                                    chrome.tabs.sendMessage │             │
│                                    chrome.scripting.       │             │
│                                    executeScript(MAIN)     │             │
│                                                            ▼             │
│  ┌─────────────────────────────────────────────────────────────────────┐│
│  │                   CONTENT SCRIPTS (per tab)                         ││
│  │                                                                     ││
│  │  wallet-bridge.ts ──► Listens wallet events (accountsChanged,      ││
│  │  (ISOLATED world,      chainChanged), forwards to background       ││
│  │   document_start)      via CustomEvent + sendMessage               ││
│  │                                                                     ││
│  │  dapp-checker.tsx ──► Auto-checks URL against GoPlus API +         ││
│  │  (ISOLATED world,      local blacklist, shows warning banners       ││
│  │   document_idle)                                                    ││
│  │                                                                     ││
│  │  index.tsx ──────────► Shows "DOMAN Active" badge + address        ││
│  │  (ISOLATED world,      tagging overlay with hover detail cards      ││
│  │   document_idle)                                                    ││
│  └─────────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────────┘
                                     │
                                     │ HTTP fetch
                                     ▼
                    ┌────────────────────────────────────┐
                    │        EXTERNAL SERVICES           │
                    │                                    │
                    │  GoPlus Security API               │
                    │  (phishing detection)              │
                    │                                    │
                    │  DOMAN Backend API                 │
                    │  (address check, tagging,          │
                    │   contract scan, stats)            │
                    └────────────────────────────────────┘
```

### Execution Worlds

Extension menggunakan dua execution worlds di content scripts:

| World | Akses | Digunakan oleh |
|-------|-------|----------------|
| `ISOLATED` | Chrome API, DOM, `chrome.runtime` | Semua content scripts |
| `MAIN` | `window.ethereum`, page JS context | Wallet connect/switch via `chrome.scripting.executeScript` |

**Penting:** Plasmo v0.90.5 tidak reliably register `.ts` MAIN world content scripts di manifest. Oleh karena itu, MAIN world code diinject via `chrome.scripting.executeScript({ world: "MAIN" })` dari background script. Ini sama dengan pattern yang digunakan MetaMask.

---

## 3. Tech Stack

| Komponen | Teknologi | Versi |
|----------|-----------|-------|
| Framework | Plasmo | 0.90.5 |
| UI Library | React | 18.2.0 |
| Language | TypeScript | 5.3.3 |
| Styling | Tailwind CSS | 3.4.19 |
| Chain | Base (Chain ID: 8453) | - |
| Ethereum SDK | ethers.js | 6.16.0 |
| Wallet Support | MetaMask, Coinbase Wallet | - |
| Security API | GoPlus Security | v1 |
| Backend API | REST (custom) | v1 |
| Build Tool | Plasmo (webpack-based) | - |
| CSS Utilities | clsx, tailwind-merge | 2.1.1, 3.5.0 |

---

## 4. Struktur Proyek

```
doman-extension/
├── package.json                          # Dependencies, scripts, manifest config
├── tailwind.config.js                    # Tailwind theme, colors, animations
├── tsconfig.json                         # TypeScript configuration
├── postcss.config.js                     # PostCSS + Tailwind + Autoprefixer
├── README.md                             # Quick start guide
│
├── docs/
│   ├── PRD.md                            # Product Requirements Document
│   └── DOCUMENTATION.md                  # This file
│
├── walkthrough.md                        # Implementation walkthrough
│
├── src/
│   ├── constants/
│   │   └── index.ts                      # Message types, chain config, safety lists, types
│   │
│   ├── background/
│   │   └── index.ts                      # Background service entry point
│   ├── background.ts                     # Background service worker logic
│   │
│   ├── popup/
│   │   └── index.tsx                     # Popup entry point
│   ├── popup.tsx                         # Popup UI component (main UI)
│   │
│   ├── options.tsx                       # Options/Settings page (full tab)
│   │
│   ├── content/
│   │   └── index.tsx                     # Content script badge entry
│   │
│   ├── contents/
│   │   ├── index.tsx                     # Address overlay + badge content script
│   │   ├── wallet-bridge.ts             # Wallet event bridge content script
│   │   └── dapp-checker.tsx             # Auto safety checker content script
│   │
│   ├── utils/
│   │   ├── api.ts                        # Backend API client
│   │   ├── detect-dapp.ts               # dApp detection heuristics
│   │   └── cn.ts                         # clsx + tailwind-merge utility
│   │
│   ├── types/
│   │   ├── ethereum.d.ts                # Window.ethereum type definitions
│   │   └── style.d.ts                   # CSS module type declarations
│   │
│   ├── styles/
│   │   └── globals.css                  # CSS custom properties
│   │
│   ├── style.css                         # Main styles (Tailwind + custom utilities)
│   │
│   └── assets/
│       ├── icon.png                      # Extension icon
│       ├── logo1.png                     # Brand logo variant
│       └── logo2.png                     # Brand logo variant
│
└── build/                                # Build output (generated)
    └── chrome-mv3-prod/                  # Production build
```

---

## 5. Instalasi & Build

### 5.1 Prerequisites

- Node.js >= 18
- npm >= 9
- Chrome / Chromium browser

### 5.2 Install Dependencies

```bash
npm install
```

### 5.3 Development Mode

```bash
npm run dev
```

Menjalankan Plasmo dev server dengan hot-reload. Extension bisa di-load dari `build/chrome-mv3-dev/`.

### 5.4 Production Build

```bash
npm run build
```

Output ke `build/chrome-mv3-prod/`.

### 5.5 Package for Distribution

```bash
npm run package
```

Membuat `.zip` siap upload ke Chrome Web Store.

### 5.6 Load Extension di Chrome

1. Jalankan `npm run build`
2. Buka Chrome → `chrome://extensions`
3. Aktifkan **Developer mode** (toggle kanan atas)
4. Klik **Load unpacked**
5. Pilih folder `build/chrome-mv3-prod/`
6. Extension icon muncul di toolbar

### 5.7 Environment Variables

| Variable | Default | Deskripsi |
|----------|---------|-----------|
| `PLASMO_PUBLIC_DOMAN_API_BASE` | `http://localhost:3000` | Base URL DOMAN backend API |
| `PLASMO_PUBLIC_DASHBOARD_URL` | `http://localhost:3000` | Dashboard URL untuk deep analytics |

---

## 6. Manifest & Permissions

Extension menggunakan **Manifest V3** yang di-generate oleh Plasmo.

### Permissions

| Permission | Alasan |
|-----------|--------|
| `storage` | Persist wallet state, user settings, cache |
| `activeTab` | Akses tab aktif untuk wallet operations |
| `tabs` | Query tab info untuk page status check |
| `scripting` | Inject MAIN world script untuk wallet connect |

### Host Permissions

| Pattern | Alasan |
|---------|--------|
| `<all_urls>` | Content scripts berjalan di semua halaman |
| `http://localhost/*` | Backend API local development |
| `https://api.gopluslabs.io/*` | GoPlus phishing detection API |

### Content Scripts Registration (by Plasmo)

| Script | `run_at` | World | Matches |
|--------|----------|-------|---------|
| `wallet-bridge.ts` | `document_start` | ISOLATED | `<all_urls>` |
| `dapp-checker.tsx` | `document_idle` | ISOLATED | `<all_urls>` |
| `index.tsx` (contents/) | `document_idle` | ISOLATED | `<all_urls>` |

---

## 7. Komponen Extension

### 7.1 Background Service Worker

**File:** [src/background.ts](src/background.ts) (~700 baris)

**Peran:** Central message hub dan wallet state manager. Semua operasi critical berjalan di sini.

#### Tanggung Jawab Utama

1. **Wallet Operations** — Connect, disconnect, switch chain via `chrome.scripting.executeScript` di MAIN world
2. **dApp Safety Checking** — Hybrid check (GoPlus API + local lists) dengan 10-menit cache
3. **Address Operations** — Check address risk, get tags, submit tags, vote tags
4. **Contract Scanning** — Proxy ke backend API
5. **Page Status** — Combined domain check + safety level per tab
6. **Badge Management** — Set extension icon badge per tab (ON/WARN/RISK)
7. **Stats** — Platform-wide scam/check counters

#### Message Handler (`chrome.runtime.onMessage`)

Background menerima dan merespon pesan berikut:

| Message Type | Parameter | Return | Async |
|-------------|-----------|--------|-------|
| `CONNECT_WALLET` | — | `WalletState` | Yes |
| `DISCONNECT_WALLET` | — | `{ success }` | No |
| `GET_WALLET_STATE` | — | `WalletState` | No |
| `SWITCH_CHAIN` | — | `WalletState` | Yes |
| `CHECK_DAPP` | `url` | `{ level, reason? }` | Yes |
| `DAPP_RESULT` | `level, hostname` | `{ success }` | No |
| `CHECK_ADDRESS` | `address` | `{ success, data }` | Yes |
| `GET_ADDRESS_TAGS` | `address` | `{ success, data }` | Yes |
| `SUBMIT_ADDRESS_TAG` | `payload` | `{ success, data }` | Yes |
| `VOTE_ADDRESS_TAG` | `payload` | `{ success, data }` | Yes |
| `SCAN_CONTRACT` | `address` | `{ success, data }` | Yes |
| `CHECK_DOMAIN` | `domain` | `{ success, data }` | Yes |
| `GET_PAGE_STATUS` | `url` | `{ success, safetyLevel, ... }` | Yes |
| `GET_STATS` | — | `{ success, data }` | Yes |
| `OPEN_DASHBOARD` | — | `{ success, url }` | Yes |
| `CLEAR_CACHE` | — | `{ success }` | No |
| `INPAGE_REQUEST` | `action` | `{ success }` | Yes |
| `INPAGE_EVENT` | `event, data` | — | No |

#### Wallet State Management

```typescript
interface WalletState {
  address: string | null   // "0x..." connected wallet address
  chainId: number | null   // 8453 = Base
  connected: boolean       // true if wallet connected
}
```

State disimpan di `chrome.storage.local` dan synced ke popup via `chrome.storage.onChanged`. Ini memastikan wallet tetap terhubung meskipun popup ditutup.

#### MAIN World Script Injection

```typescript
async function executeInMainWorld<T>(tabId: number, func: () => T): Promise<T> {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    world: "MAIN",
    func,
  })
  return results[0].result as T
}
```

Pattern ini digunakan untuk:
- Cek apakah `window.ethereum` ada
- Request accounts (`eth_requestAccounts`)
- Get chain ID
- Switch/add chain (`wallet_switchEthereumChain`, `wallet_addEthereumChain`)
- Attach wallet event listeners (accountsChanged, chainChanged)

#### dApp Safety Cache

```typescript
const safetyCache = new Map<string, { level: SafetyLevel; timestamp: number }>()
const CACHE_TTL = 10 * 60 * 1000 // 10 minutes
```

Hasil check di-cache per hostname selama 10 menit untuk mengurangi API calls.

#### Badge Management

Extension icon badge berubah berdasarkan safety level tab:

| Level | Badge Text | Badge Color |
|-------|-----------|-------------|
| `safe` | `ON` | `#22c55e` (hijau) |
| `warning` | `WARN` | `#f59e0b` (amber) |
| `danger` | `RISK` | `#ef4444` (merah) |
| `unknown` | (kosong) | — |

---

### 7.2 Popup UI

**File:** [src/popup.tsx](src/popup.tsx) (~1015 baris)

**Peran:** Main extension UI yang ditampilkan saat user klik extension icon.

#### Layout

```
┌─────────────────────────────────┐
│  🛡️ DOMAN          v0.1        │ ← Header
├─────────────────────────────────┤
│  Current Page        [Badge]    │ ← Page safety status
│  DOMAN monitors active dApps... │
├─────────────────────────────────┤
│  🛡️ Protection    Active • 0   │ ← Protection toggle
│                     [===ON===]  │
├─────────────────────────────────┤
│  🔗 Connect your wallet...     │ ← Wallet section
│  [    Connect Wallet    ]       │   (atau connected state)
├─────────────────────────────────┤
│  Address Check                  │ ← Active panel
│  [0x... address  ] [Check]     │
│  ┌───────────────────────────┐  │
│  │ Trust Score    75/100 Safe│  │ ← Result card
│  │ Status        LEGIT       │  │
│  │ Risk Score    25/100      │  │
│  │ Category      DeFi        │  │
│  │ Reports       0           │  │
│  └───────────────────────────┘  │
├─────────────────────────────────┤
│  ✅ Address Check              │ ← Menu items
│  🏷️ Address Tagging            │
│  🔍 Contract Scanner  [MEDIUM] │
│  ⚙️ Settings                   │
│  📊 Open Dashboard             │
├─────────────────────────────────┤
│  Scam signals: 0 • Powered by  │ ← Footer
└─────────────────────────────────┘
```

#### State Management

Popup menggunakan React `useState` + `useEffect` tanpa external state library:

| State | Tipe | Deskripsi |
|-------|------|-----------|
| `wallet` | `WalletState` | Connected wallet info |
| `status` | `ConnectionStatus` | Wallet connection status |
| `pageSafety` | `PageSafety` | Current page safety level |
| `protectionEnabled` | `boolean` | Toggle protection on/off |
| `addressResult` | `AddressResult \| null` | Address check result |
| `addressTags` | `AddressTag[]` | Tags for looked-up address |
| `scannerResult` | `ContractScanResult \| null` | Contract scan result |
| `stats` | `{ scamCount, checkCount }` | Platform stats |
| `activePanel` | `MenuPanel` | Which panel is shown |

#### Panel System

Popup menggunakan panel switching:

- **Address Check** — Default panel. Input address/ENS/domain, check risk, view tags
- **Address Tagging** — Submit community tags (scammer, suspicious, verified, bot, personal)

#### Contract Scanner Modal

Scanner ditampilkan sebagai overlay modal di atas popup:

```
┌─────────────────────────────────┐
│  Contract Scanner               │
│  Deep Risk Checks        [X]   │
├─────────────────────────────────┤
│  Risk Score           45/100   │
│  Level                WARNING  │
│  0x1234...abcdef              │
│                                 │
│  ┌─ Owner Can Mint ─── WARN ─┐ │
│  │ Contract owner has mint   │ │
│  └───────────────────────────┘ │
│  ┌─ Transfer Pause ─── SAFE ─┐ │
│  │ No pause mechanism found  │ │
│  └───────────────────────────┘ │
│                                 │
│  [Open Dashboard for Full ...] │
└─────────────────────────────────┘
```

#### Key User Actions

| Action | Function | Flow |
|--------|----------|------|
| Connect Wallet | `connectWallet()` | Popup → Background `CONNECT_WALLET` → MAIN world `eth_requestAccounts` |
| Disconnect | `disconnect()` | Popup → Background `DISCONNECT_WALLET` → Reset state |
| Switch Network | `switchToBase()` | Popup → Background `SWITCH_CHAIN` → MAIN world `wallet_switchEthereumChain` |
| Check Address | `checkAddress()` | Popup → Background `CHECK_ADDRESS` → API `scanInput` + `checkAddress` |
| Submit Tag | `submitAddressTag()` | Popup → Background `SUBMIT_ADDRESS_TAG` → API `address-tags` |
| Scan Contract | `runContractScan()` | Popup → Background `SCAN_CONTRACT` → API `contracts/scan` |
| Toggle Protection | `toggleProtection()` | Write `domanProtectionEnabled` to chrome.storage |

---

### 7.3 Options / Settings Page

**File:** [src/options.tsx](src/options.tsx) (~130 baris)

**Peran:** Full-tab settings page yang dibuka via `chrome.runtime.openOptionsPage()`.

#### Settings yang Tersimpan

| Key | Tipe | Default | Deskripsi |
|-----|------|---------|-----------|
| `domanProtectionEnabled` | `boolean` | `true` | Transaction protection toggle |
| `domanShowWarnings` | `boolean` | `true` | Show inline warning banners |
| `domanShowActiveTag` | `boolean` | `true` | Show "DOMAN Active" badge on dApps |
| `domanRiskThreshold` | `number` | `65` | Min score for elevated warning (30-95) |

Settings disimpan ke `chrome.storage.local` dan dibaca oleh content scripts secara real-time via `chrome.storage.onChanged`.

---

### 7.4 Content Scripts

#### 7.4.1 Wallet Bridge (`wallet-bridge.ts`)

**File:** [src/contents/wallet-bridge.ts](src/contents/wallet-bridge.ts)
**Run at:** `document_start` | **World:** ISOLATED

**Fungsi:** Bridge wallet events dari MAIN world ke background service worker.

**Alur:**
1. Content script mengirim `INPAGE_REQUEST` dengan action `INIT_WALLET_EVENT_BRIDGE`
2. Background meng-inject script ke MAIN world yang attach listeners ke `window.ethereum`:
   - `accountsChanged` → dispatch `doman-wallet-event` CustomEvent
   - `chainChanged` → dispatch `doman-wallet-event` CustomEvent
3. Content script mendengarkan `doman-wallet-event` dan forward ke background via `INPAGE_EVENT`

**Mengapa pattern ini?**
- Content scripts berjalan di ISOLATED world, tidak bisa akses `window.ethereum` langsung
- MAIN world script bisa akses `window.ethereum` tapi tidak bisa `chrome.runtime.sendMessage`
- CustomEvent bridge menghubungkan keduanya

**Wallet event listener menggunakan retry mechanism:**
```
Attach listeners → jika gagal → retry setiap 100ms (max 50 attempts = 5 detik)
```

---

#### 7.4.2 dApp Safety Checker (`dapp-checker.tsx`)

**File:** [src/contents/dapp-checker.tsx](src/contents/dapp-checker.tsx)
**Run at:** `document_idle` | **World:** ISOLATED

**Fungsi:** Auto-check setiap halaman yang dikunjungi, tampilkan warning banner jika berbahaya.

**Alur:**
1. Di `document_idle`, jalankan `detectDApp()` untuk cek apakah halaman adalah dApp
2. Jika dApp terdeteksi, kirim `CHECK_DAPP` ke background
3. Background check GoPlus API + local lists
4. Jika hasilnya `danger` atau `warning`, tampilkan banner overlay

**Banner UI:**
- **Danger (red):** "Phishing / Scam Site Detected!" — dengan deskripsi lengkap
- **Warning (amber):** "Proceed with Caution" — peringatan waspada
- Banner dismissible, position: `fixed top-4 right-4`, z-index: `2147483647`
- Animasi slide-down saat muncul

**Conditions untuk menampilkan banner:**
```
isDApp === true && showWarnings === true && protectionEnabled === true
&& safetyLevel !== "safe" && safetyLevel !== "unknown" && !dismissed
```

---

#### 7.4.3 Address Overlay & Badge (`contents/index.tsx`)

**File:** [src/contents/index.tsx](src/contents/index.tsx)
**Run at:** `document_idle` | **World:** ISOLATED

**Fungsi:** Menampilkan badge status + address tagging overlay di halaman dApp.

**Fitur:**

1. **Status Badge** — Floating chip di `top-14 right-14`:
   - `DOMAN SAFE` (hijau), `DOMAN WARN` (kuning), `DOMAN RISK` (merah), `DOMAN CHECK` (abu)
   - `DOMAN PAUSED` jika protection dimatikan
   - Hover opacity change untuk interactivity

2. **Address Tagging Overlay** — Untuk setiap Ethereum address yang terdeteksi di halaman:
   - Scan visible text menggunakan regex `0x[a-fA-F0-9]{40}`
   - Limit: 25 unique addresses per page
   - Skip elements: `<script>`, `<style>`, `<textarea>`, `<input>`
   - Tampilkan badge inline di samping address:
     - `SCAM` (merah) — scammer tag
     - `WARN` (kuning) — suspicious tag
     - `VER` (hijau) — verified tag
     - `BOT` (ungu) — bot tag
     - `TAG` (abu) — other tags
   - Hover menampilkan detail card: address, tag type, vote counts
   - Menggunakan `MutationObserver` untuk detect dynamic content changes

**Address Detection & Rendering Flow:**
```
scanVisibleAddresses()
  → Match regex di document.body.innerText
  → Deduplicate addresses (Set)
  → For each address:
    → fetchTags(address) via background → API
    → TreeWalker cari text nodes containing address
    → Split text node, wrap address + badge in span
    → Attach hover event untuk detail card
```

---

## 8. Modul Utilitas

### 8.1 API Client (`api.ts`)

**File:** [src/utils/api.ts](src/utils/api.ts) (~185 baris)

Base URL: `PLASMO_PUBLIC_DOMAN_API_BASE || "http://localhost:3000"`

Semua request menggunakan:
- 8-second timeout via `AbortController`
- JSON content type
- Envelope format: `{ success: boolean, data: T, error?: { code, message } }`

**Available Functions:**

| Function | Method | Endpoint | Deskripsi |
|----------|--------|----------|-----------|
| `checkAddressApi` | GET | `/api/v1/address/{address}` | Check address risk & details |
| `scanInputApi` | GET | `/api/v1/scan/{input}` | Universal scan (address/ENS/domain) |
| `checkDomainApi` | GET | `/api/v1/check-domain?domain={d}` | Check domain safety |
| `getStatsApi` | GET | `/api/v1/stats` | Platform statistics |
| `getAddressTagsApi` | GET | `/api/v1/address/{address}` | Get tags for address |
| `submitAddressTagApi` | POST | `/api/v1/address-tags` | Submit new tag |
| `voteAddressTagApi` | POST | `/api/v1/address-tags/vote` | Vote on existing tag |
| `scanContractApi` | GET | `/api/v1/contracts/{addr}/scan` | Scan smart contract |

### 8.2 dApp Detector (`detect-dapp.ts`)

**File:** [src/utils/detect-dapp.ts](src/utils/detect-dapp.ts) (~112 baris)

Heuristic multi-layer untuk detect apakah halaman adalah dApp:

| Layer | Metode | Detail |
|-------|--------|--------|
| 1 | Domain match | 27+ known dApp domains (Uniswap, Aave, OpenSea, dll) |
| 2 | URL path keywords | `/swap`, `/bridge`, `/stake`, `/pool`, `/mint`, dll |
| 3 | Script detection | Scan `<script src>` untuk web3 libraries (ethers, wagmi, viem, dll) |
| 4 | DOM buttons | Cari "connect wallet", "launch app", "swap now", dll |
| 5 | Address presence | Regex `0x[a-fA-F0-9]{40}` di body text (first 100KB) |
| 6 | Meta tags | Cek meta content/name untuk web3, blockchain, defi, dll |

Returns `true` jika **salah satu** layer match.

### 8.3 Class Name Utility (`cn.ts`)

**File:** [src/utils/cn.ts](src/utils/cn.ts)

```typescript
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

Standard pattern untuk merge Tailwind classes dengan conditional support.

---

## 9. Konstanta & Tipe

**File:** [src/constants/index.ts](src/constants/index.ts)

### Chain Configuration

```typescript
BASE_CHAIN_ID = 8453           // Base mainnet
BASE_CHAIN_ID_HEX = "0x2105"
BASE_RPC_URL = "https://mainnet.base.org"
BASE_EXPLORER_URL = "https://basescan.org"
```

### Message Types

Prefix `DOMAN_` digunakan untuk semua message types. Lihat tabel di Section 7.1 untuk detail lengkap.

### Safety Level

```typescript
type SafetyLevel = "safe" | "warning" | "danger" | "unknown"
```

### Wallet State

```typescript
interface WalletState {
  address: string | null
  chainId: number | null
  connected: boolean
}
```

### Domain Lists

- **`KNOWN_SCAM_DOMAINS`** — 30+ domains (fake Uniswap, MetaMask, Coinbase, Base, OpenSea, Aave, general crypto phishing)
- **`KNOWN_SAFE_DOMAINS`** — 25+ verified domains (Base, DEXs, lending, wallets, NFT, explorers, general)

---

## 10. Alur Data & Messaging

### 10.1 Wallet Connection

```
User click "Connect Wallet"
  → popup.tsx: connectWallet()
    → chrome.runtime.sendMessage({ type: CONNECT_WALLET })
      → background.ts: handleConnectWallet()
        → getActiveTabId()
        → executeInMainWorld(tabId, () => !!window.ethereum)  // Check provider
        → executeInMainWorld(tabId, () => eth_requestAccounts) // Request accounts
        → executeInMainWorld(tabId, () => window.ethereum.chainId) // Get chain
        → updateWalletState({ address, chainId, connected: true })
        → chrome.storage.local.set({ walletState })
      ← return WalletState
    ← setWallet(response)
  ← UI update
```

### 10.2 dApp Safety Check (Auto)

```
User visit webpage
  → dapp-checker.tsx: detectDApp() === true
    → chrome.runtime.sendMessage({ type: CHECK_DAPP, url })
      → background.ts: handleCheckDapp(url)
        → Parse hostname, check cache
        → fetch GoPlus API: /api/v1/phishing_site?url=...
        → If phishing: return { level: "danger" }
        → Check local safe/scam lists
        → Cache result (10 min TTL)
      ← { level, reason }
    → if danger/warning: show banner overlay
  → contents/index.tsx: also runs CHECK_DAPP
    → chrome.runtime.sendMessage({ type: DAPP_RESULT, level, hostname })
      → background.ts: setDappActionBadge(tabId, level)
        → chrome.action.setBadgeText({ text, tabId })
        → chrome.action.setBadgeBackgroundColor({ color, tabId })
```

### 10.3 Address Check

```
User input address/ENS/domain → click "Check"
  → popup.tsx: checkAddress()
    → chrome.runtime.sendMessage({ type: CHECK_ADDRESS, address })
      → background.ts: handleCheckAddress(input)
        → scanInputApi(input)          // Universal scan
        → checkAddressApi(address)     // Detailed check (if valid address)
      ← { success, data: { inputType, address, riskScore, ... } }
    → setAddressResult(data)
    → loadAddressTags(address)
      → chrome.runtime.sendMessage({ type: GET_ADDRESS_TAGS, address })
        → background.ts: handleGetAddressTags()
          → getAddressTagsApi(address)
        ← { success, data: { tags: [...] } }
      → setAddressTags(tags)
```

### 10.4 Wallet Events (Real-time)

```
MetaMask: accountsChanged / chainChanged
  → MAIN world listener (injected by background)
    → window.dispatchEvent("doman-wallet-event", { event, data })
      → wallet-bridge.ts (ISOLATED world listener)
        → chrome.runtime.sendMessage({ type: INPAGE_EVENT, event, data })
          → background.ts: handleWalletEvent()
            → updateWalletState({ address / chainId })
            → chrome.storage.local.set({ walletState })
          → chrome.storage.onChanged fires
            → popup.tsx: handleStorageChange()
              → setWallet(newValue)
```

### 10.5 Page Status (On Popup Open)

```
Popup opens
  → popup.tsx: useEffect → loadPageStatus()
    → chrome.tabs.query({ active: true })
    → chrome.runtime.sendMessage({ type: GET_PAGE_STATUS, url })
      → background.ts: handleGetPageStatus(url)
        → handleCheckDapp(url)     // Safety check
        → checkDomainApi(domain)   // API check
      ← { safetyLevel, reason, isScam, riskScore, category }
    → setPageSafety(level)
    → setPageReason(reason)
```

---

## 11. Sistem Keamanan dApp

### 11.1 Hybrid Safety Check

Sistem menggunakan pendekatan 3-tier:

```
┌────────────────────────────────────────────┐
│ Tier 1: GoPlus Security API (online)       │
│ GET /api/v1/phishing_site?url={url}        │
│ Primary check — real-time phishing data    │
│                                            │
│ Jika API error ↓                           │
│                                            │
│ Tier 2: Local Blacklist (offline fallback) │
│ KNOWN_SCAM_DOMAINS — 30+ known scam sites  │
│ KNOWN_SAFE_DOMAINS — 25+ verified dApps    │
│                                            │
│ Tier 3: Unknown (warning level)            │
│ Jika tidak match kedua list → "warning"    │
└────────────────────────────────────────────┘
```

### 11.2 Safety Level Semantics

| Level | Warna | Arti | Badge | Banner |
|-------|-------|------|-------|--------|
| `safe` | Hijau | Domain terverifikasi, bukan phishing | `ON` | Tidak ditampilkan |
| `warning` | Kuning/Amber | Tidak terdeteksi phishing, tapi tidak di verified list | `WARN` | Tampilkan (dismissible) |
| `danger` | Merah | Terdeteksi sebagai phishing/scam site | `RISK` | Tampilkan (dismissible) |
| `unknown` | Abu-abu | Bukan dApp atau tidak bisa dicek | — | Tidak ditampilkan |

### 11.3 Caching

- Cache key: normalized hostname (tanpa `www.`)
- TTL: 10 menit
- Disimpan di memory (`Map`) service worker
- Bisa di-clear via `CLEAR_CACHE` message

---

## 12. Sistem Wallet

### 12.1 Supported Wallets

- **MetaMask** — Primary, fully supported
- **Coinbase Wallet** — Supported via `window.ethereum` provider

### 12.2 Network: Base

```json
{
  "chainId": "0x2105",
  "chainName": "Base",
  "nativeCurrency": { "name": "Ethereum", "symbol": "ETH", "decimals": 18 },
  "rpcUrls": ["https://mainnet.base.org"],
  "blockExplorerUrls": ["https://basescan.org"]
}
```

### 12.3 Auto Network Switch

Jika wallet connected tapi tidak di Base chain:
- Popup menampilkan "Wrong Network" badge (oranye)
- Tombol "Switch to Base Network" muncul
- Click → `wallet_switchEthereumChain({ chainId: "0x2105" })`
- Jika chain belum ada → `wallet_addEthereumChain` + params Base

### 12.4 State Persistence

Wallet state disimpan di `chrome.storage.local`:
```json
{
  "walletState": {
    "address": "0x1234...abcd",
    "chainId": 8453,
    "connected": true
  }
}
```

Ini memastikan:
- Wallet tetap connected saat popup ditutup/dibuka lagi
- Multiple popup instances lihat state yang sama
- Service worker restart tidak lose state

---

## 13. Address Tagging

### 13.1 Tag Types

| Tag | Label | Warna | Deskripsi |
|-----|-------|-------|-----------|
| `scammer` | SCAM | Merah | Wallet terbukti scam |
| `suspicious` | WARN | Kuning | Indikasi mencurigakan |
| `verified` | VER | Hijau | Entity terverifikasi |
| `bot` | BOT | Ungu | Wallet automated |
| `personal` | TAG | Abu-abu | Label personal user |

### 13.2 Submission Flow

```
User submit tag di popup
  → Validate: address format, not self-tagging, valid tag type
  → chrome.runtime.sendMessage({ type: SUBMIT_ADDRESS_TAG, payload })
    → background.ts: handleSubmitAddressTag()
      → Normalize: lowercase, trim, max label 80 chars, max evidence 260 chars
      → Validate: no self-tagging
      → submitAddressTagApi({ address, tag, label, evidence, submittedBy })
    ← { success, data }
  → Reload tags for the address
```

### 13.3 Voting System

User bisa vote up/down pada tag yang sudah ada:
```
chrome.runtime.sendMessage({ type: VOTE_ADDRESS_TAG, payload: { address, tagId, tag, vote } })
```

### 13.4 Content Script Integration

Address yang ada di halaman dApp otomatis di-tag:
- TreeWalker scan semua text nodes
- Regex match `0x[a-fA-F0-9]{40}`
- Inline badge di samping address
- Hover menampilkan detail card dengan votes

---

## 14. Contract Scanner

### 14.1 Scan Flow

```
User trigger scan (dari popup menu)
  → Popup resolve target address (wallet / input / address result)
  → chrome.runtime.sendMessage({ type: SCAN_CONTRACT, address })
    → background.ts: handleScanContract()
      → Validate address format
      → scanContractApi(address)
        → GET /api/v1/contracts/{address}/scan
      ← ContractScanData
    ← { success, data }
  → Tampilkan scanner modal overlay
```

### 14.2 Scan Result Format

```typescript
interface ContractScanData {
  address: string
  riskScore: number                    // 0-100
  level: "safe" | "warning" | "danger" | "unknown"
  checks: ContractScanCheckItem[]      // Individual check results
  source: "api" | "local"
}

interface ContractScanCheckItem {
  key: string                          // e.g. "owner_can_mint"
  label: string                        // e.g. "Owner Can Mint"
  status: "safe" | "warning" | "danger" | "unknown"
  reason: string                       // e.g. "Contract owner has mint function"
}
```

---

## 15. API Client

### 15.1 Request Architecture

```
API Client (api.ts)
  → requestApi<T>(path, init)
    → fetch(BASE + path, { headers, signal, ...init })
    → 8-second timeout (AbortController)
    → Parse JSON envelope: { success, data, error }
    → Throw jika !success
  ← T (typed data)
```

### 15.2 Data Types

| Type | Interface | Fields |
|------|-----------|--------|
| Address Check | `AddressCheckData` | address, name, status, riskScore, category, tags, reportCount |
| Scan Input | `ScanInputData` | address, inputType, resolvedAddress, riskScore, riskLevel, isVerified |
| Address Tag | `AddressTagData` | id, address, tag, label, evidence, submittedBy, votesUp, votesDown |
| Contract Scan | `ContractScanData` | address, riskScore, level, checks[], source |
| Domain Check | `DomainCheckData` | domain, isScam, riskScore, category, reason |
| Platform Stats | `PlatformStatsData` | scamCount, checkCount |

---

## 16. Styling & UI Design System

### 16.1 Color Palette

| Name | Hex | Usage |
|------|-----|-------|
| `doman-bg` | `#000000` | Background utama |
| `doman-card` | `#0d0d0d` | Card background |
| `doman-surface` | `#0a0a0a` | Input/surface background |
| `doman-hover` | `#161616` | Hover state |
| `doman-border` | `#1f1f1f` | Border |
| `doman-muted` | `#9ca3af` | Muted text |
| `doman-secondary` | `#c5c7cc` | Secondary text |
| `doman-primary` | `#3b82f6` | Primary accent (blue) |
| `doman-primary-dark` | `#2563eb` | Primary dark variant |
| `doman-danger` | `#f87171` | Danger/error (red) |
| `doman-success` | `#4ade80` | Success/safe (green) |
| `doman-warning` | `#facc15` | Warning (amber) |

### 16.2 Typography

| Usage | Font | Fallback |
|-------|------|----------|
| Body | Space Grotesk | system-ui, sans-serif |
| Code/Mono | Geist Mono | SF Mono, Consolas, monospace |

### 16.3 Custom Utilities

```css
.doman-header-gradient   /* Dark gradient for header */
.doman-gradient           /* Primary blue gradient for buttons */
.doman-glow-blue          /* Blue glow shadow */
.doman-glow-blue-hover    /* Stronger blue glow on hover */
.doman-spinner            /* Loading spinner */
```

### 16.4 Custom Animations

```css
animate-pulse-glow  /* Green pulse for connected indicator */
doman-slide-down     /* Slide down for warning banners */
```

### 16.5 UI Dimensions

- Popup width: `360px` fixed
- Popup min-height: `540px`
- Content overlay z-index: `2147483647` (max)
- Badge z-index: `2147483646`

---

## 17. Backend API Contract

Backend API base URL dikonfigurasi via `PLASMO_PUBLIC_DOMAN_API_BASE`.

### Endpoints

#### Scan Input
```
GET /api/v1/scan/{input}?checker={optional}
Response: { success, data: ScanInputData }
```

#### Check Address
```
GET /api/v1/address/{address}
Response: { success, data: AddressCheckData }
```

#### Check Domain
```
GET /api/v1/check-domain?domain={domain}
Response: { success, data: DomainCheckData }
```

#### Get Address Tags
```
GET /api/v1/address/{address}
Response: { success, data: AddressCheckData (includes tags[]) }
```

#### Submit Address Tag
```
POST /api/v1/address-tags
Body: { address, tag, label?, evidence?, submittedBy? }
Response: { success, data: AddressTagData }
```

#### Vote on Tag
```
POST /api/v1/address-tags/vote
Body: { address, tagId?, tag, vote: "up"|"down" }
Response: { success, data: { success: boolean } }
```

#### Scan Contract
```
GET /api/v1/contracts/{address}/scan
Response: { success, data: ContractScanData }
```

#### Platform Stats
```
GET /api/v1/stats
Response: { success, data: { scamCount, scansToday?, totalReports? } }
```

### Envelope Format

Semua response menggunakan format:
```json
{
  "success": true,
  "data": { ... },
  "error": { "code": "...", "message": "..." }
}
```

---

## 18. Database Schema

> **Note:** Schema ini dirancang untuk Supabase (PostgreSQL). Extension belum terintegrasi langsung — komunikasi melalui backend API.

```sql
-- Address Tags
CREATE TABLE address_tags (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  address TEXT NOT NULL,
  tag TEXT NOT NULL CHECK (tag IN ('scammer', 'suspicious', 'verified', 'bot', 'personal')),
  label TEXT,                    -- custom label (e.g., "Uniswap V3 Router")
  evidence TEXT,                 -- link/proof
  submitted_by TEXT NOT NULL,    -- wallet address submitter
  votes_up INT DEFAULT 0,
  votes_down INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(address, tag, submitted_by)
);

-- Contract Scans (cache)
CREATE TABLE contract_scans (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  address TEXT NOT NULL UNIQUE,
  is_verified BOOLEAN,
  risk_score INT DEFAULT 0,
  checks JSONB DEFAULT '{}',
  scanned_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- User Settings
CREATE TABLE user_settings (
  wallet_address TEXT PRIMARY KEY,
  settings JSONB DEFAULT '{}'
);

-- Transaction Alerts (history)
CREATE TABLE transaction_alerts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_address TEXT NOT NULL,
  tx_hash TEXT,
  risk_level TEXT CHECK (risk_level IN ('safe', 'warning', 'danger')),
  action_taken TEXT CHECK (action_taken IN ('allowed', 'blocked')),
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 19. Testing & Debug

### 19.1 Manual Testing Checklist

#### Wallet Connection
- [ ] Klik "Connect Wallet" → MetaMask popup muncul
- [ ] Approve connection → address tampil di popup
- [ ] Close popup, buka lagi → wallet masih connected
- [ ] Disconnect → state reset

#### Network Switch
- [ ] Connect wallet di Ethereum mainnet → "Wrong Network" badge
- [ ] Klik "Switch to Base Network" → MetaMask prompt switch
- [ ] Setelah switch → "Base" badge (biru)

#### dApp Safety Check
- [ ] Visit `https://app.uniswap.org` → badge "ON" (hijau), no banner
- [ ] Visit known scam domain → banner "Phishing / Scam Site Detected!" (merah)
- [ ] Visit non-dApp site (Google) → no badge, no banner

#### Address Check
- [ ] Input valid address → result card muncul (trust score, risk, tags)
- [ ] Input ENS name → resolved ke address, result ditampilkan
- [ ] Input invalid string → error message

#### Address Tagging
- [ ] Submit tag "suspicious" + label + evidence → "Tag submitted"
- [ ] Self-tagging ditolak
- [ ] Invalid address ditolak

#### Contract Scanner
- [ ] Trigger scan → modal muncul dengan loading state
- [ ] Result ditampilkan: risk score, level, individual checks
- [ ] Close modal → kembali ke popup

#### Settings
- [ ] Toggle Transaction Protection → status changes
- [ ] Toggle Inline Warnings → banner tidak muncul jika disabled
- [ ] Toggle Active Tag → badge tidak muncul jika disabled
- [ ] Adjust Risk Threshold → slider berfungsi
- [ ] Save Settings → persisted across popup open/close

### 19.2 Chrome DevTools Debug

**Background Service Worker:**
1. `chrome://extensions` → klik "Service Worker" link di extension card
2. DevTools terbuka untuk background script
3. `console.log` messages terlihat di Console tab

**Popup:**
1. Right-click extension icon → "Inspect popup"
2. DevTools terbuka untuk popup

**Content Scripts:**
1. Di halaman target → F12 → Console
2. Content script logs: `🛡️ DOMAN wallet bridge loaded`, `🛡️ DOMAN: dApp detected on ...`

### 19.3 Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| "Install MetaMask first" | `window.ethereum` undefined | Install MetaMask extension |
| "Cannot connect wallet on this page" | Tab is `chrome://` or internal page | Navigate to a website first |
| Wallet not persisted | Service worker restart | State saved in `chrome.storage.local` — survives restarts |
| Safety check timeout | GoPlus API slow/unreachable | Falls back to local lists |
| Badge not updating | Service worker inactive | Wake up via user interaction |

---

## 20. Roadmap

### MVP (Current Status)

| Feature | Status |
|---------|--------|
| Wallet connection (MetaMask) | ✅ Done |
| Auto-switch to Base network | ✅ Done |
| dApp safety checking (GoPlus + local) | ✅ Done |
| Address check & risk analysis | ✅ Done |
| Address tagging UI | ✅ Done |
| Contract scanner UI | ✅ Done |
| Settings page | ✅ Done |
| Popup UI (complete) | ✅ Done |
| Content script badge overlay | ✅ Done |
| Content script warning banners | ✅ Done |

### Next Phase

| Feature | Priority | Est. |
|---------|----------|------|
| Supabase integration | HIGH | 1 day |
| Transaction interception + analysis | HIGH | 3 days |
| Contract scanner (full implementation) | MEDIUM | 2 days |
| Vote system for tags | MEDIUM | 1 day |
| Transaction history/alerts | LOW | 2 days |
| Onboarding flow | LOW | 1 day |
| Firefox support | LOW | 2 days |

### Out of Scope

- Multi-chain support (Base only)
- Mobile support
- AI-based scam detection
- Token price tracking

---

*Dokumentasi ini adalah living document. Update seiring perkembangan proyek.*
