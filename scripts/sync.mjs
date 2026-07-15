import 'dotenv/config'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { initializeApp as initAdmin, cert, getApps as getAdminApps } from 'firebase-admin/app'
import { getFirestore as getAdminFirestore, FieldValue } from 'firebase-admin/firestore'
import { initializeApp as initClient, getApps as getClientApps } from 'firebase/app'
import { getFirestore as getClientFirestore, doc, setDoc } from 'firebase/firestore'

const GOLD_URL = 'https://api.vnappmob.com/api/v2/gold/sjc'
const HISTORY_GOLD_KEY = '1l'

function vietnamDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type) => parts.find((p) => p.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** API gold/sjc bỏ qua tham số date_from/date_to (đã kiểm chứng) — chỉ trả giá mới nhất,
 *  nên lịch sử được tích lũy dần mỗi lần sync: 1 điểm/ngày (VN), ghi đè trong ngày. */
function goldHistoryPoint(gold) {
  const flagship = gold.items.find((item) => item.key === HISTORY_GOLD_KEY) ?? gold.items[0]
  if (!flagship) return null
  const dateKey = vietnamDateKey(new Date(gold.updatedAt))
  return { date: dateKey, buy: flagship.buy, sell: flagship.sell, updatedAt: gold.updatedAt }
}

const FX_BANKS = [
  { id: 'vcb', label: 'Vietcombank' },
  { id: 'bid', label: 'BIDV' },
  { id: 'ctg', label: 'VietinBank' },
]

const GOLD_LABELS = {
  '1l': 'Vàng SJC 1 lượng',
  '1c': 'Vàng SJC 1 chỉ',
  '5c': 'Vàng SJC 5 chỉ',
  nhan1c: 'Nhẫn tròn 1 chỉ',
  nutrang_75: 'Nữ trang 75%',
  nutrang_99: 'Nữ trang 99%',
  nutrang_9999: 'Nữ trang 9999',
  trangsuc49: 'Trang sức 49%',
}

const GOLD_ORDER = [
  '1l',
  '1c',
  '5c',
  'nhan1c',
  'nutrang_9999',
  'nutrang_99',
  'nutrang_75',
  'trangsuc49',
]

function itemsFromGoldRaw(raw = {}) {
  const items = []
  for (const [key, value] of Object.entries(raw)) {
    if (!key.startsWith('buy_')) continue
    const suffix = key.slice(4)
    const buy = Number(value)
    const sell = Number(raw[`sell_${suffix}`])
    if (!Number.isFinite(buy) && !Number.isFinite(sell)) continue
    items.push({
      key: suffix,
      label: GOLD_LABELS[suffix] || suffix.replaceAll('_', ' ').toUpperCase(),
      buy: Number.isFinite(buy) ? buy : 0,
      sell: Number.isFinite(sell) ? sell : 0,
    })
  }
  items.sort((a, b) => {
    const ai = GOLD_ORDER.indexOf(a.key)
    const bi = GOLD_ORDER.indexOf(b.key)
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi) || a.key.localeCompare(b.key)
  })
  return items
}

function requireEnv(name) {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Thiếu biến môi trường ${name}`)
  }
  return value
}

async function fetchJson(url, apiKey) {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
  })

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`API ${url} lỗi ${response.status}: ${body}`)
  }

  return response.json()
}

function normalizeGold(payload) {
  const raw = payload?.results?.[0] ?? {}
  const items = itemsFromGoldRaw(raw)
  const datetime = Number(raw.datetime)
  const updatedAt = Number.isFinite(datetime)
    ? new Date(datetime * 1000).toISOString()
    : new Date().toISOString()

  return {
    source: 'sjc',
    updatedAt,
    items,
    raw,
  }
}

function normalizeFx(payload, source, bankLabel) {
  const results = Array.isArray(payload?.results) ? payload.results : []
  const items = results.map((row) => ({
    currency: String(row.currency ?? '').toUpperCase(),
    buyCash: Number(row.buy_cash) || 0,
    buyTransfer: Number(row.buy_transfer) || 0,
    sell: Number(row.sell) || 0,
  }))

  return {
    source,
    bankLabel,
    updatedAt: new Date().toISOString(),
    items,
  }
}

async function fetchExchangeRate(apiKey) {
  for (const bank of FX_BANKS) {
    const url = `https://api.vnappmob.com/api/v2/exchange_rate/${bank.id}?api_key=${encodeURIComponent(apiKey)}`
    console.log(`Đang lấy tỷ giá ${bank.label} (${bank.id})...`)
    const payload = await fetchJson(url, apiKey)
    const normalized = normalizeFx(payload, bank.id, bank.label)
    if (normalized.items.length > 0) {
      if (bank.id !== 'vcb') {
        console.log(`VCB đang trống — dùng fallback ${bank.label}.`)
      }
      return normalized
    }
  }

  return normalizeFx({ results: [] }, 'vcb', 'Vietcombank')
}

function hasServiceAccount() {
  const path = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
  if (path && existsSync(resolve(path))) return true
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) return true
  return false
}

async function writeWithAdmin(docData, historyPoint) {
  const projectId = requireEnv('VITE_FIREBASE_PROJECT_ID')
  if (!getAdminApps().length) {
    const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
    const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
      ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
      : JSON.parse(readFileSync(resolve(serviceAccountPath), 'utf8'))

    initAdmin({
      credential: cert(json),
      projectId,
    })
  }

  const db = getAdminFirestore()
  await db.doc('market/latest').set(
    {
      ...docData,
      syncedAtServer: FieldValue.serverTimestamp(),
    },
    { merge: true },
  )
  console.log('Đã ghi Firestore bằng Admin SDK: market/latest')

  if (historyPoint) {
    await db.doc(`goldHistory/${historyPoint.date}`).set(historyPoint, { merge: true })
    console.log(`Đã ghi lịch sử giá vàng: goldHistory/${historyPoint.date}`)
  }
}

async function writeWithClient(docData, historyPoint) {
  const firebaseConfig = {
    apiKey: requireEnv('VITE_FIREBASE_API_KEY'),
    authDomain: requireEnv('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId: requireEnv('VITE_FIREBASE_PROJECT_ID'),
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: requireEnv('VITE_FIREBASE_APP_ID'),
  }

  const app = getClientApps().length ? getClientApps()[0] : initClient(firebaseConfig)
  const db = getClientFirestore(app)
  const writePromise = setDoc(doc(db, 'market', 'latest'), docData, { merge: true })
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      reject(
        new Error(
          'Ghi Firestore timeout. Kiểm tra Firestore Database đã tạo và rules đã publish.',
        ),
      )
    }, 15000)
  })

  await Promise.race([writePromise, timeoutPromise])
  console.log('Đã ghi Firestore bằng Client SDK: market/latest')

  if (historyPoint) {
    await setDoc(doc(db, 'goldHistory', historyPoint.date), historyPoint, { merge: true })
    console.log(`Đã ghi lịch sử giá vàng: goldHistory/${historyPoint.date}`)
  }
}

async function main() {
  const goldKey = requireEnv('VNAPPMOB_GOLD_API_KEY')
  const fxKey = requireEnv('VNAPPMOB_FX_API_KEY')

  console.log('Đang lấy giá vàng SJC...')
  const goldPayload = await fetchJson(GOLD_URL, goldKey)
  const gold = normalizeGold(goldPayload)
  const historyPoint = goldHistoryPoint(gold)

  const exchangeRate = await fetchExchangeRate(fxKey)

  const docData = {
    gold,
    exchangeRate,
    syncedAt: new Date().toISOString(),
  }

  if (hasServiceAccount()) {
    await writeWithAdmin(docData, historyPoint)
  } else {
    console.log('Không thấy serviceAccountKey.json — dùng Client SDK...')
    await writeWithClient(docData, historyPoint)
  }

  console.log(`- Vàng: ${gold.items.length} loại`)
  console.log(`- Ngoại hối (${exchangeRate.bankLabel}): ${exchangeRate.items.length} loại tiền`)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error.message || error)
    process.exit(1)
  })
