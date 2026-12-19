import test from 'node:test';
import assert from 'node:assert/strict';
import { draftRecoveryMessage } from './messages.mjs';

test('creates a Hinglish draft for an eligible bank-timeout recovery', () => {
  const result = draftRecoveryMessage({amount:12500,error_description:'issuer timeout',customer_opted_in:true,retry_count:0}, 'hinglish');
  assert.equal(result.allowed, true);
  assert.match(result.message, /secure payment link/);
});
test('never creates a message when customer contact lacks consent', () => {
  const result = draftRecoveryMessage({amount:12500,error_description:'insufficient balance',customer_opted_in:false,retry_count:0}, 'en');
  assert.equal(result.allowed, false);
  assert.equal(result.decision.policy_code, 'NO_CONSENT');
});

test('only literal opt-in allows a contact recommendation or draft', () => {
  for (const customer_opted_in of [false, undefined, null, 'false', 'true', 1, {}]) {
    for (const error_description of ['insufficient balance', 'card expired', 'issuer timeout']) {
      const r = draftRecoveryMessage({error_description, customer_opted_in, amount: 999});
      assert.equal(r.allowed, false);
      assert.equal(r.decision.policy_code, 'NO_CONSENT');
      assert.match(r.diagnosis.recommended_action, /^Hold/);
      assert.ok(r.diagnosis.evidence.includes('no verified customer opt-in'));
      assert.ok(!r.diagnosis.evidence.includes('active customer consent'));
      assert.equal(r.message, undefined);
    }
    assert.equal(draftRecoveryMessage({checkout_open_minutes: 8, customer_opted_in}).allowed, false);
  }
});
