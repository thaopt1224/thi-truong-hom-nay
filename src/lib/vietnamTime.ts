const TZ = 'Asia/Ho_Chi_Minh'

export type VietnamParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

export function getVietnamParts(date = new Date()): VietnamParts {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value)

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
  }
}

export function isEvenHourVietnam(date = new Date()): boolean {
  return getVietnamParts(date).hour % 2 === 0
}

/** Slot key theo giờ chẵn VN, ví dụ 2026-07-10-08 */
export function evenHourSlotKey(date = new Date()): string {
  const p = getVietnamParts(date)
  const hour = p.hour % 2 === 0 ? p.hour : p.hour - 1
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}-${String(hour).padStart(2, '0')}`
}

/** Ngày theo giờ VN, ví dụ 2026-07-10 — dùng làm doc id lịch sử giá vàng */
export function vietnamDateKey(date = new Date()): string {
  const p = getVietnamParts(date)
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
}

/**
 * Khi mở web:
 * - Giờ lẻ → không pull API (chỉ đọc Firebase)
 * - Giờ chẵn → pull nếu chưa sync trong cùng khung giờ đó
 * - Chưa có data → cho phép pull lần đầu (kể cả giờ lẻ) để trang không trống
 */
export function shouldPullMarket(options: {
  hasData: boolean
  syncedAt?: string | null
  now?: Date
}): boolean {
  const now = options.now ?? new Date()

  if (!options.hasData) return true

  if (!isEvenHourVietnam(now)) return false

  if (!options.syncedAt) return true

  const last = new Date(options.syncedAt)
  if (Number.isNaN(last.getTime())) return true

  return evenHourSlotKey(last) !== evenHourSlotKey(now)
}
