export type GoldItem = {
  key: string
  label: string
  buy: number
  sell: number
}

export type GoldSnapshot = {
  source: 'sjc'
  updatedAt: string
  items: GoldItem[]
  raw: Record<string, string | number>
}

export type ExchangeRateItem = {
  currency: string
  buyCash: number
  buyTransfer: number
  sell: number
}

export type ExchangeRateSnapshot = {
  source: string
  bankLabel?: string
  updatedAt: string
  items: ExchangeRateItem[]
}

export type MarketDoc = {
  gold: GoldSnapshot
  exchangeRate: ExchangeRateSnapshot
  syncedAt: string
}

export type GoldHistoryPoint = {
  date: string
  buy: number
  sell: number
}
