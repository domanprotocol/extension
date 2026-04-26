const DEFAULT_API_BASE = "http://localhost:3000"
const API_BASE = (process.env.PLASMO_PUBLIC_WALLO_API_BASE || DEFAULT_API_BASE).replace(/\/$/, "")

interface ApiEnvelope<T> {
  success: boolean
  data: T
  error?: {
    code?: string
    message?: string
  }
}

export interface AddressCheckData {
  address: string
  name?: string | null
  status?: "LEGIT" | "SCAM" | "SUSPICIOUS" | "UNKNOWN"
  riskScore?: number
  category?: string
  tags?: AddressTagData[]
  reportCount?: number
}

export interface ScanInputData {
  address: string
  inputType?: "address" | "ens" | "domain"
  resolvedAddress?: string
  riskScore: number
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  isVerified?: boolean
  reportCount?: number
}

export type AddressTagType = "scammer" | "suspicious" | "verified" | "bot" | "personal"

export interface AddressTagData {
  id?: string
  address: string
  tag: AddressTagType
  label?: string
  evidence?: string
  submittedBy?: string
  votesUp?: number
  votesDown?: number
  createdAt?: string
}

export interface AddressTagsLookupData {
  address: string
  tags: AddressTagData[]
}

export interface ContractScanCheckItem {
  key: string
  label: string
  status: "safe" | "warning" | "danger" | "unknown"
  reason: string
}

export interface ContractScanData {
  address: string
  riskScore: number
  level: "safe" | "warning" | "danger" | "unknown"
  checks: ContractScanCheckItem[]
  source: "api" | "local"
}

export interface DomainCheckData {
  domain: string
  isScam?: boolean
  riskScore?: number
  category?: string
  reason?: string
}

export interface PlatformStatsData {
  scamCount?: number
  checkCount?: number
}

interface RawPlatformStatsData {
  scamCount?: number
  totalReports?: number
  scansToday?: number
}

async function requestApi<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
    })

    if (!response.ok) {
      throw new Error(`API request failed (${response.status})`)
    }

    const json = (await response.json()) as ApiEnvelope<T>

    if (!json?.success) {
      throw new Error(json?.error?.message || "DOMAN API returned an error")
    }

    return json.data
  } finally {
    clearTimeout(timeout)
  }
}

export async function checkAddressApi(address: string): Promise<AddressCheckData> {
  const encoded = encodeURIComponent(address)
  return requestApi<AddressCheckData>(`/api/v1/address/${encoded}`)
}

export async function scanInputApi(input: string, checker?: string): Promise<ScanInputData> {
  const encodedInput = encodeURIComponent(input.trim())
  const endpoint = checker
    ? `/api/v1/scan/${encodedInput}?checker=${encodeURIComponent(checker)}`
    : `/api/v1/scan/${encodedInput}`

  return requestApi<ScanInputData>(endpoint)
}

export async function checkDomainApi(domain: string): Promise<DomainCheckData> {
  const encoded = encodeURIComponent(domain)
  return requestApi<DomainCheckData>(`/api/v1/check-domain?domain=${encoded}`)
}

export async function getStatsApi(): Promise<PlatformStatsData> {
  const raw = await requestApi<RawPlatformStatsData>("/api/v1/stats")

  return {
    scamCount: Number(raw.scamCount ?? 0),
    checkCount: Number(raw.scansToday ?? raw.totalReports ?? 0),
  }
}

export async function getAddressTagsApi(address: string): Promise<AddressTagsLookupData> {
  const encoded = encodeURIComponent(address)
  const profile = await requestApi<AddressCheckData & { tags?: AddressTagData[] }>(
    `/api/v1/address/${encoded}`
  )

  return {
    address: profile.address || address,
    tags: Array.isArray(profile.tags) ? profile.tags : [],
  }
}

export async function submitAddressTagApi(payload: {
  address: string
  tag: AddressTagType
  label?: string
  evidence?: string
  submittedBy?: string
}): Promise<AddressTagData> {
  return requestApi<AddressTagData>("/api/v1/address-tags", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function voteAddressTagApi(payload: {
  address: string
  tagId?: string
  tag: AddressTagType
  vote: "up" | "down"
}): Promise<{ success: boolean }> {
  return requestApi<{ success: boolean }>("/api/v1/address-tags/vote", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function scanContractApi(address: string): Promise<ContractScanData> {
  const encoded = encodeURIComponent(address)
  return requestApi<ContractScanData>(`/api/v1/contracts/${encoded}/scan`)
}
