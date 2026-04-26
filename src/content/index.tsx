import type { PlasmoCSConfig } from "plasmo"

export const config: PlasmoCSConfig = {
  matches: ["https://*.base.org/*", "https://app.uniswap.org/*", "https://*.coinbase.com/*"],
  run_at: "document_idle"
}

function DOMANContentScript() {
  return (
    <div style={{
      position: "fixed",
      bottom: "16px",
      right: "16px",
      zIndex: 99999,
      background: "#0052ff",
      color: "white",
      padding: "8px 14px",
      borderRadius: "12px",
      fontSize: "12px",
      fontWeight: 600,
      fontFamily: "system-ui, sans-serif",
      boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
    }}>
      🛡️ DOMAN Active
    </div>
  )
}

export default DOMANContentScript
