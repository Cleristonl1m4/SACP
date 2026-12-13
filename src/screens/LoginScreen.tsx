import { useState, type FormEvent } from 'react';
import {
  BarChart3,
  Eye,
  EyeOff,
  Layers,
  Lock,
  LogIn,
  ShieldCheck,
  ShieldHalf,
  User,
} from 'lucide-react';
import { useAuth } from '@/context/useAuth';
import { Alert, Button, Card, Field } from '@/components/ui';
import { EMAIL_LOGIN_MESSAGE, looksLikeEmail } from '@/lib/username';

const values = [
  { icon: ShieldCheck, label: 'Segurança' },
  { icon: Layers, label: 'Controle' },
  { icon: BarChart3, label: 'Gestão' },
];

export default function LoginScreen() {
  const { signIn, sessionNotice } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (looksLikeEmail(username.trim())) {
      setUsernameError(EMAIL_LOGIN_MESSAGE);
      document.getElementById('username')?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await signIn(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
      setSubmitting(false);
    }
  }

  const invalid = error ? true : undefined;

  return (
    <main
      className="flex min-h-dvh items-center justify-center bg-page px-0 py-0 md:px-4 md:py-8"
      aria-labelledby="login-title"
    >
      <Card
        className="grid w-full max-w-[70rem] overflow-hidden rounded-none border-x-0 p-0 sm:p-0 md:min-h-[37rem] md:grid-cols-[0.95fr_1.05fr] md:rounded-modal md:border-x"
      >
        <section
          aria-label="Reptec"
          className="relative isolate flex flex-col justify-center overflow-hidden border-b border-line bg-page px-4 py-4 md:border-b-0 md:border-r md:p-[clamp(2rem,5vw,4.5rem)]"
        >
          <div
            role="img"
            aria-label="Prédio da Reptec ao entardecer"
            className="absolute inset-0 -z-10 bg-cover bg-center opacity-30 md:opacity-40"
            style={{ backgroundImage: "url('/images/reptec-building.jpg')" }}
          />
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-gradient-to-b from-page/70 via-page/60 to-page/95"
          />

          <div className="flex flex-row flex-wrap items-baseline gap-x-3 gap-y-1 md:mb-8 md:flex-col md:items-start md:gap-2">
            <p className="text-[1.65rem] font-extrabold leading-none tracking-tighter md:text-[clamp(3.25rem,6vw,4.75rem)] md:tracking-[-0.065em]">
              Reptec
            </p>
            <p className="text-[0.7rem] font-medium uppercase leading-snug tracking-wide text-ink-muted md:text-sm md:normal-case md:tracking-normal">
              Equipamentos de Segurança e Uniformes Profissionais
            </p>
          </div>

          <ul
            aria-label="Valores da Reptec"
            className="mt-3 hidden gap-3 md:mt-0 md:flex md:flex-col"
          >
            {values.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3 text-base font-semibold">
                <span className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-accent">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="login-title"
          className="grid place-items-center bg-surface px-4 py-5 sm:px-5 md:p-[clamp(1.5rem,4vw,3rem)]"
        >
          <div className="w-full max-w-[29rem]">
            <div
              className="mx-auto mb-3.5 grid h-12 w-12 place-items-center rounded-full border border-line bg-page text-accent"
              aria-hidden
            >
              <ShieldHalf className="h-6 w-6" />
            </div>
            <h1
              id="login-title"
              className="mb-1 text-center text-[clamp(1.35rem,5vw,1.65rem)] font-bold"
            >
              Área interna
            </h1>
            <p className="mb-5 text-center text-sm text-ink-muted md:mb-7">
              Entre com suas credenciais do Cigam para acessar o SACP.
            </p>

            <div aria-live="polite" className="empty:hidden">
              {sessionNotice && !error && (
                <Alert variant="warning" className="mb-4">
                  {sessionNotice}
                </Alert>
              )}
            </div>
            {error && (
              <Alert variant="danger" id="login-error" className="mb-4">
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" aria-busy={submitting}>
              <Field
                label="Usuário"
                id="username"
                type="text"
                required
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => {
                  // Bloqueia já na digitação/colagem: o campo não aceita e-mail.
                  if (looksLikeEmail(e.target.value)) {
                    setUsernameError(EMAIL_LOGIN_MESSAGE);
                    return;
                  }
                  setUsername(e.target.value);
                  setError(null);
                  setUsernameError(null);
                }}
                placeholder="Seu usuário Cigam"
                hint="Use o nome de usuário do Cigam, não o e-mail."
                error={usernameError}
                icon={<User className="h-4 w-4" aria-hidden />}
                aria-invalid={invalid || (usernameError ? true : undefined)}
                aria-describedby={error ? 'login-error' : undefined}
                disabled={submitting}
                className="min-h-[3.1rem]"
              />
              <Field
                label="Senha"
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Digite sua senha"
                icon={<Lock className="h-4 w-4" aria-hidden />}
                aria-invalid={invalid}
                aria-describedby={error ? 'login-error' : undefined}
                disabled={submitting}
                className="min-h-[3.1rem]"
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="grid h-11 w-11 place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden />
                    )}
                  </button>
                }
              />

              <Button
                type="submit"
                fullWidth
                loading={submitting}
                className="min-h-[3.15rem]"
              >
                {!submitting && <LogIn className="h-4 w-4" aria-hidden />}
                {submitting ? 'Entrando…' : 'Entrar'}
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-ink-muted">
              Acesso restrito a usuários autorizados. Cada autorização registra o responsável.
            </p>
          </div>
        </section>
      </Card>
    </main>
  );
}
