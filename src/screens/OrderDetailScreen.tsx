import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Building2, Calendar, CircleCheck, Coins, Info, Layers, Package, PackageX, Percent, ShoppingCart, User } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import type { Order, OrderItemWithAuthorizations } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/format';
import { parsePercent } from '@/lib/percent';
import ItemCard from '@/components/ItemCard';
import AuthorizationSummary from '@/components/AuthorizationSummary';
import ConfirmAuthorizationModal from '@/components/ConfirmAuthorizationModal';
import { Alert, Button, Card, EmptyState, Field, LoadingState } from '@/components/ui';

interface Props {
  order: Order;
  canAuthorize: boolean;
  onBack: () => void;
}

interface PendingEntry {
  itemId: string;
  percent: number;
}

interface ReplacementEntry {
  line: string;
  description: string;
  percent: number;
  /** Ausente quando o item ainda não tem comissão autorizada. */
  previousPercent?: number;
}

interface LineError {
  line: string;
  reason: string;
}

type Feedback =
  | { type: 'success'; message: string }
  | { type: 'error'; message: string; lines?: LineError[] };

export default function OrderDetailScreen({ order, canAuthorize, onBack }: Props) {
  const [items, setItems] = useState<OrderItemWithAuthorizations[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [generalPercent, setGeneralPercent] = useState('');
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [individualPercents, setIndividualPercents] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<PendingEntry[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [replacementEntries, setReplacementEntries] = useState<ReplacementEntry[] | null>(null);
  const [conflictVersion, setConflictVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const requestId = useRef(0);
  // Altura real do rodapé fixo: o conteúdo reserva esse espaço para nada ficar escondido atrás dele.
  const footerRef = useRef<HTMLDivElement>(null);
  const [footerHeight, setFooterHeight] = useState(0);
  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;
    const update = () => setFooterHeight(footer.getBoundingClientRect().height);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(footer);
    return () => observer.disconnect();
    // O rodapé só existe depois do carregamento e para quem pode autorizar.
  }, [canAuthorize, loading, loadError]);
  const [refreshWarning, setRefreshWarning] = useState(false);

  /** Devolve true se a lista foi atualizada. Respostas obsoletas são ignoradas. */
  const loadData = useCallback(
    async (silent = false): Promise<boolean> => {
      const current = ++requestId.current;
      if (!silent) setLoading(true);
      if (!silent) setLoadError(null);
      try {
        const data = await api.orderItems(order.id);
        if (current !== requestId.current) return false;
        setItems(data);
        setLoadError(null);
        setRefreshWarning(false);
        return true;
      } catch (error) {
        if (current !== requestId.current) return false;
        // Recarga silenciosa que falha mantém os itens atuais (não bloqueia a tela).
        if (!silent) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Não foi possível carregar os itens do pedido.',
          );
        }
        return false;
      } finally {
        if (current === requestId.current) setLoading(false);
      }
    },
    [order.id],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function clearFieldError(id: string) {
    setFieldErrors((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function toggleItem(id: string) {
    clearFieldError(id);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setFieldErrors({});
    setSelected((prev) => (prev.size === items.length ? new Set() : new Set(items.map((i) => i.id))));
  }

  function changeItemPercent(id: string, value: string) {
    setIndividualPercents((prev) => ({ ...prev, [id]: value }));
    setFieldErrors((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function applyGeneralPercent() {
    setFeedback(null);
    const parsed = parsePercent(generalPercent);
    if (!parsed.ok) {
      setGeneralError(`Percentual geral inválido: ${parsed.reason}.`);
      return;
    }
    setGeneralError(null);
    // Aplica só aos selecionados; sem seleção, aplica a todos e os seleciona.
    const targets = selected.size > 0 ? items.filter((i) => selected.has(i.id)) : items;
    const text = generalPercent.trim();
    setIndividualPercents((prev) => {
      const next = { ...prev };
      for (const item of targets) next[item.id] = text;
      return next;
    });
    setFieldErrors((prev) => {
      const next = { ...prev };
      for (const item of targets) delete next[item.id];
      return next;
    });
    if (selected.size === 0) setSelected(new Set(items.map((i) => i.id)));
  }

  function openConfirm() {
    setFeedback(null);
    setModalError(null);
    const chosen = items.filter((i) => selected.has(i.id));
    if (chosen.length === 0) {
      setFeedback({
        type: 'error',
        message: 'Selecione ao menos um item e informe o percentual para autorizar.',
      });
      return;
    }

    const entries: PendingEntry[] = [];
    const errors: Record<string, string> = {};
    const lines: LineError[] = [];
    for (const item of chosen) {
      const parsed = parsePercent(individualPercents[item.id] ?? '');
      if (parsed.ok) {
        entries.push({ itemId: item.id, percent: parsed.value });
      } else {
        errors[item.id] = `Percentual inválido: ${parsed.reason}.`;
        lines.push({ line: item.line_number, reason: parsed.reason });
      }
    }
    setFieldErrors(errors);

    if (lines.length > 0) {
      setFeedback({
        type: 'error',
        message: 'Corrija os percentuais antes de autorizar:',
        lines,
      });
      const firstInvalid = chosen.find((i) => errors[i.id]);
      if (firstInvalid) {
        window.requestAnimationFrame(() =>
          document.getElementById(`percent-${firstInvalid.id}`)?.focus(),
        );
      }
      return;
    }

    setPending(entries);
    // Itens que já têm comissão vigente: o modal mostra o aviso antes de pedir a senha (uma única vez).
    const previousByLine = new Map<string, number>();
    for (const entry of entries) {
      const item = items.find((i) => i.id === entry.itemId)!;
      const current = item.authorizations[0];
      if (current) previousByLine.set(item.line_number, Number(current.authorized_percentage));
    }
    setReplacementEntries(previousByLine.size > 0 ? buildReplacementEntries(entries, previousByLine) : null);
    setConfirmOpen(true);
  }

  function buildReplacementEntries(
    entries: PendingEntry[],
    previousByLine: Map<string, number>,
  ): ReplacementEntry[] {
    return entries.map((entry) => {
      const item = items.find((i) => i.id === entry.itemId)!;
      return {
        line: item.line_number,
        description: item.description,
        percent: entry.percent,
        previousPercent: previousByLine.get(item.line_number),
      };
    });
  }

  function closeModal() {
    if (saving) return;
    setConfirmOpen(false);
    setReplacementEntries(null);
    setModalError(null);
  }

  async function handleConfirm(confirmationPassword: string) {
    setSaving(true);
    setModalError(null);
    try {
      const { created, replaced } = await api.authorize(
        pending.map(({ itemId, percent }) => {
          const item = items.find((current) => current.id === itemId)!;
          return {
            orderNumber: item.order_id,
            lineSequence: item.line_number,
            percent,
          };
        }),
        confirmationPassword,
        replacementEntries !== null,
      );
      setConfirmOpen(false);
      setReplacementEntries(null);
      setSelected(new Set());
      setIndividualPercents({});
      setFieldErrors({});
      setGeneralPercent('');
      setPending([]);
      setFeedback({
        type: 'success',
        message: `${created} autorização(ões) criada(s) e ${replaced} substituída(s) no REPTEC.`,
      });
      const refreshed = await loadData(true);
      if (!refreshed) setRefreshWarning(true);
    } catch (error) {
      // Outro usuário autorizou depois que a tela foi carregada: mostra o aviso e pede a senha de novo.
      if (error instanceof ApiError && error.status === 409) {
        const conflicts = Array.isArray(error.payload.replacements)
          ? (error.payload.replacements as { lineSequence: string; previousPercent: number }[])
          : [];
        const previousByLine = new Map(conflicts.map((c) => [c.lineSequence, Number(c.previousPercent)]));
        const known = new Set(items.map((i) => i.line_number));
        // Sem itens reconhecíveis no 409 não há o que mostrar no aviso: exibe só o erro.
        if (![...previousByLine.keys()].some((line) => known.has(line))) {
          setModalError(error.message);
          return;
        }
        setReplacementEntries(buildReplacementEntries(pending, previousByLine));
        // Remonta o modal: volta à etapa de aviso mesmo que ele já estivesse em modo substituição.
        setConflictVersion((v) => v + 1);
        setModalError('Outro usuário autorizou um ou mais itens enquanto você editava. Confira os percentuais e confirme novamente.');
        return;
      }
      setModalError(
        error instanceof Error ? error.message : 'Falha ao gravar a autorização. Tente novamente.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Carregando pedido…" />;

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-shell space-y-4 px-4 py-6">
        <Button variant="ghost" onClick={onBack} className="-ml-3">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Nova consulta
        </Button>
        <Alert
          variant="danger"
          action={
            <Button variant="secondary" onClick={() => void loadData()}>
              Tentar novamente
            </Button>
          }
        >
          {loadError}
        </Alert>
      </div>
    );
  }

  const allSelected = selected.size === items.length && items.length > 0;
  const modalEntries =
    replacementEntries ??
    pending.map((p) => {
      const item = items.find((i) => i.id === p.itemId)!;
      return { line: item.line_number, description: item.description, percent: p.percent };
    });

  return (
    <div
      className={canAuthorize ? undefined : 'pb-8'}
      style={canAuthorize ? { paddingBottom: footerHeight + 24 } : undefined}
    >
      <div className="mx-auto w-full max-w-shell px-4 pt-4">
        <Button variant="ghost" onClick={onBack} className="-ml-3">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Nova consulta
        </Button>

        <div className="mt-3 flex items-start gap-3 sm:items-center sm:gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface-raised text-ink shadow-card sm:h-14 sm:w-14">
            <ShoppingCart className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold leading-tight sm:text-2xl">Pedido #{order.number}</h1>
            <p className="mt-1 text-sm text-ink-muted">Detalhes do pedido e aplicação da comissão.</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="overflow-hidden !p-0">
            <div className="p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-base font-bold">
                <Info className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden />
                Dados do pedido
              </h2>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 sm:grid-cols-[auto_8.5rem_minmax(0,1fr)]">
                  <Building2 className="mt-0.5 h-4 w-4 text-ink-muted" aria-hidden />
                  <dt className="text-ink-muted">Cliente</dt>
                  <dd className="col-start-2 break-words font-semibold uppercase sm:col-start-3">{order.customer}</dd>
                </div>
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 sm:grid-cols-[auto_8.5rem_minmax(0,1fr)]">
                  <User className="mt-0.5 h-4 w-4 text-ink-muted" aria-hidden />
                  <dt className="text-ink-muted">Representante</dt>
                  <dd className="col-start-2 break-words font-semibold uppercase sm:col-start-3">{order.representative_name}</dd>
                </div>
              </dl>
            </div>
            {/* flex-wrap: no celular estreito a emissão desce para a linha de baixo em vez de colidir. */}
            <div className="flex flex-wrap gap-x-6 gap-y-3 border-t border-line p-4 sm:p-5">
              <div className="flex flex-1 items-center gap-3">
                <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-full bg-surface-raised text-ink-muted min-[420px]:grid" aria-hidden>
                  <Coins className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs text-ink-muted">Total do pedido</p>
                  <p className="whitespace-nowrap text-lg font-bold text-accent sm:text-xl">{formatCurrency(order.total)}</p>
                </div>
              </div>
              <div className="flex flex-1 items-center gap-3 sm:border-l sm:border-line sm:pl-6">
                <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-full bg-surface-raised text-ink-muted min-[420px]:grid" aria-hidden>
                  <Calendar className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs text-ink-muted">Emissão</p>
                  <p className="whitespace-nowrap text-lg font-bold sm:text-xl">{formatDate(order.order_date)}</p>
                </div>
              </div>
            </div>
          </Card>

          {!canAuthorize && items.length > 0 && (
            <Alert variant="info" title="Acesso somente para consulta">
              Seu perfil no SACP é Consulta: você pode ver os itens, mas não informar o percentual de comissão. Para
              autorizar comissões, peça ao administrador do SACP o perfil Autorizador.
            </Alert>
          )}

          {canAuthorize && (
            <Card raised>
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-info/20 text-info" aria-hidden>
                  <Percent className="h-4 w-4" />
                </span>
                Comissão acordada (%)
              </h2>
              <div className="flex items-end gap-2">
                <Field
                  label="Comissão acordada para os itens (%)"
                  id="general-percent"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={generalPercent}
                  onChange={(e) => {
                    setGeneralPercent(e.target.value);
                    setGeneralError(null);
                  }}
                  placeholder="Ex.: 0,5"
                  hint="Aplica o percentual aos itens selecionados; sem seleção, aplica a todos e os seleciona."
                  error={generalError}
                  wrapperClassName="flex-1 [&_label]:sr-only"
                  className="!text-base sm:!text-sm"
                />
              </div>
              <Button variant="secondary" onClick={applyGeneralPercent} className="mt-3 w-full sm:w-auto sm:px-6">
                <Layers className="h-4 w-4" aria-hidden />
                {selected.size > 0 ? 'Aplicar aos selecionados' : 'Aplicar a todos'}
              </Button>
            </Card>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold sm:text-lg">
            <Package className="h-5 w-5 shrink-0 text-accent" aria-hidden />
            Itens do pedido ({items.length})
          </h2>
          {canAuthorize && items.length > 0 && (
            <label className="flex min-h-11 cursor-pointer select-none items-center gap-2 text-sm text-ink-muted">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="h-5 w-5 accent-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus"
              />
              Selecionar todos
            </label>
          )}
        </div>

        {items.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              icon={<PackageX className="h-9 w-9" />}
              title="Sem itens elegíveis"
              description="Este pedido não possui itens elegíveis para autorização."
            />
          </div>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-3">
            {items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                canAuthorize={canAuthorize}
                isSelected={selected.has(item.id)}
                onToggle={() => toggleItem(item.id)}
                percent={individualPercents[item.id] ?? ''}
                onPercentChange={(v) => changeItemPercent(item.id, v)}
                error={fieldErrors[item.id] ?? null}
              />
            ))}
          </ul>
        )}

        <AuthorizationSummary items={items} />
      </div>

      {canAuthorize && (
        <div
          ref={footerRef}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur"
        >
          <div className="mx-auto w-full max-w-shell space-y-3">
            {feedback?.type === 'success' && <Alert variant="success">{feedback.message}</Alert>}
            {feedback?.type === 'success' && refreshWarning && (
              <Alert
                variant="warning"
                action={
                  <Button variant="secondary" onClick={() => void loadData(true)}>
                    Recarregar
                  </Button>
                }
              >
                Autorização gravada, mas não foi possível atualizar a lista. Tente recarregar.
              </Alert>
            )}
            {feedback?.type === 'error' && (
              <Alert variant="danger" className="max-h-[30vh] overflow-y-auto">
                {feedback.message}
                {feedback.lines && (
                  <ul className="mt-1 list-disc pl-5">
                    {feedback.lines.map((l) => (
                      <li key={l.line}>
                        Linha {l.line}: {l.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </Alert>
            )}
            <Button onClick={openConfirm} disabled={saving || items.length === 0} fullWidth>
              <CircleCheck className="h-5 w-5" aria-hidden />
              Autorizar comissões
            </Button>
          </div>
        </div>
      )}

      {confirmOpen && (
        <ConfirmAuthorizationModal
          key={conflictVersion}
          orderNumber={order.number}
          replacement={replacementEntries !== null}
          entries={modalEntries}
          onCancel={closeModal}
          onConfirm={handleConfirm}
          submitting={saving}
          error={modalError}
        />
      )}
    </div>
  );
}
