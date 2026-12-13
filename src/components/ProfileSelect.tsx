import { useId } from 'react';
import type { AdminProfile } from '@/lib/api';

interface Props {
  profiles: AdminProfile[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string | null;
  label?: string;
  /** Perfil atual que não pode ser escolhido (inativo/fora da lista): aparece selecionado e desabilitado. */
  unavailableValue?: string;
}

/** Select nativo de perfis, com a descrição do perfil escolhido logo abaixo. */
export default function ProfileSelect({ profiles, value, onChange, disabled, error, label = 'Perfil', unavailableValue }: Props) {
  const id = useId();
  const selected = profiles.find((profile) => profile.name === value);
  const descriptionId = `${id}-desc`;
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={[selected?.description ? descriptionId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined}
        className="min-h-11 w-full rounded-control border border-line bg-page px-3 py-2 text-sm text-ink transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus:ring-4 focus:ring-focus disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-bad"
      >
        {unavailableValue && !profiles.some((p) => p.name === unavailableValue) && (
          <option value={unavailableValue} disabled>
            {unavailableValue} (indisponível)
          </option>
        )}
        {profiles.map((profile) => (
          <option key={profile.name} value={profile.name}>
            {profile.name}
          </option>
        ))}
      </select>
      {selected?.description && (
        <p id={descriptionId} className="mt-1 break-words text-xs text-ink-muted">
          {selected.description}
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
