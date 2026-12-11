# What changed on the recruiter-polish branch

Only the README changed. No code.

1. **A new header without badges or emoji,** and one plain paragraph on what it does.
2. **An "At a glance" section.** Why it's hard (many failure causes, duplicate webhooks, records nobody can quietly edit), then a results table where every row names the command that prints it:
   - hard set: 72.3% on the first run, now 97.9% (46/47)
   - unsafe actions: 2 then 0
   - policy checks: 5/5
   - scenario suite: 21/21
   - 200 and 50 concurrent duplicate deliveries producing one record
   - 50 tests (7 need Postgres)
3. **A note that `npm test` already fails** if hard-set accuracy falls below 95% or an unsafe action appears (`evaluate-hard.test.mjs`).
4. **Honest limits, stated plainly.** Three things to be ready to say:
   - The 97.9% is a regression gate, because the same cases were used to fix the rules.
   - Diagnosis is rule-based, not an LLM.
   - All data is synthetic, in Test Mode.
5. **A Mermaid diagram:** webhook, then HMAC check, idempotency store, diagnosis, policy, human approval, one action. Every step writes to the hash-chained audit log.
6. **Removed the "Buildathon submission checklist" and "Buildathon application" sections.** Their unticked boxes made the project look unfinished, and you didn't enter the buildathon.

CI already runs the tests against a real Postgres service plus the scenario suite, so it was left as it was.

## If an interviewer asks

- **"Are these your numbers?"** Yes. Each one is printed by a command in the table, and you can run it in front of them. Never quote a number you can't reproduce.
- **"Why do you list limits?"** Because a number without its catch is misleading. Saying the limit first shows you understand what the number does and doesn't prove.
- **"What does the diagram show?"** Walk it left to right: where a request enters, what checks it passes, where data is stored.
