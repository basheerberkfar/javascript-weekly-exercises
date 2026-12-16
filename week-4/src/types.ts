export type User = {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'customer';
};

export type Product = {
  sku: string;
  name: string;
  price: number;
  quantity: number;
};

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'cancelled';

export type Order = {
  id: number;
  userId: User['id'];
  items: Pick<Product, 'sku' | 'quantity'>[];
  status: OrderStatus;
};

export type Success<T> = { ok: true; data: T };
export type Failure = { ok: false; error: string };
export type Result<T> = Success<T> | Failure;
