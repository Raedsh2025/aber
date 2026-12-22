import { useEffect } from 'react';
// Reconcile changes made by dispatch, origin and driver in separate sessions.
export function useTripRefresh(refresh: () => void) {
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const timer = window.setInterval(sync, 15000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [refresh]);
}
