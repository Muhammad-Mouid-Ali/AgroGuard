// Copies the ONNX Runtime files that the browser loads into public/ort.
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("public/ort", { recursive: true });
for (const ext of ["mjs", "wasm"]) {
  const file = `ort-wasm-simd-threaded.${ext}`;
  cpSync(`node_modules/onnxruntime-web/dist/${file}`, `public/ort/${file}`);
}
