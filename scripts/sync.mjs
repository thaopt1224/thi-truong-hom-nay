import 'dotenv/config'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { initializeApp as initAdmin, cert, getApps as getAdminApps } from 'firebase-admin/app'
import { getFirestore as getAdminFirestore, FieldValue } from 'firebase-admin/firestore'
import { initializeApp as initClient, getApps as getClientApps } from 'firebase/app'
import { getFirestore as getClientFirestore, doc, setDoc } from 'firebase/firestore'
import { itemsFromGoldRaw } from '../src/lib/goldLabels.js'

const GOLD_URL = 'https://api.vnappmob.com/api/v2/gold/sjc'
const FX_BANKS = [
  { id: 'vcb', label: 'Vietcombank' },
  { id: 'bid', label: 'BIDV' },
  { id: 'ctg', label: 'VietinBank' },
]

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

async function writeWithAdmin(docData) {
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
}

async function writeWithClient(docData) {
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
}

async function main() {
  const goldKey = requireEnv('VNAPPMOB_GOLD_API_KEY')
  const fxKey = requireEnv('VNAPPMOB_FX_API_KEY')

  console.log('Đang lấy giá vàng SJC...')
  const goldPayload = await fetchJson(GOLD_URL, goldKey)
  const gold = normalizeGold(goldPayload)

  const exchangeRate = await fetchExchangeRate(fxKey)

  const docData = {
    gold,
    exchangeRate,
    syncedAt: new Date().toISOString(),
  }

  if (hasServiceAccount()) {
    await writeWithAdmin(docData)
  } else {
    console.log('Không thấy serviceAccountKey.json — dùng Client SDK...')
    await writeWithClient(docData)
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
