/**
 * Valores de FAITEMPE.Controle elegíveis para autorização de comissão.
 * Só aparecem no SACP os pedidos com pelo menos um item nesses controles.
 */
export const ELIGIBLE_CONTROLS: readonly string[] = ['20', '15', '16', '17', '25', '30', '50', '21', '55', '56', '35', '40'];

export function isEligibleControl(control: unknown): boolean {
  return ELIGIBLE_CONTROLS.includes(String(control ?? '').trim());
}

/** Clientes (FAPEDIDO.Cd_cliente) cujos pedidos o SACP não considera: não listam, não contam e não são autorizados. */
export const EXCLUDED_CUSTOMER_CODES: readonly string[] = ['101'];

/** Pedidos cujo número começa com estes prefixos ficam fora do SACP (ex.: CT347441). */
export const EXCLUDED_ORDER_PREFIXES: readonly string[] = ['CT'];

export function isExcludedOrder(orderNumber: unknown): boolean {
  const value = String(orderNumber ?? '').trim().toUpperCase();
  return EXCLUDED_ORDER_PREFIXES.some((prefix) => value.startsWith(prefix));
}

/** Máximo de pedidos devolvidos na busca por número (sem limite de data). */
export const ORDER_SEARCH_LIMIT = 100;

/** Máximo de pedidos devolvidos num período escolhido (até 366 dias); acima disso, só os mais recentes. */
export const ORDER_PERIOD_LIMIT = 1000;

export function isExcludedCustomer(customerCode: unknown): boolean {
  return EXCLUDED_CUSTOMER_CODES.includes(String(customerCode ?? '').trim());
}
