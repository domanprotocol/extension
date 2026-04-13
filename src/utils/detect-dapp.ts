/**
 * WALLO dApp Detector Utility
 *
 * Detects whether the current page is a dApp (Web3 application)
 * by checking multiple signals: domain, URL path, scripts, DOM elements.
 */

// Known dApp-related domains
const DAPP_DOMAINS = [
  // DEXs
  "uniswap.org", "sushi.com", "pancakeswap.finance", "aerodrome.finance",
  "curve.fi", "balancer.fi", "1inch.io", "paraswap.io", "kyberswap.com",
  // Lending
  "aave.com", "compound.finance", "morpho.org",
  // Base ecosystem
  "base.org", "basescan.org", "bridge.base.org",
  // NFT
  "opensea.io", "zora.co", "mint.fun", "rarible.com", "blur.io",
  // Bridges
  "across.to", "stargate.finance", "hop.exchange",
  // Other DeFi
  "lido.fi", "rocketpool.net", "eigenlayer.xyz",
  // Wallets/infra
  "metamask.io", "walletconnect.com", "safe.global",
  // Vercel dApps (common deployment)
  "vercel.app",
]

// URL path keywords that indicate a dApp
const DAPP_PATH_KEYWORDS = [
  "/swap", "/bridge", "/stake", "/pool", "/farm", "/mint",
  "/claim", "/trade", "/liquidity", "/lend", "/borrow",
  "/vault", "/airdrop", "/dao", "/vote", "/governance",
  "/nft", "/marketplace", "/dapp", "/defi", "/yield",
  "/faucet", "/wrap", "/unwrap",
]

// Script source keywords that indicate web3
const WEB3_SCRIPT_KEYWORDS = [
  "ethers", "web3", "wagmi", "viem", "rainbow", "walletconnect",
  "@metamask", "web3modal", "connectkit", "thirdweb",
  "moralis", "alchemy-sdk", "hardhat",
]

// DOM text that indicates wallet interaction
const WALLET_BUTTON_KEYWORDS = [
  "connect wallet", "connect your wallet", "launch app",
  "enter app", "open dapp", "swap now", "start trading",
  "connect metamask", "connect coinbase",
]

/**
 * Detect if the current page is a dApp.
 * Runs multiple heuristic checks and returns true if any match.
 */
export function detectDApp(): boolean {
  const hostname = window.location.hostname
  const pathname = window.location.pathname.toLowerCase()

  // 1. Known dApp domains
  if (DAPP_DOMAINS.some((d) => hostname === d || hostname.endsWith(`.${d}`))) {
    return true
  }

  // 2. URL path keywords
  if (DAPP_PATH_KEYWORDS.some((p) => pathname.includes(p))) {
    return true
  }

  // 3. Web3 script detection (check <script src="..."> tags)
  const scripts = document.querySelectorAll("script[src]")
  for (const script of scripts) {
    const src = (script.getAttribute("src") || "").toLowerCase()
    if (WEB3_SCRIPT_KEYWORDS.some((kw) => src.includes(kw))) {
      return true
    }
  }

  // 4. Wallet-related buttons/links in the DOM
  const interactiveEls = document.querySelectorAll("button, a, [role='button']")
  for (const el of interactiveEls) {
    const text = (el.textContent || "").toLowerCase().trim()
    if (WALLET_BUTTON_KEYWORDS.some((kw) => text.includes(kw))) {
      return true
    }
  }

  // 5. Check for Ethereum addresses in visible text (first 100KB of body)
  const bodyText = (document.body?.textContent || "").slice(0, 100000)
  const ethAddressRegex = /0x[a-fA-F0-9]{40}/
  if (ethAddressRegex.test(bodyText)) {
    return true
  }

  // 6. Check for web3-related meta tags
  const metaTags = document.querySelectorAll("meta")
  for (const meta of metaTags) {
    const content = (meta.getAttribute("content") || "").toLowerCase()
    const name = (meta.getAttribute("name") || "").toLowerCase()
    if (
      content.includes("web3") || content.includes("blockchain") ||
      content.includes("defi") || content.includes("dapp") ||
      content.includes("ethereum") || content.includes("crypto wallet") ||
      name.includes("web3") || name.includes("dapp")
    ) {
      return true
    }
  }

  return false
}
