'use client';

import { useStore } from '../store';

export function useAuth() {
  const user = useStore((s) => s.user);
  const token = useStore((s) => s.token);
  const isAuthenticated = useStore((s) => s.isAuthenticated);
  const isLoading = useStore((s) => s.authLoading);
  const login = useStore((s) => s.login);
  const register = useStore((s) => s.register);
  const logout = useStore((s) => s.logout);
  const getMe = useStore((s) => s.getMe);

  return {
    user,
    token,
    isAuthenticated,
    isLoading,
    login,
    register,
    logout,
    getMe,
  };
}
