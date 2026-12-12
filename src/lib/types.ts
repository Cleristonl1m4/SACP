export interface Order {
  id: string;
  number: string;
  customer_code: string;
  customer: string;
  total: number;
  order_date: string;
  representative_code: string;
  representative_name: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  line_number: string;
  material_code: string;
  description: string;
  specification: string | null;
  quantity: number;
  unit_price: number;
  total: number;
  representative_code: string;
  representative_name: string;
  status: 'ativo';
}

export interface Authorization {
  id: string;
  order_item_id: string;
  authorized_percentage: number;
  responsible_user_id: string;
  responsible_name: string;
  created_at: string;
}

export interface OrderItemWithAuthorizations extends OrderItem {
  authorizations: Authorization[];
}
