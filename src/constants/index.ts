// ── Chain Config ────────────────────────────────────
export const BASE_CHAIN_ID = 8453
export const BASE_CHAIN_ID_HEX = "0x2105"
export const BASE_RPC_URL = "https://mainnet.base.org"
export const BASE_EXPLORER_URL = "https://basescan.org"

// ── Network Mode ────────────────────────────────────
export const IS_TESTNET = true
export const NETWORK_LABEL = IS_TESTNET ? "Testnet" : "Mainnet"

// ── Message Types ───────────────────────────────────
export const MSG = {
  // Wallet
  CONNECT_WALLET: "DOMAN_CONNECT_WALLET",
  DISCONNECT_WALLET: "DOMAN_DISCONNECT_WALLET",
  GET_WALLET_STATE: "DOMAN_GET_WALLET_STATE",
  SWITCH_CHAIN: "DOMAN_SWITCH_CHAIN",
  WALLET_STATE_CHANGED: "DOMAN_WALLET_STATE_CHANGED",

  // Wallet bridge (inpage ↔ content script)
  INPAGE_REQUEST: "DOMAN_INPAGE_REQUEST",
  INPAGE_RESPONSE: "DOMAN_INPAGE_RESPONSE",
  INPAGE_EVENT: "DOMAN_INPAGE_EVENT",

  // dApp Safety
  CHECK_DAPP: "DOMAN_CHECK_DAPP",
  DAPP_RESULT: "DOMAN_DAPP_RESULT",

  // API integration
  CHECK_ADDRESS: "DOMAN_CHECK_ADDRESS",
  GET_ADDRESS_TAGS: "DOMAN_GET_ADDRESS_TAGS",
  SUBMIT_ADDRESS_TAG: "DOMAN_SUBMIT_ADDRESS_TAG",
  VOTE_ADDRESS_TAG: "DOMAN_VOTE_ADDRESS_TAG",
  SCAN_CONTRACT: "DOMAN_SCAN_CONTRACT",
  OPEN_DASHBOARD: "DOMAN_OPEN_DASHBOARD",
  CHECK_DOMAIN: "DOMAN_CHECK_DOMAIN",
  GET_PAGE_STATUS: "DOMAN_GET_PAGE_STATUS",
  GET_STATS: "DOMAN_GET_STATS",
  CLEAR_CACHE: "DOMAN_CLEAR_CACHE",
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