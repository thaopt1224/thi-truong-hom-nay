import { useMemo, useState } from 'react'
import type { GoldHistoryPoint } from '../types/market'
import { formatCompactVnd, formatShortDate, formatVnd } from '../lib/format'

type Props = {
  points: GoldHistoryPoint[]
}

const WIDTH = 640
const HEIGHT = 220
const PAD_LEFT = 54
const PAD_RIGHT = 14
const PAD_TOP = 18
const PAD_BOTTOM = 28
const PLOT_W = WIDTH - PAD_LEFT - PAD_RIGHT
const PLOT_H = HEIGHT - PAD_TOP - PAD_BOTTOM

function niceStep(range: number): number {
  const rough = range / 3
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(rough, 1)))
  const normalized = rough / magnitude
  const step = normalized >= 5 ? 5 : normalized >= 2 ? 2 : 1
  return step * magnitude
}

export function GoldChart({ points }: Props) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  const scale = useMemo(() => {
    if (points.length < 2) return null

    const values = points.map((p) => p.buy)
    const rawMin = Math.min(...values)
    const rawMax = Math.max(...values)
    const step = niceStep(Math.max(rawMax - rawMin, 1))
    const min = Math.floor(rawMin / step) * step
    const max = Math.ceil(rawMax / step) * step || rawMax + step
    const span = max - min || 1

    const x = (i: number) => PAD_LEFT + (i / (points.length - 1)) * PLOT_W
    const y = (v: number) => PAD_TOP + PLOT_H - ((v - min) / span) * PLOT_H

    const ticks = [min, min + span / 2, max]

    return { x, y, min, max, ticks }
  }, [points])

  if (points.length < 2 || !scale) {
    return (
      <div className="chart-empty">
        Chưa đủ dữ liệu lịch sử để vẽ biểu đồ — dữ liệu sẽ tích lũy dần sau mỗi lần cập nhật.
      </div>
    )
  }

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${scale.x(i)} ${scale.y(p.buy)}`)
    .join(' ')

  const areaPath =
    `M ${scale.x(0)} ${PAD_TOP + PLOT_H} ` +
    points.map((p, i) => `L ${scale.x(i)} ${scale.y(p.buy)}`).join(' ') +
    ` L ${scale.x(points.length - 1)} ${PAD_TOP + PLOT_H} Z`

  const last = points[points.length - 1]
  const hovered = hoverIndex != null ? points[hoverIndex] : null

  const handlePointerMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = (e.clientX - rect.left) / rect.width
    const idx = Math.round(ratio * (points.length - 1))
    setHoverIndex(Math.min(points.length - 1, Math.max(0, idx)))
  }

  const active = hovered ?? last
  const activeIndex = hoverIndex ?? points.length - 1
  const tooltipLeftPct = (scale.x(activeIndex) / WIDTH) * 100

  return (
    <div className="chart-wrap">
      <div className="chart-title-row">
        <p className="chart-title">Biến động giá mua vào — Vàng SJC 1 lượng (30 ngày)</p>
        <p className="chart-endpoint">{formatVnd(last.buy)}</p>
      </div>

      <div className="chart-svg-wrap">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="chart-svg"
          role="img"
          aria-label={`Biểu đồ giá vàng SJC 1 lượng mua vào từ ${formatShortDate(points[0].date)} đến ${formatShortDate(last.date)}, hiện tại ${formatVnd(last.buy)}`}
        >
          {scale.ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD_LEFT}
                x2={WIDTH - PAD_RIGHT}
                y1={scale.y(tick)}
                y2={scale.y(tick)}
                className="chart-gridline"
              />
              <text x={PAD_LEFT - 8} y={scale.y(tick)} className="chart-tick" textAnchor="end" dominantBaseline="middle">
                {formatCompactVnd(tick)}
              </text>
            </g>
          ))}

          <text x={scale.x(0)} y={HEIGHT - 6} className="chart-tick" textAnchor="start">
            {formatShortDate(points[0].date)}
          </text>
          <text x={scale.x(points.length - 1)} y={HEIGHT - 6} className="chart-tick" textAnchor="end">
            {formatShortDate(last.date)}
          </text>

          <path d={areaPath} className="chart-area" />
          <path d={linePath} className="chart-line" />

          {hoverIndex != null && (
            <line
              x1={scale.x(hoverIndex)}
              x2={scale.x(hoverIndex)}
              y1={PAD_TOP}
              y2={PAD_TOP + PLOT_H}
              className="chart-crosshair"
            />
          )}

          <circle cx={scale.x(activeIndex)} cy={scale.y(active.buy)} r="5" className="chart-dot" />

          <rect
            x={PAD_LEFT}
            y={PAD_TOP}
            width={PLOT_W}
            height={PLOT_H}
            fill="transparent"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoverIndex(null)}
          />
        </svg>

        {hovered && (
          <div className="chart-tooltip" style={{ left: `${tooltipLeftPct}%` }}>
            <p className="chart-tooltip-date">{formatShortDate(hovered.date)}</p>
            <p className="chart-tooltip-value">{formatVnd(hovered.buy)}</p>
          </div>
        )}
      </div>

      <table className="sr-only">
        <caption>Lịch sử giá vàng SJC 1 lượng mua vào theo ngày</caption>
        <thead>
          <tr>
            <th>Ngày</th>
            <th>Mua vào</th>
            <th>Bán ra</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.date}>
              <td>{p.date}</td>
              <td>{formatVnd(p.buy)}</td>
              <td>{formatVnd(p.sell)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
