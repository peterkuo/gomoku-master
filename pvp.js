'use strict';

// Zero-dependency WebRTC P2P transport over PeerJS Cloud signaling (wss://0.peerjs.com).
// Includes heartbeat liveness, guest auto-reconnect, up to 8 read-only live spectators,
// and strict move packet validation for Gomoku / Renju.
const GomokuP2P = (() => {
  const SIGNAL_HOST = '0.peerjs.com';
  const SIGNAL_KEY = 'peerjs';
  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];

  const sanitizeRoomCode = raw => String(raw || '').replace(/\D+/g, '').slice(0, 6);

  function generateRoomCode() {
    let n = Math.floor(1000 + Math.random() * 9000);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      n = 1000 + (buf[0] % 9000);
    }
    return String(n);
  }

  const peerIdFor = (gameId, code) => `taione-${gameId}-r${code}`;
  const randomGuestId = gameId =>
    `taione-${gameId}-g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  // Strict packet validation for incoming P2P move messages (prevents duplicate, out-of-order,
  // wrong-turn, out-of-bounds, occupied, or Renju-forbidden moves).
  function validateIncomingMove(engine, state, msg, expectedColor) {
    if (!engine || !state || !msg || msg.type !== 'move') {
      return { ok: false, reason: 'invalid-packet' };
    }
    if (state.status !== 'playing') {
      return { ok: false, reason: 'game-over' };
    }
    if (!Number.isInteger(msg.ply) || msg.ply !== state.history.length) {
      return { ok: false, reason: msg.ply < state.history.length ? 'duplicate-ply' : 'out-of-order-ply' };
    }
    if (!Number.isInteger(msg.r) || !Number.isInteger(msg.c) || !engine.inBounds(msg.r, msg.c)) {
      return { ok: false, reason: 'out-of-bounds' };
    }
    if (expectedColor && msg.color !== expectedColor) {
      return { ok: false, reason: 'wrong-sender-color' };
    }
    if (msg.color !== state.turn) {
      return { ok: false, reason: 'wrong-turn' };
    }
    if (state.board[msg.r * engine.SIZE + msg.c] !== engine.EMPTY) {
      return { ok: false, reason: 'occupied' };
    }
    const forbidden = engine.getForbiddenReason(state, msg.r, msg.c);
    if (forbidden) {
      return { ok: false, reason: forbidden };
    }
    return { ok: true };
  }

  function openSignalSocket(peerId, token, onOpen, onMsg, onClose, onErr) {
    const url = `wss://${SIGNAL_HOST}/peerjs?key=${SIGNAL_KEY}&id=${encodeURIComponent(peerId)}&token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    let hb = null;
    ws.onopen = () => {
      hb = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          try { ws.send(JSON.stringify({ type: 'HEARTBEAT' })); } catch {}
        }
      }, 15000);
      if (onOpen) onOpen();
    };
    ws.onmessage = ev => {
      try { onMsg(JSON.parse(ev.data)); } catch {}
    };
    ws.onerror = () => { if (onErr) onErr(); };
    ws.onclose = () => {
      if (hb) { clearInterval(hb); hb = null; }
      if (onClose) onClose();
    };
    return ws;
  }

  function createSession(role, gameId, roomCode, callbacks) {
    const cb = callbacks || {};
    if (typeof RTCPeerConnection === 'undefined' || typeof WebSocket === 'undefined') {
      setTimeout(() => cb.onStatus && cb.onStatus('error', 'unsupported'), 0);
      return {
        role,
        roomCode,
        send: () => false,
        sendToSpectators: () => {},
        isOpen: () => false,
        isSignalingOpen: () => false,
        close: () => {}
      };
    }

    const myId = role === 'host' ? peerIdFor(gameId, roomCode) : randomGuestId(gameId);
    const targetId = role === 'guest' ? peerIdFor(gameId, roomCode) : null;
    const token = Math.random().toString(36).slice(2, 12);
    const connId = 'dc_' + Math.random().toString(36).slice(2, 10);

    let ws = null;
    let pc = null;
    let dc = null;
    let remotePeerId = targetId;
    let closed = false;
    let openReported = false;
    let pendingRemoteCandidates = [];
    let connectTimer = null;
    let wsReconnectTimer = null;
    let wsReconnectAttempts = 0;
    let everConnected = false;
    let guestReconnectTimer = null;
    let guestReconnectAttempts = 0;

    let pingTimer = null;
    let lastPongAt = 0;
    const MAX_SPECTATORS = 8;
    const spectators = new Map();

    const emitStatus = (s, detail) => { if (!closed && cb.onStatus) cb.onStatus(s, detail); };
    const clearConnectTimer = () => { if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; } };
    const stopPing = () => { if (pingTimer) { clearInterval(pingTimer); pingTimer = null; } };

    function countOpenSpectators() {
      let n = 0;
      for (const s of spectators.values()) if (s.open) n++;
      return n;
    }

    function removeSpectator(peerId) {
      const s = spectators.get(peerId);
      if (!s) return;
      const wasOpen = s.open;
      spectators.delete(peerId);
      if (s.dc) { try { s.dc.onopen = s.dc.onclose = s.dc.onmessage = null; s.dc.close(); } catch {} }
      if (s.pc) { try { s.pc.onicecandidate = s.pc.onconnectionstatechange = s.pc.ondatachannel = null; s.pc.close(); } catch {} }
      if (!closed && wasOpen && cb.onSpectator) cb.onSpectator('left', countOpenSpectators());
    }

    async function acceptSpectatorOffer(peerId, payload) {
      if (spectators.size >= MAX_SPECTATORS) {
        signalSend({ type: 'LEAVE', dst: peerId });
        return;
      }
      removeSpectator(peerId);
      const specConnId = payload.connectionId || ('sp_' + Math.random().toString(36).slice(2, 8));
      const spc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const entry = { pc: spc, dc: null, open: false, connId: specConnId, candidates: [] };
      spectators.set(peerId, entry);

      spc.onicecandidate = ev => {
        if (ev.candidate) {
          signalSend({
            type: 'CANDIDATE',
            dst: peerId,
            payload: { candidate: ev.candidate, type: 'data', connectionId: specConnId }
          });
        }
      };
      spc.onconnectionstatechange = () => {
        if (closed) return;
        if (spc.connectionState === 'failed' || spc.connectionState === 'closed') removeSpectator(peerId);
      };
      spc.ondatachannel = ev => {
        const sdc = ev.channel;
        entry.dc = sdc;
        const markSpecOpen = () => {
          if (closed || entry.open) return;
          entry.open = true;
          const sendOne = obj => {
            if (sdc.readyState === 'open') {
              try { sdc.send(JSON.stringify(obj)); } catch {}
            }
          };
          if (cb.onSpectator) cb.onSpectator('joined', countOpenSpectators(), sendOne);
        };
        sdc.onopen = markSpecOpen;
        sdc.onclose = () => removeSpectator(peerId);
        // Spectators are strictly read-only; respond to heartbeat pings only
        sdc.onmessage = mev => {
          try {
            const p = JSON.parse(mev.data);
            if (p && p.type === '__ping' && sdc.readyState === 'open') {
              sdc.send(JSON.stringify({ type: '__pong', t: p.t }));
            }
          } catch {}
        };
        if (sdc.readyState === 'open') markSpecOpen();
      };

      try {
        await spc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        for (const c of entry.candidates.splice(0)) {
          try { await spc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
        }
        const answer = await spc.createAnswer();
        await spc.setLocalDescription(answer);
        signalSend({
          type: 'ANSWER',
          dst: peerId,
          payload: { sdp: spc.localDescription, type: 'data', connectionId: specConnId }
        });
      } catch {
        removeSpectator(peerId);
      }
    }

    const signalSend = obj => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        try { ws.send(JSON.stringify(obj)); return true; } catch {}
      }
      return false;
    };

    function startPing() {
      stopPing();
      lastPongAt = Date.now();
      pingTimer = setInterval(() => {
        if (closed || !dc || dc.readyState !== 'open') return;
        const now = Date.now();
        if (now - lastPongAt > 6500 && cb.onHeartbeatStale) {
          cb.onHeartbeatStale(now - lastPongAt);
        }
        try { dc.send(JSON.stringify({ type: '__ping', t: now })); } catch {}
      }, 2000);
    }

    function teardownPeer() {
      stopPing();
      if (dc) { try { dc.onopen = dc.onclose = dc.onmessage = null; dc.close(); } catch {} dc = null; }
      if (pc) { try { pc.onicecandidate = pc.onconnectionstatechange = pc.ondatachannel = null; pc.close(); } catch {} pc = null; }
      pendingRemoteCandidates = [];
      openReported = false;
    }

    function attachChannel(channel) {
      dc = channel;
      const markOpen = () => {
        if (closed || openReported) return;
        openReported = true;
        everConnected = true;
        guestReconnectAttempts = 0;
        if (guestReconnectTimer) { clearTimeout(guestReconnectTimer); guestReconnectTimer = null; }
        clearConnectTimer();
        startPing();
        emitStatus('connected');
      };
      dc.onopen = markOpen;
      dc.onclose = () => {
        stopPing();
        if (!closed && openReported) {
          openReported = false;
          emitStatus('disconnected');
          scheduleGuestReconnect();
        }
      };
      dc.onmessage = ev => {
        if (closed) return;
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed && parsed.type === '__ping') {
            lastPongAt = Date.now();
            try { dc.send(JSON.stringify({ type: '__pong', t: parsed.t })); } catch {}
            return;
          }
          if (parsed && parsed.type === '__pong') {
            lastPongAt = Date.now();
            if (cb.onHeartbeatOk) cb.onHeartbeatOk();
            return;
          }
          lastPongAt = Date.now();
          if (cb.onMessage) cb.onMessage(parsed);
        } catch {}
      };
      if (dc.readyState === 'open') markOpen();
    }

    function createPeerConnection(forPeerId) {
      teardownPeer();
      remotePeerId = forPeerId;
      pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pc.onicecandidate = ev => {
        if (ev.candidate && remotePeerId) {
          signalSend({
            type: 'CANDIDATE',
            dst: remotePeerId,
            payload: { candidate: ev.candidate, type: 'data', connectionId: connId }
          });
        }
      };
      pc.onconnectionstatechange = () => {
        if (!pc || closed) return;
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
          if (openReported) {
            openReported = false;
            stopPing();
            emitStatus('disconnected');
          } else if (role === 'guest' && pc.connectionState === 'failed') {
            clearConnectTimer();
            emitStatus('error', 'connectFailed');
          }
        }
      };
      pc.ondatachannel = ev => attachChannel(ev.channel);
      return pc;
    }

    async function flushCandidates() {
      if (!pc || !pc.remoteDescription) return;
      const list = pendingRemoteCandidates.splice(0);
      for (const c of list) {
        try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
      }
    }

    function scheduleGuestReconnect() {
      if (closed || role !== 'guest' || !everConnected || openReported) return;
      if (guestReconnectTimer || guestReconnectAttempts >= 6) return;
      const delay = Math.min(8000, 1500 * Math.pow(1.5, guestReconnectAttempts++));
      guestReconnectTimer = setTimeout(() => {
        guestReconnectTimer = null;
        if (closed || openReported) return;
        if (ws && ws.readyState === WebSocket.OPEN) {
          sendGuestOffer();
        } else {
          connectSignal();
        }
      }, delay);
    }

    async function sendGuestOffer() {
      if (closed || role !== 'guest') return;
      emitStatus('connecting');
      clearConnectTimer();
      connectTimer = setTimeout(() => {
        if (!closed && !openReported) {
          if (everConnected) scheduleGuestReconnect();
          else emitStatus('error', 'connectTimeout');
        }
      }, 15000);
      try {
        const conn = createPeerConnection(targetId);
        const chan = conn.createDataChannel('game', { ordered: true });
        attachChannel(chan);
        const offer = await conn.createOffer();
        await conn.setLocalDescription(offer);
        signalSend({
          type: 'OFFER',
          dst: targetId,
          payload: {
            sdp: conn.localDescription,
            type: 'data',
            connectionId: connId,
            label: 'game',
            serialization: 'json',
            reliable: true,
            browser: 'Chrome'
          }
        });
      } catch {
        clearConnectTimer();
        if (everConnected) scheduleGuestReconnect();
        else emitStatus('error', 'webrtc');
      }
    }

    async function handleSignal(msg) {
      if (closed || !msg || !msg.type) return;
      if (msg.type === 'OPEN') {
        wsReconnectAttempts = 0;
        if (cb.onSignalingChange) cb.onSignalingChange(true);
        if (role === 'host') {
          if (!openReported) emitStatus('waiting');
        } else {
          await sendGuestOffer();
        }
      } else if (msg.type === 'OFFER' && role === 'host' && msg.src && msg.payload?.sdp) {
        if (openReported) {
          acceptSpectatorOffer(msg.src, msg.payload);
          return;
        }
        emitStatus('connecting');
        try {
          const conn = createPeerConnection(msg.src);
          await conn.setRemoteDescription(new RTCSessionDescription(msg.payload.sdp));
          await flushCandidates();
          const answer = await conn.createAnswer();
          await conn.setLocalDescription(answer);
          signalSend({
            type: 'ANSWER',
            dst: msg.src,
            payload: { sdp: conn.localDescription, type: 'data', connectionId: msg.payload.connectionId || connId }
          });
        } catch {
          emitStatus('error', 'webrtc');
        }
      } else if (msg.type === 'ANSWER' && role === 'guest' && msg.payload?.sdp && pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.payload.sdp));
          await flushCandidates();
        } catch {}
      } else if (msg.type === 'CANDIDATE' && msg.payload?.candidate) {
        const spec = role === 'host' && msg.src ? spectators.get(msg.src) : null;
        if (spec) {
          if (spec.pc && spec.pc.remoteDescription) {
            try { await spec.pc.addIceCandidate(new RTCIceCandidate(msg.payload.candidate)); } catch {}
          } else {
            spec.candidates.push(msg.payload.candidate);
          }
          return;
        }
        if (pc && pc.remoteDescription) {
          try { await pc.addIceCandidate(new RTCIceCandidate(msg.payload.candidate)); } catch {}
        } else {
          pendingRemoteCandidates.push(msg.payload.candidate);
        }
      } else if (msg.type === 'ID-TAKEN') {
        clearConnectTimer();
        emitStatus('error', 'roomTaken');
      } else if (msg.type === 'ERROR') {
        clearConnectTimer();
        const txt = String(msg.payload?.msg || '');
        if (/not exist|could not connect/i.test(txt)) emitStatus('error', 'roomNotFound');
        else emitStatus('error', txt || 'signalError');
      }
    }

    function connectSignal() {
      if (closed) return;
      ws = openSignalSocket(
        myId,
        token,
        null,
        handleSignal,
        () => {
          if (closed) return;
          if (cb.onSignalingChange) cb.onSignalingChange(false);
          if ((role === 'host' || everConnected) && wsReconnectAttempts < 6) {
            const delay = Math.min(12000, 1500 * Math.pow(2, wsReconnectAttempts++));
            wsReconnectTimer = setTimeout(() => { wsReconnectTimer = null; connectSignal(); }, delay);
          } else if (!openReported) {
            clearConnectTimer();
            emitStatus('error', 'signalClosed');
          }
        },
        () => {
          if (closed) return;
          if (cb.onSignalingChange) cb.onSignalingChange(false);
          if (!openReported && (role !== 'host' || wsReconnectAttempts >= 6)) {
            clearConnectTimer();
            emitStatus('error', 'signalError');
          }
        }
      );
    }

    emitStatus('signaling');
    connectSignal();

    return {
      role,
      roomCode,
      send(obj) {
        if (closed || !dc || dc.readyState !== 'open') return false;
        try { dc.send(JSON.stringify(obj)); return true; } catch { return false; }
      },
      sendToSpectators(obj) {
        if (closed || role !== 'host') return;
        const text = JSON.stringify(obj);
        for (const s of spectators.values()) {
          if (s.open && s.dc && s.dc.readyState === 'open') {
            try { s.dc.send(text); } catch {}
          }
        }
      },
      isOpen() { return !closed && Boolean(dc && dc.readyState === 'open'); },
      isSignalingOpen() { return !closed && Boolean(ws && ws.readyState === WebSocket.OPEN); },
      close() {
        if (closed) return;
        closed = true;
        clearConnectTimer();
        if (wsReconnectTimer) { clearTimeout(wsReconnectTimer); wsReconnectTimer = null; }
        if (guestReconnectTimer) { clearTimeout(guestReconnectTimer); guestReconnectTimer = null; }
        for (const pid of [...spectators.keys()]) removeSpectator(pid);
        teardownPeer();
        if (ws) { try { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; ws.close(); } catch {} ws = null; }
      }
    };
  }

  const ASSIST_MODES = Object.freeze(['off', 'both', 'black', 'white']);

  function normalizeAssistMode(val) {
    return ASSIST_MODES.includes(val) ? val : 'off';
  }

  function canUseAssist(assistMode, color) {
    const m = normalizeAssistMode(assistMode);
    if (m === 'both') return true;
    if (m === 'black') return color === 1;
    if (m === 'white') return color === 2;
    return false;
  }

  return {
    ASSIST_MODES,
    normalizeAssistMode,
    canUseAssist,
    sanitizeRoomCode,
    generateRoomCode,
    validateIncomingMove,
    createRoom: (gameId, code, cb) => createSession('host', gameId, code, cb),
    joinRoom: (gameId, code, cb) => createSession('guest', gameId, code, cb)
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = GomokuP2P;
}
