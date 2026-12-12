import { describe, expect, it } from 'vitest';
import { fakeAccessAdminRepo, fakeAccessRepo, fakeCigamUserDirectory } from '../test/fakes.js';
import { AppError } from './errors.js';
import {
  createAdminUser,
  listAdminProfiles,
  listAdminUsers,
  searchAdminPeople,
  searchCigamUsers,
  updateAdminUser,
} from './adminUsers.js';

function setup() {
  const access = fakeAccessRepo({
    CARLA: { profile: 'Administrador', granted: true },
    ANA: { profile: 'Autorizador', granted: true },
  });
  const accessAdmin = fakeAccessAdminRepo({ access, people: [{ name: 'Maria Souza' }] });
  const cigamUsers = fakeCigamUserDirectory([
    'carla', 'ana', 'joao.silva', 'novo', 'msouza', 'msouza2', 'x1', 'x2', 'x3', 'x4',
    { login: 'maria.s', name: 'Maria Souza' },
    { login: 'ma', name: 'Marcos Abreu' },
    { login: 'bad login', name: 'Login Fora do Padrão' },
  ]);
  return { deps: { access, accessAdmin, cigamUsers }, access, accessAdmin, cigamUsers };
}

describe('adminUsers', () => {
  it('lista usuários marcando isSelf (ordem nome, login)', async () => {
    const { deps } = setup();
    const users = await listAdminUsers(deps, 'carla');
    expect(users.map((u) => [u.login, u.isSelf])).toEqual([['ANA', false], ['CARLA', true]]);
  });

  it('grantable segue o nível do ator lido sem cache', async () => {
    const { deps, access } = setup();
    expect((await listAdminProfiles(deps, 'carla')).map((p) => [p.name, p.grantable]))
      .toEqual([['Consulta', true], ['Autorizador', true], ['Administrador', true]]);
    access.records.CARLA = { profile: 'Autorizador', granted: true };
    expect((await listAdminProfiles(deps, 'carla')).map((p) => p.grantable)).toEqual([true, true, false]);
    access.records.CARLA = { profile: 'Autorizador', granted: false };
    expect((await listAdminProfiles(deps, 'carla')).every((p) => !p.grantable)).toBe(true);
  });

  it('busca de pessoas exige 3 letras', async () => {
    const { deps } = setup();
    await expect(searchAdminPeople(deps, 'carla', 'ma')).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(searchAdminPeople(deps, 'carla', undefined)).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(searchAdminPeople(deps, 'carla', 'x'.repeat(201))).rejects.toMatchObject({ code: 'VALIDATION' });
    const found = await searchAdminPeople(deps, 'carla', ' souza ');
    expect(found).toEqual([{ personId: 3, name: 'Maria Souza', active: true, loginInProject: null, projects: [] }]);
  });

  it('cria usuário normalizando o login e nunca aceitando "granted" do cliente', async () => {
    const { deps, access } = setup();
    const user = await createAdminUser(deps, 'carla', { login: ' joao.silva ', name: ' João Silva ', profile: 'consulta', note: ' obs ' });
    expect(user).toMatchObject({ login: 'JOAO.SILVA', profile: 'Consulta', level: 1, note: 'obs', createdBy: 'CARLA', isSelf: false, granted: true });
    expect(access.records['JOAO.SILVA']).toMatchObject({ profile: 'Consulta', granted: true });
  });

  it.each([
    ['corpo não objeto', 'x'],
    ['login vazio', { login: '', name: 'Fulano Tal', profile: 'Consulta' }],
    ['login inválido', { login: 'a b', name: 'Fulano Tal', profile: 'Consulta' }],
    ['login longo', { login: 'a'.repeat(101), name: 'Fulano Tal', profile: 'Consulta' }],
    ['sem nome nem pessoa', { login: 'novo', profile: 'Consulta' }],
    ['nome curto', { login: 'novo', name: 'ab', profile: 'Consulta' }],
    ['nome longo', { login: 'novo', name: 'a'.repeat(201), profile: 'Consulta' }],
    ['perfil vazio', { login: 'novo', name: 'Fulano Tal', profile: ' ' }],
    ['perfil longo', { login: 'novo', name: 'Fulano Tal', profile: 'p'.repeat(31) }],
    ['personId não inteiro', { login: 'novo', personId: 1.5, profile: 'Consulta' }],
    ['personId negativo', { login: 'novo', personId: -1, profile: 'Consulta' }],
    ['personId string', { login: 'novo', personId: '3', profile: 'Consulta' }],
    ['createNewPerson não booleano', { login: 'novo', name: 'Fulano Tal', createNewPerson: 'sim', profile: 'Consulta' }],
    ['pessoa existente e nova ao mesmo tempo', { login: 'novo', name: 'Fulano Tal', personId: 3, createNewPerson: true, profile: 'Consulta' }],
    ['observação longa', { login: 'novo', name: 'Fulano Tal', profile: 'Consulta', note: 'n'.repeat(501) }],
    ['observação não texto', { login: 'novo', name: 'Fulano Tal', profile: 'Consulta', note: 5 }],
  ])('POST inválido (%s) -> 400 antes do banco', async (_label, body) => {
    const { deps, accessAdmin } = setup();
    const before = accessAdmin.users.size;
    await expect(createAdminUser(deps, 'carla', body)).rejects.toMatchObject({
      code: 'VALIDATION',
      message: 'Dados inválidos. Revise as informações.',
    });
    expect(accessAdmin.users.size).toBe(before);
  });

  it('homônimo: 409 PERSON_CONFIRMATION_REQUIRED com candidatos; reenviar com personId ou createNewPerson', async () => {
    const { deps } = setup();
    const error = await createAdminUser(deps, 'carla', { login: 'msouza', name: 'maria souza', profile: 'Consulta' }).catch((e) => e);
    expect(error).toMatchObject({ code: 'CONFLICT', publicCode: 'PERSON_CONFIRMATION_REQUIRED' });
    expect(error.details.candidates).toEqual([{ personId: 3, name: 'Maria Souza', active: true, loginInProject: null, projects: [] }]);

    const same = await createAdminUser(deps, 'carla', { login: 'msouza', personId: 3, profile: 'Consulta' });
    expect(same).toMatchObject({ login: 'MSOUZA', personId: 3, name: 'Maria Souza' });

    const other = await createAdminUser(deps, 'carla', { login: 'msouza2', name: 'maria souza', createNewPerson: true, profile: 'Consulta' });
    expect(other.personId).not.toBe(3);
  });

  it('regras do banco viram AppError: nível, login duplicado, pessoa já no projeto, perfil e pessoa inválidos', async () => {
    const { deps, access } = setup();
    await expect(createAdminUser(deps, 'ana', { login: 'x1', name: 'Fulano Tal', profile: 'Consulta' }))
      .rejects.toMatchObject({ code: 'FORBIDDEN', message: 'Apenas administradores do SACP podem gerenciar usuários.' });
    await expect(createAdminUser(deps, 'carla', { login: 'ana', name: 'Fulano Tal', profile: 'Consulta' }))
      .rejects.toMatchObject({ publicCode: 'LOGIN_EXISTS' });
    await expect(createAdminUser(deps, 'carla', { login: 'x2', name: 'Fulano Tal', profile: 'Inexistente' }))
      .rejects.toMatchObject({ publicCode: 'INVALID_PROFILE' });
    await expect(createAdminUser(deps, 'carla', { login: 'x3', personId: 999, profile: 'Consulta' }))
      .rejects.toMatchObject({ publicCode: 'INVALID_PERSON' });
    await expect(createAdminUser(deps, 'carla', { login: 'x4', personId: 1, profile: 'Consulta' }))
      .rejects.toMatchObject({ publicCode: 'PERSON_ALREADY_IN_PROJECT' });
    expect(access.records.X4).toBeUndefined();
  });

  it('PATCH: valida corpo e login, altera perfil/situação e reflete no cadastro de acesso', async () => {
    const { deps, access } = setup();
    for (const body of [{}, { note: 'só nota' }, { active: 'sim' }, { profile: '' }, 'x', { profile: 'p'.repeat(31) }]) {
      await expect(updateAdminUser(deps, 'carla', 'ana', body)).rejects.toMatchObject({ code: 'VALIDATION' });
    }
    await expect(updateAdminUser(deps, 'carla', 'a b', { active: false })).rejects.toMatchObject({ code: 'VALIDATION' });

    const changed = await updateAdminUser(deps, 'carla', 'ana', { profile: 'Consulta', note: 'rebaixada' });
    expect(changed).toMatchObject({ profile: 'Consulta', level: 1, note: 'rebaixada', updatedBy: 'CARLA' });
    expect(access.records.ANA).toMatchObject({ profile: 'Consulta', granted: true });

    const off = await updateAdminUser(deps, 'carla', 'ana', { active: false });
    expect(off).toMatchObject({ active: false, granted: false });
    expect(access.records.ANA.granted).toBe(false);
  });

  it('PATCH: não altera a si mesmo, sem mudança, usuário inexistente, ator rebaixado perde o poder', async () => {
    const { deps } = setup();
    await expect(updateAdminUser(deps, 'carla', 'CARLA', { active: false })).rejects.toMatchObject({ publicCode: 'SELF_CHANGE_NOT_ALLOWED' });
    await updateAdminUser(deps, 'carla', 'ana', { profile: 'Administrador' });
    await expect(updateAdminUser(deps, 'ana', 'ana', { active: false })).rejects.toMatchObject({ publicCode: 'SELF_CHANGE_NOT_ALLOWED' });
    await expect(updateAdminUser(deps, 'carla', 'ana', { profile: 'Administrador' })).rejects.toMatchObject({ publicCode: 'NO_CHANGE' });
    await expect(updateAdminUser(deps, 'carla', 'zeca', { active: false })).rejects.toMatchObject({ code: 'NOT_FOUND', publicCode: 'USER_NOT_FOUND' });
    // O ator rebaixado deixa de ser administrador e perde o poder de gerenciar.
    await updateAdminUser(deps, 'carla', 'ana', { profile: 'Consulta' });
    await expect(updateAdminUser(deps, 'ana', 'carla', { active: false })).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'Apenas administradores do SACP podem gerenciar usuários.' });
  });

  it('busca de pessoas ignora inativas e põe o nome exato primeiro', async () => {
    const access = fakeAccessRepo({ CARLA: { profile: 'Administrador', granted: true } });
    const accessAdmin = fakeAccessAdminRepo({
      access,
      people: [{ name: 'Ana Maria Lima' }, { name: 'Ana Maria' }, { name: 'Ana Maria Inativa', active: false }],
    });
    const found = await searchAdminPeople({ access, accessAdmin, cigamUsers: fakeCigamUserDirectory() }, 'carla', 'ana maria');
    expect(found.map((p) => p.name)).toEqual(['Ana Maria', 'Ana Maria Lima']);
  });

  it('o fake atualiza changedAt do cadastro de acesso ao criar e alterar', async () => {
    const { deps, access } = setup();
    expect(access.records.ANA.changedAt ?? null).toBeNull();
    await updateAdminUser(deps, 'carla', 'ana', { active: false });
    expect(access.records.ANA.changedAt).toBeGreaterThan(0);
    await createAdminUser(deps, 'carla', { login: 'novo', name: 'Novo Nome', profile: 'Consulta' });
    expect(access.records.NOVO.changedAt).toBeGreaterThan(0);
  });

  it('cadastro exige login existente no Cigam: 400 CIGAM_USER_NOT_FOUND, 503 se indisponível', async () => {
    const { deps, accessAdmin, cigamUsers } = setup();
    const missing = await createAdminUser(deps, 'carla', { login: 'fantasma', name: 'Fulano Tal', profile: 'Consulta' }).catch((e) => e);
    expect(missing).toMatchObject({ code: 'VALIDATION', publicCode: 'CIGAM_USER_NOT_FOUND', message: 'Login não encontrado no Cigam. Escolha o usuário na busca.' });
    // Vale também com personId.
    await expect(createAdminUser(deps, 'carla', { login: 'fantasma', personId: 1, profile: 'Consulta' })).rejects.toMatchObject({ publicCode: 'CIGAM_USER_NOT_FOUND' });
    expect(accessAdmin.users.has('FANTASMA')).toBe(false);

    cigamUsers.findUserByLogin = async () => { throw new AppError('UNAVAILABLE', 'Cigam indisponível. Tente novamente em instantes.'); };
    await expect(createAdminUser(deps, 'carla', { login: 'novo', name: 'Novo Nome', profile: 'Consulta' })).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    expect(accessAdmin.users.has('NOVO')).toBe(false);
  });

  it('cadastro recusa quando o Cigam devolve outro login equivalente (ex.: com acento)', async () => {
    const { deps, accessAdmin, cigamUsers } = setup();
    cigamUsers.findUserByLogin = async () => ({ code: '099', login: 'JOÃO', name: 'João' });
    await expect(createAdminUser(deps, 'carla', { login: 'joao', name: 'Joao Teste', profile: 'Consulta' }))
      .rejects.toMatchObject({ publicCode: 'CIGAM_USER_NOT_FOUND' });
    expect(accessAdmin.users.has('JOAO')).toBe(false);
  });

  it('busca de usuários do Cigam: valida q, marca registered e validLogin, login exato primeiro', async () => {
    const { deps } = setup();
    for (const q of [undefined, '', ' a ', 'x'.repeat(61)]) {
      await expect(searchCigamUsers(deps, 'carla', q)).rejects.toMatchObject({ code: 'VALIDATION', message: 'Informe ao menos 2 letras do login ou do nome.' });
    }
    const found = await searchCigamUsers(deps, 'carla', ' ma ');
    expect(found[0]).toMatchObject({ login: 'MA', name: 'Marcos Abreu', registered: false, validLogin: true });
    const ana = await searchCigamUsers(deps, 'carla', 'ana');
    expect(ana).toEqual([{ code: '002', login: 'ANA', name: 'ANA', registered: true, validLogin: true }]);
    const bad = await searchCigamUsers(deps, 'carla', 'fora do padrao');
    expect(bad).toMatchObject([{ login: 'BAD LOGIN', validLogin: false, registered: false }]);
  });
});
