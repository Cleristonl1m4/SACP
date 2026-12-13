import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError, setUnauthorizedHandler, type UserData } from '@/lib/api';
import { AuthContext } from '@/context/authState';

const SESSION_EXPIRED_MESSAGE = 'Sua sessão expirou. Entre novamente.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const signIn = useCallback(async (nomeUsuario: string, senha: string) => {
    const response = await api.login({ NomeUsuario: nomeUsuario, Senha: senha });
    setSessionNotice(null);
    setUser(response.user);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setSessionNotice(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((message) => {
      setSessionNotice(message ?? SESSION_EXPIRED_MESSAGE);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    api.currentUser()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setUser(null);
        // 401 = sem sessão (login normal). Outros erros (ex.: 503 do cadastro de acesso) são explicados.
        if (error instanceof ApiError && error.status !== 401) setSessionNotice(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const value = useMemo(
    () => ({ user, loading, sessionNotice, signIn, signOut }),
    [user, loading, sessionNotice, signIn, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
