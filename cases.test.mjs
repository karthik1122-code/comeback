import test from 'node:test';
import assert from 'node:assert/strict';
import { addSamples, decideCase, listCases } from './cases.mjs';
import { createMemoryStore } from './store.mjs';
import { verifyAuditChain } from './audit.mjs';

const url = process.env.TEST_DATABASE_URL;
const stores = [['memory', async () => createMemoryStore()]];
if (url) stores.push(['postgres', async () => { const { createPostgresStore } = await import('./pg-store.mjs'); const s = await createPostgresStore({ connectionString: url }); await s._pool.query('TRUNCATE webhook_keys, events, audit, decisions'); return s; }]);

for (const [name, open] of stores) test(`${name}: a case is decided once, by name, and the log proves it`, async () => {
  const store = await open();
  try {
    assert.equal(await addSamples(store), 7);
    const all = await listCases(store), waiting = all.filter(c => c.state === 'waiting'), held = all.filter(c => c.state === 'held');
    assert.equal(waiting.length, 4); assert.equal(held.length, 3);
    // twenty people press at the same moment: one wins
    const race = await Promise.all(Array.from({ length: 20 }, (_, i) => decideCase(store, { id: waiting[0].id, decision: i % 2 ? 'approve' : 'refuse', by: `p${i}@example.com` })));
    assert.equal(race.filter(r => r.status === 200).length, 1); assert.equal(race.filter(r => r.body.error === 'already_decided').length, 19);
    assert.equal((await decideCase(store, { id: held[0].id, decision: 'approve', by: 'a@example.com' })).body.error, 'held_by_policy');
    assert.equal((await decideCase(store, { id: held[0].id, decision: 'refuse', by: 'a@example.com', note: 'talked to them' })).status, 200);
    assert.equal((await decideCase(store, { id: 'nope', decision: 'approve', by: 'a@example.com' })).status, 404);
    assert.equal((await decideCase(store, { id: waiting[1].id, decision: 'maybe', by: 'a@example.com' })).status, 400);
    const { audit, anchor } = await store.snapshot();
    assert.equal(audit.length, 9); assert.match(audit[0].title, /Refused by a@example.com/); assert.match(audit[0].detail, /talked to them/); assert.ok(verifyAuditChain(audit, anchor).valid);
    assert.equal(await store.clearSamples(), 7); assert.equal((await listCases(store)).length, 0); assert.equal((await store.snapshot()).audit.length, 9, 'the log keeps what happened');
  } finally { await store.close?.(); }
});
