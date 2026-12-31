# 收到回覆後：如何記錄 Gate 0 結論

本文件只寫流程。撰寫本文件的工作包沒有修改 `gate0.json`，八項至今仍是 `pending`。以下步驟在收到書面回覆後，由被指派的人執行。

## 1. 先確認回覆有效

- 是書面：公文回函、用印或簽署的授權書、正式工單或電子郵件紀錄。口頭答覆不算。
- 來自詢問對象所屬單位，且涵蓋該項 `G0-n.md` 的「要確認的事」。部分涵蓋時，只記錄已涵蓋的部分，其餘維持 `pending`。
- 結論明確。含糊的答覆（例如「原則上可」）要回頭請對方以書面確認，不自行解讀為通過。
- 未收到回覆不視為默許。

## 2. 命名並存放證據檔

檔名規則：

```text
G0-<編號>_<YYYY-MM-DD>_<類型>_<流水號>.<副檔名>
```

- `<編號>`：1 到 8。
- `<YYYY-MM-DD>`：書面文件上載明的日期，用西元年、月日補零。公文上的民國日期要先換算（民國年加 1911）。
- `<類型>`：`reply`（回函）、`license`（授權書）、`minutes`（會議紀錄）、`ticket`（工單）、`draft`（經核可的聲明草稿）。
- `<流水號>`：同一天同類型有多份時，從 `01` 開始。

存放位置：證據檔含簽署人與承辦人資訊，**不放進公開的 Git 儲存庫**。放在校方指定、有存取控制的位置（例如校內共用空間），並在 PR 描述寫明位置。`gate0.json` 只記錄檔名。全景圖、授權書掃描檔與其他個資檔案，同樣不得提交。

## 3. 更新 `gate0.json`

每一項的欄位：

| 欄位 | 內容 |
|---|---|
| `status` | 通過填 `passed`。只有 G0-4 可以填 `fallback_on_campus`（校方不採校外託管並核准校內主機）。其他值不要自創 |
| `evidence` | 上一節的檔名。多份時只放決定性的那一份，其餘在 ROADMAP §3 的備註列出 |
| `date` | 與 `evidence` 檔名中的日期相同，格式 `YYYY-MM-DD` |

範例（僅示意格式，不是真實結論）：

```json
"G0-4": { "status": "fallback_on_campus", "evidence": "G0-4_2026-03-02_reply_01.pdf", "date": "2026-03-02" }
```

規則：

- 一次只改一項，一項一個 commit，commit 訊息格式 `docs(gate0): G0-4 記錄回函結論`。
- 未通過的項目 `status` 維持 `pending`，`evidence` 與 `date` 填未通過的回函；在 ROADMAP 狀態欄寫「未通過」與採用的退場方案。是否新增專屬的 `rejected` 值，需先由協調者決定並更新 `scripts/lib/deploy.mjs` 的閘門檢查，不得直接自創。
- `date` 不是記錄當天，是文件日期。
- 已記錄為 `passed` 的項目，不得因為再次詢問而被改回，除非有新的書面撤回，並走相同流程。

## 4. 更新 ROADMAP §3

在 `openspec/ROADMAP.md` §3 的表格，找到對應列：

- 「負責」欄：把「待指派」改為單位或職稱，不寫私人聯絡方式。
- 「狀態」欄：依序用「未開始」「已發函」「通過」「通過（改校內主機）」「未通過」。「已發函」可在發出函稿時先填，並註明發文日期 `YYYY-MM-DD`。
- 若退場方案生效（例如 G0-4 為 `fallback_on_campus`），在 ROADMAP §3 表下方寫一行說明與日期。

## 5. 連動項目

- 記錄 G0-4、G0-5、G0-6 的結論後，依 G0-5、G0-6 回函選定 design D1 的選項，並寫入 `docs/deploy.md`，這是 `add-deploy-and-legacy-redirect` 任務 1.1 的驗證條件。
- 記錄 G0-1、G0-2 的結論後，是 `add-panorama-viewer` 任務 1.1 的驗證條件。
- `openspec/changes/*/tasks.md` 的勾選由協調者統一處理，記錄結論的 PR 不修改它。

## 6. 驗證

```bash
node scripts/check-gate0.mjs --target=cloudflare
node scripts/check-gate0.mjs --target=on-campus
npm test
```

八項都到位前，兩個指令都會失敗並列出未通過的項目，這是正常結果。`npm test` 內的 `tests/gate0-docs.test.mjs` 只檢查文件格式，不檢查 `gate0.json` 的內容。
