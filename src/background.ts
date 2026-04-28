/**
 * DOMAN Background Service Worker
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
import { checkAddressApi, checkDomainApi, getStatsApi, scanInputApi } from "@/utils/api"
import {
  type AddressTagType,
  getAddressTagsApi,
  scanContractApi,
  submitAddressTagApi,
  voteAddressTagApi,
} from "@/utils/api"

export { }

const hasStorageApi = typeof chrome !== "undefined" && !!chrome.storage?.local

// ── Wallet State ────────────────────────────────────
let walletState: WalletState = { ...DEFAULT_WALLET_STATE }

// Load persisted wallet state on startup
if (hasStorageApi) {
  chrome.storage.local.get("walletState", (result) => {
    if (result.walletState) {
      walletState = result.walletState
    }
  })
}

function updateWalletState(newState: Partial<WalletState>) {
  walletState = { ...walletState, ...newState }

  if (hasStorageApi) {
    chrome.storage.local.set({ walletState })
  }
}

// ── dApp Safety Cache ───────────────────────────────
const safetyCache = new Map<string, { level: SafetyLevel; reason?: string; timestamp: number }>()
const CACHE_TTL = 10 * 60 * 1000 // 10 minutes

const addressRegex = /^0x[a-fA-F0-9]{40}$/
const ALLOWED_TAGS: AddressTagType[] = ["scammer", "suspicious", "verified", "bot", "personal"]
const trackedDomains = new Set<string>()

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

    case MSG.DAPP_RESULT: {
      const level = (message.level || "unknown") as SafetyLevel
      setDappActionBadge(sender.tab?.id, level, message.hostname)
      sendResponse({ success: true })
      return false
    }

    case MSG.CHECK_ADDRESS: {
      handleCheckAddress(message.address)
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }))
      return true
    }

    case MSG.GET_ADDRESS_TAGS: {
      handleGetAddressTags(message.address)
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }))
      return true
    }

    case MSG.SUBMIT_ADDRESS_TAG: {
      handleSubmitAddressTag(message.payload)
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }))
      return true
    }

    case MSG.VOTE_ADDRESS_TAG: {
      handleVoteAddressTag(message.payload)
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }))
      return true
    }

    case MSG.SCAN_CONTRACT: {
      handleScanContract(message.address)
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }))
      return true
    }

    case MSG.OPEN_DASHBOARD: {
      handleOpenDashboard()
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }))
      return true
    }

    case MSG.CHECK_DOMAIN: {
      handleCheckDomain(message.domain)
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }))
      return true
    }

    case MSG.GET_PAGE_STATUS: {
      handleGetPageStatus(message.url)
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }))
      return true
    }

    case MSG.GET_STATS: {
      handleGetStats()
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }))
      return true
    }

    case MSG.CLEAR_CACHE: {
      safetyCache.clear()
      sendResponse({ success: true })
      return false
    }

    // ─── Wallet Events from Content Script ─────────
    case MSG.INPAGE_REQUEST: {
      if (message.action === "INIT_WALLET_EVENT_BRIDGE") {
        handleInitWalletEventBridge(sender.tab?.id)
          .then(() => sendResponse({ success: true }))
          .catch((err) => sendResponse({ success: false, error: err.message }))
        return true
      }
      return false
    }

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

async function handleInitWalletEventBridge(tabId?: number): Promise<void> {
  if (!tabId) return

  await chrome.scripting.executeScript({
    target: { tabId },
    world: "MAIN",
    func: () => {
      const marker = "__DOMAN_EVENT_BRIDGE_ATTACHED__"
      if ((window as any)[marker]) {
        return
      }

      ; (window as any)[marker] = true

      const attachListeners = () => {
        const provider = window.ethereum as any
        if (!provider || typeof provider.on !== "function") {
          return false
        }

        provider.on("accountsChanged", (accounts: string[]) => {
          window.dispatchEvent(
            new CustomEvent("doman-wallet-event", {
              detail: { event: "accountsChanged", data: accounts },
            })
          )
        })

        provider.on("chainChanged", (chainId: string) => {
          window.dispatchEvent(
            new CustomEvent("doman-wallet-event", {
              detail: { event: "chainChanged", data: chainId },
            })
          )
        })

        return true
      }

      if (attachListeners()) {
        return
      }

      let attempts = 0
      const interval = window.setInterval(() => {
        attempts += 1
        if (attachListeners() || attempts > 50) {
          window.clearInterval(interval)
        }
      }, 100)
    },
  })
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
    return { level: cached.level, reason: cached.reason }
  }

  // ── Step 1: Local blacklist (instant, offline) ──
  const isLocalScam = KNOWN_SCAM_DOMAINS.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  )
  if (isLocalScam) {
    safetyCache.set(hostname, { level: "danger", timestamp: Date.now() })
    return { level: "danger", reason: "Domain matched known scam blacklist." }
  }

  const isLocalSafe = KNOWN_SAFE_DOMAINS.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  )

  // ── Step 2: DOMAN API check (our database, primary source) ──
  let domanResult: { isScam?: boolean; riskScore?: number; category?: string } | null = null
  try {
    domanResult = await checkDomainApi(hostname)
    // Track visited dApp to our database
    trackDappVisit(hostname, domanResult).catch(() => {})
  } catch {
    domanResult = null
  }

  if (domanResult?.isScam) {
    safetyCache.set(hostname, { level: "danger", timestamp: Date.now() })
    return { level: "danger", reason: "DOMAN database flagged this domain as a scam." }
  }

  if (domanResult && !domanResult.isScam && (domanResult.riskScore ?? 0) < 40) {
    safetyCache.set(hostname, { level: "safe", timestamp: Date.now() })
    return { level: "safe" }
  }

  if (domanResult && (domanResult.riskScore ?? 0) >= 60) {
    safetyCache.set(hostname, { level: "warning", timestamp: Date.now() })
    return { level: "warning", reason: "DOMAN detected elevated risk for this domain. Proceed with caution." }
  }

  // If local safe list matched and DOMAN API had no concerns
  if (isLocalSafe) {
    safetyCache.set(hostname, { level: "safe", timestamp: Date.now() })
    return { level: "safe" }
  }

  // ── Step 3: GoPlus API check (secondary, phishing-specific) ──
  try {
    const encodedUrl = encodeURIComponent(url)
    const response = await fetch(`${GOPLUS_PHISHING_API}?url=${encodedUrl}`)

    if (!response.ok) throw new Error(`GoPlus API error: ${response.status}`)

    const data = await response.json()

    if (data?.result?.phishing_site === 1) {
      safetyCache.set(hostname, { level: "danger", timestamp: Date.now() })
      return { level: "danger", reason: "GoPlus Security has flagged this site as a phishing site." }
    }

    // GoPlus clean + DOMAN clean or local safe
    if (domanResult && !domanResult.isScam) {
      safetyCache.set(hostname, { level: "safe", timestamp: Date.now() })
      return { level: "safe" }
    }

    // GoPlus says not phishing but no DOMAN data
    safetyCache.set(hostname, { level: "warning", timestamp: Date.now() })
    return {
      level: "warning",
      reason: "Not in DOMAN verified dApp list. Stay cautious."
    }
  } catch {
    // GoPlus unreachable — rely on DOMAN + local
    if (domanResult && !domanResult.isScam) {
      safetyCache.set(hostname, { level: "safe", timestamp: Date.now() })
      return { level: "safe" }
    }

    safetyCache.set(hostname, { level: "warning", timestamp: Date.now() })
    return {
      level: "warning",
      reason: "Could not verify this site. Proceed with caution."
    }
  }
}

async function trackDappVisit(
  hostname: string,
  _domainData?: { isScam?: boolean; riskScore?: number; category?: string } | null
) {
  // Only scan once per session per domain — don't spam the server
  if (trackedDomains.has(hostname)) return
  trackedDomains.add(hostname)

  const checker = walletState.connected ? walletState.address : undefined
  try {
    await scanInputApi(hostname, checker || undefined)
  } catch {
    // Silent — tracking should not block UX
  }
}

function normalizeDomain(input: string): string {
  if (!input) return ""

  try {
    return new URL(input).hostname.replace(/^www\./, "")
  } catch {
    return input.replace(/^https?:\/\//, "").split("/")[0]?.replace(/^www\./, "") || ""
  }
}

function deriveRiskLevel(riskScore?: number): "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" {
  const normalizedScore = Number(riskScore ?? 0)

  if (normalizedScore >= 80) return "CRITICAL"
  if (normalizedScore >= 60) return "HIGH"
  if (normalizedScore >= 40) return "MEDIUM"
  return "LOW"
}

async function handleCheckAddress(input: string) {
  const normalizedInput = (input || "").trim()

  if (!normalizedInput) {
    throw new Error("Address, ENS, or domain is required")
  }

  const scanData = await scanInputApi(normalizedInput)
  const lookupAddress = (scanData.resolvedAddress || scanData.address || "").trim().toLowerCase()
  const shouldLookupDetails = scanData.inputType !== "domain" && addressRegex.test(lookupAddress)

  let addressDetails: Awaited<ReturnType<typeof checkAddressApi>> | null = null
  if (shouldLookupDetails) {
    try {
      addressDetails = await checkAddressApi(lookupAddress)
    } catch {
      addressDetails = null
    }
  }

  return {
    success: true,
    data: {
      input: normalizedInput,
      inputType: scanData.inputType,
      address: lookupAddress || scanData.address || normalizedInput,
      resolvedAddress: scanData.resolvedAddress,
      name: addressDetails?.name || null,
      status: addressDetails?.status || "UNKNOWN",
      riskScore: Number(scanData.riskScore ?? addressDetails?.riskScore ?? 0),
      riskLevel: scanData.riskLevel || deriveRiskLevel(scanData.riskScore),
      category: addressDetails?.category || "UNKNOWN",
      reportCount: Number(scanData.reportCount ?? addressDetails?.reportCount ?? 0),
      tags: Array.isArray(addressDetails?.tags) ? addressDetails.tags : [],
      isVerified: !!scanData.isVerified,
    },
  }
}

async function handleGetAddressTags(address: string) {
  const normalizedAddress = (address || "").trim().toLowerCase()

  if (!addressRegex.test(normalizedAddress)) {
    throw new Error("Invalid Ethereum address format")
  }

  const data = await getAddressTagsApi(normalizedAddress)
  return {
    success: true,
    source: "api",
    data: {
      address: normalizedAddress,
      tags: Array.isArray(data.tags) ? data.tags : [],
    },
  }
}

async function handleSubmitAddressTag(payload: {
  address?: string
  tag?: AddressTagType
  label?: string
  evidence?: string
  submittedBy?: string
}) {
  const normalizedAddress = (payload?.address || "").trim().toLowerCase()
  const tag = payload?.tag

  if (!addressRegex.test(normalizedAddress)) {
    throw new Error("Invalid Ethereum address format")
  }

  if (!tag || !ALLOWED_TAGS.includes(tag)) {
    throw new Error("Invalid tag type")
  }

  const normalizedSubmitter = (payload?.submittedBy || "").trim().toLowerCase()
  if (!addressRegex.test(normalizedSubmitter)) {
    throw new Error("Wallet connection required to submit a tag")
  }

  if (normalizedSubmitter === normalizedAddress) {
    throw new Error("Self-tagging is not allowed for community tags")
  }

  const normalizedLabel = (payload?.label || "").trim().slice(0, 80)
  const normalizedEvidence = (payload?.evidence || "").trim().slice(0, 260)

  const requestPayload = {
    address: normalizedAddress,
    tag,
    label: normalizedLabel || undefined,
    evidence: normalizedEvidence || undefined,
    submittedBy: normalizedSubmitter || undefined,
  }

  const data = await submitAddressTagApi(requestPayload)
  return { success: true, source: "api", data }
}

async function handleVoteAddressTag(payload: {
  address?: string
  tagId?: string
  tag?: AddressTagType
  vote?: "up" | "down"
}) {
  if (!walletState.connected || !walletState.address) {
    throw new Error("Wallet connection required to vote on tags")
  }

  const normalizedAddress = (payload?.address || "").trim().toLowerCase()
  const tag = payload?.tag
  const vote = payload?.vote

  if (!addressRegex.test(normalizedAddress)) {
    throw new Error("Invalid Ethereum address format")
  }

  if (!tag || !ALLOWED_TAGS.includes(tag)) {
    throw new Error("Invalid tag type")
  }

  if (vote !== "up" && vote !== "down") {
    throw new Error("Invalid vote type")
  }

  const data = await voteAddressTagApi({
    address: normalizedAddress,
    tagId: payload?.tagId,
    tag,
    vote,
  })
  return { success: true, source: "api", data }
}

async function handleScanContract(address: string) {
  const normalizedAddress = (address || "").trim().toLowerCase()

  if (!addressRegex.test(normalizedAddress)) {
    throw new Error("Invalid contract address format")
  }

  const data = await scanContractApi(normalizedAddress)
  return { success: true, source: "api", data }
}

async function handleOpenDashboard() {
  const url =
    (typeof process !== "undefined" ? process.env.PLASMO_PUBLIC_DASHBOARD_URL : undefined) ||
    "http://localhost:3000"

  await chrome.tabs.create({ url })
  return { success: true, url }
}

async function handleCheckDomain(domainInput: string) {
  const domain = normalizeDomain(domainInput)
  if (!domain) {
    throw new Error("Invalid domain")
  }

  const data = await checkDomainApi(domain)
  return { success: true, data }
}

async function handleGetPageStatus(url: string) {
  const domain = normalizeDomain(url)

  if (!domain) {
    return { success: false, error: "Invalid page URL" }
  }

  const dappSafety = await handleCheckDapp(`https://${domain}`)

  try {
    const domainApi = await checkDomainApi(domain)
    return {
      success: true,
      source: "api",
      domain,
      safetyLevel: dappSafety.level,
      reason: dappSafety.reason,
      isScam: !!domainApi.isScam,
      riskScore: domainApi.riskScore ?? null,
      category: domainApi.category ?? "UNKNOWN",
    }
  } catch {
    return {
      success: true,
      source: "local",
      domain,
      safetyLevel: dappSafety.level,
      reason: dappSafety.reason,
      isScam: dappSafety.level === "danger",
      riskScore: null,
      category: "UNKNOWN",
    }
  }
}

async function handleGetStats() {
  const data = await getStatsApi()
  return { success: true, data }
}

function setDappActionBadge(tabId: number | undefined, level: SafetyLevel, hostname?: string) {
  if (!chrome.action) return

  const scope = typeof tabId === "number" ? { tabId } : undefined

  if (level !== "unknown") {
    const badgeText = level === "danger" ? "RISK" : level === "warning" ? "WARN" : "ON"
    const badgeColor = level === "danger" ? "#ef4444" : level === "warning" ? "#f59e0b" : "#22c55e"

    chrome.action.setBadgeText({ text: badgeText, ...scope })
    chrome.action.setBadgeBackgroundColor({ color: badgeColor, ...scope })
    chrome.action.setTitle({
      title: hostname
        ? `DOMAN ${level.toUpperCase()} on ${hostname}. Click to open popup.`
        : `DOMAN ${level.toUpperCase()} on this dApp. Click to open popup.`,
      ...scope,
    })
    return
  }

  chrome.action.setBadgeText({ text: "", ...scope })
  chrome.action.setTitle({ title: "DOMAN — Community Security for Base", ...scope })
}

console.log("🛡️ DOMAN background service loaded")
