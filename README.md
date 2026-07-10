# Thị Trường Hôm Nay

Web app theo dõi **giá vàng SJC** và **tỷ giá Vietcombank**:

1. Script `npm run sync` gọi API VNAppMob  
2. Lưu kết quả vào **Firebase Firestore** (`market/latest`)  
3. Web app đọc realtime từ Firestore và hiển thị

```
API VNAppMob  →  scripts/sync.mjs  →  Firestore  →  React (Vite)
```

## API nguồn

| Dữ liệu | Endpoint |
|--------|----------|
| Giá vàng SJC | `https://api.vnappmob.com/api/v2/gold/sjc` |
| Tỷ giá VCB | `https://api.vnappmob.com/api/v2/exchange_rate/vcb` |

API yêu cầu header `Authorization: Bearer <api_key>`.

- Xin key vàng: https://api.vnappmob.com/api/request_api_key?scope=gold  
- Xin key ngoại hối: https://api.vnappmob.com/api/request_api_key?scope=exchange_rate  

Key mặc định hết hạn sau ~15 ngày — xin lại khi hết hạn.

## Setup nhanh

### 1. Cài dependency

```bash
npm install
```

### 2. Tạo Firebase project

1. Vào [Firebase Console](https://console.firebase.google.com/) → tạo project  
2. Bật **Firestore** (Create database → production mode)  
3. Deploy rules trong file `firestore.rules` (tab Rules → paste → Publish)  
4. Project settings → Your apps → thêm **Web app** → copy config vào `.env`  
5. Project settings → **Service accounts** → Generate new private key → lưu thành `serviceAccountKey.json` ở thư mục gốc (đã có trong `.gitignore`)

### 3. Cấu hình `.env`

```bash
copy .env.example .env
```

Điền:

- Các biến `VITE_FIREBASE_*` từ Firebase Web config  
- `VNAPPMOB_GOLD_API_KEY` và `VNAPPMOB_FX_API_KEY`  
- `FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json`

### 4. Sync dữ liệu lần đầu

```bash
npm run sync
```

### 5. Chạy web

```bash
npm run dev
```

Mở URL Vite in ra (thường `http://localhost:5173`).

## Scripts

| Lệnh | Mô tả |
|------|--------|
| `npm run dev` | Chạy web local |
| `npm run build` | Build production |
| `npm run sync` | Lấy API → ghi Firestore |
| `npm run preview` | Xem bản build |

## Cấu trúc Firestore

Document: `market/latest`

```json
{
  "syncedAt": "2026-07-10T08:00:00.000Z",
  "gold": {
    "source": "sjc",
    "updatedAt": "...",
    "items": [
      { "key": "1l", "label": "Vàng SJC 1 lượng", "buy": 0, "sell": 0 }
    ]
  },
  "exchangeRate": {
    "source": "vcb",
    "updatedAt": "...",
    "items": [
      { "currency": "USD", "buyCash": 0, "buyTransfer": 0, "sell": 0 }
    ]
  }
}
```

## Tự động sync (tuỳ chọn)

Có thể lên lịch GitHub Actions (file `.github/workflows/sync.yml`) mỗi giờ, hoặc chạy `npm run sync` bằng Task Scheduler / cron trên máy bạn.

Secrets cần cho CI: `VNAPPMOB_GOLD_API_KEY`, `VNAPPMOB_FX_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_JSON`, và các `VITE_FIREBASE_*` (ít nhất `VITE_FIREBASE_PROJECT_ID`).
