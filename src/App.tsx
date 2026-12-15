import { useState } from 'react';
import { FileSpreadsheet, LogOut, Package, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { AuthProvider } from '@/context/AuthContext';
import { useAuth } from '@/context/useAuth';
import LoginScreen from '@/screens/LoginScreen';
import OrderSearchScreen from '@/screens/OrderSearchScreen';
import OrderDetailScreen from '@/screens/OrderDetailScreen';
import ReportScreen from '@/screens/ReportScreen';
import UsersScreen from '@/screens/UsersScreen';
import { Button, LoadingState, cx } from '@/components/ui';
import type { Order } from '@/lib/types';
import { initials } from '@/lib/format';
import { canAuthorize, canBrowseOrders, canManageUsers, canSearchOrders, canViewReport, roleLabel } from '@/lib/roles';

type View = 'orders' | 'report' | 'users';

const NAV_ITEMS: { view: View; label: string; Icon: LucideIcon }[] = [
  { view: 'orders', label: 'Pedidos', Icon: Package },
  { view: 'report', label: 'Relatório', Icon: FileSpreadsheet },
  { view: 'users', label: 'Usuários', Icon: Users },
];

function AppShell() {
  const { user, loading, signOut } = useAuth();
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [view, setView] = useState<View>('orders');
  // Outro usuário na mesma aba (logout/login): começa do zero, sem a tela ou o pedido do anterior.
  const [owner, setOwner] = useState(user?.id);
  if (owner !== user?.id) {
    setOwner(user?.id);
    setView('orders');
    setSelectedOrder(null);
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-page">
        <LoadingState label="Carregando…" />
      </div>
    );
  }

  if (!user) return <LoginScreen />;

  const ordersAllowed = canSearchOrders(user.role);
  const usersAllowed = canManageUsers(user.role);
  const reportAllowed = canViewReport(user.role);
  // Consulta só tem o relatório; o Autorizador só a pesquisa de pedidos; o Administrador navega pelas abas.
  const current: View = !ordersAllowed
    ? 'report'
    : (view === 'users' && !usersAllowed) || (view === 'report' && !reportAllowed)
      ? 'orders'
      : view;
  const tabs = NAV_ITEMS.filter((item) =>
    item.view === 'orders' ? ordersAllowed : item.view === 'users' ? usersAllowed : reportAllowed,
  );
  const showTabs = tabs.length > 1;
  // No detalhe do pedido a barra de ação fica no rodapé: a navegação inferior some (há o "voltar").
  const inDetail = current === 'orders' && !!selectedOrder;

  function go(next: View) {
    setView(next);
    if (next === 'orders') setSelectedOrder(null);
    // Leva o foco (e o leitor de tela) ao conteúdo da nova seção.
    setTimeout(() => document.getElementById('conteudo')?.focus({ preventScroll: true }), 0);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-control focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-fg"
      >
        Pular para o conteúdo
      </a>

      <header className="app-topbar sticky top-0 z-40 border-b border-line bg-surface/95 shadow-card backdrop-blur">
        <div className="mx-auto flex w-full max-w-shell items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-fg shadow-card">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-extrabold leading-tight tracking-tight">REPTEC</p>
              <p className="truncate text-xs text-ink-muted">Autorização de comissões</p>
            </div>
          </div>

          {showTabs && (
            <nav aria-label="Seções" className="hidden md:block">
              <ul className="flex items-center gap-1">
                {tabs.map(({ view: target, label, Icon }) => (
                  <li key={target}>
                    <button
                      type="button"
                      onClick={() => go(target)}
                      aria-current={current === target ? 'page' : undefined}
                      className={cx(
                        'relative flex min-h-11 items-center gap-2 rounded-control px-4 text-sm font-semibold transition-colors',
                        current === target
                          ? 'bg-surface-raised text-ink after:absolute after:inset-x-3 after:-bottom-1.5 after:h-1 after:rounded-full after:bg-accent'
                          : 'text-ink-muted hover:bg-surface-hover hover:text-ink',
                      )}
                    >
                      <Icon className={cx('h-4 w-4', current === target && 'text-accent')} aria-hidden />
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="flex shrink-0 items-center gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className="grid h-10 w-10 place-items-center rounded-full bg-accent text-sm font-bold text-accent-fg"
                aria-hidden
              >
                {initials(user.name)}
              </span>
              <div className="hidden min-w-0 text-left lg:block">
                <p className="max-w-[14rem] truncate text-sm font-semibold uppercase leading-tight">
                  {user.name}
                </p>
                <p className="text-xs text-ink-muted">{roleLabel(user.role)}</p>
              </div>
              <span className="sr-only lg:hidden">
                {user.name}, {roleLabel(user.role)}
              </span>
            </div>
            <span className="hidden h-8 w-px bg-line sm:block" aria-hidden />
            <Button variant="secondary" onClick={() => void signOut()} aria-label="Sair" className="px-3">
              <LogOut className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      <main
        id="conteudo"
        tabIndex={-1}
        className={cx('flex-1 focus:outline-none', showTabs && !inDetail && 'pb-24 md:pb-0')}
      >
        {current === 'users' ? (
          <UsersScreen onBack={() => go('orders')} />
        ) : current === 'report' ? (
          <ReportScreen />
        ) : selectedOrder ? (
          <OrderDetailScreen
            order={selectedOrder}
            canAuthorize={canAuthorize(user.role)}
            onBack={() => setSelectedOrder(null)}
          />
        ) : null}
        {/* A pesquisa fica montada (só escondida) para manter filtros, página e resultado ao voltar. */}
        {ordersAllowed && (
          <div key={`${user.id}:${user.role}`} hidden={current !== 'orders' || !!selectedOrder}>
            <OrderSearchScreen onOrderSelected={setSelectedOrder} numberOnly={!canBrowseOrders(user.role)} />
          </div>
        )}
      </main>

      {showTabs && !inDetail && (
        <nav
          aria-label="Seções"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-card backdrop-blur md:hidden"
        >
          <ul className="mx-auto flex max-w-shell">
            {tabs.map(({ view: target, label, Icon }) => (
              <li key={target} className="flex-1">
                <button
                  type="button"
                  onClick={() => go(target)}
                  aria-current={current === target ? 'page' : undefined}
                  className={cx(
                    'flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-focus',
                    current === target ? 'text-accent' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  <span
                    className={cx(
                      'grid h-8 w-14 place-items-center rounded-full transition-colors',
                      current === target && 'bg-accent/15',
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
