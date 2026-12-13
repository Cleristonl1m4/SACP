import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownUp, ArrowLeft, Check, ChevronRight, Info, Pencil, Search, ShieldCheck, User, UserPlus, Users } from 'lucide-react';
import { adminApi, type AdminProfile, type AdminUser } from '@/lib/api';
import { canEditUser, filterUsers, grantableProfiles, isActive, sortUsers, USER_SORT_OPTIONS, type UserSort } from '@/lib/adminUsers';
import { initials } from '@/lib/format';
import { Alert, Badge, Button, Card, EmptyState, Field, LoadingState, cx } from '@/components/ui';
import UserFormModal from '@/components/UserFormModal';
import UserEditModal from '@/components/UserEditModal';

interface Props {
  onBack: () => void;
}

type ModalState = { kind: 'create' } | { kind: 'edit'; login: string } | null;

function UserCardBody({ user }: { user: AdminUser }) {
  const active = isActive(user);
  return (
    <div className="flex items-start gap-3">
      <span
        className={cx(
          'grid h-12 w-12 shrink-0 place-items-center rounded-full text-base font-bold',
          user.isSelf ? 'bg-accent text-accent-fg' : active ? 'bg-[#1f6fb8] text-white' : 'bg-surface-raised text-ink-muted',
        )}
        aria-hidden
      >
        {initials(user.name)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          <p className="min-w-0 break-words pt-0.5 text-sm font-bold uppercase leading-snug sm:text-base">{user.name}</p>
          <div className="flex shrink-0 flex-wrap gap-1">
            {user.isSelf && (
              <Badge variant="info">
                <User className="h-3 w-3" aria-hidden />
                Você
              </Badge>
            )}
            <Badge variant={user.active ? 'success' : 'neutral'}>
              {user.active && <Check className="h-3 w-3" aria-hidden />}
              {user.active ? 'Ativo' : 'Inativo'}
            </Badge>
          </div>
        </div>
        <p className="mt-0.5 break-all text-sm text-ink-muted">{user.login}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Badge className="py-1">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            <span className="text-ink">{user.profile}</span>
          </Badge>
          {!user.personActive && <Badge variant="danger">Pessoa inativa</Badge>}
        </div>
      </div>
    </div>
  );
}

const cardClasses = 'block h-full w-full rounded-card border p-4 text-left shadow-card sm:p-5';

export default function UsersScreen({ onBack }: Props) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<UserSort>('name-asc');
  const [modal, setModal] = useState<ModalState>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async (silent = false) => {
    const current = ++requestId.current;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const [usersResult, profilesResult] = await Promise.all([
        adminApi.listUsers(),
        adminApi.listProfiles(),
      ]);
      if (current !== requestId.current) return;
      setUsers(usersResult.users);
      setProfiles(profilesResult.profiles);
    } catch (requestError) {
      if (current !== requestId.current || silent) return;
      setError(
        requestError instanceof Error ? requestError.message : 'Não foi possível carregar os usuários.',
      );
    } finally {
      if (current === requestId.current && !silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => sortUsers(filterUsers(users, query), sort), [users, query, sort]);
  const grantable = useMemo(() => grantableProfiles(profiles), [profiles]);
  const editing = modal?.kind === 'edit' ? users.find((u) => u.login === modal.login) ?? null : null;

  function handleSaved(saved: AdminUser, message: string) {
    setUsers((current) =>
      current.some((u) => u.login === saved.login)
        ? current.map((u) => (u.login === saved.login ? saved : u))
        : [...current, saved].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    );
    setModal(null);
    setSuccess(message);
    void load(true);
  }

  const ready = !loading && !error;

  return (
    <div className="mx-auto w-full max-w-shell px-4 py-6">
      <Button variant="ghost" onClick={onBack} className="-ml-2 mb-2 px-2">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Voltar aos pedidos
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface-raised text-ink shadow-card sm:h-14 sm:w-14">
            <Users className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold leading-tight sm:text-2xl">Usuários do SACP</h1>
            <p className="mt-1 text-sm text-ink-muted">Gerencie quem pode acessar o SACP e seus perfis de permissão.</p>
          </div>
        </div>
        <Button
          onClick={() => {
            setSuccess(null);
            setModal({ kind: 'create' });
          }}
          disabled={!ready || grantable.length === 0}
          className="w-full sm:w-auto sm:px-6"
        >
          <UserPlus className="h-4 w-4" aria-hidden />
          Novo usuário
        </Button>
      </div>

      <div className="mt-4" aria-live="polite">
        {success && (
          <Alert variant="success">{success}</Alert>
        )}
      </div>

      {ready && users.length > 0 && (
        <Card className="mt-4">
          <Field
            label="Buscar por nome ou login"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            icon={<Search className="h-4 w-4" aria-hidden />}
            placeholder="Nome, login ou parte do nome"
            autoComplete="off"
          />
        </Card>
      )}

      <div className="mt-5">
        {error && (
          <Alert
            variant="danger"
            action={
              <Button variant="secondary" onClick={() => void load()}>
                Tentar novamente
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {loading && <LoadingState label="Carregando usuários…" />}

        {ready && users.length === 0 && (
          <EmptyState
            icon={<Users className="h-9 w-9" />}
            title="Nenhum usuário cadastrado"
            description="Cadastre o primeiro usuário para liberar o acesso ao SACP."
          />
        )}

        {ready && users.length > 0 && (
          <section aria-labelledby="users-count">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 id="users-count" className="flex items-center gap-2 text-base font-bold" aria-live="polite">
                <Users className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden />
                {visible.length.toLocaleString('pt-BR')} usuário(s)
                {query.trim() ? ' encontrado(s)' : ' cadastrado(s)'}
              </h2>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <label htmlFor="users-sort" className="flex shrink-0 items-center gap-1.5 text-sm text-ink-muted">
                  <ArrowDownUp className="h-4 w-4" aria-hidden />
                  Ordenar por
                </label>
                <select
                  id="users-sort"
                  value={sort}
                  onChange={(event) => setSort(event.target.value as UserSort)}
                  className="min-h-11 min-w-0 flex-1 rounded-control border border-line bg-page px-3 py-2 text-base text-ink transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus:ring-4 focus:ring-focus sm:flex-none sm:text-sm"
                >
                  {USER_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {visible.length === 0 ? (
              <EmptyState
                icon={<Search className="h-9 w-9" />}
                title="Nenhum usuário encontrado"
                description="Confira o nome ou o login digitado."
                action={
                  <Button variant="secondary" onClick={() => setQuery('')}>
                    Limpar busca
                  </Button>
                }
              />
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {visible.map((user) => (
                  <li key={user.login} className="min-w-0">
                    {canEditUser(user, profiles) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSuccess(null);
                          setModal({ kind: 'edit', login: user.login });
                        }}
                        aria-label={`Editar acesso de ${user.name}, login ${user.login}, perfil ${user.profile}, ${user.active ? 'ativo' : 'inativo'}`}
                        className={cx(
                          cardClasses,
                          'flex flex-col justify-between border-line bg-surface transition-colors hover:border-line-strong hover:bg-surface-hover',
                          !isActive(user) && 'opacity-80',
                        )}
                      >
                        <UserCardBody user={user} />
                        <span className="mt-3 flex items-center justify-end gap-1.5 text-sm font-bold text-accent">
                          <Pencil className="h-4 w-4" aria-hidden />
                          Editar
                          <ChevronRight className="h-4 w-4" aria-hidden />
                        </span>
                      </button>
                    ) : (
                      <div
                        className={cx(
                          cardClasses,
                          'flex flex-col justify-between',
                          user.isSelf
                            ? 'border-accent/80 bg-gradient-to-br from-accent/20 via-surface to-surface'
                            : 'border-line bg-surface',
                        )}
                      >
                        <UserCardBody user={user} />
                        <p className="mt-3 flex items-start gap-1.5 text-sm text-ink-muted">
                          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                          {user.isSelf
                            ? 'Você não pode alterar seu próprio usuário.'
                            : 'Perfil acima do seu nível: somente quem tem nível igual ou maior pode alterá-lo.'}
                        </p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {modal?.kind === 'create' && (
        <UserFormModal
          profiles={grantable}
          onClose={() => setModal(null)}
          onCreated={(user) => handleSaved(user, `Usuário ${user.name} (${user.login}) cadastrado com sucesso.`)}
        />
      )}
      {editing && (
        <UserEditModal
          user={editing}
          profiles={profiles}
          onClose={() => setModal(null)}
          onSaved={(user) => handleSaved(user, `Acesso de ${user.name} atualizado com sucesso.`)}
        />
      )}
    </div>
  );
}
