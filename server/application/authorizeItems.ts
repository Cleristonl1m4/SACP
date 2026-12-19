import { isExcludedCustomer, isExcludedOrder } from '../domain/eligibility.js';
import { buildReplacementConflict } from '../domain/conflict.js';
import { publicLink } from '../domain/followup.js';
import { isValidPercent } from '../domain/percent.js';
import { canAuthorize } from '../domain/roles.js';
import type { User } from '../domain/types.js';
import { isValidLineSequence, isValidOrderNumber } from '../domain/validation.js';
import { resolveRole } from './access.js';
import { AppError } from './errors.js';
import { hashLinkToken, newLinkToken } from './linkToken.js';
import type { AuthDeps, CigamRepository, ReptecRepository } from './ports.js';

export interface AuthorizeDeps extends AuthDeps {
  cigam: CigamRepository;
  reptec: ReptecRepository;
  /**
   * Acompanhamento no Cigam ligado (ERP_FOLLOWUP_ENABLED): cada item confirmado vai para o
   * histórico com um link público e entra na fila de envio, na mesma transação da autorização.
   */
  followup?: { publicBaseUrl: string };
}

export interface AuthorizeResult {
  orderNumber: string;
  created: number;
  replaced: number;
}

interface ParsedEntries {
  orderNumber: string;
  percentBySequence: Map<string, number>;
}

function parseEntries(entries: unknown): ParsedEntries {
  if (!Array.isArray(entries) || entries.length === 0 || entries.length > 500) {
    throw new AppError('VALIDATION', 'entries deve conter de 1 a 500 itens.');
  }
  const percentBySequence = new Map<string, number>();
  let orderNumber: string | undefined;
  for (const entry of entries as unknown[]) {
    const e = entry as { orderNumber?: unknown; lineSequence?: unknown; percent?: unknown } | null;
    if (!e || typeof e.orderNumber !== 'string' || !e.orderNumber.trim()
      || typeof e.lineSequence !== 'string' || !e.lineSequence.trim()
      || !isValidPercent(e.percent)
      || (orderNumber && orderNumber !== e.orderNumber.trim())) {
      throw new AppError(
        'VALIDATION',
        'Informe itens de um único pedido e percentuais de 0 a 100 com até duas casas decimais.',
      );
    }
    orderNumber = e.orderNumber.trim();
    const sequence = e.lineSequence.trim();
    if (!isValidOrderNumber(orderNumber)) throw new AppError('VALIDATION', 'Número do pedido inválido.');
    if (!isValidLineSequence(sequence)) throw new AppError('VALIDATION', 'Sequência do item inválida.');
    if (percentBySequence.has(sequence)) {
      throw new AppError('VALIDATION', 'O pedido contém sequências duplicadas na solicitação.');
    }
    percentBySequence.set(sequence, e.percent);
  }
  return { orderNumber: orderNumber as string, percentBySequence };
}

export async function authorizeItems(
  deps: AuthorizeDeps,
  input: { user: User; body: unknown },
): Promise<AuthorizeResult> {
  const { user } = input;
  const body = (input.body ?? {}) as Record<string, unknown>;
  const { orderNumber, percentBySequence } = parseEntries(body.entries);
  const confirmationPassword = body.confirmationPassword;
  if (typeof confirmationPassword !== 'string' || !confirmationPassword) {
    throw new AppError('VALIDATION', 'Digite sua senha Cigam para liberar a comissão.');
  }
  const confirmReplacement = body.confirmReplacement === true;
  const sequences = [...percentBySequence.keys()];

  // Reautenticação: mesma identidade e permissão, antes de qualquer gravação.
  const reauthenticated = await deps.cigamAuth.authenticate(user.loginUsuario, confirmationPassword);
  if (!reauthenticated) {
    throw new AppError('UNAUTHENTICATED', 'Senha Cigam inválida. A comissão não foi liberada.', undefined, 'INVALID_CONFIRMATION_PASSWORD');
  }
  if (String(reauthenticated.Codigo ?? '') !== user.id) {
    throw new AppError('UNAUTHENTICATED', 'A autenticação não corresponde ao usuário conectado.', undefined, 'IDENTITY_MISMATCH');
  }
  // Relê o cadastro: acesso revogado ou rebaixado depois do login vale imediatamente.
  if (!canAuthorize(await resolveRole(deps.access, user.loginUsuario))) {
    throw new AppError('FORBIDDEN', 'Este usuário não possui permissão para liberar comissões.');
  }

  // Revalida elegibilidade no CIGAM (somente leitura).
  const eligible = await deps.cigam.findEligibleItems(orderNumber, sequences);
  const notEligible = new AppError(
    'VALIDATION',
    'Um ou mais itens não existem ou não estão elegíveis no CIGAM.',
  );
  if (eligible.length !== sequences.length
    || eligible.some((item) => isExcludedCustomer(item.customer_code) || isExcludedOrder(item.order_number))
    || eligible.some((item) => !percentBySequence.has(item.item_sequence))) {
    throw notEligible;
  }

  return deps.reptec.transaction(async (tx) => {
    const existing = await tx.findExisting(orderNumber, sequences);
    const replacements = eligible.filter((item) => existing.has(item.item_sequence));
    if (replacements.length && !confirmReplacement) {
      throw new AppError(
        'CONFLICT',
        'Este pedido já possui autorização para um ou mais itens.',
        buildReplacementConflict(
          orderNumber,
          replacements.map((item) => item.item_sequence),
          existing,
          percentBySequence,
        ) as unknown as Record<string, unknown>,
      );
    }
    for (const item of eligible) {
      const write = {
        item,
        percent: percentBySequence.get(item.item_sequence) as number,
        userId: user.id,
        userName: user.name,
      };
      await tx.save(write, existing.has(item.item_sequence) ? 'update' : 'insert');
      if (deps.followup) {
        const token = newLinkToken();
        await tx.recordEvent({
          write,
          previousPercent: existing.get(item.item_sequence) ?? null,
          tokenHash: hashLinkToken(token),
          link: publicLink(deps.followup.publicBaseUrl, token),
        });
      }
    }
    return {
      orderNumber,
      created: eligible.length - replacements.length,
      replaced: replacements.length,
    };
  });
}
