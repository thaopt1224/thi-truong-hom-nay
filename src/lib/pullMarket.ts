import { doc, setDoc } from 'firebase/firestore'
import { db } from './firebase'
import { itemsFromGoldRaw } from './goldLabels'
import { vietnamDateKey } from './vietnamTime'
import type { ExchangeRateSnapshot, GoldSnapshot, MarketDoc } from '../types/market'

const HISTORY_GOLD_KEY = '1l'

const GOLD_URL = 'https://api.vnappmob.com/api/v2/gold/sjc'
const FX_BANKS = [
  { id: 'vcb', label: 'Vietcombank' },
  { id: 'bid', label: 'BIDV' },
  { id: 'ctg', label: 'VietinBank' },
] as const

async function fetchJson(url: string, apiKey: string) {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
  })
  if (!response.ok) {
    const body = await response.text()
    throw new Error(`API lỗi ${response.status}: ${body}`)
  }
  return response.json()
}

function normalizeGold(payload: { results?: Record<string, string | number>[] }): GoldSnapshot {
  const raw = payload?.results?.[0] ?? {}
  const items = itemsFromGoldRaw(raw)
  const datetime = Number(raw.datetime)
  const updatedAt = Number.isFinite(datetime)
    ? new Date(datetime * 1000).toISOString()
    : new Date().toISOString()

  return { source: 'sjc', updatedAt, items, raw }
}

function normalizeFx(
  payload: { results?: Array<Record<string, unknown>> },
  source: string,
  bankLabel: string,
): ExchangeRateSnapshot {
  const results = Array.isArray(payload?.results) ? payload.results : []
  return {
    source,
    bankLabel,
    updatedAt: new Date().toISOString(),
    items: results.map((row) => ({
      currency: String(row.currency ?? '').toUpperCase(),
      buyCash: Number(row.buy_cash) || 0,
      buyTransfer: Number(row.buy_transfer) || 0,
      sell: Number(row.sell) || 0,
    })),
  }
}

/** API gold/sjc bỏ qua tham số date_from/date_to (đã kiểm chứng) — chỉ trả giá mới nhất,
 *  nên lịch sử được tích lũy dần mỗi lần pull: 1 điểm/ngày (VN), ghi đè trong ngày. */
function goldHistoryPointFromGold(gold: GoldSnapshot) {
  const flagship = gold.items.find((item) => item.key === HISTORY_GOLD_KEY) ?? gold.items[0]
  const dateKey = vietnamDateKey(new Date(gold.updatedAt))
  return { date: dateKey, buy: flagship?.buy ?? 0, sell: flagship?.sell ?? 0, updatedAt: gold.updatedAt }
}

async function fetchExchangeRate(apiKey: string): Promise<ExchangeRateSnapshot> {
  for (const bank of FX_BANKS) {
    const url = `https://api.vnappmob.com/api/v2/exchange_rate/${bank.id}?api_key=${encodeURIComponent(apiKey)}`
    const payload = await fetchJson(url, apiKey)
    const normalized = normalizeFx(payload, bank.id, bank.label)
    if (normalized.items.length > 0) return normalized
  }
  return normalizeFx({ results: [] }, 'vcb', 'Vietcombank')
}

export async function pullMarketToFirestore(): Promise<MarketDoc> {
  if (!db) throw new Error('Ứng dụng chưa sẵn sàng.')

  const goldKey = import.meta.env.VITE_VNAPPMOB_GOLD_API_KEY as string | undefined
  const fxKey = import.meta.env.VITE_VNAPPMOB_FX_API_KEY as string | undefined
  if (!goldKey || !fxKey) {
    throw new Error('Thiếu cấu hình khóa dữ liệu thị trường.')
  }

  const goldPayload = await fetchJson(GOLD_URL, goldKey)
  const gold = normalizeGold(goldPayload)
  const exchangeRate = await fetchExchangeRate(fxKey)

  const docData: MarketDoc = {
    gold,
    exchangeRate,
    syncedAt: new Date().toISOString(),
  }

  await setDoc(doc(db, 'market', 'latest'), docData, { merge: true })

  const historyPoint = goldHistoryPointFromGold(gold)
  await setDoc(doc(db, 'goldHistory', historyPoint.date), historyPoint, { merge: true })

  return docData
}
