import { useLocation, useNavigate } from 'react-router-dom';
// Keep searches off the URL and restore this list entry on browser back.
export function useListState<T extends object>(defaults: T) {
  const location = useLocation();
  const navigate = useNavigate();
  const state: T = { ...defaults, ...location.state?.list };
  function change(patch: Partial<T>) {
    void navigate(
      { pathname: location.pathname, search: location.search },
      {
        replace: true,
        preventScrollReset: true,
        state: { ...location.state, list: { ...state, ...patch } },
      },
    );
  }
  return [state, change] as const;
}
