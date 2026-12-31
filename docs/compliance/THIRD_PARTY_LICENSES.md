# 第三方軟體授權（production 依賴）

本檔由 `node scripts/license-check.mjs --write` 依 `package-lock.json` 與 `node_modules/<pkg>/package.json` 產生，請勿手改；`tests/license-check.test.mjs` 會比對是否過期。

「production」指會被 Vite 打包進 `dist/` 的套件：`web/src` 直接 import 的套件與其遞移依賴。建置與測試工具（vite、sharp、playwright 等）不在此列，其授權檢查見 `docs/compliance/data-and-assets.md` 與腳本的 dev 允許清單。

直接 import 的套件：`@photo-sphere-viewer/core`、`@photo-sphere-viewer/gyroscope-plugin`、`@photo-sphere-viewer/markers-plugin`、`maplibre-gl`。

共 30 個不重複的「套件@版本」（遞移閉包為保守上界：只要 lock 的依賴樹可達即列入，不論 Vite tree-shaking 後是否實際進入 bundle）。允許清單：MIT、BSD-2-Clause、BSD-3-Clause、ISC、Apache-2.0、0BSD、BlueOak-1.0.0。

| 套件 | 版本 | 授權 | 來源 |
|---|---|---|---|
| @mapbox/jsonlint-lines-primitives | 2.0.3 | MIT | https://www.npmjs.com/package/@mapbox/jsonlint-lines-primitives/v/2.0.3 |
| @mapbox/point-geometry | 1.1.0 | ISC | https://www.npmjs.com/package/@mapbox/point-geometry/v/1.1.0 |
| @mapbox/tiny-sdf | 2.3.0 | BSD-2-Clause | https://www.npmjs.com/package/@mapbox/tiny-sdf/v/2.3.0 |
| @mapbox/unitbezier | 0.0.1 | BSD-2-Clause | https://www.npmjs.com/package/@mapbox/unitbezier/v/0.0.1 |
| @mapbox/unitbezier | 1.0.0 | BSD-2-Clause | https://www.npmjs.com/package/@mapbox/unitbezier/v/1.0.0 |
| @mapbox/vector-tile | 2.0.5 | BSD-3-Clause | https://www.npmjs.com/package/@mapbox/vector-tile/v/2.0.5 |
| @mapbox/whoots-js | 3.1.0 | ISC | https://www.npmjs.com/package/@mapbox/whoots-js/v/3.1.0 |
| @maplibre/geojson-vt | 6.3.3 | ISC | https://www.npmjs.com/package/@maplibre/geojson-vt/v/6.3.3 |
| @maplibre/maplibre-gl-style-spec | 24.10.0 | ISC | https://www.npmjs.com/package/@maplibre/maplibre-gl-style-spec/v/24.10.0 |
| @maplibre/mlt | 1.6.1 | (MIT OR Apache-2.0) | https://www.npmjs.com/package/@maplibre/mlt/v/1.6.1 |
| @maplibre/vt-pbf | 4.3.5 | MIT | https://www.npmjs.com/package/@maplibre/vt-pbf/v/4.3.5 |
| @photo-sphere-viewer/core | 5.15.1 | MIT | https://www.npmjs.com/package/@photo-sphere-viewer/core/v/5.15.1 |
| @photo-sphere-viewer/gyroscope-plugin | 5.15.1 | MIT | https://www.npmjs.com/package/@photo-sphere-viewer/gyroscope-plugin/v/5.15.1 |
| @photo-sphere-viewer/markers-plugin | 5.15.1 | MIT | https://www.npmjs.com/package/@photo-sphere-viewer/markers-plugin/v/5.15.1 |
| @types/geojson | 7946.0.16 | MIT | https://www.npmjs.com/package/@types/geojson/v/7946.0.16 |
| earcut | 3.3.0 | ISC | https://www.npmjs.com/package/earcut/v/3.3.0 |
| gl-matrix | 3.4.4 | MIT | https://www.npmjs.com/package/gl-matrix/v/3.4.4 |
| json-stringify-pretty-compact | 4.0.0 | MIT | https://www.npmjs.com/package/json-stringify-pretty-compact/v/4.0.0 |
| kdbush | 4.1.0 | ISC | https://www.npmjs.com/package/kdbush/v/4.1.0 |
| maplibre-gl | 5.24.2 | BSD-3-Clause | https://www.npmjs.com/package/maplibre-gl/v/5.24.2 |
| minimist | 1.2.8 | MIT | https://www.npmjs.com/package/minimist/v/1.2.8 |
| murmurhash-js | 1.0.0 | MIT | https://www.npmjs.com/package/murmurhash-js/v/1.0.0 |
| pbf | 4.0.2 | BSD-3-Clause | https://www.npmjs.com/package/pbf/v/4.0.2 |
| pbf | 5.2.1 | BSD-3-Clause | https://www.npmjs.com/package/pbf/v/5.2.1 |
| potpack | 2.1.0 | ISC | https://www.npmjs.com/package/potpack/v/2.1.0 |
| protocol-buffers-schema | 3.6.1 | MIT | https://www.npmjs.com/package/protocol-buffers-schema/v/3.6.1 |
| quickselect | 3.0.0 | ISC | https://www.npmjs.com/package/quickselect/v/3.0.0 |
| resolve-protobuf-schema | 2.1.0 | MIT | https://www.npmjs.com/package/resolve-protobuf-schema/v/2.1.0 |
| three | 0.185.1 | MIT | https://www.npmjs.com/package/three/v/0.185.1 |
| tinyqueue | 3.0.0 | ISC | https://www.npmjs.com/package/tinyqueue/v/3.0.0 |
