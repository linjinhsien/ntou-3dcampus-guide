# Spec Delta

## Purpose

定義舊 Unity 版校園導覽網址導向新站的規則，讓舊連結、書籤與搜尋引擎結果都能到達正確的新頁面，不出現 404。

## ADDED Requirements

### Requirement: 已知舊網址永久轉址
舊站對應表中的每個舊網址 SHALL 以 HTTP 301 轉到對應的新網址，例如 `index.html` 到基隆視圖、`index2.html` 到 `?campus=matsu`。

#### Scenario: 開啟舊馬祖頁
- **WHEN** 使用者開啟舊網址 `/index2.html`
- **THEN** 收到 301，最終落在新站馬祖視圖

#### Scenario: 開啟舊基隆頁
- **WHEN** 使用者開啟舊網址 `/index.html`
- **THEN** 收到 301 或直接取得新站首頁，顯示基隆視圖

### Requirement: 舊 Unity 資源不再提供
舊站 `Build/`、`Build2/`、`TemplateData/` 下的任何網址 SHALL 不再回傳舊 Unity 檔案，MUST 以 301 轉到新站首頁。

#### Scenario: 外部引用舊 data
- **WHEN** 有請求 `/Build2/` 下的檔案
- **THEN** 收到 301 轉到首頁，不回傳 390 MB 的舊檔案

### Requirement: 未知舊網址不回 404
不在對應表中的舊網址 SHALL 導到新站首頁，MUST NOT 回傳 404。新站自己不存在的資源（例如缺少的圖檔）不在此限。

#### Scenario: 未知舊網址
- **WHEN** 使用者開啟一個不在對應表中的舊網址
- **THEN** 最終顯示新站首頁

### Requirement: 轉址規則可驗證
轉址規則 SHALL 由舊站對應表自動產生，並以自動測試逐條檢查狀態碼與最終網址。規則數量 MUST 在託管商上限內。

#### Scenario: 對應表新增項目
- **WHEN** 對應表新增一個舊網址
- **THEN** 重新產生的規則包含該網址，自動測試也涵蓋它
