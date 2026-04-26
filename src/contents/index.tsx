/**
 * DOMAN Content Script — Badge overlay
 *
 * Shows a small floating "DOMAN Active" badge ONLY on dApp pages.
 * Uses dApp detection to avoid showing on regular websites.
 */
import type { PlasmoCSConfig } from "plasmo"
import { useEffect, useState } from "react"

import { MSG } from "@/constants"
import { detectDApp } from "@/utils/detect-dapp"

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"],
  run_at: "document_idle",
}

function DOMANContentScript() {
  const [isDApp, setIsDApp] = useState(false)
  const [showActiveTag, setShowActiveTag] = useState(true)
  const [protectionEnabled, setProtectionEnabled] = useState(true)
  const [safetyLevel, setSafetyLevel] = useState<"safe" | "warning" | "danger" | "unknown">("unknown")

  useEffect(() => {
    // Detect if current page is a dApp
    const detected = detectDApp()
    setIsDApp(detected)

    chrome.storage.local.get(["domanShowActiveTag", "domanProtectionEnabled"], (result) => {
      if (typeof result.domanShowActiveTag === "boolean") {
        setShowActiveTag(result.domanShowActiveTag)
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
      if (changes.domanShowActiveTag) {
        setShowActiveTag(!!changes.domanShowActiveTag.newValue)
      }
      if (changes.domanProtectionEnabled) {
        setProtectionEnabled(!!changes.domanProtectionEnabled.newValue)
      }
    }

    chrome.storage.onChanged.addListener(onStorageChanged)

    const publishDappResult = async () => {
      if (!detected) {
        setSafetyLevel("unknown")
        await chrome.runtime.sendMessage({
          type: MSG.DAPP_RESULT,
          detected: false,
          level: "unknown",
          hostname: window.location.hostname,
        })
        return
      }

      const safety = await chrome.runtime.sendMessage({
        type: MSG.CHECK_DAPP,
        url: window.location.href,
      })

      const level = (safety?.level || "unknown") as "safe" | "warning" | "danger" | "unknown"
      setSafetyLevel(level)

      await chrome.runtime.sendMessage({
        type: MSG.DAPP_RESULT,
        detected: true,
        level,
        hostname: window.location.hostname,
      })
    }

    publishDappResult().catch(() => {
      // Ignore when background is restarting.
    })

    const seenAddresses = new Set<string>()
    const processedNodes = new WeakSet<Text>()

    const fetchTags = async (address: string) => {
      try {
        const response = await chrome.runtime.sendMessage({
          type: MSG.GET_ADDRESS_TAGS,
          address,
        })

        if (!response?.success) return []
        const tags = Array.isArray(response?.data?.tags) ? response.data.tags : []
        return tags
      } catch {
        return []
      }
    }

    const badgeStyleForTag = (tag: string) => {
      if (tag === "scammer") {
        return {
          text: "SCAM",
          border: "1px solid rgba(248, 113, 113, 0.45)",
          background: "rgba(239, 68, 68, 0.2)",
          color: "#fca5a5",
        }
      }
      if (tag === "suspicious") {
        return {
          text: "WARN",
          border: "1px solid rgba(250, 204, 21, 0.45)",
          background: "rgba(234, 179, 8, 0.2)",
          color: "#fde047",
        }
      }
      if (tag === "verified") {
        return {
          text: "VER",
          border: "1px solid rgba(74, 222, 128, 0.45)",
          background: "rgba(34, 197, 94, 0.2)",
          color: "#86efac",
        }
      }
      if (tag === "bot") {
        return {
          text: "BOT",
          border: "1px solid rgba(167, 139, 250, 0.45)",
          background: "rgba(139, 92, 246, 0.2)",
          color: "#c4b5fd",
        }
      }
      return {
        text: "TAG",
        border: "1px solid rgba(161, 161, 170, 0.45)",
        background: "rgba(113, 113, 122, 0.2)",
        color: "#d4d4d8",
      }
    }

    const createDetailCard = (address: string, tags: any[]) => {
      const card = document.createElement("div")
      card.style.position = "absolute"
      card.style.top = "calc(100% + 6px)"
      card.style.left = "0"
      card.style.zIndex = "2147483646"
      card.style.minWidth = "210px"
      card.style.maxWidth = "260px"
      card.style.background = "#101010"
      card.style.border = "1px solid #262626"
      card.style.borderRadius = "10px"
      card.style.padding = "8px"
      card.style.boxShadow = "0 14px 30px rgba(0, 0, 0, 0.35)"
      card.style.display = "none"
      card.style.pointerEvents = "none"

      const title = document.createElement("div")
      title.style.fontSize = "10px"
      title.style.fontWeight = "700"
      title.style.letterSpacing = "0.06em"
      title.style.textTransform = "uppercase"
      title.style.color = "#e5e7eb"
      title.style.marginBottom = "4px"
      title.textContent = "DOMAN Address"

      const monoAddress = document.createElement("div")
      monoAddress.style.fontFamily = "'Geist Mono', Consolas, monospace"
      monoAddress.style.fontSize = "10px"
      monoAddress.style.color = "#a1a1aa"
      monoAddress.style.marginBottom = "6px"
      monoAddress.textContent = `${address.slice(0, 8)}...${address.slice(-6)}`

      const list = document.createElement("div")
      list.style.display = "grid"
      list.style.gap = "4px"

      tags.slice(0, 3).forEach((item) => {
        const row = document.createElement("div")
        row.style.display = "flex"
        row.style.justifyContent = "space-between"
        row.style.gap = "8px"
        row.style.fontSize = "10px"
        row.style.color = "#d4d4d8"

        const label = document.createElement("span")
        label.textContent = (item?.tag || "unknown").toUpperCase()
        label.style.fontWeight = "700"

        const votes = document.createElement("span")
        votes.style.color = "#a1a1aa"
        votes.textContent = `▲ ${item?.votesUp || 0} / ▼ ${item?.votesDown || 0}`

        row.appendChild(label)
        row.appendChild(votes)
        list.appendChild(row)
      })

      card.appendChild(title)
      card.appendChild(monoAddress)
      card.appendChild(list)
      return card
    }

    const renderAddressWithBadge = async (address: string) => {
      if (seenAddresses.has(address)) return
      seenAddresses.add(address)

      const tags = await fetchTags(address)
      if (!tags.length) return

      const textNodes: Text[] = []
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.includes(address)) return NodeFilter.FILTER_SKIP
          if (!node.parentElement) return NodeFilter.FILTER_SKIP
          const tagName = node.parentElement.tagName
          if (["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT"].includes(tagName)) {
            return NodeFilter.FILTER_SKIP
          }
          if (processedNodes.has(node as Text)) return NodeFilter.FILTER_SKIP
          return NodeFilter.FILTER_ACCEPT
        },
      })

      let current = walker.nextNode()
      while (current) {
        textNodes.push(current as Text)
        current = walker.nextNode()
      }

      const primaryTag = String(tags[0]?.tag || "personal")
      const badgeStyle = badgeStyleForTag(primaryTag)

      textNodes.forEach((textNode) => {
        if (!textNode.parentNode || !textNode.nodeValue) return

        const source = textNode.nodeValue
        if (!source.includes(address)) return

        const parts = source.split(address)
        const fragment = document.createDocumentFragment()

        parts.forEach((part, index) => {
          if (part) {
            fragment.appendChild(document.createTextNode(part))
          }

          if (index < parts.length - 1) {
            const wrapper = document.createElement("span")
            wrapper.style.position = "relative"
            wrapper.style.display = "inline-flex"
            wrapper.style.alignItems = "center"
            wrapper.style.gap = "4px"
            wrapper.style.padding = "0 3px"
            wrapper.style.borderRadius = "5px"
            wrapper.style.background = "rgba(20, 20, 20, 0.55)"

            const addressNode = document.createElement("span")
            addressNode.textContent = address
            addressNode.style.fontFamily = "'Geist Mono', Consolas, monospace"
            addressNode.style.fontSize = "inherit"
            addressNode.style.color = "#f5f5f5"

            const badge = document.createElement("span")
            badge.textContent = badgeStyle.text
            badge.style.fontFamily = "'Geist Mono', Consolas, monospace"
            badge.style.fontSize = "9px"
            badge.style.fontWeight = "700"
            badge.style.letterSpacing = "0.04em"
            badge.style.padding = "1px 5px"
            badge.style.borderRadius = "9999px"
            badge.style.border = badgeStyle.border
            badge.style.background = badgeStyle.background
            badge.style.color = badgeStyle.color

            const detailCard = createDetailCard(address, tags)

            wrapper.addEventListener("mouseenter", () => {
              detailCard.style.display = "block"
            })
            wrapper.addEventListener("mouseleave", () => {
              detailCard.style.display = "none"
            })

            wrapper.appendChild(addressNode)
            wrapper.appendChild(badge)
            wrapper.appendChild(detailCard)
            fragment.appendChild(wrapper)
          }
        })

        processedNodes.add(textNode)
        textNode.parentNode.replaceChild(fragment, textNode)
      })
    }

    const scanVisibleAddresses = () => {
      if (!detected) return
      const html = document.body?.innerText || ""
      const matches = html.match(/0x[a-fA-F0-9]{40}/g) || []
      const unique = Array.from(new Set(matches)).slice(0, 25)

      unique.forEach((address) => {
        renderAddressWithBadge(address.toLowerCase()).catch(() => {
          // Keep scanning even if one address fails.
        })
      })
    }

    let observer: MutationObserver | null = null
    if (detected) {
      scanVisibleAddresses()
      observer = new MutationObserver(() => {
        scanVisibleAddresses()
      })
      observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    }

    if (detected) {
      console.log("🛡️ DOMAN: dApp detected on", window.location.hostname)
    }

    return () => {
      observer?.disconnect()
      chrome.storage.onChanged.removeListener(onStorageChanged)
    }
  }, [])

  if (!isDApp || !showActiveTag) return null

  const levelText =
    safetyLevel === "danger"
      ? "RISK"
      : safetyLevel === "warning"
        ? "WARN"
        : safetyLevel === "safe"
          ? "SAFE"
          : "CHECK"

  const levelColor =
    safetyLevel === "danger"
      ? "#f87171"
      : safetyLevel === "warning"
        ? "#facc15"
        : safetyLevel === "safe"
          ? "#4ade80"
          : "#a1a1aa"

  const chipLabel = protectionEnabled ? `DOMAN ${levelText}` : "DOMAN PAUSED"

  return (
    <div
      style={{
        position: "fixed",
        top: "14px",
        right: "14px",
        zIndex: 2147483646,
        background: "#141414",
        border: "1px solid #222222",
        color: "#ededed",
        padding: "7px 10px",
        borderRadius: "9999px",
        fontSize: "10px",
        fontWeight: 600,
        letterSpacing: "0.06em",
        textTransform: "uppercase" as const,
        fontFamily: "'Geist Mono', Consolas, monospace",
        boxShadow: "0 6px 18px rgba(0, 0, 0, 0.28)",
        display: "flex",
        alignItems: "center",
        gap: "7px",
        opacity: 0.92,
        transition: "opacity 0.18s ease",
        cursor: "default",
        userSelect: "none" as const,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.opacity = "1"
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.opacity = "0.92"
      }}>
      <span style={{ color: levelColor, fontSize: "11px", lineHeight: 1 }}>●</span>
      {chipLabel}
    </div>
  )
}

export default DOMANContentScript
