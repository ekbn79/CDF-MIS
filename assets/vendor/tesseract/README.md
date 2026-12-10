# Bundled OCR engine (Tesseract.js)

Scan-to-capture reads paper forms on the device with Tesseract.js, so it works without a
network once the app has been opened once. Nothing is sent to a third-party service.

| File | Source | Licence |
| --- | --- | --- |
| tesseract.min.js, worker.min.js | npm tesseract.js 5.1.1 (dist) | Apache 2.0 (LICENSE-tesseract.js.md) |
| core/tesseract-core-lstm.wasm.js, core/tesseract-core-simd-lstm.wasm.js | npm tesseract.js-core 5.1.1 | Apache 2.0 (core/LICENSE) |
| lang/eng.traineddata.gz | npm @tesseract.js-data/eng 1.0.0 (4.0.0_best_int) | Apache 2.0 (Tesseract tessdata) |

The worker loads only one core file (SIMD or not, depending on the device). Add a Chichewa
model later by placing `nya.traineddata.gz` in `lang/` and setting `ocr.languages` in
`assets/js/config.js` to `"eng+nya"`.
