// ── Chain Config ────────────────────────────────────
export const BASE_CHAIN_ID = 8453
export const BASE_CHAIN_ID_HEX = "0x2105"
export const BASE_RPC_URL = "https://mainnet.base.org"
export const BASE_EXPLORER_URL = "https://basescan.org"

// ── Message Types ───────────────────────────────────
export const MSG = {
  // Wallet
  CONNECT_WALLET: "WALLO_CONNECT_WALLET",
  DISCONNECT_WALLET: "WALLO_DISCONNECT_WALLET",
  GET_WALLET_STATE: "WALLO_GET_WALLET_STATE",
  SWITCH_CHAIN: "WALLO_SWITCH_CHAIN",
  WALLET_STATE_CHANGED: "WALLO_WALLET_STATE_CHANGED",

  // Wallet bridge (inpage ↔ content script)
  INPAGE_REQUEST: "WALLO_INPAGE_REQUEST",
  INPAGE_RESPONSE: "WALLO_INPAGE_RESPONSE",
  INPAGE_EVENT: "WALLO_INPAGE_EVENT",

  // dApp Safety
  CHECK_DAPP: "WALLO_CHECK_DAPP",
  DAPP_RESULT: "WALLO_DAPP_RESULT",

  // API integration
  CHECK_ADDRESS: "WALLO_CHECK_ADDRESS",
  GET_ADDRESS_TAGS: "WALLO_GET_ADDRESS_TAGS",
  SUBMIT_ADDRESS_TAG: "WALLO_SUBMIT_ADDRESS_TAG",
  VOTE_ADDRESS_TAG: "WALLO_VOTE_ADDRESS_TAG",
  SCAN_CONTRACT: "WALLO_SCAN_CONTRACT",
  OPEN_DASHBOARD: "WALLO_OPEN_DASHBOARD",
  CHECK_DOMAIN: "WALLO_CHECK_DOMAIN",
  GET_PAGE_STATUS: "WALLO_GET_PAGE_STATUS",
  GET_STATS: "WALLO_GET_STATS",
  CLEAR_CACHE: "WALLO_CLEAR_CACHE",
} as const

// ── Safety Levels ───────────────────────────────────
export type SafetyLevel = "safe" | "warning" | "danger" | "unknown"

// ── GoPlus API ──────────────────────────────────────
export const GOPLUS_PHISHING_API = "https://api.gopluslabs.io/api/v1/phishing_site"

// ── Known Scam Domains (Local Blacklist — Hybrid Fallback) ─────
// This list acts as an offline fallback when GoPlus API is unreachable.
// Sources: community reports, known phishing campaigns targeting Base/ETH users.
export const KNOWN_SCAM_DOMAINS: string[] = [
  // Fake Uniswap
  "uiniswap.com",
  "uniswap-claiming.com",
  "uniswaps.org",
  "uniswap-airdrop.com",
  "app-uniswap.org",
  // Fake MetaMask
  "metamask-io.com",
  "metamask-wallet.net",
  "metamaski.io",
  "connect-metamask.com",
  // Fake Coinbase
  "coinbase-wallet.net",
  "coinbaase.com",
  "coinbase-verify.com",
  // Fake Base
  "base-airdrop.com",
  "base-chain.net",
  "basescan-verify.com",
  "base-claim.xyz",
  "basechain-airdrop.com",
  // Fake OpenSea
  "openseea.io",
  "opensea-verify.com",
  // Fake Aave
  "aave-app.com",
  "aave-protocol.net",
  // General crypto phishing
  "eth-reward.com",
  "free-eth-airdrop.com",
  "wallet-connect.net",
  "walletconnect-bridge.com",
  "dapp-approve.com",
  "token-approve.com",
  "nft-mint-free.com",
  "claimairdrop.xyz",
  "claim-rewards.xyz",
  "defi-staking.net",
  "pancakeswap-v3.com",
  "sushiswap-app.com",
]

// ── Known Safe Domains (Verified dApps) ─────────────
export const KNOWN_SAFE_DOMAINS: string[] = [
  // Base ecosystem
  "base.org",
  "basescan.org",
  "bridge.base.org",
  // DEXs
  "app.uniswap.org",
  "uniswap.org",
  "app.sushi.com",
  "pancakeswap.finance",
  "aerodrome.finance",
  // Lending
  "app.aave.com",
  "aave.com",
  "compound.finance",
  // Wallets & infra
  "metamask.io",
  "coinbase.com",
  "wallet.coinbase.com",
  "walletconnect.com",
  // NFT
  "opensea.io",
  "zora.co",
  "mint.fun",
  // Block explorers
  "etherscan.io",
  "basescan.org",
  // General
  "github.com",
  "google.com",
  "twitter.com",
  "x.com",
  "discord.com",
  "t.me",
]

// ── Wallet State Type ───────────────────────────────
export interface WalletState {
  address: string | null
  chainId: number | null
  connected: boolean
}

export const DEFAULT_WALLET_STATE: WalletState = {
  address: null,
  chainId: null,
  connected: false,
}