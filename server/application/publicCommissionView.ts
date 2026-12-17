import { AppError } from './errors.js';
import { hashLinkToken, isLinkToken } from './linkToken.js';
import type { PublicCommissionView, PublicLinkRecord, ReptecRepository } from './ports.js';

/** Resposta única para token malformado, inexistente ou revogado: não revela qual foi o caso. */
export const PUBLIC_LINK_NOT_FOUND_MESSAGE = 'Link inválido ou indisponível.';

function isoDate(value: Date | string): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

export function toPublicView({ snapshot, supersededAt }: PublicLinkRecord): PublicCommissionView {
  return {
    orderNumber: snapshot.orderNumber,
    itemSequence: snapshot.itemSequence,
    orderDate: isoDate(snapshot.orderDate),
    customerCode: snapshot.customerCode,
    customerName: snapshot.customerName,
    representativeCode: snapshot.representativeCode,
    representativeName: snapshot.representativeName,
    materialCode: snapshot.materialCode,
    specification: snapshot.specification,
    materialDescription: snapshot.materialDescription,
    quantity: Number(snapshot.quantity),
    itemTotal: Number(snapshot.itemTotal),
    percent: Number(snapshot.percent),
    previousPercent: snapshot.previousPercent === null ? null : Number(snapshot.previousPercent),
    responsibleName: snapshot.responsibleName,
    confirmedAt: snapshot.confirmedAt.toISOString(),
    supersededAt: supersededAt ? supersededAt.toISOString() : null,
  };
}

/** Linha autorizada do link público (sem login): só a linha do token, como foi confirmada. */
export async function getPublicCommissionView(
  deps: { reptec: ReptecRepository },
  body: unknown,
): Promise<PublicCommissionView> {
  const token = (body as { token?: unknown } | null | undefined)?.token;
  const notFound = new AppError('NOT_FOUND', PUBLIC_LINK_NOT_FOUND_MESSAGE);
  if (!isLinkToken(token)) throw notFound;
  const record = await deps.reptec.findPublicView(hashLinkToken(token));
  if (!record) throw notFound;
  return toPublicView(record);
}
