import type { GoldSnapshot } from '../types/market'
import { formatDateTime, formatVnd } from '../lib/format'
import { itemsFromGoldRaw } from '../lib/goldLabels.js'

type Props = {
  gold: GoldSnapshot | null
}

export function GoldSection({ gold }: Props) {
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
    </section>
  )
}
