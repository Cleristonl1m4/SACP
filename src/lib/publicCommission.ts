/** Linha autorizada exibida pelo link público (POST /api/public/commission-view). */
export interface PublicCommission {
  orderNumber: string;
  itemSequence: string;
  orderDate: string;
  customerCode: string;
  customerName: string;
  representativeCode: string;
  representativeName: string;
  materialCode: string;
  specification: string | null;
  materialDescription: string;
  quantity: number;
  itemTotal: number;
  percent: number;
  previousPercent: number | null;
  responsibleName: string;
  confirmedAt: string;
  /** Quando esta comissão foi substituída por outra confirmação do mesmo item; null se é a vigente. */
  supersededAt: string | null;
}

export type PublicCommissionResult =
  | { status: 'ok'; data: PublicCommission }
  | { status: 'not_found' }
  | { status: 'rate_limited' }
  | { status: 'error' };

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** Token do fragmento (#...) do endereço; null se ausente ou malformado. */
export function tokenFromHash(hash: string): string | null {
  const token = hash.replace(/^#/, '').trim();
  return TOKEN.test(token) ? token : null;
}

export async function fetchPublicCommission(token: string, fetcher: typeof fetch = fetch): Promise<PublicCommissionResult> {
  try {
    const response = await fetcher('/api/public/commission-view', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    if (response.status === 404) return { status: 'not_found' };
    if (response.status === 429) return { status: 'rate_limited' };
    if (!response.ok) return { status: 'error' };
    return { status: 'ok', data: (await response.json()) as PublicCommission };
  } catch {
    return { status: 'error' };
  }
}
