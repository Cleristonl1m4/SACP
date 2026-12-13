import { Boxes, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { OrderItemWithAuthorizations } from '@/lib/types';
import { formatCurrency, formatDateTime, formatPercent, formatQuantity } from '@/lib/format';
import { Badge, Field, cx } from '@/components/ui';

interface Props {
  item: OrderItemWithAuthorizations;
  canAuthorize: boolean;
  isSelected: boolean;
  onToggle: () => void;
  percent: string;
  onPercentChange: (value: string) => void;
  /** Mensagem de validação do percentual deste item. */
  error?: string | null;
}

export default function ItemCard({
  item,
  canAuthorize,
  isSelected,
  onToggle,
  percent,
  onPercentChange,
  error = null,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const hasHistory = item.authorizations.length > 0;
  const historyId = `history-${item.id}`;

  return (
    <li
      className={cx(
        'overflow-hidden rounded-card border shadow-card transition-colors',
        isSelected ? 'border-accent bg-surface-raised' : 'border-line bg-surface',
      )}
    >
      {/* Mobile first: empilhado; a partir de md, em linha (seleção | item | total | comissão). */}
      <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:gap-5 md:p-5">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex shrink-0 flex-col items-center gap-1 md:flex-row md:gap-4 md:self-center">
          {canAuthorize && (
            <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center md:border-r-2 md:border-accent md:pr-4">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={onToggle}
                aria-label={`Selecionar linha ${item.line_number}`}
                className="h-5 w-5 shrink-0 accent-accent"
              />
            </label>
          )}
          <span
            className="grid h-11 min-w-11 shrink-0 place-items-center rounded-xl border border-line bg-page px-2 text-base font-bold"
            title={`Linha ${item.line_number}`}
          >
            <span className="sr-only">Linha </span>
            {item.line_number}
          </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 break-words text-sm font-bold uppercase leading-snug sm:text-base">{item.description}</p>
              {hasHistory && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  aria-expanded={expanded}
                  aria-controls={historyId}
                  className="-my-2 inline-flex min-h-11 shrink-0 items-center rounded-full"
                >
                  <Badge variant="success">
                    Autorizado
                    {expanded ? (
                      <ChevronUp className="h-3 w-3" aria-hidden />
                    ) : (
                      <ChevronDown className="h-3 w-3" aria-hidden />
                    )}
                  </Badge>
                </button>
              )}
            </div>
            <dl className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-muted sm:text-sm">
              <div className="flex min-w-0 gap-1">
                <dt>Código:</dt>
                <dd className="break-all font-medium text-ink">{item.material_code || '—'}</dd>
              </div>
              <span className="hidden text-line-strong sm:inline" aria-hidden>
                |
              </span>
              <div className="flex min-w-0 gap-1">
                <dt>Especificador:</dt>
                <dd className="break-all font-medium text-ink">{item.specification?.trim() || '—'}</dd>
              </div>
            </dl>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-muted">
              <Boxes className="h-4 w-4 shrink-0" aria-hidden />
              Quantidade: <span className="whitespace-nowrap font-bold text-ink">{formatQuantity(item.quantity)} un.</span>
            </p>
          </div>
        </div>

        <div className="flex items-end justify-between gap-4 border-t border-line pt-3 md:contents">
          <div className="md:shrink-0 md:border-l md:border-line md:px-6 md:text-center">
            <p className="text-xs text-ink-muted sm:text-sm">Total do item</p>
            <p className="whitespace-nowrap text-lg font-bold text-accent">{formatCurrency(item.total)}</p>
          </div>

          {canAuthorize && (
            <Field
              label="Comissão acordada (%)"
              id={`percent-${item.id}`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={percent}
              onChange={(e) => onPercentChange(e.target.value.replace(/[^0-9.,]/g, ''))}
              placeholder="0,00"
              error={error}
              wrapperClassName="w-40 shrink-0 md:w-56 md:border-l md:border-line md:pl-6 [&_label]:text-xs sm:[&_label]:text-sm"
              className="!text-base sm:!text-sm"
            />
          )}
        </div>
      </div>

      {expanded && hasHistory && (
        <dl id={historyId} className="space-y-2 border-t border-line px-4 py-3 text-xs md:px-5">
          {item.authorizations.map((a) => (
            <div key={a.id} className="rounded-control border border-line bg-page px-3 py-2">
              <dt className="font-semibold">
                {formatPercent(a.authorized_percentage)}% — {a.responsible_name}
              </dt>
              <dd className="text-ink-muted">Atualizada em {formatDateTime(a.created_at)}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}
