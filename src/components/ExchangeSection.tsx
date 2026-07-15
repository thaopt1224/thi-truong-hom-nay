import type { ExchangeRateSnapshot } from '../types/market'
import { formatDateTime, formatRate } from '../lib/format'
import { AdBanner } from './AdBanner'

type Props = {
  exchangeRate: ExchangeRateSnapshot | null
}

const BANK_LABELS: Record<string, string> = {
  vcb: 'Vietcombank',
  bid: 'BIDV',
  ctg: 'VietinBank',
}

export function ExchangeSection({ exchangeRate }: Props) {
  const bank =
    exchangeRate?.bankLabel ||
    BANK_LABELS[exchangeRate?.source ?? ''] ||
    'Ngoại hối'

  return (
    <section className="panel" aria-labelledby="fx-title">
      <div className="panel-head">
        <div>
          <p className="eyebrow">{bank}</p>
          <h2 id="fx-title">Ngoại hối</h2>
        </div>
        <p className="meta">Cập nhật {formatDateTime(exchangeRate?.updatedAt)}</p>
      </div>

      {!exchangeRate?.items?.length ? (
        <p className="empty">Chưa có dữ liệu tỷ giá.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Mua tiền mặt</th>
                <th>Mua chuyển khoản</th>
                <th>Bán</th>
              </tr>
            </thead>
            <tbody>
              {exchangeRate.items.map((item) => (
                <tr key={item.currency}>
                  <td>
                    <span className="currency">{item.currency}</span>
                  </td>
                  <td className="num">{formatRate(item.buyCash)}</td>
                  <td className="num">{formatRate(item.buyTransfer)}</td>
                  <td className="num sell">{formatRate(item.sell)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdBanner slot={import.meta.env.VITE_ADSENSE_SLOT_EXCHANGE as string | undefined} />
    </section>
  )
}
