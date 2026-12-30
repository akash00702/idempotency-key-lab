import {createServer} from 'node:http';
import {makeOrderStore} from './orders.mjs';
const MAX_BYTES = 4096;
export function makeServer(capacity = 100) {
  const create = makeOrderStore(capacity);
  return createServer(async (req, res) => {
    const send = (status, value, headers = {}) => {
      res.writeHead(status, {'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store', ...headers});
      res.end(JSON.stringify(value));
    };
    if (req.url !== '/orders') { req.resume(); return send(404, {error: 'Not found'}); }
    if (req.method !== 'POST') { req.resume(); return send(405, {error: 'Method not allowed'}, {allow: 'POST'}); }
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      req.resume(); return send(415, {error: 'Use application/json'});
    }
    try {
      const chunks = [];
      let count = 0, tooLarge = false;
      for await (const chunk of req) {
        count += chunk.length;
        if (count > MAX_BYTES) tooLarge = true;
        if (!tooLarge) chunks.push(chunk);
      }
      if (tooLarge) return send(413, {error: 'Body exceeds 4096 bytes'});
      let payload;
      try { payload = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks))); }
      catch { return send(400, {error: 'Malformed JSON'}); }
      const result = create(req.headers['idempotency-key'], payload);
      return send(result.status, result.body, result.status === 201 ?
        {'idempotency-replayed': String(result.replayed)} : {});
    } catch {
      if (!res.headersSent && !res.destroyed) send(400, {error: 'Incomplete request'});
    }
  });
}
