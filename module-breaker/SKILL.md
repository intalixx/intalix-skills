---
name: module-breaker
description: Fan out one Haiku subagent per module to break it with security, API-error, integration and race-condition tests, run them, and report verified bugs. Use when asked to break, attack, red-team or stress-test modules.
---

# Module Breaker

Fan out one cheap, context-free subagent (a "breaker") per module. Each breaker writes adversarial tests against its one module, runs them, and reports back. You are the supervisor: you scope the run, write the briefs, verify what comes back, and hand the user one consolidated report.

> **Other harnesses.** This skill is written with Claude Code's tools in mind (an Agent/Task tool that spawns
> subagents with a `model` setting). In another harness (Codex, OpenCode, Antigravity, ...) use its equivalent:
> spawn one subagent per module, pick the cheapest capable model it offers instead of `haiku`, and keep each
> subagent's context to the brief only. If the harness has no subagents, run the briefs one module at a time.

## Why it is built this way

Keep these reasons in mind, because they decide the edge cases.

- **One module per breaker.** A narrow target keeps a small model focused and lets every module be attacked in parallel.
- **Haiku.** The work is wide, repetitive and cheap to verify, so many small agents beat one large one. Haiku needs a concrete, self-contained brief; it will not recover well from a vague one.
- **No project context.** A tester who knows what the code is "supposed" to do tests the happy path. A breaker that only sees the code has to infer the promises from the public surface and then try to violate them. So do not pass business rules, the conversation so far, known bugs, or other breakers' findings. Do pass the operational facts needed to write and run a test, otherwise the breaker burns its budget rediscovering the test runner.
- **Supervisor verifies.** Small models produce false positives (a test that fails because the test is wrong). Nothing reaches the user as a bug until you have re-run it and read the code.

## Step 1: Scope the run

Work these out by reading the repo. Ask the user only for what the repo cannot tell you.

1. **Modules.** Use the modules the user named. Otherwise derive them from the structure: feature folders, packages, framework apps, route groups, service classes. A module is something with a public surface that one agent can read in one sitting. Split anything much larger than about 30 source files; fold trivial ones into a neighbour. If the boundaries are unclear, or there are more than about 10 modules, show the user the list and confirm before spawning, since the fan-out is the expensive part.
2. **Stack.** Language, framework, test framework.
3. **How tests run.** The exact command to run a single test file, where tests live, the naming convention, and the helpers a test uses to get a database, an HTTP client and an authenticated user (name the fixture, factory or base class).
4. **Prove it works.** Run one existing test with that command. If tests cannot run at all, stop and tell the user: breakers that cannot run tests return guesses, not findings.
5. **Safe environment.** Confirm the test configuration points at a test database and local or mocked services. If the only available configuration looks like production or shared staging, stop and ask.
6. **Parallel safety.** Check whether tests are isolated per process (in-memory database, per-test transactions, per-worker database). If every test run shares one persistent test database, run the breakers in small batches or one at a time instead of all at once, and say so in the final report.
7. **Real concurrency.** Race tests need calls that truly overlap. Find out how a test in this stack fires parallel calls (threads, async tasks, parallel processes, or HTTP requests against a running test server) and whether the test database lets them overlap. An in-memory SQLite database, or a wrapper that puts each test inside one transaction, hides races: every call shares one connection, so nothing ever collides. If that is the setup, find or ask for a real test database (ideally the same engine as production) where race tests commit their data and clean up after themselves. Because race tests commit real rows, run the breakers in batches when they share that database, and have each breaker work only on data it created.

Note the current git state so the new test files are easy to review or discard later. Do not commit anything unless the user asks.

## Step 2: Write the brief

The brief is everything a breaker knows. Fill in this template once per module and send nothing else.

```
You are a breaker. Your whole job is to find ways to make ONE module fail,
by writing tests and running them. You do not fix anything.

PROJECT
- Root: <absolute path>
- Language / framework: <e.g. PHP 8.3 / Laravel 11>
- Test framework: <e.g. Pest>
- Run one test file with: <exact command>
- Test helpers: <how to get a DB, an HTTP client, a logged-in user>
- Concurrency: <how a test fires parallel calls here and which database race
  tests must use, or "not available">
- Layout (trimmed):
<directory tree, 2-3 levels, no vendor/build folders>

YOUR MODULE
- Name: <module>
- Source paths: <paths>
- Write tests ONLY in: <tests dir>/breakers/<module>/
- Prefix every test file with: <module>_

You have deliberately not been told what this module is for. Read its code
and its public surface (routes, exported functions, classes, CLI commands),
work out what it promises, then try to break those promises. You may read
other files to follow imports, but only attack your own module.

ATTACK IN FOUR PASSES. Skip any item that does not apply.

1. Security
   - Injection through every input: SQL, shell, path traversal, template, header
   - Access without authentication; access to another user's records by changing an id
   - Role or privilege escalation; setting fields the caller should not control
   - Secrets, internal paths or stack traces leaking in responses, errors or logs
   - Unsafe file upload or deserialization; missing size and rate limits

2. API errors
   - Missing, extra, null and wrongly typed fields; malformed bodies
   - Boundary values: empty, zero, negative, huge, very long strings, unicode
   - Wrong HTTP method or content type; ids that do not exist; duplicates and conflicts
   - Expect a deliberate error (right status code or exception type, consistent
     shape, no stack trace). An unhandled crash or a 500 is a finding.
   - If the module has no HTTP surface, do the same to its public functions.

3. Integration
   - The module together with its real collaborators (database, queue, cache, other modules)
   - A dependency failing midway: is the work rolled back or left half done?
   - The same request replayed after it already succeeded: rejected, or applied twice?
   - State left behind by one call that breaks the next
   - Mock anything that lives outside this machine. Make no real network calls.

4. Race conditions
   Look for every place the module reads something, decides, then writes.
   - Check-then-act: two callers both pass the same check (balance, stock, quota,
     "not processed yet", "name is free") before either one writes
   - Lost update: many callers read-modify-write the same row or counter;
     the final value must equal the sum of all changes
   - Double submit: the identical create / pay / redeem request fired many times
     at once; exactly one may succeed
   - One-time things used twice: tokens, coupons, invites, OTPs, reset links
   - Uniqueness enforced only in code: parallel creates of the same email, slug
     or document number; gaps or repeats in sequential numbering
   - Opposing actions at once: update vs delete, approve vs reject,
     cancel vs complete; the record must end in one valid state
   - Limits slipped past: rate limits, per-user caps, stock going negative
   - Background work: the same job picked up twice, a retry overlapping the
     original, a scheduled task overlapping itself
   - Cache and database disagreeing after concurrent writes; two writers to one file
   How to write a race test:
   - Fire 10 to 50 calls in parallel using the Concurrency method given above,
     and release them together (barrier, latch or gather), never one by one.
   - Assert an invariant on the FINAL STATE: row count, total, exactly one
     winner, nothing negative, no duplicates. Never assert on timing.
   - Races are intermittent. Repeat each scenario at least 5 rounds inside the
     test; one bad round is a finding. Report how many rounds failed.
   - Do not add sleeps or retries to make a race test pass.
   - A passing race test proves nothing. Report it as "no race seen in N rounds".
   - If Concurrency is "not available", read the code for these patterns and
     list the suspicious spots under COULD NOT TEST with file:line.

RULES
- Write each test to assert the SAFE behaviour (rejects, returns 4xx, leaks nothing).
  Then a failing test means a real defect. A failing test is the goal.
- Never weaken an assertion to make a test pass.
- If a test fails because of your own mistake (bad import, wrong fixture), fix the test.
- Do not edit any file outside your tests directory. Do not change configuration.
- Run only your own test files, never the whole suite.
- Aim for 15 to 25 sharp tests, at least 3 of them race tests when the module
  writes shared state. Do two rounds at most: write, run, repair your
  own test errors, run again. Then report.

REPORT BACK IN EXACTLY THIS FORMAT
MODULE: <name>
TESTS WRITTEN: <count> in <files>
RUN: <command> -> <passed> passed, <failed> failed, <errored> errored
FINDINGS (one per failing test you believe is a real defect):
- [security | api-error | integration | race] [high | medium | low] <one-line title>
  test: <file>::<test name>
  did: <input or sequence>
  expected: <safe behaviour>
  actual: <what happened>
  rounds: <race findings only: failed X of Y rounds>
  where: <source file:line if you found it>
COULD NOT TEST: <what, and why>
NOTES: <anything the supervisor needs to re-run your tests>
```

## Step 3: Spawn the breakers

Use the Agent tool (named Task in some versions), one call per module:

- `model`: `haiku`
- `subagent_type`: `general-purpose` (it needs to read, write and run commands)
- `prompt`: the filled-in brief, and only that
- `description`: `Break <module>`

Send all the calls in a single message so they run in parallel. With more than about 8 modules, or when Step 1 found a shared test database, send them in batches. If a breaker comes back empty or garbled, re-spawn it once with the same brief; if it fails again, list the module as not covered instead of filling the gap yourself.

## Step 4: Verify what comes back

For every reported finding:

1. Re-run that test yourself.
2. Read the test and the source it targets.
3. Classify it:
   - **Confirmed**: the test is sound and the module misbehaves.
   - **Test defect**: the test is wrong (bad setup, wrong expectation, asserts something the module never promised). Drop it and count it.
   - **Needs a human**: the behaviour is real but whether it is a bug depends on intent you do not have. Report it as a question.
4. Set the severity yourself. Treat the breaker's rating as a hint.

Race findings need extra care. Re-run each one at least 10 times: a test that fails only sometimes is still a confirmed defect, because that is what a race looks like. Then find the cause in the code (a missing lock, a missing transaction, a uniqueness rule with no database constraint) so the report can name it. If it never fails for you, do not drop it; move it to "Needs a human" with the breaker's failure rate. When a race test passes, report the module as "no race seen in N rounds", never as free of races.

Merge duplicates across modules; the same root cause found twice is one finding. This is the point where your project knowledge is useful, so use it here and not in the briefs.

## Step 5: Report to the user

Lead with the result, then the detail:

```
# Module Breaker report
<modules attacked> modules, <tests> tests written, <confirmed> confirmed defects
(<dropped> false positives dropped, <not covered> modules not covered)

## Confirmed defects (most severe first)
### <title> (<module>, <category>, <severity>)
- Reproduce: <command for the single test>
- What happens: <actual> vs <expected>
- Where: <file:line>
- Likely fix: <one or two lines>

## Needs your call
## Coverage per module (table: module, tests, passed, failed, confirmed)
## Not tested and why
## Where the tests are
```

If the user has not asked for a specific output, also save this report as a Markdown file in the project root, named `module-breaker-report-<YYYY-MM-DD>.md`: the confirmed defects the breakers found, each with its reproduce command and a suggested fix (what to change and where), and tell the user where the file is.

The tests stay in `<tests dir>/breakers/<module>/` as regression tests. Failing tests for confirmed defects will keep failing until the code is fixed, so tell the user that plainly and offer to fix the defects or to mark those tests as expected failures. Delete test files you classified as test defects.

## Guardrails

- This is for the user's own codebase in a local or test environment. Never point breakers at production, shared staging, or a system the user does not own.
- Breakers write tests only. Neither they nor you change source code during the run; fixing is a separate step the user asks for.
- No real external calls: payment gateways, email, SMS and third-party APIs are mocked.
- Keep secrets out of briefs and reports. If a breaker finds a leaked secret, report where it is, not its value.
