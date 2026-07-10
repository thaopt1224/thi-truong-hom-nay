import { ExchangeSection } from './components/ExchangeSection'
import { GoldSection } from './components/GoldSection'
import { useMarketData } from './hooks/useMarketData'
import { formatDateTime } from './lib/format'
import './App.css'

function App() {
  const { data, loading, error } = useMarketData()

  return (
    <div className="page">
      <div className="atmosphere" aria-hidden="true" />

      <header className="hero">
        <p className="brand">Thị Trường Hôm Nay</p>
        <h1>Giá vàng &amp; ngoại hối</h1>
        <p className="lede">
          Dữ liệu lấy từ API VNAppMob, lưu trên Firebase Firestore và hiển thị
          realtime trên web.
        </p>
        <p className="sync-line">
          Đồng bộ lần cuối: {formatDateTime(data?.syncedAt)}
        </p>
      </header>

      <main className="content">
        {loading && <p className="status">Đang tải dữ liệu từ Firebase…</p>}
        {error && <p className="status error">{error}</p>}

        {!loading && !error && (
          <div className="grid">
            <GoldSection gold={data?.gold ?? null} />
            <ExchangeSection exchangeRate={data?.exchangeRate ?? null} />
          </div>
        )}
      </main>

      <footer className="footer">
        <p>Nguồn: SJC · Vietcombank qua api.vnappmob.com</p>
      </footer>
    </div>
  )
}

export default App
