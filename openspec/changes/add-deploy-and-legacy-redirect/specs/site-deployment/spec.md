# Spec Delta

## Purpose

定義校園導覽網站的建置產出、部署閘門、預覽存取控制、版本回復，以及在託管商不合規時退回校內靜態主機的能力。

## ADDED Requirements

### Requirement: 建置產出為可攜的純靜態檔案
建置 SHALL 產出只含靜態檔案的目錄，任何支援 https 的靜態檔案伺服器都能直接提供服務，MUST NOT 依賴託管商的伺服器端執行環境。

#### Scenario: 在一般靜態伺服器上運作
- **WHEN** 將建置產出放到一般 Apache 靜態主機
- **THEN** 首頁、兩個校區、任一景點與全景都可正常使用

### Requirement: 公開部署需通過 Gate 0
production 部署 MUST 依目標託管環境驗證 Gate 0 狀態：G0-1 至 G0-3 及 G0-5 至 G0-8 皆 MUST 為 `passed`；目標為校外託管（Cloudflare Pages）時 G0-4 MUST 為 `passed`，目標為校內靜態主機退場環境（Apache）時 G0-4 SHALL 允許為 `passed` 或 `fallback_on_campus`（校方裁定不採校外託管並核准改用校內主機），但 MUST NOT 為 `pending` 或未裁定。任一適用項目未通過時，部署流程 MUST 失敗並列出未通過項目。

#### Scenario: Gate 0 未完成
- **WHEN** G0-4（託管合規）狀態為 `pending` 時觸發任一託管目標的 production 部署
- **THEN** 部署失敗，訊息列出 G0-4

#### Scenario: 校外託管未獲准而改部署至核准的校內主機
- **WHEN** G0-4 狀態為 `fallback_on_campus` 且 G0-1 至 G0-3、G0-5 至 G0-8 皆為 `passed`
- **THEN** 針對校外託管（Cloudflare Pages）的 production 部署失敗並列出 G0-4，針對校內靜態主機的 production 部署通過閘門

### Requirement: 部署前自動檢查
每次部署前 SHALL 自動執行資料驗證（release 模式）、建物驗證、全景素材驗證、連結驗證、效能預算與混合內容檢查。任一失敗 MUST 中止部署。

#### Scenario: 效能預算失敗
- **WHEN** 首屏傳輸量超過預算
- **THEN** 部署中止，已上線的版本不受影響

### Requirement: 預覽部署需存取控制
每個 pull request SHALL 產生預覽部署，預覽 MUST 受存取控制，只有授權人員能看到內容。

#### Scenario: 未授權開啟預覽
- **WHEN** 未登入的使用者開啟預覽網址
- **THEN** 看到存取控制頁，看不到全景或文案

### Requirement: 版本可回復
production SHALL 可在 5 分鐘內回復到前一個成功部署的版本。

#### Scenario: 回復
- **WHEN** 新版本上線後發現嚴重錯誤並執行回復
- **THEN** 5 分鐘內使用者看到前一版本

### Requirement: 可退回校內靜態主機
系統 SHALL 能在 1 小時內把網站從首選託管切換到校內靜態主機，且轉址與安全標頭行為一致。轉址與標頭設定 MUST 由同一份來源產生兩種託管格式。

#### Scenario: 託管不合規
- **WHEN** 校方判定首選託管不合規並要求切換
- **THEN** 依 runbook 操作，1 小時內校內主機提供相同網站，轉址與混合內容檢查都通過
