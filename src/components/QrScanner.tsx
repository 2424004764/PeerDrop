import { useEffect, useRef } from 'react';

interface Props {
  /** Called with the decoded QR text once a code is recognized. */
  onResult: (text: string) => void;
  /** Called with an i18n error key plus the raw error code when the camera cannot be used. */
  onError: (errKey: string, code: string) => void;
}

/** Map getUserMedia failures to an i18n key; everything unknown lands on scanError. */
function classify(err: unknown): { key: string; code: string } {
  const e = err as { name?: string; message?: string };
  const code = e?.name || 'UnknownError';
  switch (code) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return { key: 'scanPermError', code };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return { key: 'scanNoCamera', code };
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return { key: 'scanBusy', code };
    default:
      return { key: 'scanError', code };
  }
}

/**
 * Live camera view that continuously looks for a QR code. Renders only the
 * <video>; overlay UI is the parent's job. The jsQR decoder is lazy-loaded
 * so it stays out of the initial bundle. Remount (change `key`) to retry.
 */
export function QrScanner({ onResult, onError }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  onResultRef.current = onResult;
  onErrorRef.current = onError;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: number | undefined;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        onErrorRef.current('scanEnvError', 'no mediaDevices (insecure context or unsupported browser)');
        return;
      }
      try {
        const { default: jsQR } = await import('jsqr');
        if (stopped) return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
          audio: false,
        });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          /* play() may reject until a gesture lands; autoplay+mute covers most cases */
        }

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const tick = () => {
          if (stopped) return;
          if (ctx && video.readyState >= 2 && video.videoWidth > 0) {
            const scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));
            const w = Math.round(video.videoWidth * scale);
            const h = Math.round(video.videoHeight * scale);
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(video, 0, 0, w, h);
            const img = ctx.getImageData(0, 0, w, h);
            const found = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
            if (found?.data) {
              stopped = true;
              stream?.getTracks().forEach((t) => t.stop());
              onResultRef.current(found.data);
              return;
            }
          }
          timer = window.setTimeout(tick, 120);
        };
        tick();
      } catch (err) {
        if (stopped) return;
        const { key, code } = classify(err);
        onErrorRef.current(key, code);
      }
    };

    void start();
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <video
      ref={videoRef}
      playsInline
      muted
      autoPlay
      className="h-full w-full object-cover"
      aria-label="qr-scanner"
    />
  );
}
