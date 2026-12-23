// A case is one failed payment: what happened, what the policy allows, and the single decision a person made about it.
import { randomBytes } from 'node:crypto';
import { diagnose, policyDecision } from './core.mjs';

/** Invented customers for trying the queue. They go through the same diagnosis and policy as a real webhook. */
const SAMPLES = [
  { customer: 'Mira Patel', amount: 1249900, error_description: 'issuer network timeout after OTP', customer_opted_in: true, retry_count: 0 },
  { customer: 'Aarav Mehta', amount: 899900, error_description: 'insufficient balance', customer_opted_in: true, retry_count: 0 },
  { customer: 'Studio Nila', amount: 4500000, error_description: 'mandate expired', customer_opted_in: true, retry_count: 0 },
  { customer: 'Kabir Shah', amount: 249900, checkout_open_minutes: 8, customer_opted_in: true, retry_count: 0 },
  { customer: 'Kavya Iyer', amount: 1199900, error_description: 'issuer timeout', customer_opted_in: true, retry_count: 1 },
  { customer: 'Nora Collective', amount: 780000, duplicate_suspected: true, customer_opted_in: true, retry_count: 0 },
  { customer: 'Dev Anand', amount: 650000, error_description: 'insufficient balance', customer_opted_in: false, retry_count: 0 },
];

export async function addSamples(store) {
  const batch = randomBytes(3).toString('hex'); let added = 0;
  for (const [i, sample] of SAMPLES.entries()) {
    const event = { id: `sample_${batch}${i}`, ...sample }, diagnosis = diagnose(event), decision = policyDecision(event, diagnosis);
    await store.commitWebhook(event.id, () => ({
      event: { ...event, sample: true, diagnosis, decision, received_at: new Date().toISOString() },
      audit: { title: 'Sample payment added', detail: `${diagnosis.label} (${Math.round(diagnosis.confidence * 100)}% confidence); ${decision.status}.`, payment_id: event.id },
    }));
    added += 1;
  }
  return added;
}

export async function listCases(store) {
  const { events, decisions } = await store.snapshot();
  return events.map(e => ({ ...e, outcome: decisions[e.id] ?? null, state: decisions[e.id] ? decisions[e.id].decision : e.decision?.status === 'approval_required' ? 'waiting' : 'held' }));
}

/** Policy is judged again at this moment, a case that must be held can only be closed, and nobody can decide twice. */
export async function decideCase(store, { id, decision, note, by }) {
  if (!['approve', 'refuse'].includes(decision)) return { status: 400, body: { error: 'invalid_decision', message: 'Choose approve or refuse.' } };
  const found = (await listCases(store)).find(c => c.id === id);
  if (!found) return { status: 404, body: { error: 'not_found', message: 'That payment is not in the queue any more.' } };
  const now = policyDecision(found, diagnose(found));
  if (decision === 'approve' && now.status !== 'approval_required') return { status: 409, body: { error: 'held_by_policy', message: now.reason } };
  const said = String(note ?? '').trim().slice(0, 200), record = { decision: decision === 'approve' ? 'approved' : 'refused', by, at: new Date().toISOString(), action: found.diagnosis.recommended_action, ...(said && { note: said }) };
  const saved = await store.decide(id, record, { title: decision === 'approve' ? `Approved by ${by}` : `Refused by ${by}`, detail: `${decision === 'approve' ? found.diagnosis.recommended_action : 'No action will be taken'}.${said ? ` Note: ${said}` : ''}` });
  return saved ? { status: 200, body: { outcome: saved } } : { status: 409, body: { error: 'already_decided', message: 'Someone already decided this one.' } };
}
