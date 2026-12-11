import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { loginRequest } from '../../services/api';
import type { AuthUser } from '../../types/auth';

interface AuthSession {
  readonly user: AuthUser;
  readonly token: string;
}

export interface AuthContextValue {
  readonly user: AuthUser | null;
  readonly token: string | null;
  readonly isAuthenticated: boolean;
  /** Melempar `ApiClientError` bila kredensial gagal; sesi hanya diisi saat sukses. */
  readonly login: (identifier: string, password: string) => Promise<AuthUser>;
  readonly logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Menyimpan sesi autentikasi hanya di state React (memori).
 *
 * Token sengaja TIDAK ditulis ke localStorage/sessionStorage/cookie: refresh
 * halaman menghapus sesi dan pengguna harus login ulang (kontrak MVP). Dengan
 * demikian tidak ada token yang tertinggal di browser setelah tab ditutup.
 */
export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);

  const login = useCallback(async (identifier: string, password: string) => {
    const result = await loginRequest(identifier, password);
    setSession({ user: result.user, token: result.accessToken });
    return result.user;
  }, []);

  const logout = useCallback(() => {
    setSession(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: session !== null,
      login,
      logout,
    }),
    [session, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (context === null) {
    throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  }

  return context;
}
