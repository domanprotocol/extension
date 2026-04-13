/**
 * WALLO Background Service Worker
 *
 * Central message hub that handles:
 * - Wallet operations via chrome.scripting.executeScript (MAIN world)
 * - Wallet state management (persist in chrome.storage.local)
 * - dApp safety checking (GoPlus API + local blacklist)
 * - Message routing between popup ↔ content scripts
 */
import {
  BASE_CHAIN_ID,
  DEFAULT_WALLET_STATE,
  GOPLUS_PHISHING_API,
  KNOWN_SAFE_DOMAINS,
  KNOWN_SCAM_DOMAINS,
  MSG,
  type SafetyLevel,
  type WalletState,
} from "@/constants"

export {}

// ── Wallet State ────────────────────────────────────
let walletState: WalletState = { ...DEFAULT_WALLET_STATE }

// Load persisted wallet state on startup
chrome.storage.local.get("walletState", (result) => {
  if (result.walletState) {
    walletState = result.walletState
  }
})

function updateWalletState(newState: Partial<WalletState>) {
  walletState = { ...walletState, ...newState }
  chrome.storage.local.set({ walletState })
}

// ── dApp Safety Cache ───────────────────────────────
const safetyCache = new Map<string, { level: SafetyLevel; timestamp: number }>()
const CACHE_TTL = 10 * 60 * 1000 // 10 minutes

// ── Message Handler ─────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    // ─── Wallet Messages ───────────────────────────
    case MSG.CONNECT_WALLET: {
      handleConnectWallet()
        .then(sendResponse)
        .catch((err) => sendResponse({ error: err.message }))
      return true
    }

    case MSG.DISCONNECT_WALLET: {
      updateWalletState(DEFAULT_WALLET_STATE)
      sendResponse({ success: true })
      return false
    }

    case MSG.GET_WALLET_STATE: {
      sendResponse(walletState)
      return false
    }

    case MSG.SWITCH_CHAIN: {
      handleSwitchChain()
        .then(sendResponse)
        .catch((err) => sendResponse({ error: err.message }))
      return true
    }

    // ─── dApp Safety Check ─────────────────────────
    case MSG.CHECK_DAPP: {
      handleCheckDapp(message.url)
        .then(sendResponse)
        .catch((err) => sendResponse({ level: "unknown", error: err.message }))
      return true
    }

    // ─── Wallet Events from Content Script ─────────
    case MSG.INPAGE_EVENT: {
      handleWalletEvent(message)
      return false
    }

    default:
      return false
  }
})

// ── Helper: Execute script in MAIN world ────────────
async function executeInMainWorld<T>(tabId: number, func: () => T): Promise<T> {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    world: "MAIN",
    func,
  })

  if (chrome.runtime.lastError) {
    throw new Error(chrome.runtime.lastError.message)
  }

  if (!results || results.length === 0) {
    throw new Error("No result from script execution")
  }

  return results[0].result as T
}

// ── Get Active Tab ──────────────────────────────────
async function getActiveTabId(): Promise<number> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) throw new Error("No active tab found")

  // Check if we can inject into this tab
  const url = tab.url || ""
  if (
    url.startsWith("chrome://") ||
    url.startsWith("chrome-extension://") ||
    url.startsWith("about:") ||
    url.startsWith("edge://") ||
    url === ""
  ) {
    throw new Error("Cannot connect wallet on this page. Please navigate to a website first.")
  }

  return tab.id
}

// ── Wallet: Connect ─────────────────────────────────
async function handleConnectWallet(): Promise<WalletState> {
  const tabId = await getActiveTabId()

  // Step 1: Check if wallet provider exists
  const hasProvider = await executeInMainWorld(tabId, () => {
    return !!window.ethereum
  })

  if (!hasProvider) {
    throw new Error("Install MetaMask or Coinbase Wallet first!")
  }

  // Step 2: Request accounts (this triggers the wallet popup)
  const accounts = await executeInMainWorld(tabId, async () => {
    return await window.ethereum!.request({ method: "eth_requestAccounts" })
  }) as string[]

  if (!accounts || accounts.length === 0) {
    throw new Error("No accounts returned. User may have rejected the connection.")
  }

  // Step 3: Get chain ID
  const chainIdHex = await executeInMainWorld(tabId, () => {
    return window.ethereum!.chainId
  }) as string

  const chainId = parseInt(chainIdHex, 16)

  const newState: WalletState = {
    address: accounts[0],
    chainId,
    connected: true,
  }

  updateWalletState(newState)
  return walletState
}

// ── Wallet: Switch Chain ────────────────────────────
async function handleSwitchChain(): Promise<WalletState> {
  const tabId = await getActiveTabId()

  try {
    await executeInMainWorld(tabId, async () => {
      await window.ethereum!.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x2105" }],
      })
    })
  } catch (err: any) {
    // If chain not added, try adding it
    if (err.message?.includes("4902") || err.message?.includes("Unrecognized chain")) {
      await executeInMainWorld(tabId, async () => {
        await window.ethereum!.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: "0x2105",
              chainName: "Base",
              nativeCurrency: {
                name: "Ethereum",
                symbol: "ETH",
                decimals: 18,
              },
              rpcUrls: ["https://mainnet.base.org"],
              blockExplorerUrls: ["https://basescan.org"],
            },
          ],
        })
      })
    } else {
      throw err
    }
  }

  updateWalletState({ chainId: BASE_CHAIN_ID })
  return walletState
}

// ── Wallet: Handle Events ───────────────────────────
function handleWalletEvent(message: any) {
  if (message.event === "accountsChanged") {
    const accounts = message.data as string[]
    if (accounts.length === 0) {
      updateWalletState(DEFAULT_WALLET_STATE)
    } else {
      updateWalletState({ address: accounts[0] })
    }
  }

  if (message.event === "chainChanged") {
    const chainId = parseInt(message.data, 16)
    updateWalletState({ chainId })
  }
}

// ── dApp Safety Check ───────────────────────────────
async function handleCheckDapp(url: string): Promise<{ level: SafetyLevel; reason?: string }> {
  if (!url) return { level: "unknown" }

  let hostname: string
  try {
    hostname = new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return { level: "unknown" }
  }

  // Skip non-http pages
  if (!url.startsWith("http")) {
    return { level: "unknown" }
  }

  // Check cache first
  const cached = safetyCache.get(hostname)
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return { level: cached.level }
  }

  // ── Step 1: Local blacklist check (instant, works offline) ──
  const isLocalScam = KNOWN_SCAM_DOMAINS.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  )
  if (isLocalScam) {
    const result = { level: "danger" as SafetyLevel, reason: "This domain is in the known scam blacklist" }
    safetyCache.set(hostname, { level: "danger", timestamp: Date.now() })
    return result
  }

  // ── Step 2: Local safelist check ──
  const isLocalSafe = KNOWN_SAFE_DOMAINS.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  )
  if (isLocalSafe) {
    safetyCache.set(hostname, { level: "safe", timestamp: Date.now() })
    return { level: "safe" }
  }

  // ── Step 3: GoPlus API check (online, real-time) ──
  try {
    const encodedUrl = encodeURIComponent(url)
    const response = await fetch(`${GOPLUS_PHISHING_API}?url=${encodedUrl}`)

    if (!response.ok) {
      // API error — site is not verified, show warning
      safetyCache.set(hostname, { level: "warning", timestamp: Date.now() })
      return { level: "warning", reason: "This site is not in our verified list. Could not verify with security API." }
    }

    const data = await response.json()

    if (data?.result?.phishing_site === 1) {
      safetyCache.set(hostname, { level: "danger", timestamp: Date.now() })
      return { level: "danger", reason: "GoPlus Security has flagged this site as a phishing site" }
    }

    // Not flagged by GoPlus, but also NOT in our verified safe list → warning
    safetyCache.set(hostname, { level: "warning", timestamp: Date.now() })
    return {
      level: "warning",
      reason: "This site is not in our verified dApp list. Always verify the URL before connecting your wallet."
    }
  } catch {
    // Network error (offline) — not in safe list = warning
    safetyCache.set(hostname, { level: "warning", timestamp: Date.now() })
    return {
      level: "warning",
      reason: "This site is not verified. Could not reach security API to check."
    }
  }
}

console.log("🛡️ WALLO background service loaded")
