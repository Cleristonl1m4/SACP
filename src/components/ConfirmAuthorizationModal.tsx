import { AlertTriangle, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { formatPercent } from '@/lib/format';
import { Alert, Button, Field } from '@/components/ui';

interface Entry {
  line: string;
  description: string;
  percent: number;
  previousPercent?: number;
}

interface Props {
  orderNumber: string;
  entries: Entry[];
  replacement?: boolean;
  onCancel: () => void;
  /** Deve resolver ao terminar (sucesso ou erro); o erro é exibido via `error`. */
  onConfirm: (password: string) => Promise<void>;
  submitting?: boolean;
  error?: string | null;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function ConfirmAuthorizationModal({
  orderNumber,
  entries,
  replacement = false,
  onCancel,
  onConfirm,
  submitting = false,
  error = null,
}: Props) {
  const [password, setPassword] = useState('');
  // Substituição: primeiro o aviso (sem senha); a senha é pedida uma única vez, na etapa seguinte.
  const [step, setStep] = useState<'warning' | 'password'>(replacement ? 'warning' : 'password');
  const dialogRef = useRef<HTMLDivElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const replacedCount = entries.filter((e) => e.previousPercent !== undefined).length;

  // Foco inicial e retorno do foco ao elemento que abriu o modal.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    return () => previouslyFocused?.focus?.();
  }, []);

  // Cada etapa recebe o foco no seu controle principal.
  useEffect(() => {
    if (step === 'password') passwordRef.current?.focus();
    else dialogRef.current?.querySelector<HTMLElement>('[data-continue]')?.focus();
  }, [step]);

  // Ao terminar o envio com erro, devolve o foco à senha.
  const wasSubmitting = useRef(false);
  useEffect(() => {
    if (wasSubmitting.current && !submitting && step === 'password') passwordRef.current?.focus();
    wasSubmitting.current = submitting;
  }, [submitting, step]);

  // Esc em document: funciona mesmo com o foco no body (ex.: campo desabilitado).
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  useEffect(() => {
    if (submitting) return;
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') cancelRef.current();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [submitting]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return;
    const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (!nodes || nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialogRef.current?.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!password || submitting) return;
    const value = password;
    setPassword('');
    await onConfirm(value);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      onKeyDown={handleKeyDown}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-description"
        aria-busy={submitting || undefined}
        className="flex max-h-[90dvh] w-full flex-col rounded-t-modal border border-line bg-surface shadow-card sm:max-w-lg sm:rounded-modal"
      >
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <h2 id="confirm-title" className="text-lg font-bold">
            {replacement ? 'Confirmar substituição' : 'Confirmar autorização'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Fechar"
            className="grid h-10 w-10 place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <p id="confirm-description" className="px-5 pb-2 text-sm text-ink-muted">
          {replacement
            ? `Pedido #${orderNumber} — ${entries.length} item(ns) a autorizar, ${replacedCount} já com comissão autorizada:`
            : `Pedido #${orderNumber} — ${entries.length} item(ns) a autorizar:`}
        </p>

        {replacement && step === 'warning' && (
          <div className="space-y-2 px-5 pb-2">
            {error && <Alert variant="danger">{error}</Alert>}
            <Alert variant="warning" title="Este pedido já possui comissão autorizada">
              Ao continuar, o percentual atual dos itens indicados será substituído pelo novo percentual.
            </Alert>
          </div>
        )}

        <ul className="flex-1 space-y-2 overflow-y-auto px-5 py-2">
          {entries.map((e) => (
            <li
              key={e.line}
              className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface-raised px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs text-ink-muted">Linha {e.line}</p>
                <p className="line-clamp-2 break-words text-sm">{e.description}</p>
              </div>
              <span className="shrink-0 text-right text-sm font-bold text-ok">
                {e.previousPercent !== undefined && (
                  <span className="block text-xs font-normal text-ink-muted">
                    Atual: {formatPercent(e.previousPercent)}%
                  </span>
                )}
                {e.previousPercent !== undefined ? 'Novo: ' : ''}
                {formatPercent(e.percent)}%
              </span>
            </li>
          ))}
        </ul>

        {step === 'warning' ? (
          <div className="flex gap-2 border-t border-line px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4">
            <Button variant="secondary" onClick={onCancel} className="flex-1">
              Cancelar
            </Button>
            <Button data-continue onClick={() => setStep('password')} className="flex-1">
              Continuar
            </Button>
          </div>
        ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 border-t border-line px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4"
        >
          {error && (
            <Alert variant="danger" id="confirm-error">
              {error}
            </Alert>
          )}
          <Field
            label="Confirme sua senha do Cigam para liberar a comissão"
            id="authorization-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
            inputRef={passwordRef}
            className="!text-base sm:!text-sm"
            error={null}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'confirm-error' : undefined}
          />
          <p className="flex items-start gap-2 text-xs text-ink-muted">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden />
            {replacement
              ? 'A confirmação gravará o novo percentual no REPTEC, substituindo a autorização atual dos itens indicados.'
              : 'A comissão acordada será gravada no REPTEC, vinculada ao item e ao responsável.'}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onCancel} disabled={submitting} className="flex-1">
              Cancelar
            </Button>
            <Button
              type="submit"
              loading={submitting}
              disabled={!password}
              className="flex-1"
            >
              {submitting ? 'Validando…' : replacement ? 'Substituir autorização' : 'Confirmar'}
            </Button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
