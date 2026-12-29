import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync as compress } from 'node:zlib';

// The published HTML embeds gzip streams created on Windows (RFC 1952 OS = 10).
// Pin this metadata byte so the same payload rebuilds byte-for-byte on Linux.
function gzipSync(data, options) {
  const stream = compress(data, options);
  stream[9] = 10;
  return stream;
}
import { pathToFileURL } from 'node:url';

const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

// Unused Standard-rule NNUE slice in rapfi.data (mix9svqstandard_bs15.bin.lz4).
// Zeroing this unused slice before gzipping shrinks offline.html by ~14 MB while keeping
// Free-style (rule 0) and Renju (rule 4) Mix9svq NNUE networks 100% intact.
const STANDARD_SLICE_START = 29877697;
const STANDARD_SLICE_END = 40223472;

// Package a single self-contained offline HTML with Rapfi Mix9svq NNUE WASM (gzipped) embedded as Base64.
export function offlineHTML() {
  const source = read('index.html');
  const scripts = [...source.matchAll(/<script defer src="\.\/([^"]+)"><\/script>/g)]
    .map(match => match[1])
    .filter(file => !['site.js', 'download.js', 'versions.js'].includes(file))
    .map(file => {
      const code = read(file);
      if (/<\/script/i.test(code)) throw Error('Unsafe inline script in ' + file);
      return '<script>\n' + code + '</script>';
    });

  const workerJs = read('vendor/rapfi/rapfi-worker.js');
  const rapfiJs = read('vendor/rapfi/rapfi-single-simd128.js');
  if (/<\/script/i.test(workerJs) || /<\/script/i.test(rapfiJs)) {
    throw Error('Unsafe inline script in vendor/rapfi');
  }
  const wasmGzB64 = gzipSync(readFileSync('vendor/rapfi/rapfi-single-simd128.wasm'), { level: 9 }).toString('base64');

  const dataBuf = Buffer.from(readFileSync('vendor/rapfi/rapfi.data'));
  if (dataBuf.length >= STANDARD_SLICE_END) {
    dataBuf.fill(0, STANDARD_SLICE_START, STANDARD_SLICE_END);
  }
  const dataGzB64 = gzipSync(dataBuf, { level: 6 }).toString('base64');

  const embedScript = '<script>\nwindow.__GOMOKU_MASTER_EMBED__ = ' +
    JSON.stringify({ workerJs, js: rapfiJs, wasmGzB64, dataGzB64 }) + ';\n</script>';

  const notice = read('LICENSE').trimEnd().replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  return source
    .replace(/<!-- web:head -->[\s\S]*?<!-- \/web:head -->/, () =>
      '<meta name="robots" content="noindex">\n  <style>\n' + read('style.css') + '</style>')
    .replace(/ *<!-- web:install -->[\s\S]*?<!-- \/web:install -->\n/, '    <p data-text="fixedVersion"></p>\n')
    .replace(/<a href="\.\/LICENSE" dir="ltr">([^<]+)<\/a>/, (_, label) =>
      '<details dir="ltr" lang="en"><summary>' + label + '</summary><pre>' + notice + '</pre></details>')
    .replace('</body>', () => embedScript + '\n' + scripts.join('\n') + '\n</body>');
}

export function buildOffline() {
  writeFileSync('offline.html', offlineHTML());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) buildOffline();
