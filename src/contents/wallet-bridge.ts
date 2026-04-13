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

// ── Setup wallet event forwarding ────────────────────
// We inject a small event listener setup script via a script element
// that uses chrome.runtime.getURL to remain CSP-compliant.

function setupWalletEventForwarding() {
  // Create a script that listens for wallet events in MAIN world
  // and forwards them via CustomEvent (which content scripts CAN listen to)
  const script = document.createElement("script")
  script.setAttribute("data-wallo", "event-bridge")

  // Use a blob URL to avoid inline script CSP issues
  const code = `
    (function() {
      if (!window.ethereum) {
        var attempts = 0;
        var interval = setInterval(function() {
          attempts++;
          if (window.ethereum) {
            clearInterval(interval);
            attachListeners();
          } else if (attempts > 50) {
            clearInterval(interval);
          }
        }, 100);
      } else {
        attachListeners();
      }

      function attachListeners() {
        window.ethereum.on('accountsChanged', function(accounts) {
          window.dispatchEvent(new CustomEvent('wallo-wallet-event', {
            detail: { event: 'accountsChanged', data: accounts }
          }));
        });
        window.ethereum.on('chainChanged', function(chainId) {
          window.dispatchEvent(new CustomEvent('wallo-wallet-event', {
            detail: { event: 'chainChanged', data: chainId }
          }));
        });
      }
    })();
  `

  const blob = new Blob([code], { type: "text/javascript" })
  script.src = URL.createObjectURL(blob)
  const target = document.head || document.documentElement
  target.prepend(script)

  // Clean up blob URL after script loads
  script.onload = () => {
    URL.revokeObjectURL(script.src)
    script.remove()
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
