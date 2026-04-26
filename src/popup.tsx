/**
 * DOMAN Popup — Main Extension UI
 *
 * Communicates with background service worker via chrome.runtime.sendMessage.
 * Wallet state is persisted in chrome.storage.local.
 * Styled with Tailwind CSS.
 */
import { useEffect, useState } from "react"

import { BASE_CHAIN_ID, MSG, type WalletState, DEFAULT_WALLET_STATE } from "./constants"

import "./style.css"

type ConnectionStatus = "idle" | "connecting" | "error"
type PageSafety = "safe" | "warning" | "danger" | "unknown"
type MenuPanel = "address-check" | "address-tagging"

interface AddressResult {
  input?: string
  inputType?: "address" | "ens" | "domain"
  address?: string
  resolvedAddress?: string
  name?: string | null
  status?: "LEGIT" | "SCAM" | "SUSPICIOUS" | "UNKNOWN"
  riskScore?: number
  riskLevel?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  category?: string
  reportCount?: number
  isVerified?: boolean
  tags?: Array<string | { tag?: string }>
}

type AddressTagType = "scammer" | "suspicious" | "verified" | "bot" | "personal"

interface AddressTag {
  id?: string
  address: string
  tag: string
  label?: string
  evidence?: string
  submittedBy?: string
  votesUp?: number
  votesDown?: number
  createdAt?: string
}

interface ContractScanCheck {
  key: string
  label: string
  status: "safe" | "warning" | "danger" | "unknown"
  reason: string
}

interface ContractScanResult {
  address: string
  riskScore: number
  level: "safe" | "warning" | "danger" | "unknown"
  checks: ContractScanCheck[]
  source?: "api"
}

const TAG_OPTIONS: Array<{ value: AddressTagType; label: string }> = [
  { value: "scammer", label: "Scammer" },
  { value: "suspicious", label: "Suspicious" },
  { value: "verified", label: "Verified" },
  { value: "bot", label: "Bot" },
  { value: "personal", label: "Personal" },
]

function Popup() {
  const hasChrome = typeof chrome !== "undefined"
  const hasStorageApi = hasChrome && !!chrome.storage?.local
  const hasMessagingApi = hasChrome && !!chrome.runtime?.sendMessage
  const hasTabsApi = hasChrome && !!chrome.tabs?.query
  const hasOptionsApi = hasChrome && !!chrome.runtime?.openOptionsPage

  const [wallet, setWallet] = useState<WalletState>(DEFAULT_WALLET_STATE)
  const [status, setStatus] = useState<ConnectionStatus>("idle")
  const [errorMsg, setErrorMsg] = useState("")
  const [checkAddressInput, setCheckAddressInput] = useState("")
  const [tagAddressInput, setTagAddressInput] = useState("")
  const [checkingAddress, setCheckingAddress] = useState(false)
  const [addressError, setAddressError] = useState("")
  const [addressResult, setAddressResult] = useState<AddressResult | null>(null)
  const [addressTags, setAddressTags] = useState<AddressTag[]>([])
  const [tagType, setTagType] = useState<AddressTagType>("suspicious")
  const [tagLabel, setTagLabel] = useState("")
  const [tagEvidence, setTagEvidence] = useState("")
  const [submittingTag, setSubmittingTag] = useState(false)
  const [tagMessage, setTagMessage] = useState("")
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scannerLoading, setScannerLoading] = useState(false)
  const [scannerError, setScannerError] = useState("")
  const [scannerResult, setScannerResult] = useState<ContractScanResult | null>(null)
  const [pageSafety, setPageSafety] = useState<PageSafety>("unknown")
  const [pageReason, setPageReason] = useState("")
  const [stats, setStats] = useState({ scamCount: 0, checkCount: 0 })
  const [contextError, setContextError] = useState("")
  const [protectionEnabled, setProtectionEnabled] = useState(true)
  const [menuFeedback, setMenuFeedback] = useState("")
  const [activePanel, setActivePanel] = useState<MenuPanel>("address-check")

  // Load persisted wallet state on mount
  useEffect(() => {
    if (!hasStorageApi) {
      setContextError("DOMAN extension API is not available. Open this UI from the browser extension popup.")
      return
    }

    chrome.storage.local.get("walletState", (result) => {
      if (result.walletState) {
        setWallet(result.walletState)
      }

      if (typeof result.walloProtectionEnabled === "boolean") {
        setProtectionEnabled(result.walloProtectionEnabled)
      }
    })

    // Listen for wallet state changes from background
    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area === "local" && changes.walletState) {
        setWallet(changes.walletState.newValue || DEFAULT_WALLET_STATE)
      }

      if (area === "local" && changes.walloProtectionEnabled) {
        setProtectionEnabled(!!changes.walloProtectionEnabled.newValue)
      }
    }

    chrome.storage.onChanged.addListener(handleStorageChange)
    return () => chrome.storage.onChanged.removeListener(handleStorageChange)
  }, [hasStorageApi])

  useEffect(() => {
    if (!hasMessagingApi) return
    loadPageStatus()
    loadStats()
  }, [hasMessagingApi])

  useEffect(() => {
    if (wallet.address && !tagAddressInput) {
      setTagAddressInput(wallet.address)
    }
  }, [wallet.address, tagAddressInput])

  const connectWallet = async () => {
    if (!hasMessagingApi) {
      setStatus("error")
      setErrorMsg("Extension messaging is unavailable in this context")
      return
    }

    setStatus("connecting")
    setErrorMsg("")

    try {
      const response = await chrome.runtime.sendMessage({
        type: MSG.CONNECT_WALLET,
      })

      if (response?.error) {
        setStatus("error")
        setErrorMsg(response.error)
        return
      }

      setWallet(response || DEFAULT_WALLET_STATE)
      setStatus("idle")
    } catch (err: any) {
      setStatus("error")
      setErrorMsg(err.message || "Failed to connect wallet")
    }
  }

  const switchToBase = async () => {
    if (!hasMessagingApi) {
      setErrorMsg("Extension messaging is unavailable in this context")
      return
    }

    try {
      const response = await chrome.runtime.sendMessage({
        type: MSG.SWITCH_CHAIN,
      })
      if (response?.error) {
        setErrorMsg(response.error)
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to switch network")
    }
  }

  const disconnect = async () => {
    if (hasMessagingApi) {
      await chrome.runtime.sendMessage({ type: MSG.DISCONNECT_WALLET })
    }

    setWallet(DEFAULT_WALLET_STATE)
    setStatus("idle")
    setErrorMsg("")
  }

  const loadPageStatus = async () => {
    if (!hasMessagingApi || !hasTabsApi) return

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (!tab?.url) return

      const response = await chrome.runtime.sendMessage({
        type: MSG.GET_PAGE_STATUS,
        url: tab.url,
      })

      if (response?.success) {
        setPageSafety((response.safetyLevel || "unknown") as PageSafety)
        setPageReason(response.reason || "")
      }
    } catch {
      setPageSafety("unknown")
    }
  }

  const loadStats = async () => {
    if (!hasMessagingApi) return

    try {
      const response = await chrome.runtime.sendMessage({ type: MSG.GET_STATS })
      if (response?.success) {
        setStats({
          scamCount: Number(response.data?.scamCount || 0),
          checkCount: Number(response.data?.checkCount || 0),
        })
      }
    } catch {
      // Silent fallback to zeroed stats
    }
  }

  const loadAddressTags = async (candidateAddress: string) => {
    const normalizedAddress = candidateAddress.trim().toLowerCase()
    if (!/^0x[a-fA-F0-9]{40}$/.test(normalizedAddress)) {
      setAddressTags([])
      return
    }

    if (!hasMessagingApi) {
      setAddressTags([])
      return
    }

    try {
      const response = await chrome.runtime.sendMessage({
        type: MSG.GET_ADDRESS_TAGS,
        address: normalizedAddress,
      })

      if (response?.success) {
        setAddressTags(Array.isArray(response.data?.tags) ? response.data.tags : [])
        return
      }

      setAddressTags([])
      setTagMessage(response?.error || "Failed to load tags from API")
    } catch {
      setAddressTags([])
      setTagMessage("Failed to load tags from API")
    }
  }

  const checkAddress = async (candidateAddress?: string) => {
    if (!hasMessagingApi) {
      setAddressError("Extension messaging is unavailable in this context")
      return
    }

    const value = (candidateAddress || checkAddressInput).trim()
    setAddressError("")
    setTagMessage("")
    setAddressResult(null)
    setAddressTags([])

    if (!value) {
      setAddressError("Enter address, ENS, or domain first")
      return
    }

    setCheckingAddress(true)
    try {
      const response = await chrome.runtime.sendMessage({
        type: MSG.CHECK_ADDRESS,
        address: value,
      })

      if (!response?.success) {
        setAddressError(response?.error || "Address check failed")
        return
      }

      const resultData = response.data || null
      setAddressResult(resultData)

      const tagCandidate = (resultData?.resolvedAddress || resultData?.address || "").trim().toLowerCase()
      if (/^0x[a-fA-F0-9]{40}$/.test(tagCandidate)) {
        await loadAddressTags(tagCandidate)
      }
    } catch (err: any) {
      setAddressError(err.message || "Address check failed")
    } finally {
      setCheckingAddress(false)
    }
  }

  const submitAddressTag = async () => {
    if (!hasMessagingApi) {
      setTagMessage("Extension messaging is unavailable in this context")
      return
    }

    const targetAddress = tagAddressInput.trim()
    if (!/^0x[a-fA-F0-9]{40}$/.test(targetAddress)) {
      setTagMessage("Insert a valid address first")
      return
    }

    if (wallet.address && targetAddress.toLowerCase() === wallet.address.toLowerCase()) {
      setTagMessage("You cannot submit a community tag for your own address")
      return
    }

    setSubmittingTag(true)
    setTagMessage("")

    try {
      const response = await chrome.runtime.sendMessage({
        type: MSG.SUBMIT_ADDRESS_TAG,
        payload: {
          address: targetAddress,
          tag: tagType,
          label: tagLabel.trim() || undefined,
          evidence: tagEvidence.trim() || undefined,
          submittedBy: wallet.address || undefined,
        },
      })

      if (!response?.success) {
        setTagMessage(response?.error || "Failed to submit tag to API")
        return
      }

      setTagMessage("Tag submitted")
      setTagLabel("")
      setTagEvidence("")
      await loadAddressTags(targetAddress)
    } catch (err: any) {
      setTagMessage(err?.message || "Failed to submit tag to API")
    } finally {
      setSubmittingTag(false)
    }
  }

  const runContractScan = async (candidateAddress?: string) => {
    const targetAddress = (candidateAddress || checkAddressInput || tagAddressInput || wallet.address || "").trim().toLowerCase()
    if (!/^0x[a-fA-F0-9]{40}$/.test(targetAddress)) {
      setScannerError("Use a valid contract address first")
      setScannerOpen(true)
      return
    }

    if (!hasMessagingApi) {
      setScannerError("Extension messaging is unavailable in this context")
      setScannerOpen(true)
      return
    }

    setScannerOpen(true)
    setScannerLoading(true)
    setScannerError("")
    setScannerResult(null)

    try {
      const response = await chrome.runtime.sendMessage({
        type: MSG.SCAN_CONTRACT,
        address: targetAddress,
      })

      if (!response?.success) {
        setScannerError(response?.error || "Contract scan failed")
        return
      }

      setScannerResult(response.data || null)
    } catch (err: any) {
      setScannerError(err.message || "Contract scan failed")
    } finally {
      setScannerLoading(false)
    }
  }

  const openDashboard = async () => {
    if (!hasMessagingApi) {
      setMenuFeedback("Extension messaging is unavailable in this context")
      return
    }

    try {
      await chrome.runtime.sendMessage({ type: MSG.OPEN_DASHBOARD })
      setMenuFeedback("Opened dashboard for advanced analytics")
    } catch {
      setMenuFeedback("Failed to open dashboard")
    }
  }

  const toggleProtection = async () => {
    if (!hasStorageApi) {
      setMenuFeedback("Storage API unavailable in this context")
      return
    }

    const nextValue = !protectionEnabled
    await chrome.storage.local.set({ walloProtectionEnabled: nextValue })
    setProtectionEnabled(nextValue)
    setMenuFeedback(nextValue ? "Transaction Protection enabled" : "Transaction Protection paused")
  }

  const handleMenuAction = async (action: string) => {
    setMenuFeedback("")

    if (action === "address-check") {
      setActivePanel("address-check")
      return
    }

    if (action === "address-tagging") {
      setActivePanel("address-tagging")
      const targetAddress = wallet.address || tagAddressInput.trim() || checkAddressInput.trim()
      if (!targetAddress) {
        setMenuFeedback("Connect wallet or paste target address for tagging")
        return
      }

      setTagAddressInput(targetAddress)
      setMenuFeedback("Address Tagging ready")
      return
    }

    if (action === "contract-scanner") {
      const targetAddress = wallet.address || checkAddressInput.trim() || tagAddressInput.trim()
      if (!targetAddress) {
        setMenuFeedback("Connect wallet or paste an address first")
        return
      }

      setCheckAddressInput(targetAddress)
      await runContractScan(targetAddress)
      setMenuFeedback("Contract scanner opened")
      return
    }

    if (action === "dashboard") {
      await openDashboard()
      return
    }

    if (action === "settings") {
      if (!hasOptionsApi) {
        setMenuFeedback("Options page is unavailable")
        return
      }

      await chrome.runtime.openOptionsPage()
      setMenuFeedback("Opened settings page")
    }
  }

  const shortAddress = wallet.address
    ? `${wallet.address.slice(0, 6)}...${wallet.address.slice(-4)}`
    : ""

  const isOnBase = wallet.chainId === BASE_CHAIN_ID
  const pageLabel =
    pageSafety === "danger"
      ? "Danger"
      : pageSafety === "warning"
        ? "Warning"
        : pageSafety === "safe"
          ? "Safe"
          : "Unknown"

  const scannedTagNames = Array.isArray(addressResult?.tags)
    ? addressResult.tags
      .map((item) => (typeof item === "string" ? item : item?.tag || ""))
      .filter(Boolean)
    : addressTags.map((tag) => tag.tag).filter(Boolean)

  const trustScore = Math.max(0, 100 - Number(addressResult?.riskScore ?? 0))
  const trustLabel = trustScore >= 70 ? "Safe" : trustScore >= 40 ? "Caution" : "Danger"
  const trustVariantClass =
    trustScore >= 70
      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
      : trustScore >= 40
        ? "bg-amber-500/15 text-amber-200 border border-amber-500/35"
        : "bg-red-500/15 text-red-300 border border-red-500/35"

  return (
    <div className="w-[360px] min-h-[540px] bg-wallo-bg text-white font-sans flex flex-col overflow-hidden">
      {/* ── Header ──────────────────────────────── */}
      <div className="wallo-header-gradient px-5 py-4 flex items-center justify-between relative overflow-hidden border-b border-wallo-border">
        {/* Decorative circle */}
        <div className="absolute -top-1/2 -right-[20%] w-[120px] h-[120px] bg-white/[0.06] rounded-full" />

        <div className="flex items-center gap-2.5 z-10">
          <span className="text-2xl drop-shadow-md">🛡️</span>
          <div>
            <h1 className="text-xl font-extrabold tracking-wider leading-none">DOMAN</h1>
            <p className="text-[11px] opacity-70 font-medium mt-0.5">Security Layer for Base</p>
          </div>
        </div>
        <span className="text-[10px] bg-white/15 px-2 py-0.5 rounded-full font-semibold z-10 backdrop-blur-sm">
          v0.1
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col gap-3">
        {contextError && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-3">
            <p className="text-[11px] text-wallo-danger leading-relaxed">{contextError}</p>
          </div>
        )}

        {/* ── Current Page Status ───────────────── */}
        <div className="bg-wallo-card border border-wallo-border rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-wallo-muted uppercase tracking-wide font-semibold">
              Current Page
            </span>
            <span
              className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold ${pageSafety === "danger"
                ? "bg-red-500/15 text-wallo-danger border border-red-500/35"
                : pageSafety === "warning"
                  ? "bg-amber-500/15 text-wallo-warning border border-amber-500/35"
                  : pageSafety === "safe"
                    ? "bg-emerald-500/15 text-wallo-success border border-emerald-500/35"
                    : "bg-zinc-500/15 text-zinc-300 border border-zinc-500/35"
                }`}>
              {pageLabel}
            </span>
          </div>
          <p className="text-[11px] text-wallo-secondary mt-2 leading-relaxed">
            {pageReason || "DOMAN monitors active dApps, wallet actions, and known phishing indicators."}
          </p>
        </div>

        {/* ── Protection Status (Always Visible) ── */}
        <div className="bg-wallo-card border border-wallo-border rounded-xl px-4 py-3 flex items-center gap-3">
          <span className="text-lg">🛡️</span>
          <div className="flex-1 flex flex-col">
            <span className="text-[11px] text-wallo-muted font-medium">Protection</span>
            <span className={`text-[13px] font-bold ${protectionEnabled ? "text-wallo-success" : "text-wallo-warning"}`}>
              {protectionEnabled ? "Active" : "Paused"} • {stats.checkCount} checks
            </span>
          </div>
          <button
            onClick={toggleProtection}
            role="switch"
            aria-checked={protectionEnabled}
            aria-label="Toggle transaction protection"
            className={`relative inline-flex h-7 w-14 items-center rounded-full border p-1 transition-all duration-250 ${protectionEnabled
              ? "bg-emerald-500/30 border-emerald-400/55 shadow-[0_0_0_2px_rgba(52,199,89,0.12)]"
              : "bg-zinc-700/35 border-zinc-500/50"
              }`}>
            <span
              className={`absolute left-2 text-[9px] font-bold tracking-wide transition-opacity duration-200 ${protectionEnabled ? "text-emerald-100 opacity-100" : "opacity-0"}`}>
              ON
            </span>
            <span
              className={`absolute right-2 text-[9px] font-bold tracking-wide transition-opacity duration-200 ${!protectionEnabled ? "text-zinc-200 opacity-100" : "opacity-0"}`}>
              OFF
            </span>
            <span
              className={`relative z-10 h-5 w-5 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.35)] transition-transform duration-250 ${protectionEnabled ? "translate-x-7" : "translate-x-0"
                }`}
            />
          </button>
        </div>

        {/* ── Wallet Section ────────────────────── */}
        {!wallet.connected ? (
          <div className="bg-wallo-card border border-wallo-border rounded-xl p-6 text-center flex flex-col items-center gap-3">
            <span className="text-[32px] mb-1">🔗</span>
            <p className="text-[13px] text-wallo-secondary leading-relaxed">
              Connect your wallet to enable transaction protection
            </p>
            <button
              onClick={connectWallet}
              disabled={status === "connecting"}
              id="connect-wallet-btn"
              className="w-full py-3 px-4 wallo-gradient text-white rounded-lg text-sm font-semibold
                         flex items-center justify-center gap-2 transition-all duration-200
                         wallo-glow-blue hover:wallo-glow-blue-hover hover:-translate-y-0.5
                         active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none">
              {status === "connecting" ? (
                <>
                  <span className="wallo-spinner" />
                  Connecting...
                </>
              ) : (
                "Connect Wallet"
              )}
            </button>
            {status === "error" && (
              <p className="text-xs text-wallo-danger bg-red-500/10 px-3 py-2 rounded-lg w-full text-center">
                {errorMsg}
              </p>
            )}
          </div>
        ) : (
          <div className="bg-wallo-card border border-wallo-border rounded-xl p-4">
            {/* Header row */}
            <div className="flex justify-between items-center mb-2.5">
              <div className="text-xs text-wallo-muted flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-wallo-success shadow-[0_0_8px_rgba(52,199,89,0.5)] animate-pulse-glow inline-block" />
                Connected
              </div>
              <span
                className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${isOnBase
                  ? "bg-blue-500/10 text-wallo-primary"
                  : "bg-orange-500/10 text-wallo-warning"
                  }`}>
                {isOnBase ? "🔵 Base" : "⚠️ Wrong Network"}
              </span>
            </div>

            {/* Address */}
            <p className="text-base font-bold font-mono mb-3.5 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              {shortAddress}
            </p>

            {/* Switch network button */}
            {!isOnBase && (
              <button
                onClick={switchToBase}
                id="switch-network-btn"
                className="w-full py-2 px-4 bg-gradient-to-br from-wallo-warning to-amber-600 text-black
                           rounded-lg text-xs font-bold mb-2 transition-all duration-200
                           hover:shadow-[0_4px_16px_rgba(255,149,0,0.3)] active:scale-[0.98]">
                Switch to Base Network
              </button>
            )}

            {/* Disconnect button */}
            <button
              onClick={disconnect}
              id="disconnect-btn"
              className="w-full py-2 px-4 bg-transparent text-wallo-danger border border-red-500/30
                         rounded-lg text-xs font-semibold transition-all duration-200
                         hover:bg-red-500/10 hover:border-wallo-danger active:scale-[0.98]">
              Disconnect
            </button>
          </div>
        )}

        {/* ── Active Panel: Address Check ────────── */}
        {activePanel === "address-check" && (
          <div className="bg-wallo-card border border-wallo-border rounded-xl p-3.5">
            <span className="text-[11px] text-wallo-muted uppercase tracking-wide font-semibold">
              Address Check
            </span>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={checkAddressInput}
                onChange={(e) => setCheckAddressInput(e.target.value)}
                placeholder="Address, ENS, or domain"
                className="flex-1 bg-wallo-surface border border-wallo-border rounded-lg px-3 py-2.5
                         text-[12px] font-mono text-white outline-none focus:border-wallo-primary"
              />
              <button
                onClick={() => checkAddress()}
                disabled={checkingAddress}
                className="px-3 py-2.5 rounded-lg text-[12px] font-bold text-white wallo-gradient
                         transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed">
                {checkingAddress ? "..." : "Check"}
              </button>
            </div>

            <div className="mt-2 flex gap-2">
              <button
                onClick={() => {
                  if (wallet.address) {
                    setCheckAddressInput(wallet.address)
                    checkAddress(wallet.address).catch(() => {
                      // Keep UX smooth if API is unavailable.
                    })
                  }
                }}
                disabled={!wallet.address || checkingAddress}
                className="px-2.5 py-1.5 rounded-lg text-[10px] border border-wallo-border text-wallo-secondary hover:text-white hover:border-zinc-400/50 disabled:opacity-50 disabled:cursor-not-allowed">
                Use My Wallet Address
              </button>
              {!wallet.address && (
                <span className="text-[10px] text-wallo-muted self-center">Connect wallet to auto-fill your address</span>
              )}
            </div>

            {addressError && (
              <p className="text-[11px] text-wallo-danger mt-2">{addressError}</p>
            )}

            {addressResult && (
              <div className="mt-2.5 rounded-lg border border-wallo-border bg-black/20 p-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-wallo-muted">Trust Score</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${trustVariantClass}`}>
                    {trustScore}/100 · {trustLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-wallo-muted">Status</span>
                  <span className="font-semibold">{addressResult.status || "UNKNOWN"}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] mt-1">
                  <span className="text-wallo-muted">Risk Score</span>
                  <span className="font-semibold">{addressResult.riskScore ?? "-"}/100</span>
                </div>
                <div className="flex items-center justify-between text-[11px] mt-1">
                  <span className="text-wallo-muted">Risk Level</span>
                  <span className="font-semibold">{addressResult.riskLevel || "UNKNOWN"}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] mt-1">
                  <span className="text-wallo-muted">Category</span>
                  <span className="font-semibold">{addressResult.category || "UNKNOWN"}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] mt-1">
                  <span className="text-wallo-muted">Reports</span>
                  <span className="font-semibold">{addressResult.reportCount ?? 0}</span>
                </div>

                <p className="text-[10px] text-wallo-muted mt-2 break-all font-mono">
                  {addressResult.address || addressResult.input || "-"}
                </p>

                <div className="mt-2 border-t border-wallo-border/70 pt-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-wallo-muted">Scanned Tags</span>
                    <span className="font-semibold">{scannedTagNames.length}</span>
                  </div>

                  {scannedTagNames.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {scannedTagNames.slice(0, 8).map((tagName, index) => (
                        <span
                          key={`${tagName}-${index}`}
                          className="text-[10px] uppercase tracking-wide font-semibold px-2 py-0.5 rounded-full border border-wallo-border bg-wallo-surface text-wallo-secondary">
                          {tagName}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] text-wallo-muted mt-1">No tags found in scan result.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Active Panel: Address Tagging ─────── */}
        {activePanel === "address-tagging" && (
          <div className="bg-wallo-card border border-wallo-border rounded-xl p-3.5">
            <span className="text-[11px] text-wallo-muted uppercase tracking-wide font-semibold">
              Address Tagging
            </span>

            <div className="mt-2.5">
              <input
                type="text"
                value={tagAddressInput}
                onChange={(e) => setTagAddressInput(e.target.value)}
                placeholder="Address to tag (0x...)"
                className="w-full bg-wallo-surface border border-wallo-border rounded-lg px-3 py-2.5
                         text-[12px] font-mono text-white outline-none focus:border-wallo-primary"
              />
            </div>

            <div className="mt-2.5 rounded-lg border border-wallo-border bg-black/20 p-2.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={tagType}
                  onChange={(e) => setTagType(e.target.value as AddressTagType)}
                  className="bg-wallo-surface border border-wallo-border rounded-lg px-2 py-2 text-[11px] text-white outline-none focus:border-wallo-primary">
                  {TAG_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={tagLabel}
                  onChange={(e) => setTagLabel(e.target.value)}
                  maxLength={80}
                  placeholder="Label (optional)"
                  className="bg-wallo-surface border border-wallo-border rounded-lg px-2 py-2 text-[11px] text-white outline-none focus:border-wallo-primary"
                />
              </div>

              <textarea
                value={tagEvidence}
                onChange={(e) => setTagEvidence(e.target.value)}
                maxLength={260}
                rows={2}
                placeholder="Evidence URL or note (optional)"
                className="w-full resize-none bg-wallo-surface border border-wallo-border rounded-lg px-2.5 py-2 text-[11px] text-white outline-none focus:border-wallo-primary"
              />

              <button
                onClick={submitAddressTag}
                disabled={submittingTag}
                className="w-full py-2 rounded-lg text-[11px] font-bold text-black wallo-gradient disabled:opacity-60 disabled:cursor-not-allowed">
                {submittingTag ? "Submitting..." : "Submit Address Tag"}
              </button>

              {tagMessage && <p className="text-[10px] text-wallo-secondary">{tagMessage}</p>}
            </div>
          </div>
        )}

        {/* ── Menu ──────────────────────────────── */}
        <div className="flex flex-col gap-1">
          {([
            {
              action: "address-check",
              panel: "address-check" as MenuPanel,
              icon: "✅",
              label: "Address Check",
              desc: "Inspect risk and tags for an address",
              tag: null,
            },
            {
              action: "address-tagging",
              panel: "address-tagging" as MenuPanel,
              icon: "🏷️",
              label: "Address Tagging",
              desc: "Submit a community tag",
              tag: null,
            },
            {
              action: "contract-scanner",
              panel: null,
              icon: "🔍",
              label: "Contract Scanner",
              desc: "Scan smart contracts for risks",
              tag: "MEDIUM" as const,
            },
            {
              action: "settings",
              panel: null,
              icon: "⚙️",
              label: "Settings",
              desc: "Configure protection preferences",
              tag: null,
            },
            {
              action: "dashboard",
              panel: null,
              icon: "📊",
              label: "Open Dashboard",
              desc: "Advanced analytics, disputes, and governance",
              tag: null,
            },
          ] as const).map((item) => (
            <button
              key={item.label}
              onClick={() => handleMenuAction(item.action)}
              id={`menu-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
              className={`w-full text-left px-3.5 py-3 border text-white
                         text-[13px] cursor-pointer rounded-lg flex items-center gap-2.5 font-sans
                         transition-all duration-150 group ${item.panel && item.panel === activePanel
                  ? "bg-wallo-hover border-wallo-border"
                  : "bg-transparent border-transparent hover:bg-wallo-hover hover:border-wallo-border"
                }`}>
              <span className="text-lg flex-shrink-0">{item.icon}</span>
              <div className="flex-1 flex flex-col">
                <span className="font-semibold text-[13px]">{item.label}</span>
                <span className="text-[11px] text-wallo-muted mt-px">{item.desc}</span>
              </div>
              {item.tag && (
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded tracking-wide flex-shrink-0 ${item.tag === "HIGH"
                    ? "bg-red-500/10 text-wallo-danger"
                    : "bg-orange-500/10 text-wallo-warning"
                    }`}>
                  {item.tag}
                </span>
              )}
              <span className="text-wallo-muted text-base flex-shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white">
                ›
              </span>
            </button>
          ))}
        </div>

        {menuFeedback && (
          <div className="bg-wallo-card border border-wallo-border rounded-lg px-3 py-2">
            <p className="text-[11px] text-wallo-secondary">{menuFeedback}</p>
          </div>
        )}
      </div>

      {scannerOpen && (
        <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] z-50 flex items-end justify-center p-3">
          <div className="w-full max-h-[82%] overflow-hidden rounded-2xl border border-wallo-border bg-[#121212] shadow-[0_24px_50px_rgba(0,0,0,0.5)]">
            <div className="px-4 py-3 border-b border-wallo-border flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.08em] text-wallo-muted font-semibold">
                  Contract Scanner
                </p>
                <h3 className="text-[14px] font-bold text-white">Deep Risk Checks</h3>
              </div>
              <button
                onClick={() => setScannerOpen(false)}
                className="px-2.5 py-1 rounded-lg text-[11px] border border-wallo-border text-wallo-secondary hover:text-white hover:border-zinc-400/50">
                Close
              </button>
            </div>

            <div className="p-4 overflow-y-auto max-h-[360px] space-y-3">
              {scannerLoading && (
                <div className="rounded-xl border border-wallo-border bg-black/20 px-3 py-3 text-[12px] text-wallo-secondary">
                  Scanning contract permissions and risk patterns...
                </div>
              )}

              {!scannerLoading && scannerError && (
                <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-3 text-[12px] text-wallo-danger">
                  {scannerError}
                </div>
              )}

              {!scannerLoading && scannerResult && (
                <>
                  <div className="rounded-xl border border-wallo-border bg-black/20 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-wallo-muted uppercase tracking-wide">Risk Score</span>
                      <span className="text-[14px] font-bold text-white">{scannerResult.riskScore}/100</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-wallo-muted uppercase tracking-wide">Level</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${scannerResult.level === "danger"
                          ? "bg-red-500/15 text-red-300 border border-red-500/35"
                          : scannerResult.level === "warning"
                            ? "bg-amber-500/15 text-amber-200 border border-amber-500/35"
                            : scannerResult.level === "safe"
                              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
                              : "bg-zinc-500/15 text-zinc-300 border border-zinc-500/35"
                          }`}>
                        {scannerResult.level}
                      </span>
                    </div>
                    <p className="text-[10px] text-wallo-muted">
                      {scannerResult.address.slice(0, 8)}...{scannerResult.address.slice(-6)}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {scannerResult.checks.map((item) => (
                      <div key={item.key} className="rounded-lg border border-wallo-border bg-black/20 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[12px] font-semibold text-white">{item.label}</p>
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded-full uppercase tracking-wide font-bold ${item.status === "danger"
                              ? "bg-red-500/15 text-red-300 border border-red-500/35"
                              : item.status === "warning"
                                ? "bg-amber-500/15 text-amber-200 border border-amber-500/35"
                                : item.status === "safe"
                                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
                                  : "bg-zinc-500/15 text-zinc-300 border border-zinc-500/35"
                              }`}>
                            {item.status}
                          </span>
                        </div>
                        <p className="text-[10px] text-wallo-secondary mt-1">{item.reason}</p>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={openDashboard}
                    className="w-full py-2.5 rounded-lg text-[11px] font-bold text-white wallo-gradient">
                    Open Dashboard for Full Contract Report
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Footer ──────────────────────────────── */}
      <div className="px-4 py-3 text-center text-[10px] text-wallo-muted border-t border-wallo-border flex items-center justify-center gap-1">
        <span>Scam signals: {stats.scamCount}</span>
        <span className="opacity-40">•</span>
        <span>Powered by Base</span>
      </div>
    </div>
  )
}

export default Popup
