import { useState, useRef, useEffect, useId, type JSX } from 'react';

const SCAN_FPS = 10;
const SCAN_BOX_PX = 240;

interface QrScannerProps {
  onScan: (text: string) => void;
}

// The camera only works on HTTPS or localhost (browser rule).
export function QrScanner({ onScan }: QrScannerProps): JSX.Element {
  const [state, setState] = useState<'opening' | 'ready' | 'failed'>('opening');
  const handler = useRef(onScan);
  useEffect(() => {
    handler.current = onScan;
  }, [onScan]);
  const elementId = useId().replace(/:/g, '');

  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    async function open() {
      const { Html5Qrcode } = await import('html5-qrcode');
      if (cancelled) return;
      const scanner = new Html5Qrcode(elementId);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: SCAN_FPS, qrbox: SCAN_BOX_PX },
        (text) => {
          if (!cancelled) handler.current(text);
        },
        () => undefined,
      );
      stop = () => {
        void scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => undefined);
      };
      if (cancelled) stop();
      else setState('ready');
    }
    void open().catch(() => {
      if (!cancelled) setState('failed');
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [elementId]);

  if (state === 'failed')
    return (
      <p role="alert" className="text-danger">
        تعذّر فتح الكاميرا. تحقّق من الإذن أو أدخل رقم البوليصة يدوياً.
      </p>
    );
  return (
    <>
      {state === 'opening' && (
        <p role="status" className="text-sm text-muted">
          جارٍ فتح الكاميرا… يمكنك إدخال رقم البوليصة يدويًا.
        </p>
      )}
      <div
        id={elementId}
        className="mx-auto w-full max-w-sm overflow-hidden rounded-xl border-2 border-gold-500/60 bg-navy-900/5"
      />
    </>
  );
}
