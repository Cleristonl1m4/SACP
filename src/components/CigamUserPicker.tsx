import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Search } from 'lucide-react';
import { adminApi, type CigamUserOption } from '@/lib/api';
import { cx } from '@/components/ui';
import { CIGAM_SEARCH_MAX, disabledReason, nextEnabledIndex, searchTerm } from '@/lib/cigamUsers';

interface Props {
  onSelect: (user: CigamUserOption) => void;
  disabled?: boolean;
}

type Outcome = { term: string; users: CigamUserOption[]; error: null } | { term: string; users: null; error: string };

const DEBOUNCE_MS = 450;

/** Combobox de busca de usuários do Cigam (login ou nome), navegável por teclado. */
export default function CigamUserPicker({ onSelect, disabled }: Props) {
  const id = useId();
  const listId = `${id}-list`;
  const hintId = `${id}-hint`;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const term = searchTerm(query);
  const current = outcome && outcome.term === term ? outcome : null;
  const loading = term !== null && current === null;
  const users = current?.users ?? [];

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Debounce + descarte de respostas antigas: o resultado é guardado junto do termo
  // buscado e só vale se ainda for o termo atual.
  useEffect(() => {
    if (term === null) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      adminApi
        .searchCigamUsers(term)
        .then(({ users: found }) => {
          if (cancelled) return;
          setOutcome({ term, users: found, error: null });
          setActive(-1);
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          setOutcome({
            term,
            users: null,
            error: error instanceof Error ? error.message : 'Não foi possível buscar usuários do Cigam.',
          });
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [term]);

  function choose(option: CigamUserOption) {
    if (disabledReason(option)) return;
    setOpen(false);
    onSelect(option);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (users.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActive(nextEnabledIndex(users, active, event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter') {
      // Nunca deixa o Enter enviar o formulário a partir da busca.
      event.preventDefault();
      if (open && active >= 0 && users[active]) choose(users[active]);
    } else if (event.key === 'Escape' && open && term !== null) {
      // Fecha só a lista; um segundo Esc fecha o modal.
      event.stopPropagation();
      setOpen(false);
      setActive(-1);
    }
  }

  const showPanel = open && term !== null;
  let status = '';
  if (showPanel) {
    if (loading) status = 'Buscando…';
    else if (current?.error) status = current.error;
    else status = users.length === 0 ? 'Nenhum usuário encontrado.' : `${users.length} usuário(s) encontrado(s).`;
  }

  return (
    <div
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
          setActive(-1);
        }
      }}
    >
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        Usuário do Cigam
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-muted">
          <Search className="h-4 w-4" aria-hidden />
        </span>
        <input
          id={id}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={showPanel && users.length > 0}
          aria-controls={showPanel ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && active >= 0 ? `${id}-opt-${active}` : undefined}
          aria-describedby={hintId}
          value={query}
          disabled={disabled}
          maxLength={CIGAM_SEARCH_MAX}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Login ou nome"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className="min-h-11 w-full rounded-control border border-line bg-page py-2 pl-11 pr-3 text-sm text-ink placeholder:text-ink-muted/70 transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus:ring-4 focus:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
      <p id={hintId} className="mt-1 text-xs text-ink-muted">
        Digite ao menos 2 letras do login ou do nome e escolha o usuário na lista.
      </p>

      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      {showPanel && (
        <div className="mt-2">
          {loading && <p className="px-1 py-2 text-sm text-ink-muted">Buscando…</p>}
          {current?.error && (
            <p role="alert" className="rounded-control border border-bad/50 bg-bad/10 px-3 py-2 text-sm text-ink">
              {current.error}
            </p>
          )}
          {current && !current.error && users.length === 0 && (
            <p className="px-1 py-2 text-sm text-ink-muted">Nenhum usuário encontrado.</p>
          )}
          <ul
            id={listId}
            role="listbox"
            aria-label="Usuários do Cigam"
            className={cx('max-h-60 space-y-1 overflow-y-auto', users.length === 0 && 'hidden')}
          >
            {users.map((option, index) => {
              const reason = disabledReason(option);
              return (
                <li
                  key={option.code + option.login}
                  id={`${id}-opt-${index}`}
                  role="option"
                  aria-selected={index === active}
                  aria-disabled={reason ? true : undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                  className={cx(
                    'min-h-11 min-w-0 rounded-control border px-3 py-2',
                    index === active ? 'border-accent bg-surface-hover' : 'border-line bg-surface-raised',
                    reason ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-surface-hover',
                  )}
                >
                  <p className="break-words text-sm font-semibold">{option.name || option.login}</p>
                  <p className="break-all text-xs text-ink-muted">
                    Login {option.login} · Código {option.code}
                  </p>
                  {reason && <p className="mt-0.5 break-words text-xs text-warn">{reason}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
