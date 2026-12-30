import test from 'node:test';
import assert from 'node:assert/strict';
import {makeOrderStore} from './orders.mjs';
import {makeServer} from './server.mjs';
const order = {sku:'PEN-1', quantity:2};
test('same key and same validated order replay original ID', () => {
  const run=makeOrderStore();
  const a=run('key1',order), b=run('key1',{quantity:2,sku:'PEN-1'});
  assert.equal(a.status,201); assert.equal(a.replayed,false);
  assert.equal(b.replayed,true); assert.deepEqual(b.body,a.body);
  assert.equal(run('key2',order).body.id,2);
});
test('same key with different order conflicts', () => {
  const run=makeOrderStore();
  run('key1',order);
  assert.equal(run('key1',{...order,quantity:3}).status,409);
  assert.equal(run('key1',order).body.id,1);
});
test('bad key or payload never reserves a key', () => {
  const run=makeOrderStore();
  for(const v of [null,[],{}, {sku:{toString:null},quantity:1},{sku:'PEN-1',quantity:0},{sku:'PEN-1',quantity:1,extra:true}])
    assert.equal(run('valid',v).status,400);
  assert.equal(run('bad key',order).status,400);
  assert.equal(run('valid',order).body.id,1);
});
test('capacity stops new keys without losing replay', () => {
  const run=makeOrderStore(1);
  run('one',order); assert.equal(run('two',order).status,503);
  assert.equal(run('one',order).status,201);
});
test('returned body cannot mutate cached order', () => {
  const run=makeOrderStore();
  run('one',order).body.quantity=99;
  assert.equal(run('one',order).body.quantity,2);
});
test('real HTTP requests: replay, conflict, malformed, wrong media, oversized and route', async () => {
  const s=makeServer();
  try {
    await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve)});
    const root='http://127.0.0.1:'+s.address().port;
    const post=(body,key='test-1',type='application/json')=>fetch(root+'/orders',{method:'POST',
      headers:{'content-type':type,'idempotency-key':key},body});
    const a=await post(JSON.stringify(order)); assert.equal(a.status,201);
    assert.equal(a.headers.get('idempotency-replayed'),'false'); const original=await a.json();
    const b=await post(JSON.stringify(order)); assert.equal(b.headers.get('idempotency-replayed'),'true');
    assert.deepEqual(await b.json(),original);
    assert.equal((await post(JSON.stringify({...order,quantity:3}))).status,409);
    assert.equal((await post('{')).status,400);
    assert.equal((await post('hello','x','text/plain')).status,415);
    assert.equal((await post(' '.repeat(4097))).status,413);
    assert.equal((await fetch(root+'/orders')).status,405);
    assert.equal((await fetch(root+'/missing')).status,404);
  } finally {
    if(s.listening) {s.closeAllConnections?.();await new Promise(resolve=>s.close(resolve))}
  }
});
