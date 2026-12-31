## 做了什麼

<!-- 一到三句。關聯的 OpenSpec change 或工作包。 -->

## 驗收標準逐項證據

| 驗收標準 | 結果（通過／未通過） | 證據（指令輸出、檔案路徑、連結） |
|---|---|---|
| AC1 | | |
| AC2 | | |

## 測試證據（TDD）

### 紅（實作前，因正確原因失敗）

```text
指令：
輸出摘要：
```

### 綠（實作後）

```text
指令：
輸出摘要：
```

### 提交前檢查

- [ ] `npm test`
- [ ] `npm run validate:data`
- [ ] `npm run validate:buildings`
- [ ] `npm run validate:panoramas`
- [ ] `npm run openspec:validate`
- [ ] `node scripts/license-check.mjs`（依賴有變動時已重新 `--write`）

## 全景圖與座標

- [ ] 本 PR **不含**任何全景圖或其衍生檔（`pano/`、`web/public/pano/`、`.cache/`、`*.webp`、`*.jpg`），已用 `git diff --cached --stat` 確認
- [ ] 本 PR 含座標變更（`data/spots.geojson` 的座標）
  - 定位者：
  - 預計複核者（必須是另一個人）：
- [ ] 本 PR **沒有**把任何座標標為 `verified`，也沒有代填 `coord_by`、`coord_checked_by`（若有，請說明由誰人工定位與複核，並附依據）
- [ ] 本 PR 沒有修改 `gate0.json`

## Gate 0 影響

<!-- 對照 openspec/ROADMAP.md §3 與 docs/compliance/data-and-assets.md。沒有影響就寫「無」並說明理由。 -->

| 編號 | 是否受影響 | 說明 |
|---|---|---|
| G0-1／G0-2（全景圖著作權、肖像權） | | |
| G0-3（舊站文字、校徽、名稱、舊地圖圖片） | | |
| G0-7（第三方底圖條款與署名） | | |
| G0-8（OSM 衍生資料與 ODbL） | | |
| 其他（G0-4、G0-5、G0-6） | | |

需要法律判斷的事項請列在此處並標「需人工／法務確認」，不要自行下結論：

## 做不到或需要人決定的事

## 建議的 package.json 變更

<!-- 沒有就寫「無」。 -->
