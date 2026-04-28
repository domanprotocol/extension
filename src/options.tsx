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
      "domanProtectionEnabled",
      "domanShowWarnings",
      "domanShowActiveTag",
      "domanRiskThreshold",
    ], (result) => {
      if (typeof result.domanProtectionEnabled === "boolean") {
        setProtectionEnabled(result.domanProtectionEnabled)
      }
      if (typeof result.domanShowWarnings === "boolean") {
        setShowWarnings(result.domanShowWarnings)
      }
      if (typeof result.domanShowActiveTag === "boolean") {
        setShowActiveTag(result.domanShowActiveTag)
      }
      if (typeof result.domanRiskThreshold === "number") {
        setRiskThreshold(result.domanRiskThreshold)
      }
    })
  }, [])

  const saveSettings = async () => {
    setStatus("Saving...")
    await chrome.storage.local.set({
      domanProtectionEnabled: protectionEnabled,
      domanShowWarnings: showWarnings,
      domanShowActiveTag: showActiveTag,
      domanRiskThreshold: riskThreshold,
    })
    setStatus("Saved")
  }

  return (
    <div className="min-h-screen bg-doman-bg text-[#ededed] font-sans">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">DOMAN Settings</h1>
          <p className="text-sm text-doman-muted mt-1">Security preferences for popup and automatic dApp protection.</p>
        </div>

        <div className="bg-doman-card border border-doman-border rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-6">
            <div>
              <h2 className="text-base font-semibold">Transaction Protection</h2>
              <p className="text-xs text-doman-muted mt-1">Enable automatic transaction interception and risk analysis.</p>
            </div>
            <button
              onClick={() => setProtectionEnabled((v) => !v)}
              className={`min-w-[92px] px-4 py-2 rounded-full text-xs font-bold transition-all duration-150 ${protectionEnabled
                  ? "bg-doman-success/20 border border-doman-success/40 text-doman-success"
                  : "bg-zinc-500/15 border border-zinc-500/35 text-zinc-300"
                }`}>
              {protectionEnabled ? "Enabled" : "Disabled"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-6">
            <div>
              <h2 className="text-base font-semibold">Inline Warnings</h2>
              <p className="text-xs text-doman-muted mt-1">Show warning banner automatically before risky wallet interaction.</p>
            </div>
            <button
              onClick={() => setShowWarnings((v) => !v)}
              className={`min-w-[92px] px-4 py-2 rounded-full text-xs font-bold transition-all duration-150 ${showWarnings
                  ? "bg-doman-success/20 border border-doman-success/40 text-doman-success"
                  : "bg-zinc-500/15 border border-zinc-500/35 text-zinc-300"
                }`}>
              {showWarnings ? "Enabled" : "Disabled"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-6">
            <div>
              <h2 className="text-base font-semibold">DOMAN Active Tag</h2>
              <p className="text-xs text-doman-muted mt-1">Show compact status chip on dApp pages after API check finishes.</p>
            </div>
            <button
              onClick={() => setShowActiveTag((v) => !v)}
              className={`min-w-[92px] px-4 py-2 rounded-full text-xs font-bold transition-all duration-150 ${showActiveTag
                  ? "bg-doman-success/20 border border-doman-success/40 text-doman-success"
                  : "bg-zinc-500/15 border border-zinc-500/35 text-zinc-300"
                }`}>
              {showActiveTag ? "Enabled" : "Disabled"}
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Risk Threshold</h2>
              <span className="font-mono text-sm text-doman-primary">{riskThreshold}</span>
            </div>
            <p className="text-xs text-doman-muted mt-1">Minimum score for elevated warning state.</p>
            <input
              type="range"
              min={30}
              max={95}
              step={1}
              value={riskThreshold}
              onChange={(e) => setRiskThreshold(Number(e.target.value))}
              className="w-full mt-3 accent-doman-primary"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <span className="text-xs text-doman-muted">{status}</span>
          <button
            onClick={saveSettings}
            className="px-5 py-2.5 rounded-full bg-doman-primary text-black text-sm font-bold hover:bg-doman-primary-dark transition-colors duration-150">
            Save Settings
          </button>
        </div>
      </div>
    </div>
  )
}

export default IndexOptions