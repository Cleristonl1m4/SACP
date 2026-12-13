import { useId } from 'react';

interface Props {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  hint?: string;
  label?: string;
}

export const NOTE_MAX = 500;

export default function NoteField({ value, onChange, disabled, hint, label = 'Observação' }: Props) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        {label} <span className="font-normal text-ink-muted">(opcional)</span>
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={NOTE_MAX}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="w-full rounded-control border border-line bg-page px-3 py-2 text-sm text-ink transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus:ring-4 focus:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-ink-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
