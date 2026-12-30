# Spec Delta

## Purpose

定義全景圖素材的衍生規格、大小預算、授權與肖像權紀錄，以及在授權未確認前阻止公開發布的閘門。

## ADDED Requirements

### Requirement: 每張全景有三級衍生圖
每個景點的全景 SHALL 產生三個 2:1 等距柱狀投影 WebP：thumb（寬 512）、2k（寬 2048）、4k（寬 4096）。衍生圖 MUST 由原圖以可重現的指令產生。

#### Scenario: 缺少衍生級別
- **WHEN** 某景點缺少 thumb、2k、4k 任一檔案
- **THEN** 全景素材驗證失敗並列出缺少的 `pos` 與級別

#### Scenario: 比例錯誤
- **WHEN** 某衍生圖寬高比不是 2:1
- **THEN** 全景素材驗證失敗

### Requirement: 全景大小預算
全部衍生圖總量 MUST ≤ 95 MB；單檔 4k ≤ 1.6 MB、2k ≤ 450 KB、thumb ≤ 30 KB。任何單檔 MUST 小於託管單檔上限 25 MiB。

#### Scenario: 單檔超出預算
- **WHEN** 某張 4k 圖大於 1.6 MB
- **THEN** 全景素材驗證失敗，並顯示檔案大小

### Requirement: 全景來源與授權紀錄
每張全景 MUST 在 manifest 中記錄：`pos`、原圖來源 URL、原圖 checksum、拍攝年份、拍攝裝置、著作權人、授權範圍、肖像權處理狀態。任何欄位缺漏 MUST 讓驗證失敗。

#### Scenario: 缺授權紀錄
- **WHEN** 某張全景沒有著作權人或授權範圍
- **THEN** 全景素材驗證失敗

### Requirement: 授權未通過不得公開發布
當 Gate 0 的 G0-1（全景著作權）或 G0-2（肖像權）狀態不是「通過」時，公開版本的建置 MUST NOT 輸出任何全景圖，且全景入口 MUST 顯示「全景整理中」。本地與受存取控制的預覽不受此限。

#### Scenario: G0-1 未通過
- **WHEN** 在 G0-1 未通過的狀態下執行公開建置
- **THEN** 產出目錄中全景圖檔案數為 0，景點卡顯示「全景整理中」

### Requirement: 人臉與車牌遮蔽
依 G0-2 結論需要遮蔽時，每張全景 MUST 完成遮蔽並由他人檢查，manifest 中標記為已檢查後才可發布。

#### Scenario: 未檢查遮蔽
- **WHEN** G0-2 要求遮蔽，且某張全景的遮蔽狀態不是「已檢查」
- **THEN** 公開建置不輸出該張全景
