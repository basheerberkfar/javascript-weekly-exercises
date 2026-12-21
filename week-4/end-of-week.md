# End-of-week note

The main change in the inventory was handling a missing SKU. Even with a Map<string, Product>, get() can return undefined. In addItem, the product is already available after validation, so returning a copy of it avoids a second lookup.

I also separated two errors when reading a product. A broken JSON string fails during parsing, but a valid JSON value like null still has to pass the product check. The ok field tells TypeScript when it is safe to read data and when to read error instead.

One thing to try next is validating a whole order and reporting which item has an invalid quantity.
