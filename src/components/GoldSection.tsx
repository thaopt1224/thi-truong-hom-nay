import type { GoldHistoryPoint, GoldSnapshot } from '../types/market'
import { formatDateTime, formatVnd } from '../lib/format'
import { itemsFromGoldRaw } from '../lib/goldLabels'
import { AdBanner } from './AdBanner'
import { GoldChart } from './GoldChart'

type Props = {
  gold: GoldSnapshot | null
  history: GoldHistoryPoint[]
}

export function GoldSection({ gold, history }: Props) {
  const items =
    gold?.items?.length
      ? gold.items
      : gold?.raw
        ? itemsFromGoldRaw(gold.raw)
        : []

  return (
    <section className="panel" aria-labelledby="gold-title">
      <div className="panel-head">
        <div>
          <p className="eyebrow">SJC</p>
          <h2 id="gold-title">Giá vàng</h2>
        </div>
        <p className="meta">Cập nhật {formatDateTime(gold?.updatedAt)}</p>
      </div>

      <GoldChart points={history} />

      {!items.length ? (
        <p className="empty">Chưa có dữ liệu giá vàng.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Loại</th>
                <th>Mua vào</th>
                <th>Bán ra</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.key}>
                  <td>{item.label}</td>
                  <td className="num buy">{formatVnd(item.buy)}</td>
                  <td className="num sell">{formatVnd(item.sell)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdBanner slot={import.meta.env.VITE_ADSENSE_SLOT_GOLD as string | undefined} />
    </section>
  )
}
