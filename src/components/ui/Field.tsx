import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { cx } from './cx';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  id?: string;
  hint?: string;
  error?: string | null;
  /** Ícone decorativo à esquerda. */
  icon?: ReactNode;
  /** Ícone decorativo antes do rótulo. */
  labelIcon?: ReactNode;
  /** Elemento à direita (ex.: botão mostrar/ocultar senha). */
  trailing?: ReactNode;
  wrapperClassName?: string;
  inputRef?: Ref<HTMLInputElement>;
}

const inputClasses =
  'w-full min-h-11 rounded-control border border-line bg-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 transition-colors ' +
  'hover:border-line-strong focus:border-accent focus:outline-none focus:ring-4 focus:ring-focus ' +
  'disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-bad';

export default function Field({
  label,
  id,
  hint,
  error,
  icon,
  labelIcon,
  trailing,
  className,
  wrapperClassName,
  inputRef,
  ...rest
}: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy =
    [rest['aria-describedby'], hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={wrapperClassName}>
      <label htmlFor={inputId} className="mb-1 flex items-center gap-1.5 text-sm font-medium text-ink">
        {labelIcon && (
          <span className="shrink-0 text-ink-muted" aria-hidden>
            {labelIcon}
          </span>
        )}
        {label}
      </label>
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-muted">
            {icon}
          </span>
        )}
        <input
          id={inputId}
          ref={inputRef}
          aria-invalid={error ? true : undefined}
          {...rest}
          aria-describedby={describedBy}
          className={cx(inputClasses, !!icon && 'pl-11', !!trailing && 'pr-12', className)}
        />
        {trailing && (
          <span className="absolute inset-y-0 right-1 flex items-center">{trailing}</span>
        )}
      </div>
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-xs font-medium text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
