import { useCallback, useState, useEffect } from 'react';
import { shipmentRepository } from '@/app/container';
import type { PublicTracking } from '@/domain/entities/Shipment';
import { useAsyncAction } from '@/presentation/hooks/useAsyncAction';

export function useTrackShipment() {
  const [result, setResult] = useState<PublicTracking | null>(null);

  const number = result?.trackingNumber;
  const terminal = result?.status === 'delivered' || result?.status === 'returned';
  useEffect(() => {
    if (!number || terminal) return;
    let active = true;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void shipmentRepository
        .trackPublic(number)
        .then((updated) => {
          if (active)
            setResult((current) => (current?.trackingNumber === number ? updated : current));
        })
        .catch(() => undefined);
    }, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [number, terminal]);
  const fetchTracking = useCallback(async (trackingNumber: string): Promise<PublicTracking> => {
    setResult(null);
    const data = await shipmentRepository.trackPublic(trackingNumber.trim());
    setResult(data);
    return data;
  }, []);

  const { run, loading, error, clearError } = useAsyncAction(fetchTracking);
  return {
    track: run,
    result,
    loading,
    error,
    reset: () => {
      setResult(null);
      clearError();
    },
  };
}
