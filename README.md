# Idempotency Key Lab

A dependency-free Node.js 20+ loopback HTTP server demonstrating idempotent creation of fictional orders. Retrying the same valid JSON order with the same key returns the original ID and `Idempotency-Replayed: true`; changing its contents under the same key returns 409. A separate key creates a separate order.

```sh
node --test
node start.mjs
# Second terminal, run twice:
curl -i -X POST http://127.0.0.1:3000/orders -H 'Content-Type: application/json' -H 'Idempotency-Key: demo-1' -d '{"sku":"PEN-1","quantity":2}'
```

Exact route POST /orders. Keys: 1–64 ASCII letters/digits/underscore/hyphen; SKU: 1–24 uppercase letters/digits/hyphen; quantity 1–100 integer. Only those two JSON fields accepted. Invalid requests 400, unsupported media 415, bodies over 4096 bytes 413, new keys after 100 stored orders 503. Key order in the JSON object does not affect replay. The demo stores results in a single process until restart; no network service, real orders, payments, authentication, persistence, cross-process locking, expiry, or production-level rate limits. Use synthetic data only.

Built with AI assistance.
