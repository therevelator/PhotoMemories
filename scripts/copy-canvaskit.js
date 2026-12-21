// The browser preview loads Skia from /canvaskit.wasm. Phones do not use this file.
const fs = require('fs');
const path = require('path');

const skia = path.dirname(require.resolve('@shopify/react-native-skia/package.json'));
const source = require.resolve('canvaskit-wasm/bin/full/canvaskit.wasm', { paths: [skia] });
fs.mkdirSync(path.join(__dirname, '..', 'public'), { recursive: true });
fs.copyFileSync(source, path.join(__dirname, '..', 'public', 'canvaskit.wasm'));
