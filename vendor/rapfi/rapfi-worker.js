'use strict';

// Web Worker host for Rapfi Mix9svq NNUE Single-Threaded WASM (GPL-3.0-or-later).
// Supports both HTTP/HTTPS PWA loading (init-url) and zero-fetch portable offline HTML (init-embed).

let engine = null;

function createMemory() {
  // 64 MB initial, 512 MB max — safe on desktop and mobile Safari/Chrome.
  return new WebAssembly.Memory({ initial: 1024, maximum: 8192 });
}

self.onmessage = async (e) => {
  const msg = e.data;
  if (!msg || !msg.type) return;

  if (msg.type === 'init-url') {
    try {
      const baseUrl = msg.baseUrl;
      self.importScripts(baseUrl + 'rapfi-single-simd128.js');
      const factory = self.Rapfi;
      if (typeof factory !== 'function') throw Error('Rapfi factory unavailable');
      engine = await factory({
        locateFile(file) {
          if (/^rapfi.*\.data$/.test(file)) return baseUrl + 'rapfi.data';
          return baseUrl + file;
        },
        wasmMemory: createMemory(),
        onReceiveStdout(line) { self.postMessage({ type: 'stdout', line: String(line) }); },
        onReceiveStderr(line) { self.postMessage({ type: 'stderr', line: String(line) }); },
        onExit(code) { self.postMessage({ type: 'exit', code }); },
        setStatus(status) { self.postMessage({ type: 'status', status: String(status) }); }
      });
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({ type: 'fatal', message: String((err && err.message) || err) });
    }
  } else if (msg.type === 'init-embed') {
    try {
      const mod = { exports: {} };
      (new Function('module', 'exports', msg.jsText))(mod, mod.exports);
      const factory = mod.exports;
      if (typeof factory !== 'function') throw Error('Embedded Rapfi factory unavailable');
      const wasmBytes = new Uint8Array(msg.wasmBuf);
      const dataBuf = msg.dataBuf;
      engine = await factory({
        wasmBinary: wasmBytes,
        getPreloadedPackage() { return dataBuf; },
        wasmMemory: createMemory(),
        onReceiveStdout(line) { self.postMessage({ type: 'stdout', line: String(line) }); },
        onReceiveStderr(line) { self.postMessage({ type: 'stderr', line: String(line) }); },
        onExit(code) { self.postMessage({ type: 'exit', code }); },
        setStatus(status) { self.postMessage({ type: 'status', status: String(status) }); }
      });
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({ type: 'fatal', message: String((err && err.message) || err) });
    }
  } else if (msg.type === 'cmd') {
    if (engine && typeof engine.sendCommand === 'function') {
      engine.sendCommand(String(msg.cmd));
    }
  }
};
