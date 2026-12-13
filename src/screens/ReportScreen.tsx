import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { FileSpreadsheet, FileText, Search } from 'lucide-react';
import { reportApi, type CommissionReport, type ReportFilters } from '@/lib/api';
import { formatCurrency, formatDate, formatPercent, formatQuantity } from '@/lib/format';
import { paginate } from '@/lib/pagination';
import { defaultReportFilters, formatReportDateTime, periodError, saveFile, summarizeReport } from '@/lib/report';
import { Alert, Badge, Button, Card, EmptyState, Field, LoadingState, Pagination } from '@/components/ui';

/** Itens por página: 10 = 5 linhas no grid de 2 colunas. */
const PAGE_SIZE = 10;

/** Relatório de itens com comissão lançada, com exportação em XLSX (única tela do perfil Consulta). */
export default function ReportScreen() {
  const [filters, setFilters] = useState<ReportFilters>(() => defaultReportFilters());
  const [applied, setApplied] = useState<ReportFilters>(filters);
  const [report, setReport] = useState<CommissionReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const requestId = useRef(0);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async (current: ReportFilters) => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    setExportError(null);
    try {
      const data = await reportApi.commissions(current);
      if (id !== requestId.current) return;
      setReport(data);
      setApplied(current);
      setPage(1);
    } catch (requestError) {
      if (id !== requestId.current) return;
      setApplied(current);
      setReport(null);
      setError(requestError instanceof Error ? requestError.message : 'Não foi possível gerar o relatório.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(defaultReportFilters());
  }, [load]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    const problem = periodError(filters);
    setFormError(problem);
    if (problem) return;
    void load(filters);
  }

  async function handleExport() {
    if (exporting || !report) return;
    setExporting(true);
    setExportError(null);
    try {
      const { blob, fileName } = await reportApi.exportCommissions(applied);
      saveFile(blob, fileName ?? `comissoes_${applied.from}_a_${applied.to}.xlsx`);
    } catch (requestError) {
      setExportError(requestError instanceof Error ? requestError.message : 'Não foi possível exportar o relatório.');
    } finally {
      setExporting(false);
    }
  }

  function updateFilter(field: keyof ReportFilters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  const pageSlice = useMemo(() => paginate(report?.rows ?? [], page, PAGE_SIZE), [report, page]);
  const summary = useMemo(() => summarizeReport(report?.rows ?? []), [report]);

  function goToPage(next: number) {
    setPage(next);
    const heading = listHeadingRef.current;
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const hasRows = !!report && report.rows.length > 0;

  return (
    <div className="mx-auto w-full max-w-shell px-4 py-6">
      <h1 className="text-xl font-bold">Relatório de comissões</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Itens com comissão lançada (acima de 0%), pela data do último lançamento (hora de Brasília).
      </p>

      <Card className="mt-5">
        <form onSubmit={handleSubmit} aria-label="Filtrar relatório de comissões" aria-busy={loading} noValidate>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-4">
            <Field
              label="Data inicial"
              id="report-from"
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(event) => updateFilter('from', event.target.value)}
              required
            />
            <Field
              label="Data final"
              id="report-to"
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(event) => updateFilter('to', event.target.value)}
              required
            />
            <Field
              label="Representante"
              id="report-representative"
              type="text"
              value={filters.representative}
              onChange={(event) => updateFilter('representative', event.target.value)}
              placeholder="Código ou nome"
              wrapperClassName="min-[360px]:col-span-2 sm:col-span-1"
            />
            <Field
              label="Cliente"
              id="report-client"
              type="text"
              value={filters.client}
              onChange={(event) => updateFilter('client', event.target.value)}
              placeholder="Código ou nome"
              wrapperClassName="min-[360px]:col-span-2 sm:col-span-1"
            />
          </div>
          {formError && (
            <Alert variant="danger" className="mt-3">
              {formError}
            </Alert>
          )}
          <div className="mt-4 flex flex-col gap-2 min-[360px]:flex-row sm:justify-end">
            <Button type="submit" loading={loading} className="min-[360px]:flex-1 sm:flex-none">
              {!loading && <Search className="h-4 w-4" aria-hidden />}
              {loading ? 'Gerando…' : 'Gerar relatório'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => void handleExport()}
              loading={exporting}
              disabled={loading || !hasRows || report?.limited}
              className="min-[360px]:flex-1 sm:flex-none"
            >
              {!exporting && <FileSpreadsheet className="h-4 w-4" aria-hidden />}
              {exporting ? 'Exportando…' : 'Exportar XLSX'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="mt-6" aria-live="polite">
        {exportError && (
          <Alert variant="danger" className="mb-4">
            {exportError}
          </Alert>
        )}

        {error && (
          <Alert
            variant="danger"
            action={
              <Button variant="secondary" onClick={() => void load(applied)}>
                Tentar novamente
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {loading && <LoadingState label="Gerando relatório…" />}

        {!loading && !error && report && (
          <section aria-labelledby="report-title">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2
                id="report-title"
                ref={listHeadingRef}
                tabIndex={-1}
                className="scroll-mt-20 text-sm font-bold focus:outline-none"
              >
                {summary.items.toLocaleString('pt-BR')} item(ns) em {summary.orders.toLocaleString('pt-BR')} pedido(s)
              </h2>
              <p className="text-xs text-ink-muted">
                {formatDate(report.from)} a {formatDate(report.to)}
              </p>
            </div>
            {report.limited && (
              <Alert variant="warning" className="mb-3">
                O período tem mais itens que o limite do relatório; só os primeiros {summary.items.toLocaleString('pt-BR')}{' '}
                aparecem e a exportação fica bloqueada. Reduza o período ou use os filtros.
              </Alert>
            )}
            {!hasRows ? (
              <EmptyState
                icon={<FileText className="h-9 w-9" />}
                title="Nenhuma comissão lançada"
                description="Não há itens com comissão no período e filtros informados."
              />
            ) : (
              <>
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {pageSlice.items.map((row) => (
                    <li
                      key={`${row.order_number}:${row.item_sequence}`}
                      className="rounded-card border border-line bg-surface p-4 shadow-card"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold">Pedido #{row.order_number}</p>
                          <p className="text-xs text-ink-muted">
                            Linha {row.item_sequence} · Emissão {formatDate(row.order_date)}
                          </p>
                        </div>
                        <Badge variant="success">{formatPercent(row.authorized_percentage)}%</Badge>
                      </div>
                      <p className="mt-2 line-clamp-2 break-words text-sm text-info">{row.customer_name}</p>
                      <p className="mt-0.5 line-clamp-2 break-words text-xs text-ink-muted">
                        Representante: {row.representative_name}
                      </p>
                      <p className="mt-2 break-words text-sm font-semibold leading-snug">{row.material_description}</p>
                      <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-ink-muted">
                        <div className="flex min-w-0 gap-1">
                          <dt>Código:</dt>
                          <dd className="break-all font-medium text-ink">{row.material_code || '—'}</dd>
                        </div>
                        <div className="flex min-w-0 gap-1">
                          <dt>Especificador:</dt>
                          <dd className="break-all font-medium text-ink">{row.specification || '—'}</dd>
                        </div>
                      </dl>
                      <div className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm">
                        <div>
                          <p className="text-xs text-ink-muted">Quantidade</p>
                          <p className="font-semibold">{formatQuantity(row.quantity)} un.</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-ink-muted">Total do item</p>
                          <p className="font-semibold text-accent">{formatCurrency(row.item_total)}</p>
                        </div>
                      </div>
                      <p className="mt-3 break-words border-t border-line pt-2 text-xs text-ink-muted">
                        Lançada por {row.responsible_name} em {formatReportDateTime(row.authorized_at)}
                      </p>
                    </li>
                  ))}
                </ul>
                <Pagination
                  className="mt-5"
                  page={pageSlice.page}
                  totalPages={pageSlice.totalPages}
                  onPageChange={goToPage}
                  label="Páginas do relatório"
                />
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
