import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRaffle, projectAttempt } from './raffle-monitor.mjs';

const key = 'live-run-42-1';
const live = {runId: '42', attempt: '1', eventName: 'schedule', mode: 'live', conclusion: 'success'};
const sent = key => ({key, status: 'sent'});
const sunday = '2026-12-13T15:30Z';
const weekday = '2026-12-16T03:00Z';
const check = (runs, readConfirmation = sent, time = sunday) =>
  checkRaffle({now: new Date(time), readRuns: () => runs, readConfirmation});
const missing = {key: 'missing-2026-12-13', code: 'runs_missing'};

test('absence from Sunday 12:30 São Paulo only, independent of manual and delayed live', async () => {
  for (const time of ['2026-12-13T15:29:59Z', '2026-12-14T03:00Z', weekday]) {
    assert.deepEqual((await check([], sent, time)).incidents, []);
  }
  for (const runs of [[], [{...live, eventName: 'workflow_dispatch'}], [{...live, expectedSchedule: false}],
    ['watchdog', 'mock', 'recover'].map(mode => ({...live, mode}))]) {
    assert.deepEqual((await check(runs)).incidents, [missing]);
  }
  assert.deepEqual((await check([live])).incidents, []);
});

test('weekday configuration, pre-Node and job failures survive a successful sibling and duplicate rows', async () => {
  for (const conclusion of ['configuration', 'startup_failure', 'cancelled', 'failure', 'timed_out']) {
    const jobs = conclusion === 'failure' ? [{name: 'raffle', conclusion}] : [];
    const failure = {...live, conclusion, jobs};
    const result = await check([failure, failure, {...live, runId: '43'}], sent, weekday);
    assert.deepEqual(result.incidents, [{key, code: 'production_failure', conclusion}]);
    assert.equal(result.attempts.length, 2);
  }
});

test('late run, rerun and manual have independent receipts, pending work gets no premature alert', async () => {
  const runs = [{...live, expectedSchedule: false}, {...live, attempt: '2'},
    {...live, runId: '43', eventName: 'workflow_dispatch'}, {...live, runId: '44', conclusion: null}];
  const result = await check(runs, id => id === key ? sent(key) : null, weekday);
  assert.deepEqual(result.incidents, ['live-run-42-2', 'live-run-43-1'].map(key => ({key, code: 'sent_missing'})));
  assert.deepEqual(result.attempts.map(row => row.confirmed), [true, false, false, false]);
  assert.deepEqual((await check([live], () => ({key, status: 'sending'}))).incidents, [{key, code: 'sent_missing'}]);
});

test('only keepalive failed with confirmation', async () => {
  const jobs = [{name: 'raffle', conclusion: 'success'}, {name: 'schedule-keepalive', conclusion: 'failure'}];
  assert.deepEqual((await check([{...live, conclusion: 'failure', jobs}])).incidents, []);
});

test('malformed sources never imply absence or leak arbitrary text', async () => {
  const fail = () => { throw new Error('private'); };
  for (const invalid of [null, {}, {...live, conclusion: 'private'}, {...live, jobs: 'private'},
    {...live, runId: '01'}, {...live, attempt: '0'}, {...live, runId: 42}, {...live, attempt: '1'.repeat(11)},
    {...live, runId: '9'.repeat(21)}, {...live, jobs: [null]}]) {
    assert.deepEqual((await check([invalid])).incidents, [{key: 'runs', code: 'runs_unavailable'}]);
  }
  assert.deepEqual((await checkRaffle({now: new Date(sunday), readRuns: fail})).incidents,
    [{key: 'runs', code: 'runs_unavailable'}]);
  for (const reader of [fail, () => sent('other'), () => ({key, status: 'private'}), () => []]) {
    assert.deepEqual(await check([live], reader), {
      attempts: [{key, confirmed: null}], incidents: [{key, code: 'confirmation_unavailable'}],
    });
  }
});

test('a malformed sibling job and stalled source cannot suppress a known failure', async () => {
  let signal;
  const result = await checkRaffle({
    now: new Date(weekday), timeoutMs: 10,
    readRuns: () => [{...live, conclusion: 'failure', jobs: [null, {name: 'raffle', conclusion: 'failure'}]}],
    readConfirmation: (_key, abortSignal) => {
      signal = abortSignal;
      return new Promise(() => {});
    },
  });
  assert.equal(signal.aborted, true);
  assert.deepEqual(result.incidents, [
    {key: 'runs', code: 'runs_unavailable'}, {key, code: 'production_failure', conclusion: 'failure'},
    {key, code: 'confirmation_unavailable'},
  ]);
});

test('an active scheduled attempt is due at 12:30 and cannot be covered by a successful manual run', async () => {
  const active = {...live, conclusion: null};
  const dispatch = {...live, runId: '99', eventName: 'workflow_dispatch'};
  const confirm = id => id === key ? null : sent(id);
  const runs = [active, dispatch, {mode: 'preflight'}, {mode: 'replace'}];
  assert.deepEqual((await check(runs, confirm, '2026-12-13T15:29:59Z')).incidents, []);
  assert.deepEqual((await check(runs, confirm)).incidents, [{key, code: 'sent_missing'}]);
});

test('a projected run and its rerun map to the same keys as live without copying API data', async () => {
  const raw = {id: 42, run_attempt: 1, head_branch: 'main', display_title: 'Raffle / live',
    path: '.github/workflows/weekly-raffle.yml', repository: {full_name: 'luchesigui/site-panobianco-satelite'},
    event: 'schedule', conclusion: 'failure', actor: {login: 'synthetic-marker'}};
  const first = projectAttempt(raw, {jobs: [{name: 'raffle', conclusion: 'failure', log: 'synthetic-marker'}]});
  const second = projectAttempt({...raw, run_attempt: 2, conclusion: 'success'});
  const result = await check([first, second], id => id === key ? null : sent(id));
  assert.deepEqual(result.attempts, [{key, confirmed: false}, {key: 'live-run-42-2', confirmed: true}]);
  assert.deepEqual(result.incidents.map(i => i.key), [key, key]);
  assert.doesNotMatch(JSON.stringify([first, second, result]), /synthetic-marker/);
  for (const patch of [{id: Number.MAX_SAFE_INTEGER + 1}, {run_attempt: 0}, {path: 'other'},
    {display_title: 'other'}, {repository: {}}, {head_branch: 'other'}, {event: 'push'}]) {
    assert.throws(() => projectAttempt({...raw, ...patch}));
  }
});
