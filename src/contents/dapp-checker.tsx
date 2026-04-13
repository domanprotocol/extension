/**
 * WALLO dApp Safety Checker — Content Script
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
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

    @keyframes wallo-slide-down {
      from { transform: translateY(-100%); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }

    .wallo-animate-slide-down {
      animation: wallo-slide-down 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .wallo-banner-danger {
      background: linear-gradient(to right, #dc2626f2, #b91c1cf2);
      border-bottom: 2px solid #f8717166;
    }

    .wallo-banner-warning {
      background: linear-gradient(to right, #f59e0bf2, #d97706f2);
      border-bottom: 2px solid #fcd34d66;
    }

    .wallo-badge {
      background: rgba(255, 255, 255, 0.2);
    }

    .wallo-close-btn {
      background: rgba(255, 255, 255, 0.2);
    }

    .wallo-close-btn:hover {
      background: rgba(255, 255, 255, 0.35);
    }
  `
  return style
}

function DappChecker() {
  const [safetyLevel, setSafetyLevel] = useState<SafetyLevel | null>(null)
  const [reason, setReason] = useState<string>("")
  const [dismissed, setDismissed] = useState(false)
  const [isDApp, setIsDApp] = useState(false)

  useEffect(() => {
    const detected = detectDApp()
    setIsDApp(detected)
    if (detected) {
      checkCurrentSite()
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
      console.warn("WALLO: Failed to check dApp safety", err)
    }
  }

  if (
    !isDApp ||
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
        "fixed top-0 left-0 right-0 z-[2147483647]",
        "flex items-center justify-center gap-3",
        "px-5 py-3 font-sans text-sm font-semibold text-white",
        "shadow-[0_4px_24px_rgba(0,0,0,0.3)]",
        "wallo-animate-slide-down transition-all duration-300",
        isDanger ? "wallo-banner-danger" : "wallo-banner-warning"
      )}>
      <span className="text-xl flex-shrink-0">
        {isDanger ? "🚨" : "⚠️"}
      </span>

      <span className="wallo-badge inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider flex-shrink-0">
        🛡️ WALLO
      </span>

      <div className="flex-1 leading-snug">
        <div className="font-bold text-sm mb-0.5">
          {isDanger ? "Phishing / Scam Site Detected!" : "Proceed with Caution"}
        </div>
        <div className="font-normal text-xs opacity-90">
          {isDanger
            ? reason || "This site has been flagged as a phishing or scam site. Do NOT connect your wallet or sign any transactions."
            : reason || "This site has limited verification. Be careful before connecting your wallet."}
        </div>
      </div>

      <button
        className="wallo-close-btn border-none text-white w-7 h-7 rounded-lg cursor-pointer flex items-center justify-center text-base flex-shrink-0 transition-colors duration-200"
        onClick={() => setDismissed(true)}
        title="Dismiss warning">
        ✕
      </button>
    </div>
  )
}

export default DappChecker
