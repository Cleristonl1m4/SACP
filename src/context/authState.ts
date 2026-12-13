import { createContext } from 'react';
import type { UserData } from '@/lib/api';

export interface AuthState {
  user: UserData | null;
  loading: boolean;
  /** Aviso exibido no login quando a sessão terminou durante o uso (expirada, acesso revogado ou serviço fora). */
  sessionNotice: string | null;
  signIn: (nomeUsuario: string, senha: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);
