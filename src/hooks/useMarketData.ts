import { doc, getDoc, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db, isFirebaseConfigured, MARKET_DOC_PATH } from '../lib/firebase'
import type { MarketDoc } from '../types/market'

type MarketState = {
  data: MarketDoc | null
  loading: boolean
  error: string | null
}

const LOAD_TIMEOUT_MS = 10000

const FIRESTORE_SETUP_HINT =
  'Firestore chưa sẵn sàng. Vào Firebase Console → Build → Firestore Database → Create database, bật API tại console.developers.google.com (project thi-truong-hom-nay), Publish rules từ file firestore.rules, rồi chạy lại npm run sync.'

function friendlyError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('permission')) {
    return FIRESTORE_SETUP_HINT
  }
  return message
}

function applySnapshot(
  exists: boolean,
  data: MarketDoc | undefined,
  setState: (state: MarketState) => void,
) {
  if (!exists) {
    setState({
      data: null,
      loading: false,
      error:
        'Chưa có dữ liệu trên Firestore. Chạy npm run sync sau khi đã tạo Firestore Database.',
    })
    return
  }

  setState({
    data: data as MarketDoc,
    loading: false,
    error: null,
  })
}

export function useMarketData(): MarketState {
  const [state, setState] = useState<MarketState>({
    data: null,
    loading: true,
    error: null,
  })

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setState({
        data: null,
        loading: false,
        error:
          'Chưa cấu hình Firebase. Kiểm tra file .env (các biến VITE_FIREBASE_*).',
      })
      return
    }

    const [collection, documentId] = MARKET_DOC_PATH.split('/')
    const ref = doc(db, collection, documentId)
    let settled = false
    let unsubscribe: (() => void) | undefined

    const timeoutId = window.setTimeout(() => {
      if (settled) return
      settled = true
      unsubscribe?.()
      setState({
        data: null,
        loading: false,
        error: FIRESTORE_SETUP_HINT,
      })
    }, LOAD_TIMEOUT_MS)

    getDoc(ref)
      .then((snapshot) => {
        if (settled) return
        settled = true
        window.clearTimeout(timeoutId)
        applySnapshot(snapshot.exists(), snapshot.data() as MarketDoc | undefined, setState)

        unsubscribe = onSnapshot(
          ref,
          (live) => {
            applySnapshot(live.exists(), live.data() as MarketDoc | undefined, setState)
          },
          (err) => {
            setState({
              data: null,
              loading: false,
              error: friendlyError(err.message || 'Không đọc được dữ liệu từ Firebase.'),
            })
          },
        )
      })
      .catch((err: Error) => {
        if (settled) return
        settled = true
        window.clearTimeout(timeoutId)
        setState({
          data: null,
          loading: false,
          error: friendlyError(err.message || FIRESTORE_SETUP_HINT),
        })
      })

    return () => {
      window.clearTimeout(timeoutId)
      unsubscribe?.()
    }
  }, [])

  return state
}
