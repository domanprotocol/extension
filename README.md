<div align="center">

<img src="src/assets/logo.png" alt="DOMAN" width="120" />

**Community-Powered Security Layer for Base Chain**

[![Version](https://img.shields.io/badge/version-0.2.0-blue.svg)](https://github.com/domanprotocol/extension)
[![Chain](https://img.shields.io/badge/chain-Base-0052FF.svg)](https://base.org)
[![Framework](https://img.shields.io/badge/framework-Plasmo-6D28D9.svg)](https://plasmo.com)
[![License](https://img.shields.io/badge/license-Proprietary-red.svg)](#)

_A browser extension that protects Base chain users from wallet-draining bots, phishing sites, and malicious smart contracts — powered by community intelligence._

</div>

---

## Table of Contents

- [What is DOMAN?](#what-is-doman)
- [Why DOMAN?](#why-doman)
- [How DOMAN Works](#how-doman-works)
- [API Integration](#api-integration)
- [User Journey](#user-journey)
- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
- [Contributing](#contributing)
- [Team](#team)

---

## What is DOMAN?

DOMAN is a **browser extension** that provides a community-powered security layer for the **Base chain** ecosystem. It protects users from:

- **Phishing sites** — automatic detection when visiting malicious websites
- **Scam addresses** — community database that flags suspicious wallets
- **Risky contracts** — scanner that analyzes smart contracts before interaction
- **Wallet-draining bots** — bots that auto-approve transactions and drain balances

> **Target Users:** DeFi users, traders, airdrop hunters, and the Web3 community active on Base chain.

---

## Why DOMAN?

### The Problem

Base chain wallets are being targeted by **auto-drain bots** — malicious bots that auto-approve transactions. Anytime funds over $1 enter a wallet, they're immediately transferred to the attacker's wallet. **There is no security layer** warning users before dangerous transactions execute.

### The Solution

DOMAN combines **3 layers of security** in one extension:

| Layer                      | Function                                   | How                                                          |
| -------------------------- | ------------------------------------------ | ------------------------------------------------------------ |
| **Transaction Protection** | Intercept transactions before approval     | Analyze destination address, amount, contract interaction    |
| **Address Tagging**        | Community database of suspicious wallets   | Tag like GetContact — users can submit and vote              |
| **Contract Scanner**       | Analyze smart contracts before interaction | Check owner powers, hidden restrictions, verification status |

### What Makes It Different?

- **Community-driven** — not just algorithms, but the power of community tagging and voting on addresses
- **Real-time protection** — not manual scanning, but automatic every time you open a dApp or initiate a transaction
- **Multi-source intelligence** — DOMAN API database + GoPlus Security + local blacklists + community tags
- **Zero private key access** — DOMAN never stores or accesses user private keys

---

## How DOMAN Works

### dApp Protection Flow

```mermaid
flowchart TD
    A["User visit webpage"] --> B{detectDApp?}
    B -- No --> C["No action"]
    B -- Yes --> D["Background: CHECK_DAPP"]
    D --> E{"Tier 1: Local Lists\n(Instant, Offline)"}
    E -- "In scam list" --> F["level: danger"]
    E -- "Not found" --> G{"Tier 2: DOMAN API\ncheck-domain"}
    G -- "isScam = true" --> F
    G -- "riskScore < 40" --> H["level: safe"]
    G -- "riskScore >= 60" --> I["level: warning"]
    G -- "No data" --> J{"Tier 3: GoPlus API\nPhishing Check"}
    J -- "Phishing detected" --> F
    J -- "Clean" --> K{"DOMAN had data?"}
    K -- Yes --> H
    K -- No --> I
    D --> L["Track dApp visit\nto DOMAN database"]
    F --> M["Show Red Banner\n(bottom-right)"]
    I --> N["Show Yellow Banner\n(bottom-right)"]
    H --> O["Badge: DOMAN SAFE"]
```

### Address Check Flow

```mermaid
flowchart LR
    A["User input\naddress/ENS/domain"] --> B["Background:\nCHECK_ADDRESS"]
    B --> C["scanInputApi()\nUniversal scan"]
    B --> D["checkAddressApi()\nDetailed check"]
    C --> E["Risk Score\n+ Risk Level"]
    D --> F["Status, Category\nTags, Reports"]
    E --> G["Display Result Card"]
    F --> G
    G --> H{"Safety Rating"}
    H -- "Score >= 70" --> I["SAFE"]
    H -- "Score 40-69" --> J["WARNING"]
    H -- "Score < 40" --> K["DANGER"]
```

### Wallet Connection Flow

```mermaid
sequenceDiagram
    participant U as User
    participant P as Popup UI
    participant BG as Background Worker
    participant MW as MAIN World
    participant MM as MetaMask

    U->>P: Click "Connect Wallet"
    P->>BG: CONNECT_WALLET
    BG->>MW: executeScript({ world: "MAIN" })
    MW->>MW: Check window.ethereum
    MW-->>BG: Provider exists
    BG->>MW: executeScript(eth_requestAccounts)
    MW->>MM: Request accounts
    MM-->>U: Show approval popup
    U->>MM: Approve
    MM-->>MW: Accounts + chainId
    MW-->>BG: { address, chainId }
    BG->>BG: Save to chrome.storage.local
    BG-->>P: WalletState { connected: true }
    P-->>U: Show address + balance
```

---

## API Integration

DOMAN integrates with the [DOMAN Backend API](https://doman-docs.vercel.app/dashboard/api-routes) for real-time security data.

### Endpoints Used

| Endpoint | Method | Purpose | Wallet Required |
| --- | --- | --- | --- |
| `/api/v1/scan/{input}` | GET | Universal scan (address, ENS, domain) | No |
| `/api/v1/address/{address}` | GET | Address details, tags, risk score | No |
| `/api/v1/check-domain` | GET | Domain scam check + dApp visit tracking | No |
| `/api/v1/stats` | GET | Platform statistics (scam count, scans today) | No |
| `/api/v1/address-tags` | POST | Submit community tag for an address | **Yes** |
| `/api/v1/address-tags/vote` | POST | Vote on existing address tags | **Yes** |
| `/api/v1/contracts/{address}/scan` | GET | Smart contract risk analysis | No |

### POST Endpoints — Wallet Required

All write operations (submit tag, vote) require the user to connect their wallet first. The wallet address is sent as part of the payload for attribution and reputation tracking.

```
POST /api/v1/address-tags
Body: { address, tag, label?, evidence?, submittedBy: walletAddress }

POST /api/v1/address-tags/vote
Body: { address, tagId, tag, vote: "up"|"down" }
```

### Response Envelope

All API responses follow a consistent format:

```json
{
  "success": true,
  "data": { ... },
  "error": { "code": "ERROR_CODE", "message": "Description" }
}
```

### dApp Visit Tracking

Every dApp visited by users is automatically tracked (once per session per domain) via the scan endpoint. This enriches the DOMAN database with real-world usage data without spamming the server.

---

## User Journey

### 1. First Time User

```mermaid
flowchart LR
    A["Install\nExtension"] --> B["Onboarding\nScreen"]
    B --> C["Connect\nWallet"]
    C --> D["MetaMask\nApproval"]
    D --> E{On Base\nNetwork?}
    E -- Yes --> F["Protection\nActive"]
    E -- No --> G["Auto-switch\nto Base"]
    G --> F
    F --> H["Done"]
```

### 2. Normal Transaction (Safe)

1. User swaps token on Uniswap
2. DOMAN intercepts -> checks destination (Uniswap Router = verified)
3. Shows **SAFE** "Safe to proceed" briefly
4. MetaMask popup appears -> user confirms
5. Transaction executes

### 3. Blocked Transaction (Danger)

1. User approves token to unknown contract
2. DOMAN intercepts -> checks contract (unverified, owner can mint)
3. Shows **DANGER** "This contract has suspicious permissions"
4. User clicks "Cancel" -> DOMAN blocks transaction
5. User has option to "Allow Anyway" if certain

### 4. Tagging an Address

1. User connects wallet (required for tagging)
2. Enters target address or uses own wallet address
3. Selects tag type + optional label + evidence
4. Tag submitted to DOMAN API with wallet address as submitter
5. Tag becomes visible to all DOMAN users

### 5. Contract Scanning

1. User triggers scan from popup
2. DOMAN analyzes contract via backend
3. Shows risk score + individual check results
4. User decides: proceed or cancel

---

## Architecture

### System Architecture Overview

```mermaid
graph TB
    subgraph "Browser Extension (Manifest V3)"
        direction TB

        subgraph "Popup UI"
            P1["Search & Check Address"]
            P2["Address Tagging\n(wallet required)"]
            P3["Contract Scanner"]
            P4["Settings"]
        end

        subgraph "Content Scripts (per tab)"
            C1["wallet-bridge.ts<br/>document_start · ISOLATED"]
            C2["dapp-checker.tsx<br/>document_idle · ISOLATED"]
            C3["contents/index.tsx<br/>Address overlay · ISOLATED"]
        end

        subgraph "Background Service Worker"
            BG1["Wallet State Manager"]
            BG2["dApp Safety Checker<br/>(DOMAN API → Local → GoPlus)"]
            BG3["Address Operations<br/>(check, tag, vote)"]
            BG4["Contract Scanner Proxy"]
            BG5["Badge & Cache Manager"]
            BG6["dApp Visit Tracker"]
        end
    end

    subgraph "External Services"
        E1["GoPlus Security API<br/>Phishing Detection"]
        E2["DOMAN Backend API<br/>Address, Tags, Contracts, Stats, Domains"]
        E3["MetaMask / Coinbase Wallet<br/>window.ethereum"]
    end

    P1 <-->|"chrome.runtime.sendMessage"| BG1
    P2 <-->|"chrome.runtime.sendMessage"| BG3
    P3 <-->|"chrome.runtime.sendMessage"| BG4
    P4 <-->|"chrome.runtime.sendMessage"| BG5
    C1 -->|"INPAGE_EVENT"| BG1
    C2 -->|"CHECK_DAPP"| BG2
    C3 -->|"DAPP_RESULT"| BG5

    BG1 <-->|"executeScript(MAIN)"| E3
    BG2 -->|"fetch"| E2
    BG2 -->|"fetch"| E1
    BG3 -->|"fetch"| E2
    BG4 -->|"fetch"| E2
    BG6 -->|"scanInputApi"| E2
```

### Component Communication

```mermaid
graph LR
    subgraph "Execution Worlds"
        MW["MAIN World\nwindow.ethereum access"]
        IW["ISOLATED World\nChrome API access"]
    end

    subgraph "Content Scripts"
        WB["wallet-bridge.ts"]
        DC["dapp-checker.tsx"]
        AO["contents/index.tsx"]
    end

    POP["Popup UI"]
    BG["Background Worker"]

    MW <-->|"CustomEvent doman-wallet-event"| IW
    WB -->|"chrome.runtime.sendMessage"| BG
    DC -->|"chrome.runtime.sendMessage"| BG
    AO -->|"chrome.runtime.sendMessage"| BG
    POP <-->|"chrome.runtime.sendMessage"| BG
    BG -->|"chrome.scripting.executeScript"| MW
    BG -->|"chrome.tabs.sendMessage"| DC
    BG -->|"chrome.tabs.sendMessage"| AO
    BG <-->|"chrome.storage.local"| POP
```

### dApp Safety Check — 3-Tier Hybrid System

```mermaid
flowchart TD
    A["User visit URL"] --> B["Normalize hostname"]
    B --> C{"Cache hit?\n(TTL: 10 min)"}
    C -- Yes --> D["Return cached level"]
    C -- No --> E["Tier 1: Local Blacklist\n(Instant, Offline)"]

    E -- "In KNOWN_SCAM_DOMAINS" --> F["DANGER"]
    E -- "Not found" --> G["Tier 2: DOMAN API\nGET /api/v1/check-domain"]

    G -- "isScam = true" --> F
    G -- "riskScore < 40" --> H["SAFE"]
    G -- "riskScore >= 60" --> I["WARNING"]
    G -- "No data / error" --> J["Tier 3: GoPlus API\nphishing_site?url=..."]

    J -- "Phishing detected" --> F
    J -- "Clean" --> K{"DOMAN had data?"}
    K -- Yes --> H
    K -- No --> I

    F --> L["Cache result"]
    H --> L
    I --> L
    L --> M["Set badge + banner\n(bottom-right)"]
    G --> N["Track visit to\nDOMAN database\n(once per session)"]
```

### Extension Components

```mermaid
graph TB
    subgraph "src/"
        BG["background.ts<br/>~720 lines<br/>Central message hub"]
        POP["popup.tsx<br/>~1015 lines<br/>Main UI"]
        OPT["options.tsx<br/>~130 lines<br/>Settings page"]

        subgraph "contents/"
            CS1["index.tsx<br/>Address overlay + badge"]
            CS2["wallet-bridge.ts<br/>Wallet event forwarding"]
            CS3["dapp-checker.tsx<br/>Auto safety checker"]
        end

        subgraph "utils/"
            U1["api.ts<br/>Backend API client (7 endpoints)"]
            U2["detect-dapp.ts<br/>dApp detection heuristics"]
            U3["cn.ts<br/>clsx + tailwind-merge"]
        end

        subgraph "constants/"
            CT["index.ts<br/>Config, types, domain lists"]
        end
    end
```

### Project Structure

```
doman-extension/
├── package.json                          # Dependencies, scripts, manifest config
├── tailwind.config.js                    # Tailwind theme, colors, animations
├── tsconfig.json                         # TypeScript configuration
├── postcss.config.js                     # PostCSS + Tailwind + Autoprefixer
│
├── docs/                                 # Full docs at https://doman-docs.vercel.app/
│
├── src/
│   ├── background.ts                     # Service worker — central message hub
│   ├── popup.tsx                         # Main popup UI
│   ├── options.tsx                       # Settings page (full tab)
│   │
│   ├── contents/
│   │   ├── index.tsx                     # Address overlay + status badge
│   │   ├── wallet-bridge.ts             # Wallet event bridge (ISOLATED world)
│   │   └── dapp-checker.tsx             # dApp safety checker + warning banners (bottom-right)
│   │
│   ├── constants/
│   │   └── index.ts                      # Message types, chain config, safety lists
│   │
│   ├── utils/
│   │   ├── api.ts                        # Backend API client (8s timeout, 7 endpoints)
│   │   ├── detect-dapp.ts               # dApp detection heuristics
│   │   └── cn.ts                         # clsx + tailwind-merge utility
│   │
│   ├── types/
│   │   ├── ethereum.d.ts                # window.ethereum type definitions
│   │   └── style.d.ts                   # CSS module declarations
│   │
│   ├── assets/
│   │   ├── icon.png                      # Extension icon
│   │   └── logo.png                      # Brand logo
│   │
│   └── style.css                         # Tailwind + custom utilities
│
└── build/
    └── chrome-mv3-prod/                  # Production build output
```

---

## Features

### Transaction Protection

Intercepts and analyzes transactions before user approves them in wallet.

| Safety Rating | Color  | Condition                                   | Action                               |
| ------------- | ------ | ------------------------------------------- | ------------------------------------ |
| Safe          | Green  | Address verified, contract trusted          | Proceed                              |
| Warning       | Yellow | Suspicious indicators, unproven             | User confirmation required           |
| Danger        | Red    | Address flagged scammer, malicious contract | Blocked by default, override allowed |

**Data analyzed:**

- `to` address — check against tag database
- `value` — check percentage of user balance
- `data` — decode function call (transfer, approve, swap)
- Gas price — detect gas manipulation

### Address Tagging System

Community-driven tagging like GetContact for wallet addresses. **Wallet connection required** to submit tags or vote.

| Tag          | Label | Color  | Description                          |
| ------------ | ----- | ------ | ------------------------------------ |
| `scammer`    | SCAM  | Red    | Wallet proven to be a scam           |
| `suspicious` | WARN  | Yellow | Suspicious indicators                |
| `verified`   | VER   | Green  | Verified entity (protocol, exchange) |
| `bot`        | BOT   | Purple | Automated wallet                     |
| `personal`   | TAG   | Gray   | Personal user label                  |

Features:

- Submit tag + label + evidence (tx link, screenshot) — requires connected wallet
- Vote up/down on existing tags — requires connected wallet
- Self-tagging prevention (can't tag your own address)
- Auto-detect addresses on dApp pages + inline badge
- Hover detail card with vote counts

### dApp Safety Checker

Auto-checks every page the user visits using a 3-tier hybrid system:

- **Tier 1:** Local blacklist (88+ scam domains, 34+ safe domains) — instant, offline
- **Tier 2:** DOMAN API (`/api/v1/check-domain`) — primary source, uses our community database
- **Tier 3:** GoPlus Security API — secondary, phishing-specific check
- 10-minute cache per hostname
- Warning banner shown at **bottom-right corner** of the page
- Dismissible banner per session
- Every visited dApp is tracked once per session to enrich the DOMAN database

### Contract Scanner

Analyzes smart contracts before user interacts with them.

Check items:

- Contract verified on BaseScan
- Owner can mint (honeypot indicator)
- Owner can pause/withdraw
- Hidden transfer restrictions
- High tax on buy/sell
- Audit report availability
- Known protocol check (Uniswap, Aave, etc.)

### Wallet Integration

- Auto-detection of MetaMask and Coinbase Wallet
- One-click switch to Base network (chainId: 8453)
- Real-time event listening (accountsChanged, chainChanged)
- State persistence via chrome.storage.local
- Wallet address used as submitter for community actions (tag, vote)

---

## Tech Stack

| Component     | Technology                            | Version      |
| ------------- | ------------------------------------- | ------------ |
| Framework     | [Plasmo](https://plasmo.com/)         | 0.90.5       |
| UI Library    | React                                 | 18.2.0       |
| Language      | TypeScript                            | 5.3.3        |
| Styling       | Tailwind CSS                          | 3.4.19       |
| Chain         | Base (Chain ID: 8453)                 | -            |
| Ethereum SDK  | ethers.js                             | 6.16.0       |
| Security API  | [GoPlus Labs](https://gopluslabs.io/) | v1           |
| CSS Utilities | clsx + tailwind-merge                 | 2.1.1, 3.5.0 |
| Fonts         | Space Grotesk, Geist Mono             | -            |

---

## Quick Start

### Prerequisites

- Node.js >= 18
- npm >= 9
- Chrome / Chromium browser
- MetaMask or Coinbase Wallet

### Install & Run

```bash
# Clone repository
git clone https://github.com/domanprotocol/extension.git
cd wallo-extension

# Install dependencies
npm install

# Development mode (hot-reload)
npm run dev

# Production build
npm run build

# Package for Chrome Web Store (ZIP)
npm run package
```

### Load Extension in Chrome

1. Run `npm run build`
2. Open Chrome -> `chrome://extensions/`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked**
5. Select the `build/chrome-mv3-prod/` folder
6. Extension icon appears in toolbar

### Manual Install from Release

1. Download latest `doman-extension-v0.1.0.zip` from [Releases](../../releases)
2. Extract the ZIP file
3. Open `chrome://extensions/`
4. Enable **Developer mode**
5. Click **Load unpacked** -> select the extracted folder

### Environment Variables

| Variable                       | Default                            | Description                      |
| ------------------------------ | ---------------------------------- | -------------------------------- |
| `PLASMO_PUBLIC_DOMAN_API_BASE` | `https://domanprotocol.vercel.app` | Backend API base URL             |
| `PLASMO_PUBLIC_DASHBOARD_URL`  | `https://domanprotocol.vercel.app` | Dashboard URL for deep analytics |

### Permissions

| Permission   | Purpose                                        |
| ------------ | ---------------------------------------------- |
| `storage`    | Persist wallet state, user settings, API cache |
| `activeTab`  | Access active tab for wallet operations        |
| `scripting`  | Inject MAIN world script for wallet connect    |
| `tabs`       | Query tab info for page status check           |
| `<all_urls>` | Content scripts run on all pages               |

---

## Contributing

We welcome contributions from the community. Here's how to get started:

### Setup Development Environment

```bash
# 1. Fork and clone
git clone https://github.com/YOUR_USERNAME/extension.git
cd wallo-extension

# 2. Install dependencies
npm install

# 3. Start dev server
npm run dev

# 4. Load extension from build/chrome-mv3-dev/
```

### Development Workflow

```mermaid
flowchart LR
    A["Fork\nRepository"] --> B["Create Branch\nfeature/xxx"]
    B --> C["Code\nChanges"]
    C --> D["Test\nManually"]
    D --> E["Build\nnpm run build"]
    E --> F["Test\nProduction Build"]
    F --> G["Commit\nwith convention"]
    G --> H["Push &\nCreate PR"]
```

### Branch Naming Convention

| Prefix      | Purpose          | Example                  |
| ----------- | ---------------- | ------------------------ |
| `feature/`  | New feature      | `feature/address-voting` |
| `fix/`      | Bug fix          | `fix/wallet-reconnect`   |
| `refactor/` | Code refactoring | `refactor/api-client`    |
| `docs/`     | Documentation    | `docs/api-reference`     |

### Commit Message Convention

```
type(scope): description

feat(popup): add address tagging panel
fix(background): resolve wallet state persistence
refactor(api): simplify error handling
docs(readme): update architecture diagrams
```

### Pull Request Checklist

- [ ] Code tested manually in Chrome
- [ ] No console errors in background worker, popup, and content scripts
- [ ] Build succeeds (`npm run build`)
- [ ] Package size < 2MB (`npm run package`)
- [ ] Commit messages follow convention
- [ ] PR description explains what + why

### Project Structure Guide

Want to contribute to a specific area? Here's where to look:

| What to work on   | File to edit               | Docs                                                                                                    |
| ----------------- | -------------------------- | ------------------------------------------------------------------------------------------------------- |
| Popup UI          | `src/popup.tsx`            | [Design Guide](https://doman-docs.vercel.app/extension/EXTENSION_DESIGN_GUIDE)                          |
| Settings          | `src/options.tsx`          | [Options & Settings](https://doman-docs.vercel.app/extension/DOCUMENTATION#73-options--settings-page)   |
| Background logic  | `src/background.ts`        | [Background Worker](https://doman-docs.vercel.app/extension/DOCUMENTATION#71-background-service-worker) |
| Content scripts   | `src/contents/*.tsx`       | [Integration Guide](https://doman-docs.vercel.app/extension/EXTENSION_INTEGRATION)                      |
| API client        | `src/utils/api.ts`         | [API Routes](https://doman-docs.vercel.app/dashboard/api-routes)                                        |
| dApp detection    | `src/utils/detect-dapp.ts` | [dApp Detection](https://doman-docs.vercel.app/extension/DOCUMENTATION#82-dapp-detector)                |
| Constants / types | `src/constants/index.ts`   | [Constants & Types](https://doman-docs.vercel.app/extension/DOCUMENTATION#9-konstanta--tipe)            |
| Styling           | `src/style.css`            | [Design System](https://doman-docs.vercel.app/extension/EXTENSION_DESIGN_GUIDE#-css-framework)          |

### Testing & Debug

**Background Service Worker:**

1. `chrome://extensions` -> click "Service Worker" link
2. DevTools opens for the background script

**Popup:**

1. Right-click extension icon -> "Inspect popup"

**Content Scripts:**

1. On target page -> F12 -> Console
2. Logs: `DOMAN wallet bridge loaded`, `DOMAN: dApp detected on ...`

---

## Team

**Doman Protocol** — [Base Batches 003](https://base.org) Student Track

---

## License

This project is proprietary software. All rights reserved.
