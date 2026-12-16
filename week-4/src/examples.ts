import type { User, Product } from './types.js';

export function getProperty<T extends object, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

export function publicUser(user: User): Pick<User, 'id' | 'name'> {
  return { id: user.id, name: user.name };
}

type ProductChanges = Partial<Omit<Product, 'sku'>>;

export function updateProduct(product: Product, changes: ProductChanges): Product {
  return { ...product, ...changes, sku: product.sku };
}

export function stockBySku(products: Product[]): Record<string, number> {
  return Object.fromEntries(products.map(product => [product.sku, product.quantity]));
}

export function productPrice(product: Product): number {
  return getProperty(product, 'price');
}
