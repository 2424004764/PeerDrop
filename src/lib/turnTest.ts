/**
 * Checks whether a set of ICE servers can actually be reached by performing a
 * real candidate gathering round in this browser. A `typ relay` candidate
 * proves the TURN allocation succeeded (STUN-only presets would produce
 * `typ srflx` instead).
 */
export function testIceServers(
  servers: RTCIceServer[],
  timeoutMs = 12_000,
): Promise<{ ok: boolean; relay: boolean; latencyMs?: number }> {
  return new Promise((resolve) => {
    let pc: RTCPeerConnection;
    try {
      pc = new RTCPeerConnection({ iceServers: servers, iceCandidatePoolSize: 0 });
    } catch {
      resolve({ ok: false, relay: false });
      return;
    }

    let settled = false;
    const start = performance.now();

    const finish = (ok: boolean, relay: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        pc.close();
      } catch {
        /* already closed */
      }
      resolve(ok ? { ok: true, relay, latencyMs: Math.round(performance.now() - start) } : { ok: false, relay: false });
    };

    const timer = window.setTimeout(() => finish(false, false), timeoutMs);

    pc.onicecandidate = (e) => {
      const c = e.candidate?.candidate ?? '';
      if (c.includes('typ relay')) finish(true, true);
    };
    pc.createDataChannel('probe');
    pc.createOffer()
      .then((offer) => pc.setLocalDescription(offer))
      .catch(() => finish(false, false));
  });
}
