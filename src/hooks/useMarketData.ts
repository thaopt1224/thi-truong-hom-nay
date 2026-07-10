import { doc, getDoc, onSnapshot } from 'firebase/firestore'
import { useEffect, useRef, useState } from 'react'
import { db, isFirebaseConfigured, MARKET_DOC_PATH } from '../lib/firebase'
import { pullMarketToFirestore } from '../lib/pullMarket'
import { isEvenHourVietnam, shouldPullMarket } from '../lib/vietnamTime'
import type { MarketDoc } from '../types/market'

type MarketState = {
  data: MarketDoc | null
  loading: boolean
  error: string | null
  pulling: boolean
  pullNote: string | null
}

const LOAD_TIMEOUT_MS = 10000

const FIRESTORE_SETUP_HINT =
  'Firestore chưa sẵn sàng. Hãy tạo Firestore Database và publish rules từ file firestore.rules.'

function friendlyError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('permission')) {
    return FIRESTORE_SETUP_HINT
  }
  return message
}

export function useMarketData(): MarketState {
  const [state, setState] = useState<MarketState>({
    data: null,
    loading: true,
    error: null,
    pulling: false,
    pullNote: null,
  })
  const pullStarted = useRef(false)

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setState((s) => ({
        ...s,
        data: null,
        loading: false,
        error: 'Chưa cấu hình Firebase. Kiểm tra file .env (các biến VITE_FIREBASE_*).',
      }))
      return
    }

    const [collection, documentId] = MARKET_DOC_PATH.split('/')
    const ref = doc(db, collection, documentId)
    let settled = false

    const timeoutId = window.setTimeout(() => {
      if (settled) return
      settled = true
      setState((s) => ({
        ...s,
        loading: false,
        error: FIRESTORE_SETUP_HINT,
      }))
    }, LOAD_TIMEOUT_MS)

    const maybePull = async (hasData: boolean, syncedAt?: string | null) => {
      if (pullStarted.current) return
      if (!shouldPullMarket({ hasData, syncedAt })) {
        setState((s) => ({
          ...s,
          pullNote: isEvenHourVietnam()
            ? 'Giờ chẵn — dữ liệu khung giờ này đã được cập nhật.'
            : 'Ngoài giờ chẵn — chỉ hiển thị dữ liệu đã lưu trên Firebase.',
        }))
        return
      }

      pullStarted.current = true
      setState((s) => ({
        ...s,
        pulling: true,
        pullNote: hasData
          ? 'Giờ chẵn — đang kéo dữ liệu mới từ API…'
          : 'Chưa có dữ liệu — đang kéo lần đầu từ API…',
      }))

      try {
        await pullMarketToFirestore()
        setState((s) => ({
          ...s,
          pulling: false,
          pullNote: 'Đã cập nhật dữ liệu mới.',
        }))
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Pull API thất bại.'
        setState((s) => ({
          ...s,
          pulling: false,
          pullNote: message,
          // Giữ data cũ nếu có; chỉ set error khi không có gì để hiện
          error: s.data ? s.error : friendlyError(message),
        }))
      }
    }

    getDoc(ref)
      .then((snapshot) => {
        if (settled) return
        settled = true
        window.clearTimeout(timeoutId)

        const data = snapshot.exists() ? (snapshot.data() as MarketDoc) : null
        setState((s) => ({
          ...s,
          data,
          loading: false,
          error: data
            ? null
            : 'Chưa có dữ liệu trên Firestore. Đang kiểm tra có cần pull API…',
        }))

        void maybePull(Boolean(data), data?.syncedAt)
      })
      .catch((err: Error) => {
        if (settled) return
        settled = true
        window.clearTimeout(timeoutId)
        setState((s) => ({
          ...s,
          loading: false,
          error: friendlyError(err.message || FIRESTORE_SETUP_HINT),
        }))
      })

    const unsubscribe = onSnapshot(
      ref,
      (live) => {
        if (!live.exists()) return
        setState((s) => ({
          ...s,
          data: live.data() as MarketDoc,
          loading: false,
          error: null,
        }))
      },
      (err) => {
        setState((s) => ({
          ...s,
          error: friendlyError(err.message || 'Không đọc được dữ liệu từ Firebase.'),
        }))
      },
    )

    return () => {
      window.clearTimeout(timeoutId)
      unsubscribe()
    }
  }, [])

  return state
}
