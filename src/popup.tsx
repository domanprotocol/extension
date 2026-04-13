/**
 * WALLO Popup — Main Extension UI
 *
 * Communicates with background service worker via chrome.runtime.sendMessage.
 * Wallet state is persisted in chrome.storage.local.
 * Styled with Tailwind CSS.
 */
import { useEffect, useState } from "react"

import { BASE_CHAIN_ID, MSG, type WalletState, DEFAULT_WALLET_STATE } from "./constants"

import "./style.css"

type ConnectionStatus = "idle" | "connecting" | "error"

function Popup() {
  const [wallet, setWallet] = useState<WalletState>(DEFAULT_WALLET_STATE)
  const [status, setStatus] = useState<ConnectionStatus>("idle")
  const [errorMsg, setErrorMsg] = useState("")

  // Load persisted wallet state on mount
  useEffect(() => {
    chrome.storage.local.get("walletState", (result) => {
      if (result.walletState) {
        setWallet(result.walletState)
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
    }

    chrome.storage.onChanged.addListener(handleStorageChange)
    return () => chrome.storage.onChanged.removeListener(handleStorageChange)
  }, [])

  const connectWallet = async () => {
    setStatus("connecting")
    setErrorMsg("")

    try {
      const response = await chrome.runtime.sendMessage({
        type: MSG.CONNECT_WALLET,
      })

      if (response?.error) {
        setErrorMsg(response.error)
        setStatus("error")
        return
      }

      if (response?.connected) {
        setWallet(response)
        setStatus("idle")

        // Auto-switch to Base if wrong network
        if (response.chainId !== BASE_CHAIN_ID) {
          switchToBase()
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to connect wallet")
      setStatus("error")
    }
  }

  const switchToBase = async () => {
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
    await chrome.runtime.sendMessage({ type: MSG.DISCONNECT_WALLET })
    setWallet(DEFAULT_WALLET_STATE)
    setStatus("idle")
    setErrorMsg("")
  }

  const shortAddress = wallet.address
    ? `${wallet.address.slice(0, 6)}...${wallet.address.slice(-4)}`
    : ""

  const isOnBase = wallet.chainId === BASE_CHAIN_ID

  return (
    <div className="w-[360px] min-h-[480px] bg-wallo-bg text-white font-sans flex flex-col overflow-hidden">
      {/* ── Header ──────────────────────────────── */}
      <div className="wallo-gradient px-5 py-4 flex items-center justify-between relative overflow-hidden">
        {/* Decorative circle */}
        <div className="absolute -top-1/2 -right-[20%] w-[120px] h-[120px] bg-white/[0.06] rounded-full" />

        <div className="flex items-center gap-2.5 z-10">
          <span className="text-2xl drop-shadow-md">🛡️</span>
          <div>
            <h1 className="text-xl font-extrabold tracking-wider leading-none">WALLO</h1>
            <p className="text-[11px] opacity-70 font-medium mt-0.5">Security Layer for Base</p>
          </div>
        </div>
        <span className="text-[10px] bg-white/15 px-2 py-0.5 rounded-full font-semibold z-10 backdrop-blur-sm">
          v0.1
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col gap-3">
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
                className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                  isOnBase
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

        {/* ── Protection Status ─────────────────── */}
        <div className="bg-wallo-card border border-wallo-border rounded-xl px-4 py-3 flex items-center gap-2.5">
          <span className="text-lg">🛡️</span>
          <div className="flex-1 flex flex-col">
            <span className="text-[11px] text-wallo-muted font-medium">Protection</span>
            <span className="text-[13px] font-bold text-wallo-success">Active</span>
          </div>
          <span className="w-2 h-2 rounded-full bg-wallo-success shadow-[0_0_12px_rgba(52,199,89,0.5)] animate-pulse-glow" />
        </div>

        {/* ── Menu ──────────────────────────────── */}
        <div className="flex flex-col gap-1">
          {([
            {
              icon: "🔒",
              label: "Transaction Protection",
              desc: "Intercept & analyze transactions",
              tag: "HIGH" as const,
            },
            {
              icon: "🏷️",
              label: "Address Tagging",
              desc: "Community-powered address labels",
              tag: "HIGH" as const,
            },
            {
              icon: "🔍",
              label: "Contract Scanner",
              desc: "Scan smart contracts for risks",
              tag: "MEDIUM" as const,
            },
            {
              icon: "⚙️",
              label: "Settings",
              desc: "Configure protection preferences",
              tag: null,
            },
          ] as const).map((item) => (
            <button
              key={item.label}
              id={`menu-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
              className="w-full text-left px-3.5 py-3 bg-transparent border border-transparent text-white
                         text-[13px] cursor-pointer rounded-lg flex items-center gap-2.5 font-sans
                         transition-all duration-150 hover:bg-wallo-hover hover:border-wallo-border group">
              <span className="text-lg flex-shrink-0">{item.icon}</span>
              <div className="flex-1 flex flex-col">
                <span className="font-semibold text-[13px]">{item.label}</span>
                <span className="text-[11px] text-wallo-muted mt-px">{item.desc}</span>
              </div>
              {item.tag && (
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded tracking-wide flex-shrink-0 ${
                    item.tag === "HIGH"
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
      </div>

      {/* ── Footer ──────────────────────────────── */}
      <div className="px-4 py-3 text-center text-[10px] text-wallo-muted border-t border-wallo-border flex items-center justify-center gap-1">
        <span>Powered by Base</span>
        <span className="opacity-40">•</span>
        <span>Team Butuh Uwang</span>
      </div>
    </div>
  )
}

export default Popup
