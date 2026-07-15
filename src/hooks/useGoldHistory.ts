import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db, isFirebaseConfigured } from '../lib/firebase'
import type { GoldHistoryPoint } from '../types/market'

const HISTORY_DAYS = 30

export function useGoldHistory(): GoldHistoryPoint[] {
  const [points, setPoints] = useState<GoldHistoryPoint[]>([])

  useEffect(() => {
    if (!isFirebaseConfigured || !db) return

    const q = query(collection(db, 'goldHistory'), orderBy('date', 'desc'), limit(HISTORY_DAYS))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map((d) => d.data() as GoldHistoryPoint)
      setPoints(docs.reverse())
    })

    return unsubscribe
  }, [])

  return points
}
