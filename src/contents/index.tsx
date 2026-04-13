/**
 * WALLO Content Script — Badge overlay
 *
 * Shows a small floating "WALLO Active" badge ONLY on dApp pages.
 * Uses dApp detection to avoid showing on regular websites.
 */
import type { PlasmoCSConfig } from "plasmo"
import { useEffect, useState } from "react"

import { detectDApp } from "@/utils/detect-dapp"

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"],
  run_at: "document_idle",
}

function WALLOContentScript() {
  const [isDApp, setIsDApp] = useState(false)

  useEffect(() => {
    // Detect if current page is a dApp
    const detected = detectDApp()
    setIsDApp(detected)

    if (detected) {
      console.log("🛡️ WALLO: dApp detected on", window.location.hostname)
    }
  }, [])

  if (!isDApp) return null

  return (
    <div
      style={{
        position: "fixed",
        bottom: "16px",
        right: "16px",
        zIndex: 2147483646,
        background: "linear-gradient(135deg, #0052ff, #0040cc)",
        color: "white",
        padding: "6px 12px",
        borderRadius: "10px",
        fontSize: "11px",
        fontWeight: 600,
        fontFamily: "'Inter', system-ui, sans-serif",
        boxShadow: "0 4px 16px rgba(0, 82, 255, 0.3)",
        display: "flex",
        alignItems: "center",
        gap: "4px",
        opacity: 0.85,
        transition: "opacity 0.2s ease",
        cursor: "default",
        userSelect: "none" as const,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.opacity = "1"
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.opacity = "0.85"
      }}>
      🛡️ WALLO Active
    </div>
  )
}

export default WALLOContentScript
