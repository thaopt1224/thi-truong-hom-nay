import { ExchangeSection } from './components/ExchangeSection'
import { GoldSection } from './components/GoldSection'
import { useMarketData } from './hooks/useMarketData'
import { formatDateTime } from './lib/format'
import './App.css'

function App() {
  const { data, loading, error, pulling, pullNote } = useMarketData()

  return (
    <div className="page">
      <div className="atmosphere" aria-hidden="true" />

      <header className="hero">
        <p className="brand">Thị Trường Hôm Nay</p>
        <h1>Giá vàng &amp; ngoại hối</h1>
        <p className="lede">
          Web luôn đọc từ Firebase. Chỉ kéo API khi mở trang vào giờ chẵn
          (08:00, 10:00, 12:00…).
        </p>
        <p className="sync-line">
          Đồng bộ lần cuối: {formatDateTime(data?.syncedAt)}
          {pulling ? ' · Đang cập nhật…' : ''}
        </p>
        {pullNote && <p className="pull-note">{pullNote}</p>}
      </header>

      <main className="content">
        {loading && <p className="status">Đang tải dữ liệu từ Firebase…</p>}
        {error && !data && <p className="status error">{error}</p>}

        {data && (
          <div className="grid">
            <GoldSection gold={data.gold ?? null} />
            <ExchangeSection exchangeRate={data.exchangeRate ?? null} />
          </div>
        )}
      </main>

      <footer className="footer">
        <p>Nguồn: SJC · tỷ giá qua api.vnappmob.com · lưu trên Firebase</p>
      </footer>
    </div>
  )
}

export default App
