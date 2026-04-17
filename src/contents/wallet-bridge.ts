/**
 * WALLO Wallet Bridge — Content Script (ISOLATED world)
 *
 * Lightweight content script that:
 * - Listens for wallet events (accountsChanged, chainChanged) from the page
 * - Forwards them to the background service worker
 *
 * Note: Wallet RPC calls are now handled directly by background.ts
 * using chrome.scripting.executeScript({ world: "MAIN" })
 */
import type { PlasmoCSConfig } from "plasmo"

import { MSG } from "@/constants"

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"],
  run_at: "document_start",
}

async function setupWalletEventForwarding() {
  try {
    await chrome.runtime.sendMessage({
      type: MSG.INPAGE_REQUEST,
      action: "INIT_WALLET_EVENT_BRIDGE",
    })
  } catch {
    // Background may restart during navigation; this is non-fatal.
  }
}

// Listen for wallet events forwarded from MAIN world
window.addEventListener("wallo-wallet-event", ((event: CustomEvent) => {
  const { event: eventName, data } = event.detail

  chrome.runtime.sendMessage({
    type: MSG.INPAGE_EVENT,
    event: eventName,
    data: data,
  }).catch(() => {
    // Background may not be ready, ignore
  })
}) as EventListener)

// Setup event forwarding
setupWalletEventForwarding()

console.log("🛡️ WALLO wallet bridge loaded")
