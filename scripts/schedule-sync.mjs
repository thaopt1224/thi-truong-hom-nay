/**
 * Chạy sync vào các giờ chẵn theo giờ Việt Nam (Asia/Ho_Chi_Minh):
 * 00:00, 02:00, 04:00, 06:00, 08:00, 10:00, 12:00, ...
 *
 * Usage: npm run sync:schedule
 */
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const TZ = 'Asia/Ho_Chi_Minh'

function vietnamParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date)

  const get = (type) => Number(parts.find((p) => p.type === type)?.value)
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  }
}

function formatVN(date = new Date()) {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: TZ,
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(date)
}

function runSync() {
  return new Promise((resolvePromise, reject) => {
    console.log(`[${formatVN()}] Bắt đầu sync...`)
    const child = spawn(process.execPath, ['scripts/sync.mjs'], {
      cwd: ROOT,
      stdio: 'inherit',
      env: process.env,
    })
    child.on('exit', (code) => {
      if (code === 0) {
        console.log(`[${formatVN()}] Sync xong.`)
        resolvePromise()
      } else {
        reject(new Error(`Sync thất bại, exit code ${code}`))
      }
    })
  })
}

let lastRunKey = ''
let running = false

async function tick() {
  const { year, month, day, hour, minute } = vietnamParts()
  const isEvenHour = hour % 2 === 0
  const atTopOfHour = minute === 0
  const runKey = `${year}-${month}-${day}-${hour}`

  if (!isEvenHour || !atTopOfHour || runKey === lastRunKey || running) {
    return
  }

  running = true
  lastRunKey = runKey
  try {
    await runSync()
  } catch (error) {
    console.error(error.message || error)
  } finally {
    running = false
  }
}

console.log('Scheduler đang chạy — sync vào giờ chẵn (VN): 08:00, 10:00, 12:00, ...')
console.log(`Bây giờ (VN): ${formatVN()}`)
console.log('Giữ cửa sổ này mở. Ctrl+C để dừng.\n')

tick()
setInterval(tick, 15_000)
