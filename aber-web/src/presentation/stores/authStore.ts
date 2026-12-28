import type { LoginPortal } from '@/domain/repositories/AuthRepository';
import { useShipmentStore } from './shipmentStore';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authRepository } from '@/app/container';
import type { User } from '@/domain/entities/User';
import { tokenStorage } from '@/infrastructure/http/tokenStorage';

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string, portal?: LoginPortal) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      loading: false,
      error: null,
      login: async (email, password, portal) => {
        set({ loading: true, error: null });
        try {
          const { token, user } = await authRepository.login(email, password, portal);
          if (portal && (portal === 'customer') !== (user.role === 'customer')) {
            throw new Error(
              user.role === 'customer'
                ? 'هذا حساب عميل. اختر دخول العملاء.'
                : 'هذا حساب فريق عابر. اختر دخول الإدارة.',
            );
          }
          tokenStorage.set(token);
          useShipmentStore.getState().clear();
          set({ user, loading: false });
        } catch (e) {
          set({ loading: false, error: e instanceof Error ? e.message : 'فشل تسجيل الدخول' });
          throw e;
        }
      },
      logout: () => {
        tokenStorage.clear();
        useShipmentStore.getState().clear();
        set({ user: null, error: null });
      },
    }),
    {
      name: 'aber-auth',
      version: 1,
      migrate: () => ({ user: null }),
      partialize: (state) => ({ user: state.user }),
    },
  ),
);

// Any 401 from Axios signs the user out automatically.
window.addEventListener('auth:logout', () => useAuthStore.getState().logout());
