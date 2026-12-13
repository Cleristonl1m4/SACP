import { ChevronLeft, ChevronRight } from 'lucide-react';
import { pageTokens } from '@/lib/pagination';
import { cx } from './cx';

interface Props {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Rótulo da navegação para leitores de tela. */
  label?: string;
  className?: string;
}

const base =
  'inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-control border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50';
const idle = 'border-line bg-surface text-ink hover:border-line-strong hover:bg-surface-hover';
const active = 'border-transparent bg-accent text-accent-fg';

export default function Pagination({ page, totalPages, onPageChange, label = 'Paginação', className }: Props) {
  if (totalPages <= 1) return null;
  const tokens = pageTokens(page, totalPages);

  return (
    <nav aria-label={label} className={cx('flex flex-wrap items-center justify-center gap-2', className)}>
      <button
        type="button"
        className={cx(base, idle)}
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Página anterior"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">Anterior</span>
      </button>

      {/* No celular mostra só "Página X de Y"; os números aparecem a partir de sm. */}
      <span className="px-2 text-sm text-ink-muted sm:hidden" aria-live="polite">
        Página {page} de {totalPages}
      </span>
      <ul className="hidden items-center gap-2 sm:flex">
        {tokens.map((token, index) =>
          token === 'gap' ? (
            <li key={`gap-${index}`} aria-hidden className="px-1 text-ink-muted">
              …
            </li>
          ) : (
            <li key={token}>
              <button
                type="button"
                className={cx(base, token === page ? active : idle)}
                onClick={() => onPageChange(token)}
                aria-current={token === page ? 'page' : undefined}
                aria-label={`Página ${token}`}
              >
                {token}
              </button>
            </li>
          ),
        )}
      </ul>

      <button
        type="button"
        className={cx(base, idle)}
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Próxima página"
      >
        <span className="hidden sm:inline">Próxima</span>
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </nav>
  );
}
