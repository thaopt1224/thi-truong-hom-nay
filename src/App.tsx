import { useState } from 'react'
import { ExchangeSection } from './components/ExchangeSection'
import { GoldSection } from './components/GoldSection'
import { useMarketData } from './hooks/useMarketData'
import { useGoldHistory } from './hooks/useGoldHistory'
import { formatDateTime } from './lib/format'
import './App.css'

type Tab = 'gold' | 'exchange'

const TABS: { id: Tab; label: string }[] = [
  { id: 'gold', label: 'Giá vàng' },
  { id: 'exchange', label: 'Ngoại hối' },
]

function App() {
  const { data, loading, error, pulling, pullNote } = useMarketData()
  const goldHistory = useGoldHistory()
  const [tab, setTab] = useState<Tab>('gold')

  return (
    <div className="page">
      <div className="atmosphere" aria-hidden="true" />

      <header className="hero">
        <p className="brand">Thị Trường Hôm Nay</p>
        <h1>Giá vàng &amp; ngoại hối</h1>
        <p className="lede">
          Giá vàng và ngoại hối được cập nhật vào các giờ chẵn (08:00, 10:00,
          12:00…).
        </p>
        <p className="sync-line">
          Đồng bộ lần cuối: {formatDateTime(data?.syncedAt)}
          {pulling ? ' · Đang cập nhật…' : ''}
        </p>
        {pullNote && <p className="pull-note">{pullNote}</p>}
      </header>

      <main className="content">
        {loading && <p className="status">Đang tải dữ liệu…</p>}
        {error && !data && <p className="status error">{error}</p>}

        {data && (
          <>
            <div className="tabs" role="tablist" aria-label="Chọn loại dữ liệu">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  className="tab-button"
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid">
              {tab === 'gold' ? (
                <GoldSection gold={data.gold ?? null} history={goldHistory} />
              ) : (
                <ExchangeSection exchangeRate={data.exchangeRate ?? null} />
              )}
            </div>
          </>
        )}
      </main>

      <footer className="footer">
        <p>Nguồn: SJC · tỷ giá ngân hàng</p>
      </footer>
    </div>
  )
}

export default App
