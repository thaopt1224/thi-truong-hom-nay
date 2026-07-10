import type { GoldItem } from '../types/market'

/** Shared gold field labels — used by sync script and UI fallback */
export const GOLD_LABELS: Record<string, string> = {
  '1l': 'Vàng SJC 1 lượng',
  '1c': 'Vàng SJC 1 chỉ',
  '5c': 'Vàng SJC 5 chỉ',
  nhan1c: 'Nhẫn tròn 1 chỉ',
  nutrang_75: 'Nữ trang 75%',
  nutrang_99: 'Nữ trang 99%',
  nutrang_9999: 'Nữ trang 9999',
  trangsuc49: 'Trang sức 49%',
}

export const GOLD_ORDER = [
  '1l',
  '1c',
  '5c',
  'nhan1c',
  'nutrang_9999',
  'nutrang_99',
  'nutrang_75',
  'trangsuc49',
]

export function labelForGoldKey(key: string): string {
  return GOLD_LABELS[key] || key.replaceAll('_', ' ').toUpperCase()
}

export function itemsFromGoldRaw(
  raw: Record<string, string | number> = {},
): GoldItem[] {
  const items: GoldItem[] = []
  for (const [key, value] of Object.entries(raw)) {
    if (!key.startsWith('buy_')) continue
    const suffix = key.slice(4)
    const buy = Number(value)
    const sell = Number(raw[`sell_${suffix}`])
    if (!Number.isFinite(buy) && !Number.isFinite(sell)) continue
    items.push({
      key: suffix,
      label: labelForGoldKey(suffix),
      buy: Number.isFinite(buy) ? buy : 0,
      sell: Number.isFinite(sell) ? sell : 0,
    })
  }

  items.sort((a, b) => {
    const ai = GOLD_ORDER.indexOf(a.key)
    const bi = GOLD_ORDER.indexOf(b.key)
    const av = ai === -1 ? 999 : ai
    const bv = bi === -1 ? 999 : bi
    return av - bv || a.key.localeCompare(b.key)
  })

  return items
}
