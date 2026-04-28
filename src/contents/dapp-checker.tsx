/**
 * DOMAN dApp Safety Checker — Content Script
 *
 * Only activates on dApp pages. Checks against:
 * 1. Local known-scam blacklist (instant, offline)
 * 2. GoPlus Security Phishing API (real-time)
 *
 * Shows a warning/danger banner when a site is flagged.
 */
import cssText from "data-text:~style.css"
import type { PlasmoCSConfig, PlasmoGetStyle } from "plasmo"
import { useEffect, useState } from "react"

import { MSG, type SafetyLevel } from "@/constants"
import { cn } from "@/utils/cn"
import { detectDApp } from "@/utils/detect-dapp"

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"],
  run_at: "document_idle",
}

export const getStyle: PlasmoGetStyle = () => {
  const style = document.createElement("style")
  style.textContent =
    cssText +
    `
    @import url("https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap");

    @keyframes doman-slide-down {
      from { transform: translateY(-100%); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }

    @keyframes doman-slide-up {
      from { transform: translateY(100%); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }

    .doman-animate-slide-up {
      animation: doman-slide-up 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .doman-banner-danger {
      background: linear-gradient(to right, rgba(239, 68, 68, 0.16), rgba(239, 68, 68, 0.08));
      border-bottom: 1px solid rgba(239, 68, 68, 0.35);
    }

    .doman-banner-warning {
      background: linear-gradient(to right, rgba(234, 179, 8, 0.16), rgba(234, 179, 8, 0.08));
      border-bottom: 1px solid rgba(234, 179, 8, 0.35);
    }

    .doman-badge {
      background: #141414;
      border: 1px solid #222222;
      color: #beff00;
      font-family: "Geist Mono", Consolas, monospace;
    }

    .doman-close-btn {
      background: #141414;
      border: 1px solid #222222;
    }

    .doman-close-btn:hover {
      background: #1a1a1a;
    }
  `
  return style
}

function DappChecker() {
  const [safetyLevel, setSafetyLevel] = useState<SafetyLevel | null>(null)
  const [reason, setReason] = useState<string>("")
  const [dismissed, setDismissed] = useState(false)
  const [isDApp, setIsDApp] = useState(false)
  const [showWarnings, setShowWarnings] = useState(true)
  const [protectionEnabled, setProtectionEnabled] = useState(true)

  useEffect(() => {
    chrome.storage.local.get(["domanShowWarnings", "domanProtectionEnabled"], (result) => {
      if (typeof result.domanShowWarnings === "boolean") {
        setShowWarnings(result.domanShowWarnings)
      }
      if (typeof result.domanProtectionEnabled === "boolean") {
        setProtectionEnabled(result.domanProtectionEnabled)
      }
    })

    const onStorageChanged = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area !== "local") return
      if (changes.domanShowWarnings) {
        setShowWarnings(!!changes.domanShowWarnings.newValue)
      }
      if (changes.domanProtectionEnabled) {
        setProtectionEnabled(!!changes.domanProtectionEnabled.newValue)
      }
    }

    chrome.storage.onChanged.addListener(onStorageChanged)

    const detected = detectDApp()
    setIsDApp(detected)
    if (detected) {
      checkCurrentSite()
    }

    return () => {
      chrome.storage.onChanged.removeListener(onStorageChanged)
    }
  }, [])

  async function checkCurrentSite() {
    const url = window.location.href
    if (!url.startsWith("http")) return

    try {
      const response = await chrome.runtime.sendMessage({
        type: MSG.CHECK_DAPP,
        url,
      })

      if (
        response?.level &&
        response.level !== "safe" &&
        response.level !== "unknown"
      ) {
        setSafetyLevel(response.level)
        setReason(response.reason || "")
      }
    } catch (err) {
      console.warn("DOMAN: Failed to check dApp safety", err)
    }
  }

  if (
    !isDApp ||
    !showWarnings ||
    !protectionEnabled ||
    !safetyLevel ||
    safetyLevel === "safe" ||
    safetyLevel === "unknown" ||
    dismissed
  ) {
    return null
  }

  const isDanger = safetyLevel === "danger"

  return (
    <div
      className={cn(
        "fixed bottom-4 right-4 z-[2147483647]",
        "w-[340px] max-w-[calc(100vw-24px)]",
        "flex items-start gap-3",
        "px-4 py-3 font-sans text-[#ededed]",
        "rounded-xl border shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-md",
        "doman-animate-slide-up transition-all duration-300",
        isDanger
          ? "doman-banner-danger border-red-400/40"
          : "doman-banner-warning border-amber-300/40"
      )}>
      <span className="text-xl flex-shrink-0 mt-0.5">
        {isDanger ? "🚨" : "⚠️"}
      </span>

      <div className="flex-1 leading-snug min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="doman-badge inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider flex-shrink-0">
            🛡️ DOMAN
          </span>
          <span className={`text-[10px] font-bold uppercase tracking-wide ${isDanger ? "text-doman-danger" : "text-doman-warning"}`}>
            {isDanger ? "Danger" : "Warning"}
          </span>
        </div>

        <div className="font-bold text-sm mb-0.5 text-white">
          {isDanger ? "Phishing / Scam Site Detected!" : "Proceed with Caution"}
        </div>
        <div className="font-normal text-xs text-[#b1b1b1]">
          {isDanger
            ? reason || "This site has been flagged as a phishing or scam site. Do NOT connect your wallet or sign any transactions."
            : reason || "This site has limited verification. Be careful before connecting your wallet."}
        </div>
      </div>

      <button
        className="doman-close-btn border-none text-white w-7 h-7 rounded-lg cursor-pointer flex items-center justify-center text-base flex-shrink-0 transition-colors duration-200"
        onClick={() => setDismissed(true)}
        title="Dismiss warning">
        ✕
      </button>
    </div>
  )
}

export default DappChecker
