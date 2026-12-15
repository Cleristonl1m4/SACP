import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Calendar, Eraser, Hash, Layers, Package, PackageSearch, Search, ShoppingCart, User, Users } from 'lucide-react';
import { api, type OrderFilters, type OrdersDashboard } from '@/lib/api';
import type { Order } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/format';
import { paginate } from '@/lib/pagination';
import { periodError } from '@/lib/report';
import { Alert, Button, Card, EmptyState, Field, LoadingState, Pagination } from '@/components/ui';

interface Props {
  onOrderSelected: (order: Order) => void;
  /** Perfil Autorizador: só a busca pelo número completo; sem lista da semana e sem os outros filtros. */
  numberOnly?: boolean;
}

/** Pedidos por página: 10 = 5 linhas no grid de 2 colunas. */
const PAGE_SIZE = 10;

const emptyFilters: OrderFilters = {
  number: '',
  representative: '',
  client: '',
  from: '',
  to: '',
};

export default function OrderSearchScreen({ onOrderSelected, numberOnly = false }: Props) {
  const [filters, setFilters] = useState<OrderFilters>(emptyFilters);
  const [lastFilters, setLastFilters] = useState<OrderFilters>(emptyFilters);
  const [dashboard, setDashboard] = useState<OrdersDashboard | null>(null);
  const [loading, setLoading] = useState(!numberOnly);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [formError, setFormError] = useState<string | null>(null);

  const requestId = useRef(0);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  const loadOrders = useCallback(async (currentFilters: OrderFilters) => {
    const current = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const data = await api.searchOrders(currentFilters);
      if (current !== requestId.current) return;
      setDashboard(data);
      setLastFilters(currentFilters);
      // Período vazio = semana atual: mostra nas datas o período que o servidor aplicou.
      if (!data.allDates && !currentFilters.from && !currentFilters.to) {
        setFilters((f) => (f.from || f.to ? f : { ...f, from: data.from, to: data.to }));
      }
      setPage(1);
    } catch (requestError) {
      if (current !== requestId.current) return;
      setLastFilters(currentFilters);
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível consultar os pedidos.',
      );
      setDashboard(null);
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // O Autorizador não vê a lista da semana: nada é carregado antes da busca por número.
    if (!numberOnly) void loadOrders(emptyFilters);
  }, [loadOrders, numberOnly]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    let problem: string | null = null;
    if (!filters.number.trim()) problem = numberOnly ? 'Informe o número do pedido.' : periodError(filters);
    setFormError(problem);
    if (problem) return;
    void loadOrders(filters);
  }

  function clearFilters() {
    if (loading) return;
    setFormError(null);
    setFilters(emptyFilters);
    if (numberOnly) {
      requestId.current++;
      setDashboard(null);
      setError(null);
      setPage(1);
      return;
    }
    void loadOrders(emptyFilters);
  }

  const pageSlice = useMemo(
    () => paginate(dashboard?.orders ?? [], page, PAGE_SIZE),
    [dashboard, page],
  );

  function goToPage(next: number) {
    setPage(next);
    // Leva o usuário (e o leitor de tela) ao início da nova página.
    const heading = listHeadingRef.current;
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function updateFilter(field: keyof OrderFilters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  const byNumber = filters.number.trim() !== '';
  const total = dashboard?.orders.length ?? 0;
  let listTitle = `${total.toLocaleString('pt-BR')} pedido(s)`;
  if (dashboard?.allDates) listTitle += ' encontrado(s)';
  else if (dashboard && dashboard.from === dashboard.weekStart && dashboard.to === dashboard.today) listTitle += ' nesta semana';
  else listTitle += ' no período';

  return (
    <div className="mx-auto w-full max-w-shell px-4 py-6">
      <div className="flex items-start gap-3 sm:items-center sm:gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface-raised text-ink shadow-card sm:h-14 sm:w-14">
          <ShoppingCart className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-tight sm:text-2xl">Pesquisa de Pedidos</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {numberOnly ? 'Consulte um pedido pelo número completo.' : 'Consulte pedidos por número, representante ou cliente.'}
            {dashboard && !dashboard.allDates && (
              <> Período: {formatDate(dashboard.from)} a {formatDate(dashboard.to)}.</>
            )}
          </p>
        </div>
      </div>

      <Card className="mt-5">
        <form onSubmit={handleSearch} aria-label="Filtrar pedidos" aria-busy={loading} noValidate>
          {numberOnly ? (
            <div className="sm:flex sm:items-end sm:gap-3">
              <Field
                label="Pedido"
                labelIcon={<Hash className="h-4 w-4" />}
                id="filter-order"
                type="text"
                inputMode="numeric"
                value={filters.number}
                onChange={(event) => updateFilter('number', event.target.value)}
                placeholder="Número do pedido"
                wrapperClassName="sm:flex-1"
                className="!text-base sm:!text-sm"
              />
              <div className="mt-4 flex gap-2 sm:mt-0 sm:shrink-0">
                <Button type="submit" loading={loading} className="flex-1 sm:flex-none sm:px-8">
                  {!loading && <Search className="h-4 w-4" aria-hidden />}
                  {loading ? 'Buscando…' : 'Buscar'}
                </Button>
                <Button variant="secondary" onClick={clearFilters} disabled={loading}>
                  <Eraser className="h-4 w-4" aria-hidden />
                  Limpar
                </Button>
              </div>
            </div>
          ) : (
            <div className="xl:flex xl:items-start xl:gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] xl:flex-1">
                <fieldset className="min-w-0 sm:col-span-2 lg:col-span-1" disabled={byNumber}>
                  <legend className="mb-1 flex items-center gap-1.5 text-sm font-medium text-ink">
                    <Calendar className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                    Período
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    <Field
                      label="De"
                      id="filter-from"
                      type="date"
                      value={filters.from}
                      max={filters.to || undefined}
                      onChange={(event) => updateFilter('from', event.target.value)}
                      wrapperClassName="min-w-0 [&_label]:sr-only"
                      className="px-2.5 !text-base sm:!text-sm"
                    />
                    <Field
                      label="Até"
                      id="filter-to"
                      type="date"
                      value={filters.to}
                      min={filters.from || undefined}
                      onChange={(event) => updateFilter('to', event.target.value)}
                      wrapperClassName="min-w-0 [&_label]:sr-only"
                      className="px-2.5 !text-base sm:!text-sm"
                    />
                  </div>
                  {byNumber && (
                    <p className="mt-1 text-xs text-ink-muted">Com número, a busca vale para qualquer data.</p>
                  )}
                </fieldset>
                <Field
                  label="Pedido"
                  labelIcon={<Hash className="h-4 w-4" />}
                  id="filter-order"
                  type="text"
                  inputMode="numeric"
                  value={filters.number}
                  onChange={(event) => updateFilter('number', event.target.value)}
                  placeholder="Número do pedido"
                />
                <Field
                  label="Representante"
                  labelIcon={<User className="h-4 w-4" />}
                  id="filter-representative"
                  type="text"
                  value={filters.representative}
                  onChange={(event) => updateFilter('representative', event.target.value)}
                  placeholder="Código ou nome"
                />
                <Field
                  label="Cliente"
                  labelIcon={<Users className="h-4 w-4" />}
                  id="filter-client"
                  type="text"
                  value={filters.client}
                  onChange={(event) => updateFilter('client', event.target.value)}
                  placeholder="Código ou nome"
                  wrapperClassName="sm:col-span-2 lg:col-span-1"
                />
              </div>
              <div className="mt-4 flex gap-2 sm:justify-end xl:mt-6 xl:shrink-0">
                <Button type="submit" loading={loading} className="flex-1 sm:flex-none sm:px-8">
                  {!loading && <Search className="h-4 w-4" aria-hidden />}
                  {loading ? 'Buscando…' : 'Buscar'}
                </Button>
                <Button variant="secondary" onClick={clearFilters} disabled={loading}>
                  <Eraser className="h-4 w-4" aria-hidden />
                  Limpar
                </Button>
              </div>
            </div>
          )}
          {formError && (
            <Alert variant="danger" className="mt-3">
              {formError}
            </Alert>
          )}
        </form>
      </Card>

      <div className="mt-6" aria-live="polite">
        {error && (
          <Alert
            variant="danger"
            action={
              <Button variant="secondary" onClick={() => void loadOrders(lastFilters)}>
                Tentar novamente
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {loading && <LoadingState label="Carregando pedidos…" />}

        {numberOnly && !loading && !error && !dashboard && (
          <EmptyState
            icon={<Search className="h-9 w-9" />}
            title="Pesquise um pedido"
            description="Digite o número completo do pedido e toque em Buscar."
          />
        )}

        {!loading && !error && dashboard && (
          <section aria-labelledby="orders-title">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <h2
                id="orders-title"
                ref={listHeadingRef}
                tabIndex={-1}
                className="flex scroll-mt-20 items-center gap-2 text-base font-bold focus:outline-none"
              >
                <Layers className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden />
                {listTitle}
              </h2>
              {pageSlice.totalPages > 1 && (
                <p className="text-sm text-ink-muted">
                  Mostrando {pageSlice.from.toLocaleString('pt-BR')} – {pageSlice.to.toLocaleString('pt-BR')} de{' '}
                  {pageSlice.totalItems.toLocaleString('pt-BR')}
                </p>
              )}
            </div>
            {dashboard.limited && (
              <p className="mb-3 text-xs text-ink-muted">
                Mostrando os {total.toLocaleString('pt-BR')} pedidos mais recentes.{' '}
                {dashboard.allDates ? 'Digite mais do número para refinar.' : 'Reduza o período ou use os filtros para refinar.'}
              </p>
            )}
            {total === 0 ? (
              <EmptyState
                icon={<PackageSearch className="h-9 w-9" />}
                title="Nenhum pedido encontrado"
                description={numberOnly ? 'Confira se digitou o número completo do pedido.' : 'Verifique os filtros ou tente novamente depois.'}
                action={
                  <Button variant="secondary" onClick={clearFilters} disabled={loading}>
                    Limpar filtros
                  </Button>
                }
              />
            ) : (
              <>
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {pageSlice.items.map((order) => (
                    <li key={order.id}>
                      <button
                        type="button"
                        onClick={() => onOrderSelected(order)}
                        aria-label={`Detalhar pedido ${order.number}, ${order.customer}, ${formatCurrency(order.total)}`}
                        className="group flex h-full w-full gap-3 rounded-3xl border border-white/60 bg-[#eef3f8] p-4 text-left text-page shadow-card transition-colors hover:bg-[#fdebd6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#dde6ef] min-[360px]:grid text-page transition-colors group-hover:bg-[#fbd9ad] group-hover:text-[#b35c00]">
                          <Package className="h-5 w-5" aria-hidden />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="flex items-start justify-between gap-2">
                            <span className="whitespace-nowrap pt-1 text-base font-bold leading-tight">Pedido #{order.number}</span>
                            <span className="shrink-0 whitespace-nowrap rounded-full bg-[#dde6ef] px-3 py-1 text-sm font-bold group-hover:bg-[#fbd9ad]">
                              {formatCurrency(order.total)}
                            </span>
                          </span>
                          <span className="mt-1 line-clamp-2 break-words text-sm font-semibold uppercase">{order.customer}</span>
                          <span className="mt-1.5 flex min-w-0 items-start gap-1.5 text-xs text-[#3d5470]">
                            <User className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                            <span className="line-clamp-2 break-words">Representante: {order.representative_name}</span>
                          </span>
                          <span className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-[#3d5470]">
                              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              Emissão: {formatDate(order.order_date)}
                            </span>
                            <span className="flex items-center gap-1 text-sm font-bold text-[#a85300]">
                              Detalhar
                              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                            </span>
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <Pagination
                  className="mt-5"
                  page={pageSlice.page}
                  totalPages={pageSlice.totalPages}
                  onPageChange={goToPage}
                  label="Páginas de pedidos"
                />
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
