const vnd = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
})

const number = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 2,
})

export function formatVnd(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  return vnd.format(value)
}

export function formatRate(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value) || value === 0) return '—'
  return number.format(value)
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Chưa cập nhật'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Chưa cập nhật'
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
