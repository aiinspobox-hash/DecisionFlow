# Vibe-Driven Decision Scheduler 專案架構

本文件描述目前已建立內容，以及第一階段建議的完整目錄結構（Next.js App Router + Tailwind + Lucide + Zustand）。

## 1) 目前已存在結構

```text
decision-making-system/
├─ app/
│  └─ page.tsx
├─ spec.md
├─ package.json
├─ package-lock.json
└─ node_modules/
```

## 2) 已安裝套件

### Runtime Dependencies
- `next`
- `react`
- `react-dom`
- `lucide-react`
- `zustand`

### Dev Dependencies
- `typescript`
- `@types/node`
- `@types/react`
- `@types/react-dom`
- `tailwindcss`
- `postcss`
- `autoprefixer`
- `eslint`
- `eslint-config-next`

## 3) 建議完整架構（第一階段目標）

```text
decision-making-system/
├─ app/
│  ├─ layout.tsx                # 全域版面（字體/主題/metadata）
│  ├─ globals.css               # Tailwind 載入與全域樣式
│  ├─ page.tsx                  # Dashboard 首頁（壓力值/聚焦卡/智慧清單）
│  └─ api/
│     └─ health/
│        └─ route.ts            # (可選) 健康檢查 API
│
├─ components/
│  ├─ dashboard/
│  │  ├─ StressHeader.tsx       # 系統壓力等級區塊
│  │  ├─ FocusTaskCard.tsx      # 中央單一卡片
│  │  └─ SmartBacklog.tsx       # 智慧清單 + blocked 標記
│  └─ ui/
│     └─ ...                    # 共用 UI 元件（後續可接 shadcn）
│
├─ lib/
│  ├─ priority/
│  │  └─ calculatePriority.ts   # 核心排序演算法（importance/deadline/dependency）
│  ├─ stress/
│  │  └─ computeStress.ts        # 壓力值計算（估時 vs 可用時間）
│  └─ utils.ts                  # 共用工具函式
│
├─ store/
│  └─ taskStore.ts              # Zustand 任務狀態管理
│
├─ types/
│  └─ task.ts                   # Task 型別定義（含 dependencies）
│
├─ public/
│  └─ ...                       # 靜態資源
│
├─ spec.md                      # 需求規格
├─ structure.md                 # 專案架構文件（本檔）
├─ package.json
├─ package-lock.json
├─ tsconfig.json
├─ next.config.ts
├─ postcss.config.mjs
├─ eslint.config.mjs
└─ tailwind.config.ts           # 若採 Tailwind v4 可依實作調整
```

## 4) 核心資料流（第一階段）

1. `store/taskStore.ts` 管理任務資料（含 `importance`、`difficulty`、`deadline`、`dependencies`）。
2. `lib/priority/calculatePriority.ts` 計算每個任務分數：
   - deadline 越近分數越高
   - importance 權重最大
   - 被多個任務依賴時額外加權（critical path boost）
3. `app/page.tsx` 讀取 store 並渲染：
   - 頂部壓力等級
   - 中央最高分任務
   - 下方剩餘任務與 blocked 標記

## 5) 下一步建議

- 補齊 Next.js 基礎設定檔（`layout.tsx`、`globals.css`、`tsconfig.json`、`next.config.ts` 等）。
- 將 `app/page.tsx` 內的邏輯拆分到 `store/` 與 `lib/`，提高可維護性。
- 新增單元測試（至少針對 `calculatePriority` 與 dependency blocking 判斷）。
