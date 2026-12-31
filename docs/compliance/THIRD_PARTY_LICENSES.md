# 第三方軟體授權（production 依賴）

本檔由 `node scripts/license-check.mjs --write` 依 `package-lock.json` 與 `node_modules/<pkg>/package.json` 產生，請勿手改；`tests/license-check.test.mjs` 會比對是否過期。

「production」指會被 Vite 打包進 `dist/` 的套件：`web/src` 直接 import 的套件與其遞移依賴。建置與測試工具（vite、sharp、playwright 等）不在此列，其授權檢查見 `docs/compliance/data-and-assets.md` 與腳本的 dev 允許清單。

直接 import 的套件：`@photo-sphere-viewer/core`、`@photo-sphere-viewer/gyroscope-plugin`、`@photo-sphere-viewer/markers-plugin`、`maplibre-gl`。

共 30 個不重複的「套件@版本」（遞移閉包為保守上界：只要 lock 的依賴樹可達即列入，不論 Vite tree-shaking 後是否實際進入 bundle）。允許清單：MIT、BSD-2-Clause、BSD-3-Clause、ISC、Apache-2.0、0BSD、BlueOak-1.0.0。

| 套件 | 版本 | 授權 | 來源 |
|---|---|---|---|
| @mapbox/jsonlint-lines-primitives | 2.0.3 | MIT | https://github.com/mapbox/jsonlint |
| @mapbox/point-geometry | 1.1.0 | ISC | https://github.com/mapbox/point-geometry |
| @mapbox/tiny-sdf | 2.3.0 | BSD-2-Clause | https://github.com/mapbox/tiny-sdf |
| @mapbox/unitbezier | 0.0.1 | BSD-2-Clause | https://github.com/mapbox/unitbezier |
| @mapbox/unitbezier | 1.0.0 | BSD-2-Clause | https://github.com/mapbox/unitbezier |
| @mapbox/vector-tile | 2.0.5 | BSD-3-Clause | https://github.com/mapbox/vector-tile-js |
| @mapbox/whoots-js | 3.1.0 | ISC | https://github.com/mapbox/whoots-js |
| @maplibre/geojson-vt | 6.3.3 | ISC | https://github.com/maplibre/geojson-vt |
| @maplibre/maplibre-gl-style-spec | 24.10.0 | ISC | https://github.com/maplibre/maplibre-style-spec |
| @maplibre/mlt | 1.6.1 | (MIT OR Apache-2.0) | https://github.com/maplibre/maplibre-tile-spec |
| @maplibre/vt-pbf | 4.3.5 | MIT | https://github.com/maplibre/vt-pbf |
| @photo-sphere-viewer/core | 5.15.1 | MIT | https://github.com/mistic100/Photo-Sphere-Viewer |
| @photo-sphere-viewer/gyroscope-plugin | 5.15.1 | MIT | https://github.com/mistic100/Photo-Sphere-Viewer |
| @photo-sphere-viewer/markers-plugin | 5.15.1 | MIT | https://github.com/mistic100/Photo-Sphere-Viewer |
| @types/geojson | 7946.0.16 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |
| earcut | 3.3.0 | ISC | https://github.com/mapbox/earcut |
| gl-matrix | 3.4.4 | MIT | https://github.com/toji/gl-matrix |
| json-stringify-pretty-compact | 4.0.0 | MIT | https://github.com/lydell/json-stringify-pretty-compact |
| kdbush | 4.1.0 | ISC | https://github.com/mourner/kdbush |
| maplibre-gl | 5.24.2 | BSD-3-Clause | https://github.com/maplibre/maplibre-gl-js |
| minimist | 1.2.8 | MIT | https://github.com/minimistjs/minimist |
| murmurhash-js | 1.0.0 | MIT | https://github.com/mikolalysenko/murmurhash-js |
| pbf | 4.0.2 | BSD-3-Clause | https://github.com/mapbox/pbf |
| pbf | 5.2.1 | BSD-3-Clause | https://github.com/mapbox/pbf |
| potpack | 2.1.0 | ISC | https://github.com/mapbox/potpack |
| protocol-buffers-schema | 3.6.1 | MIT | https://github.com/mafintosh/protocol-buffers-schema |
| quickselect | 3.0.0 | ISC | https://github.com/mourner/quickselect |
| resolve-protobuf-schema | 2.1.0 | MIT | https://github.com/mafintosh/resolve-protobuf-schema |
| three | 0.185.1 | MIT | https://github.com/mrdoob/three.js |
| tinyqueue | 3.0.0 | ISC | https://github.com/mourner/tinyqueue |
