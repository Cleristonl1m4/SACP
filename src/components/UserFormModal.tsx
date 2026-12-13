import { useEffect, useRef, useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import {
  adminApi,
  ApiError,
  personCandidatesFrom,
  type AdminProfile,
  type AdminUser,
  type CigamUserOption,
  type CreateUserBody,
  type PersonCandidate,
} from '@/lib/api';
import { validateFullName } from '@/lib/adminUsers';
import { isNameTruncated } from '@/lib/cigamUsers';
import { Alert, Badge, Button, Field } from '@/components/ui';
import CigamUserPicker from '@/components/CigamUserPicker';
import Modal from '@/components/Modal';
import NoteField from '@/components/NoteField';
import ProfileSelect from '@/components/ProfileSelect';

interface Props {
  /** Somente perfis concedíveis pelo administrador logado. */
  profiles: AdminProfile[];
  onClose: () => void;
  onCreated: (user: AdminUser) => void;
}

interface FieldErrors {
  login?: string;
  name?: string;
  profile?: string;
}

export default function UserFormModal({ profiles, onClose, onCreated }: Props) {
  const [selected, setSelected] = useState<CigamUserOption | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [profile, setProfile] = useState(profiles[0]?.name ?? '');
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<PersonCandidate[] | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Ao escolher o usuário, o foco vai para o nome (que acabou de ser preenchido).
  useEffect(() => {
    if (selected) nameRef.current?.focus();
  }, [selected]);

  function handleSelect(option: CigamUserOption) {
    setSelected(option);
    setName(option.name);
    setFieldErrors({});
    setFormError(null);
  }

  async function submit(extra: Pick<CreateUserBody, 'personId' | 'createNewPerson'> = {}) {
    if (!selected) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const { user } = await adminApi.createUser({
        login: selected.login,
        name: name.trim(),
        profile,
        note: note.trim() || null,
        ...extra,
      });
      onCreated(user);
    } catch (error) {
      const found = personCandidatesFrom(error);
      if (found.length > 0) {
        setCandidates(found);
        return;
      }
      const message = error instanceof Error ? error.message : 'Não foi possível cadastrar o usuário.';
      const code = error instanceof ApiError ? error.payload.code : undefined;
      // Volta ao formulário (caso o erro venha da etapa de confirmação) e liga ao campo.
      setCandidates(null);
      if (code === 'LOGIN_EXISTS' || code === 'ALREADY_REGISTERED' || code === 'CIGAM_USER_NOT_FOUND') setFieldErrors({ login: message });
      else if (code === 'INVALID_PROFILE') setFieldErrors({ profile: message });
      else setFormError(message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const errors: FieldErrors = {
      login: selected ? undefined : 'Escolha o usuário do Cigam na busca.',
      name: validateFullName(name) ?? undefined,
      profile: profile ? undefined : 'Escolha um perfil.',
    };
    setFieldErrors(errors);
    if (errors.login || errors.name || errors.profile) return;
    void submit();
  }

  if (candidates) {
    return (
      <Modal key="confirm" title="É a mesma pessoa?" onClose={onClose} busy={submitting}>
        <div className="space-y-4">
          <p className="break-words text-sm text-ink-muted">
            Já existe cadastro com o nome <strong className="text-ink">{name.trim()}</strong>. Se for a
            mesma pessoa, vincule o login <strong className="text-ink">{selected?.login}</strong>{' '}
            a ela; se for outra pessoa com o mesmo nome, cadastre uma nova.
          </p>
          <div aria-live="polite">{formError && <Alert variant="danger">{formError}</Alert>}</div>
          <ul className="space-y-2">
            {candidates.map((candidate) => {
              const blocked = candidate.loginInProject !== null;
              return (
                <li
                  key={candidate.personId}
                  className="rounded-control border border-line bg-surface-raised p-3"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="min-w-0 break-words text-sm font-semibold">{candidate.name}</p>
                    {!candidate.active && <Badge variant="danger">Inativa</Badge>}
                  </div>
                  {candidate.projects.length > 0 && (
                    <p className="mt-1 break-words text-xs text-ink-muted">
                      Projetos: {candidate.projects.join(', ')}
                    </p>
                  )}
                  {blocked && (
                    <p className="mt-1 break-words text-xs text-warn">
                      Já tem o login {candidate.loginInProject} no SACP.
                    </p>
                  )}
                  <Button
                    variant="secondary"
                    fullWidth
                    className="mt-2"
                    disabled={blocked || submitting}
                    onClick={() => void submit({ personId: candidate.personId })}
                    aria-label={`Sim, é ${candidate.name}`}
                  >
                    Sim, é esta pessoa
                  </Button>
                </li>
              );
            })}
          </ul>
          <div className="space-y-2 border-t border-line pt-4">
            <Button
              fullWidth
              loading={submitting}
              onClick={() => void submit({ createNewPerson: true })}
            >
              É outra pessoa com o mesmo nome
            </Button>
            <Button variant="ghost" fullWidth disabled={submitting} onClick={() => setCandidates(null)}>
              Voltar e corrigir os dados
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal key="form" title="Novo usuário" onClose={onClose} busy={submitting}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div aria-live="polite">{formError && <Alert variant="danger">{formError}</Alert>}</div>
        {selected ? (
          <div>
            <p className="mb-1 text-sm font-medium text-ink">Usuário do Cigam</p>
            <div className="flex items-center gap-2 rounded-control border border-line bg-surface-raised p-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold">{selected.name || selected.login}</p>
                <p className="break-all text-xs text-ink-muted">Login {selected.login}</p>
              </div>
              <Button
                variant="secondary"
                disabled={submitting}
                onClick={() => {
                  setSelected(null);
                  setName('');
                  setFieldErrors({});
                }}
              >
                Trocar
              </Button>
            </div>
            {fieldErrors.login && (
              <p role="alert" className="mt-1 text-xs font-medium text-bad">
                {fieldErrors.login}
              </p>
            )}
          </div>
        ) : (
          <div>
            <CigamUserPicker onSelect={handleSelect} disabled={submitting} />
            {fieldErrors.login && (
              <p role="alert" className="mt-1 text-xs font-medium text-bad">
                {fieldErrors.login}
              </p>
            )}
          </div>
        )}
        <Field
          label="Nome completo"
          inputRef={nameRef}
          hint={
            selected && isNameTruncated(selected.name)
              ? 'O Cigam guarda só 30 caracteres; complete o nome se estiver cortado.'
              : undefined
          }
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={fieldErrors.name}
          disabled={submitting}
          autoComplete="off"
          maxLength={200}
          required
        />
        <ProfileSelect
          profiles={profiles}
          value={profile}
          onChange={setProfile}
          disabled={submitting}
          error={fieldErrors.profile}
        />
        <NoteField value={note} onChange={setNote} disabled={submitting} />
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button type="submit" loading={submitting} disabled={!selected}>
            {!submitting && <UserPlus className="h-4 w-4" aria-hidden />}
            {submitting ? 'Cadastrando…' : 'Cadastrar usuário'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
