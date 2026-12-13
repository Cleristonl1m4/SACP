import { useState, type FormEvent } from 'react';
import { adminApi, type AdminProfile, type AdminUser, type UpdateUserBody } from '@/lib/api';
import { classifyEdit, isProfileReduction } from '@/lib/adminUsers';
import { Alert, Badge, Button } from '@/components/ui';
import Modal from '@/components/Modal';
import NoteField from '@/components/NoteField';
import ProfileSelect from '@/components/ProfileSelect';

interface Props {
  user: AdminUser;
  /** Lista completa (para comparar níveis); a escolha usa só os concedíveis. */
  profiles: AdminProfile[];
  onClose: () => void;
  onSaved: (user: AdminUser) => void;
}

export default function UserEditModal({ user, profiles, onClose, onSaved }: Props) {
  const grantable = profiles.filter((profile) => profile.grantable);
  const [profile, setProfile] = useState(user.profile);
  const [active, setActive] = useState(user.active);
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const change = classifyEdit(user, { profile, active }, profiles);
  const profileReduced = isProfileReduction(user, profile, profiles);
  const deactivating = user.active && !active;

  async function save() {
    setSubmitting(true);
    setError(null);
    try {
      // Só o que mudou: reenviar o perfil atual (talvez inativo) seria recusado.
      const body: UpdateUserBody = {};
      if (profile !== user.profile) body.profile = profile;
      if (active !== user.active) body.active = active;
      if (note.trim()) body.note = note.trim();
      const { user: saved } = await adminApi.updateUser(user.login, body);
      onSaved(saved);
    } catch (requestError) {
      setConfirming(false);
      setError(requestError instanceof Error ? requestError.message : 'Não foi possível salvar.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting || change === 'none') return;
    if (change === 'confirm') setConfirming(true);
    else void save();
  }

  if (confirming) {
    return (
      <Modal key="confirm" title="Confirmar alteração" onClose={() => setConfirming(false)} busy={submitting}>
        <div className="space-y-4">
          <Alert variant="warning">
            <p className="break-words">
              Você vai alterar o acesso de <strong>{user.name}</strong> ({user.login}):
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {deactivating && <li>desativar o usuário: ele perderá o acesso ao SACP;</li>}
              {profile !== user.profile && (
                <li>
                  {profileReduced ? 'reduzir' : 'trocar'} o perfil de {user.profile} para {profile}.
                </li>
              )}
            </ul>
          </Alert>
          <div aria-live="polite">{error && <Alert variant="danger">{error}</Alert>}</div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={submitting} data-autofocus>
              Voltar
            </Button>
            <Button variant="danger" loading={submitting} onClick={() => void save()}>
              {submitting ? 'Salvando…' : 'Confirmar alteração'}
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal key="form" title="Editar acesso" onClose={onClose} busy={submitting}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="min-w-0">
          <p className="break-words text-base font-semibold">{user.name}</p>
          <p className="break-all text-sm text-ink-muted">{user.login}</p>
        </div>
        <div aria-live="polite">{error && <Alert variant="danger">{error}</Alert>}</div>
        <ProfileSelect
          profiles={grantable}
          value={profile}
          onChange={setProfile}
          disabled={submitting}
          unavailableValue={user.profile}
        />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-line bg-surface-raised px-3 py-2">
          <input
            type="checkbox"
            checked={active}
            disabled={submitting}
            onChange={(event) => setActive(event.target.checked)}
            className="h-5 w-5 shrink-0 accent-accent"
          />
          <span className="min-w-0 text-sm">
            <span className="font-medium">Usuário ativo</span>
            <span className="block text-xs text-ink-muted">
              Desativado, ele não consegue entrar no SACP.
            </span>
          </span>
          <Badge variant={active ? 'success' : 'neutral'} className="ml-auto shrink-0">
            {active ? 'Ativo' : 'Inativo'}
          </Badge>
        </label>
        {user.note && (
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">Observação atual</p>
            <p className="mt-1 whitespace-pre-wrap break-words rounded-control border border-line bg-surface-raised px-3 py-2 text-sm text-ink-muted">
              {user.note}
            </p>
          </div>
        )}
        <NoteField
          label="Motivo da alteração"
          value={note}
          onChange={setNote}
          disabled={submitting}
          hint="Fica registrado no histórico e substitui a observação atual."
        />
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button type="submit" loading={submitting} disabled={change === 'none'}>
            {submitting ? 'Salvando…' : 'Salvar alterações'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
