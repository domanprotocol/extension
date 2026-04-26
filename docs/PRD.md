# WALLO — Product Requirements Document (PRD)
## Browser Extension: Community-Powered Security Layer for Base

**Version:** 0.1 | **Last Updated:** 13 April 2026  
**Author:** Team Butuh Uwang | **Competition:** Base Batches 003 Student Track  
**Deadline:** 27 April 2026

---

## 1. Overview

### 1.1 Problem
User wallet di Base chain kena auto-drain oleh bot — ada malicious bot yang auto-approve transaksi. Setiap ada uang masuk >$1 langsung transfer ke wallet attacker. Tidak ada security layer yang memperingatkan user sebelum transaksi berbahaya dieksekusi.

### 1.2 Solution
WALLO — browser extension yang memberikan **community-powered security layer** untuk ekosistem Base. Kombinasi 3 fitur utama: transaction protection, address tagging, dan contract scanner.

### 1.3 Target Users
- User Base chain (DeFi user, trader, airdrop hunter)
- Komunitas Web3 yang aktif di Base
- Developer dApp di Base

---

## 2. Features

### 2.1 🔒 Transaction Protection *(Priority: HIGH)*

**Deskripsi:** Intercept dan analisis transaksi sebelum user approve di wallet (MetaMask/Coinbase Wallet).

**Flow:**
1. User initiate transaksi di dApp (swap, transfer, approve)
2. WALLO intercept `eth_sendTransaction` request
3. Analisis transaksi:
   - Cek destination address di database tag (scammer/flagged)
   - Cek amount yang suspicious (transfer seluruh balance)
   - Cek pattern auto-drain (transfer langsung setelah receive)
   - Cek apakah token contract ada di blacklist
4. Tampilkan warning/confirmation dialog:
   - 🟢 **Safe** — transaksi aman, lanjutkan
   - 🟡 **Warning** — ada indikasi mencurigakan, user diminta konfirmasi
   - 🔴 **Danger** — transaksi terdeteksi berbahaya, block secara default
5. User bisa override (allow/block)

**Data yang dianalisis:**
- `to` address → cek tag database
- `value` → cek persentase dari balance user
- `data` → decode function call (transfer, approve, swap)
- Gas price → detect gas manipulation

**UI:**
- Overlay di atas MetaMask confirmation dialog
- Badge warna (hijau/kuning/merah) + detail alasan
- Tombol "Allow Anyway" (setelah warning)

### 2.2 🏷️ Address Tagging *(Priority: HIGH)*

**Deskripsi:** Komunitas bisa tag wallet address seperti GetContact. Tag yang tersimpan di database dan visible ke semua user WALLO.

**Jenis Tag:**
- 🏴 **Scammer** — wallet yang terbukti melakukan scam
- ⚠️ **Suspicious** — ada indikasi mencurigakan tapi belum terbukti
- ✅ **Verified** — wallet terverifikasi (exchange, protocol, project resmi)
- 🤖 **Bot** — wallet yang teridentifikasi sebagai bot
- 👤 **Personal** — label personal user (hanya visible sendiri)

**Flow:**
1. User copy/paste address atau WALLO auto-detect address di halaman
2. User submit tag + evidence (link tx, screenshot)
3. Tag masuk database Supabase
4. Tag tampil di popup WALLO saat address dilihat
5. Content script highlight tagged address di halaman dApp

**UI di Popup:**
- Search bar untuk lookup address
- Result card: address + tag + vote count + who tagged
- Form submit tag baru
- Tag history

**UI Content Script:**
- Hover/highlight pada address yang ada di database
- Badge kecil di samping address: 🏴 Scammer, ✅ Verified, dll
- Click badge → detail tag

### 2.3 🔍 Contract Scanner *(Priority: MEDIUM)*

**Deskripsi:** Scan smart contract sebelum user interact (approve, deposit, swap).

**Yang dicek:**
- ✅ Contract verified di BaseScan
- ⚠️ Owner can mint (honeypot indicator)
- ⚠️ Owner can pause/withdraw
- ⚠️ Hidden transfer restrictions
- ⚠️ High tax on buy/sell
- ✅ Audit report tersedia
- ✅ Known protocol (Uniswap, Aave, dll)

**Flow:**
1. User akan interact dengan contract (approve/swap)
2. WALLO detect contract address dari transaksi
3. Auto-scan contract
4. Tampilkan result scan di overlay popup
5. User decide: proceed atau cancel

**UI:**
- Modal scan result dengan checklist
- Risk score (0-100)
- Detail setiap check item
- Link ke BaseScan verified code

### 2.4 ⚙️ Settings

**Fitur:**
- Toggle Transaction Protection (ON/OFF)
- Toggle Address Tagging overlay (ON/OFF)
- Toggle Contract Scanner (ON/OFF)
- Connected wallet display
- Custom trust list (addresses selalu trusted)
- Custom block list
- Notification preferences

---

## 3. Technical Architecture

### 3.1 Stack
- **Framework:** Plasmo (React-based extension framework)
- **Styling:** Tailwind CSS
- **Chain:** Base (chainId: 8453)
- **Wallet:** MetaMask, Coinbase Wallet
- **Database:** Supabase (PostgreSQL)
- **Contract Scanner API:** Base RPC + BaseScan API
- **Language:** TypeScript

### 3.2 Extension Components

```
src/
├── popup.tsx          # Main popup UI
├── options.tsx        # Settings page (full tab)
├── background.ts      # Service worker — intercept tx, message passing
├── contents/
│   └── index.tsx      # Content script — address overlay di dApp
├── style.css          # Global styles + Tailwind
└── assets/
    └── icon.png       # Extension icon
```

### 3.3 Data Flow

```
[User di dApp] 
    → initiate transaction
    → WALLO background intercept
    → query Supabase (tag database)
    → analyze transaction
    → show warning overlay
    → user approve/deny
    → proceed/cancel to wallet

[User di popup]
    → search address
    → query Supabase
    → show tag result
    → submit new tag
    → write to Supabase
```

### 3.4 Supabase Schema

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

-- User Settings (optional, if needed client-side only then skip)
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

### 3.5 Background Service Worker

**Responsibility:**
- Listen `eth_sendTransaction` via `chrome.debugger` atau `window.ethereum` injection
- Query Supabase untuk address tags
- Analyze transaction pattern
- Send message ke popup/content script untuk show overlay
- Cache frequently checked addresses

### 3.6 Content Script

**Responsibility:**
- Detect Ethereum address pattern di DOM (`0x[a-fA-F0-9]{40}`)
- Query tag database (via background message)
- Render badge/tooltip di samping address
- MutationObserver untuk detect dynamic content

---

## 4. User Flows

### 4.1 First Time User
1. Install extension → onboarding screen (brief intro)
2. Connect wallet (MetaMask/Coinbase)
3. WALLO auto-switch to Base network
4. Protection aktif secara default
5. Done ✅

### 4.2 Normal Transaction (Safe)
1. User swap token di Uniswap
2. WALLO intercept → cek destination (Uniswap Router = verified ✅)
3. Show 🟢 "Safe to proceed" briefly
4. MetaMask popup muncul → user confirm
5. Transaction execute

### 4.3 Blocked Transaction (Danger)
1. User approve token ke unknown contract
2. WALLO intercept → cek contract (unverified, owner can mint ⚠️)
3. Show 🔴 "Danger: This contract has suspicious permissions"
4. User klik "Cancel" → WALLO block transaction
5. User dikasih option "Allow Anyway" jika yakin

### 4.4 Tagging Address
1. User lihat address di popup atau di dApp
2. Klik address → WALLO show tag info
3. User submit tag baru: type + evidence
4. Tag muncul ke semua user WALLO

---

## 5. Non-Functional Requirements

- **Performance:** Extension harus tidak mengganggu loading halaman (<100ms overhead)
- **Bundle Size:** <2MB total
- **Privacy:** Tidak menyimpan private key. Semua data on-chain atau di Supabase
- **Offline:** Basic protection (cached tags) harus work tanpa internet
- **Cross-browser:** Chrome (primary), Firefox (stretch)

---

## 6. MVP Scope (27 April)

### Must Have ✅
- [x] Wallet connection (MetaMask)
- [x] Auto-switch to Base network
- [ ] Transaction interception + basic analysis
- [ ] Address lookup + tagging
- [ ] Supabase integration
- [ ] Content script address overlay
- [ ] Popup UI (complete)
- [ ] Settings page

### Nice to Have ⭐
- [ ] Contract scanner (full)
- [ ] Risk score algorithm
- [ ] Vote system untuk tags
- [ ] Transaction history/alerts
- [ ] Firefox support
- [ ] Onboarding flow
- [ ] Personal tags (private)

### Out of Scope ❌
- Multi-chain support (Base only)
- Mobile support
- AI-based scam detection
- Token price tracking

---

## 7. Milestones

| # | Task | Est. Days | Status |
|---|------|-----------|--------|
| 1 | Project setup + wallet connection | 1 | ✅ Done |
| 2 | Supabase setup + schema | 1 | 🔜 Next |
| 3 | Transaction Protection (intercept + analyze) | 3 | |
| 4 | Address Tagging (UI + API) | 2 | |
| 5 | Content Script (address overlay) | 2 | |
| 6 | Contract Scanner | 2 | |
| 7 | Settings page | 1 | |
| 8 | Polish + bug fix | 2 | |
| 9 | Demo video + submission | 1 | |
| | **Total** | **~14 days** | |

---

## 8. Success Metrics

- Extension bisa intercept dan block transaction berbahaya
- Komunitas bisa tag dan search address
- Contract scanner detect minimal 3 jenis risk (unverified, owner powers, tax)
- UI clean dan intuitif
- Demo video menjual value proposition

---

*This PRD is a living document. Update as we build and learn.*
