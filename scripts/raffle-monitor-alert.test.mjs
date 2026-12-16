import test from 'node:test';
import assert from 'node:assert/strict';
import { monitorAndAlert } from './raffle-monitor-alert.mjs';

function simulatedStore(rows = new Map()) {
  return {
    pendingKeys() {
      return [...rows.keys()].filter(key => rows.get(key).status !== 'delivered');
    },
    transact(key, update) {
      // Synchronous read-modify-write, with no yield inside the transaction.
      const {record, result} = update(structuredClone(rows.get(key)));
      if (record) rows.set(key, structuredClone(record));
      return result;
    },
  };
}

const failure = {mode: 'live', eventName: 'schedule', runId: '32', attempt: '1', conclusion: 'configuration'};
const readers = {
  now: new Date('2026-12-16T15:30Z'),
  readRuns: () => [failure],
  readConfirmation: () => null,
};
const healthy = {...readers, readRuns: () => [{...failure, conclusion: 'success'}],
  readConfirmation: key => ({key, status: 'sent'})};
const receipt = ({key}) => ({key, delivered: true});
const key = 'raffle-alert:live-run-32-1';
const observe = async (output, input = readers, id = key) =>
  (await monitorAndAlert(input, output)).alerts.find(alert => alert.key === id).status;

test('concurrent polling, repeat, rerun and manual live deduplicate by attempt across restarts', async () => {
  const rows = new Map();
  const calls = [];
  const output = {incidents: simulatedStore(rows), deliver(request) { calls.push(request.key); return receipt(request); }};
  assert.equal(await observe(output, healthy), 'clear');
  assert.deepEqual(await Promise.all([observe(output), observe(output)]), ['delivered', 'pending']);
  await observe({...output, incidents: simulatedStore(rows)}, {...readers, readRuns: () => [
    failure, {...failure, attempt: '2'}, {...failure, runId: '33', eventName: 'workflow_dispatch'},
  ]});
  assert.equal(await observe(output, healthy), 'delivered');
  assert.deepEqual(calls, [key, 'raffle-alert:live-run-32-2', 'raffle-alert:live-run-33-1']);
});

test('lost reply, changed diagnosis and recovery reuse the original request', async () => {
  const calls = [];
  const output = {incidents: simulatedStore(), deliver(request) {
    calls.push(request);
    if (calls.length === 1) return {accepted: true};
    if (calls.length === 2) return {delivered: true, key: 'private'};
    return receipt(request);
  }};
  assert.equal(await observe(output), 'unconfirmed');
  assert.equal(await observe(output, {...healthy, readConfirmation: () => null}), 'unconfirmed');
  assert.equal(await observe(output, healthy), 'delivered');
  assert.deepEqual(calls, Array(3).fill(calls[0]));
});

test('transport and storage errors are bounded and private', async () => {
  const fail = () => { throw new Error('private'); };
  const requests = [];
  const output = {incidents: simulatedStore(), deliver(request) { requests.push(request); fail(); }};
  for (const status of ['transport_error', 'transport_error', 'transport_error', 'exhausted']) {
    assert.equal(await observe(output), status);
  }
  assert.equal(requests.length, 3);
  assert.doesNotMatch(JSON.stringify(requests), /private/);
  assert.equal(await observe({incidents: {transact: fail}}), 'store_error');
});

test('expired lease allows retry and a late failure cannot erase either delivery', async () => {
  for (const lateSuccess of [true, false]) {
    let now = 0;
    const output = {incidents: simulatedStore(), clock: () => now};
    const started = Promise.withResolvers();
    const reply = Promise.withResolvers();
    const first = observe({...output, deliver() { started.resolve(); return reply.promise; }});
    await started.promise;
    now = 60_001;
    const second = observe({...output, deliver() {
      if (lateSuccess) { reply.resolve(receipt({key})); throw new Error('private'); }
      return receipt({key});
    }});
    assert.equal(await second, lateSuccess ? 'transport_error' : 'delivered');
    if (!lateSuccess) reply.reject(new Error('private'));
    assert.equal(await first, lateSuccess ? 'delivered' : 'transport_error');
    assert.equal(await observe(output), 'delivered');
  }
});

test('source failures are separate from absence and attempt alerts', async () => {
  const calls = [];
  const output = {incidents: simulatedStore(), deliver(request) { calls.push(request.key); return receipt(request); }};
  const fail = () => { throw new Error('private'); };
  const sunday = {...readers, now: new Date('2026-12-13T15:30Z'), readRuns: () => []};
  await monitorAndAlert({...sunday, readRuns: fail}, output);
  await monitorAndAlert(sunday, output);
  await monitorAndAlert(sunday, output);
  await monitorAndAlert({...sunday, now: new Date('2026-12-20T15:30Z')}, output);
  await monitorAndAlert({...healthy, readConfirmation: fail}, output);
  await monitorAndAlert(readers, output);
  assert.deepEqual(calls, ['raffle-alert:sources-runs-2026-12-13', 'raffle-alert:missing-2026-12-13',
    'raffle-alert:missing-2026-12-20', 'raffle-alert:sources-live-run-32-1', key]);
});

test('pending receipt is retried after the attempt leaves the observed interval', async () => {
  const calls = [];
  const output = {incidents: simulatedStore(), deliver(request) {
    calls.push(request);
    return calls.length === 1 ? null : receipt(request);
  }};
  assert.equal(await observe(output), 'unconfirmed');
  assert.equal(await observe(output, {...readers, readRuns: () => []}), 'delivered');
  assert.deepEqual(calls, [calls[0], calls[0]]);
});

test('a later source outage is not silenced by a previous day', async () => {
  const calls = [];
  const output = {incidents: simulatedStore(), deliver(request) { calls.push(request.key); return receipt(request); }};
  for (const iso of ['2026-12-13T23:10-03:00', '2026-12-13T23:15-03:00', '2026-12-14T00:01-03:00']) {
    await monitorAndAlert({now: new Date(iso), readRuns() { throw new Error('offline'); }}, output);
  }
  assert.deepEqual(calls, ['raffle-alert:sources-runs-2026-12-13', 'raffle-alert:sources-runs-2026-12-14']);
});
