import { userFromCigam } from '../domain/roles.js';
import { resolveRole } from './access.js';
import { EMAIL_LOGIN_MESSAGE, isValidCigamLogin, looksLikeEmail } from '../domain/validation.js';
import type { User } from '../domain/types.js';
import { AppError } from './errors.js';
import type { AuthDeps } from './ports.js';

export async function login(deps: AuthDeps, body: unknown): Promise<User> {
  const { NomeUsuario, Senha } = (body ?? {}) as Record<string, unknown>;
  if (typeof NomeUsuario !== 'string' || !NomeUsuario.trim() || typeof Senha !== 'string' || !Senha) {
    throw new AppError('VALIDATION', 'Informe NomeUsuario e Senha.');
  }
  const username = NomeUsuario.trim();
  // Recusa antes de chamar o Cigam: e-mail não é credencial válida do SACP.
  if (looksLikeEmail(username)) throw new AppError('VALIDATION', EMAIL_LOGIN_MESSAGE);
  const cigamUser = await deps.cigamAuth.authenticate(username, Senha);
  if (!cigamUser) throw new AppError('UNAUTHENTICATED', 'Credenciais inválidas.', undefined, 'INVALID_CREDENTIALS');
  // A chave do cadastro é a identidade devolvida pelo Cigam, nunca o texto digitado.
  const cigamLogin = typeof cigamUser.LoginUsuario === 'string' ? cigamUser.LoginUsuario.trim() : '';
  if (!isValidCigamLogin(cigamLogin)) {
    throw new AppError('UNAUTHENTICATED', 'Resposta de autenticação Cigam inválida.');
  }
  // Permissão vem do cadastro central (ACESSO_vw_SACP); sem cadastro ativo, 403.
  const role = await resolveRole(deps.access, cigamLogin);
  const user = userFromCigam({ ...cigamUser, LoginUsuario: cigamLogin }, cigamLogin, role);
  if (!user) throw new AppError('UNAUTHENTICATED', 'Resposta de autenticação Cigam inválida.');
  return user;
}
