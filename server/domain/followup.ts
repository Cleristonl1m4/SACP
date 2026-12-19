/**
 * Acompanhamento do item no Cigam (dbo.GEACOMP) e link público da linha autorizada.
 * Regras puras: textos, data/hora de Brasília, validação dos campos de tamanho fixo do Cigam.
 */

/** Fuso usado no texto e em Data/Hora do acompanhamento (o mesmo do relatório). */
export const FOLLOWUP_TIME_ZONE = 'America/Sao_Paulo';

/** Token do link: 32 bytes aleatórios em base64url (43 caracteres, sem preenchimento). */
export const LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Limites das colunas de GEACOMP usadas pelo SACP. */
export const GEACOMP_LIMITS = {
  customerCode: 6, // Cd_empresa char(6) = código do cliente do pedido
  orderNumber: 12, // Embarque_pedido char(12)
  userCode: 3, // Usuario / Usu_criacao char(3)
  subject: 256, // Assunto varchar(256)
  history: 2001, // Historico varchar(2001)
} as const;

/** Linha autorizada como foi confirmada (cópia imutável em sacp.authorization_events). */
export interface AuthorizationSnapshot {
  orderNumber: string;
  itemSequence: string;
  orderDate: Date | string;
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
  /** Percentual vigente antes desta confirmação (substituição); null na primeira autorização. */
  previousPercent: number | null;
  responsibleUserId: string;
  responsibleName: string;
  confirmedAt: Date;
}

const PERCENT = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MONEY = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: FOLLOWUP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function formatPercent(value: number): string {
  return `${PERCENT.format(Number(value))}%`;
}

/** Espaço fixo (U+00A0) do Intl trocado por espaço comum: o Cigam grava varchar. */
export function formatMoney(value: number): string {
  return MONEY.format(Number(value)).replace(/\u00a0|\u202f/g, ' ');
}

/** Data e hora de Brasília: `date` AAAA-MM-DD, `time` HHMMSS (coluna Hora), `display` dd/MM/aaaa às HH:mm. */
export function brasiliaParts(instant: Date): { date: string; time: string; display: string } {
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    PARTS.formatToParts(instant).find((part) => part.type === type)?.value ?? '00';
  const [year, month, day, hour, minute, second] = ['year', 'month', 'day', 'hour', 'minute', 'second']
    .map((type) => get(type as Intl.DateTimeFormatPartTypes));
  return {
    date: `${year}-${month}-${day}`,
    time: `${hour}${minute}${second}`,
    display: `${day}/${month}/${year} às ${hour}:${minute}`,
  };
}

/** Assunto do acompanhamento (texto aprovado). */
export function followupSubject(snapshot: Pick<AuthorizationSnapshot, 'percent' | 'previousPercent'>): string {
  return snapshot.previousPercent === null
    ? `SACP - Comissão ${formatPercent(snapshot.percent)} autorizada`
    : `SACP - Comissão alterada de ${formatPercent(snapshot.previousPercent)} para ${formatPercent(snapshot.percent)}`;
}

/** Remove quebras de linha e espaços repetidos de textos vindos do ERP (uma informação por linha). */
function oneLine(value: string | null | undefined): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

/** Histórico do acompanhamento (texto aprovado), com o link ao final. Cabe em varchar(2001). */
export function followupHistory(snapshot: AuthorizationSnapshot, link: string): string {
  const percent = snapshot.previousPercent === null
    ? formatPercent(snapshot.percent)
    : `${formatPercent(snapshot.percent)} (anterior: ${formatPercent(snapshot.previousPercent)})`;
  const lines = [
    'Comissão autorizada pelo SACP',
    `Pedido: ${oneLine(snapshot.orderNumber)} - Item: ${oneLine(snapshot.itemSequence)}`,
    `Material: ${oneLine(snapshot.materialCode)} - ${oneLine(snapshot.materialDescription)}`.slice(0, 600),
    `Valor do item: ${formatMoney(snapshot.itemTotal)}`,
    `Comissão: ${percent}`,
    `Autorizado por: ${oneLine(snapshot.responsibleName)} em ${brasiliaParts(snapshot.confirmedAt).display}`.slice(0, 400),
    `Detalhes: ${link}`,
  ];
  return lines.join('\r\n');
}

/** Endereço público da linha: o token vai no fragmento (#), que o navegador não envia ao servidor nem em Referer. */
export function publicLink(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/comissao/#${token}`;
}

/** Sequência do item como inteiro (Sequencia_item int); null se não for inteiro positivo. */
export function parseItemSequence(value: string): number | null {
  const text = value.trim();
  if (!/^\d{1,9}$/.test(text)) return null;
  const number = Number(text);
  return number > 0 ? number : null;
}

/** Valor cabe na coluna char(n) do Cigam (sem truncar códigos). */
export function fitsChar(value: string, size: number): boolean {
  const text = value.trim();
  return text.length > 0 && text.length <= size;
}
