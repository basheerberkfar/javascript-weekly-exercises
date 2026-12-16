import type { Product, Result } from './types.js';

export function isProduct(value: unknown): value is Product {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  return (
    'sku' in value && typeof value.sku === 'string' && value.sku.trim() !== '' &&
    'name' in value && typeof value.name === 'string' && value.name.trim() !== '' &&
    'price' in value && typeof value.price === 'number' &&
    Number.isFinite(value.price) && value.price >= 0 &&
    'quantity' in value && typeof value.quantity === 'number' &&
    Number.isInteger(value.quantity) && value.quantity >= 0
  );
}

export function readProduct(input: string): Result<Product> {
  try {
    const raw: unknown = JSON.parse(input);
    if (!isProduct(raw)) return { ok: false, error: 'Invalid product' };
    return { ok: true, data: raw };
  } catch {
    return { ok: false, error: 'Invalid JSON' };
  }
}

export function productLabel(input: string): string {
  const result = readProduct(input);
  if (!result.ok) return result.error;
  return result.data.name + ' (' + result.data.sku + ')';
}
