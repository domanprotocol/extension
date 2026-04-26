import { useEffect, useState } from "react"

import "./style.css"

function IndexOptions() {
  const [protectionEnabled, setProtectionEnabled] = useState(true)
  const [showWarnings, setShowWarnings] = useState(true)
  const [showActiveTag, setShowActiveTag] = useState(true)
  const [riskThreshold, setRiskThreshold] = useState(65)
  const [status, setStatus] = useState("Saved")

  useEffect(() => {
    chrome.storage.local.get([
      "walloProtectionEnabled",
      "walloShowWarnings",
      "walloShowActiveTag",
      "walloRiskThreshold",
    ], (result) => {
      if (typeof result.walloProtectionEnabled === "boolean") {
        setProtectionEnabled(result.walloProtectionEnabled)
      }
      if (typeof result.walloShowWarnings === "boolean") {
        setShowWarnings(result.walloShowWarnings)
      }
      if (typeof result.walloShowActiveTag === "boolean") {
        setShowActiveTag(result.walloShowActiveTag)
      }
      if (typeof result.walloRiskThreshold === "number") {
        setRiskThreshold(result.walloRiskThreshold)
      }
    })
  }, [])

  const saveSettings = async () => {
    setStatus("Saving...")
    await chrome.storage.local.set({
      walloProtectionEnabled: protectionEnabled,
      walloShowWarnings: showWarnings,
      walloShowActiveTag: showActiveTag,
      walloRiskThreshold: riskThreshold,
    })
    setStatus("Saved")
  }

  return (
    <div className="min-h-screen bg-wallo-bg text-[#ededed] font-sans">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">DOMAN Settings</h1>
          <p className="text-sm text-wallo-muted mt-1">Security preferences for popup and automatic dApp protection.</p>
        </div>

        <div className="bg-wallo-card border border-wallo-border rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-6">
            <div>
              <h2 className="text-base font-semibold">Transaction Protection</h2>
              <p className="text-xs text-wallo-muted mt-1">Enable automatic transaction interception and risk analysis.</p>
            </div>
            <button
              onClick={() => setProtectionEnabled((v) => !v)}
              className={`min-w-[92px] px-4 py-2 rounded-full text-xs font-bold transition-all duration-150 ${protectionEnabled
                  ? "bg-wallo-success/20 border border-wallo-success/40 text-wallo-success"
                  : "bg-zinc-500/15 border border-zinc-500/35 text-zinc-300"
                }`}>
              {protectionEnabled ? "Enabled" : "Disabled"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-6">
            <div>
              <h2 className="text-base font-semibold">Inline Warnings</h2>
              <p className="text-xs text-wallo-muted mt-1">Show warning banner automatically before risky wallet interaction.</p>
            </div>
            <button
              onClick={() => setShowWarnings((v) => !v)}
              className={`min-w-[92px] px-4 py-2 rounded-full text-xs font-bold transition-all duration-150 ${showWarnings
                  ? "bg-wallo-success/20 border border-wallo-success/40 text-wallo-success"
                  : "bg-zinc-500/15 border border-zinc-500/35 text-zinc-300"
                }`}>
              {showWarnings ? "Enabled" : "Disabled"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-6">
            <div>
              <h2 className="text-base font-semibold">DOMAN Active Tag</h2>
              <p className="text-xs text-wallo-muted mt-1">Show compact status chip on dApp pages after API check finishes.</p>
            </div>
            <button
              onClick={() => setShowActiveTag((v) => !v)}
              className={`min-w-[92px] px-4 py-2 rounded-full text-xs font-bold transition-all duration-150 ${showActiveTag
                  ? "bg-wallo-success/20 border border-wallo-success/40 text-wallo-success"
                  : "bg-zinc-500/15 border border-zinc-500/35 text-zinc-300"
                }`}>
              {showActiveTag ? "Enabled" : "Disabled"}
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Risk Threshold</h2>
              <span className="font-mono text-sm text-wallo-primary">{riskThreshold}</span>
            </div>
            <p className="text-xs text-wallo-muted mt-1">Minimum score for elevated warning state.</p>
            <input
              type="range"
              min={30}
              max={95}
              step={1}
              value={riskThreshold}
              onChange={(e) => setRiskThreshold(Number(e.target.value))}
              className="w-full mt-3 accent-wallo-primary"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <span className="text-xs text-wallo-muted">{status}</span>
          <button
            onClick={saveSettings}
            className="px-5 py-2.5 rounded-full bg-wallo-primary text-black text-sm font-bold hover:bg-wallo-primary-dark transition-colors duration-150">
            Save Settings
          </button>
        </div>
      </div>
    </div>
  )
}

export default IndexOptions