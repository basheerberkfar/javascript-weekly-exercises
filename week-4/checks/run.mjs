import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventory } from '../dist/inventory.js';
import { readProduct, productLabel, isProduct } from '../dist/parse.js';
import { getProperty, updateProduct, publicUser, stockBySku } from '../dist/examples.js';

test('4. inventory supports add, remove, update, lookup, low stock, and valuation', () => {
  const inventory = createInventory([
    { sku: 'A1', name: 'Keyboard', quantity: 4, price: 20 },
    { sku: 'B2', name: 'Mouse', quantity: 1, price: 10 }
  ]);
  assert.deepEqual(inventory.findBySku('A1'), { sku: 'A1', name: 'Keyboard', quantity: 4, price: 20 });
  assert.deepEqual(inventory.lowStock(1).map((item) => item.sku), ['B2']);
  assert.equal(inventory.inventoryValue(), 90);
  inventory.updateQuantity('A1', 2);
  assert.equal(inventory.inventoryValue(), 50);
  assert.equal(inventory.addItem({ sku: 'C3', name: 'Cable', quantity: 3, price: 5 }).sku, 'C3');
  assert.equal(inventory.removeItem('B2').name, 'Mouse');
  assert.equal(inventory.findBySku('B2'), undefined);
  assert.throws(() => inventory.addItem({ sku: 'A1', name: 'Duplicate', quantity: 1, price: 1 }), /already exists/);
  assert.throws(() => inventory.updateQuantity('A1', -1), /non-negative integer/);
});


const mouse = { sku: 'M1', name: 'Mouse', quantity: 2, price: 10 };

test('inventory keeps its own copy', () => {
  const inventory = createInventory([mouse]);
  inventory.findBySku('M1').quantity = 100;
  assert.equal(inventory.inventoryValue(), 20);
  assert.equal(inventory.removeItem('missing'), undefined);
});

test('rejects duplicate SKUs and invalid prices', () => {
  assert.throws(() => createInventory([mouse, mouse]), /Duplicate/);
  assert.throws(() => createInventory([{ ...mouse, price: -1 }]), TypeError);
});

test('valid JSON returns the product', () => {
  assert.deepEqual(readProduct(JSON.stringify(mouse)), { ok: true, data: mouse });
});

test('invalid JSON and invalid products give different errors', () => {
  assert.deepEqual(readProduct('{'), { ok: false, error: 'Invalid JSON' });
  assert.deepEqual(readProduct('null'), { ok: false, error: 'Invalid product' });
  for (const value of [[], {}, null, { ...mouse, quantity: 1.5 },
    { ...mouse, price: '10' }, { ...mouse, sku: '  ' }]) {
    assert.equal(isProduct(value), false);
  }
});

test('read properties and show only public user fields', () => {
  assert.equal(getProperty(mouse, 'price'), 10);
  const user = { id: 1, name: 'Ali', email: 'ali@example.com', role: 'customer' };
  assert.deepEqual(publicUser(user), { id: 1, name: 'Ali' });
});

test('update one field and index stock by SKU', () => {
  const updated = updateProduct(mouse, { quantity: 3 });
  assert.deepEqual(stockBySku([updated]), { M1: 3 });
  assert.equal(mouse.quantity, 2);
  assert.equal(updated.price, mouse.price);
});

test('product label handles both result variants', () => {
  assert.equal(productLabel(JSON.stringify(mouse)), 'Mouse (M1)');
  assert.equal(productLabel('{}'), 'Invalid product');
});
