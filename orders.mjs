// In-memory demo: one process; deliberately no persistence.
export function makeOrderStore(capacity = 100) {
  if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError('invalid capacity');
  const keys = new Map();
  let created = 0;
  return (key, payload) => {
    const fail = (status, error) => ({status, body: {error}});
    if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(key))
      return fail(400, 'Valid Idempotency-Key required');
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) ||
      Object.keys(payload).length !== 2 || !Object.hasOwn(payload, 'sku') ||
      !Object.hasOwn(payload, 'quantity') || typeof payload.sku !== 'string' ||
      !/^[A-Z0-9-]{1,24}$/.test(payload.sku) || !Number.isInteger(payload.quantity) ||
      payload.quantity < 1 || payload.quantity > 100)
      return fail(400, 'Expected sku and integer quantity 1-100');
    const canonical = JSON.stringify([payload.sku, payload.quantity]);
    const prev = keys.get(key);
    if (prev) {
      if (prev.canonical !== canonical) return fail(409, 'Key already used for a different order');
      return {status: 201, replayed: true, body: {...prev.body}};
    }
    if (keys.size >= capacity) return fail(503, 'Demo store full; restart the local server');
    const body = {id: ++created, sku: payload.sku, quantity: payload.quantity};
    keys.set(key, {canonical, body});
    return {status: 201, replayed: false, body: {...body}};
  };
}
