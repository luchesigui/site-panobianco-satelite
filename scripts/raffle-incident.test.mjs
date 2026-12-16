import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCloudRun } from './raffle-weekly-cloud.mjs';
import { runRafflePeriod } from './raffle-production.mjs';

const repository = 'luchesigui/site-panobianco-satelite';
const ref = 'refs/heads/main';
const period = '2026-12-13';
const manual = {
  GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REPOSITORY: repository, GITHUB_REF: ref,
  GITHUB_WORKFLOW_REF: repository + '/.github/workflows/weekly-raffle.yml@' + ref,
  GITHUB_SHA: 'a'.repeat(40), GITHUB_RUN_ID: '101', GITHUB_RUN_ATTEMPT: '1',
  RAFFLE_MODE: 'live', RAFFLE_PERIOD: period,
};

function fixture() {
  const rows = new Map();
  const requests = [];
  const store = {
    read(key) { return structuredClone(rows.get(key)); },
    create(key, data) {
      if (rows.has(key)) throw new Error('duplicate claim');
      return this.update(key, data, 0);
    },
    update(key, data, revision) {
      assert.equal(revision, rows.get(key)?.revision ?? 0);
      const row = { revision: revision + 1, data };
      rows.set(key, structuredClone(row));
      return row;
    },
  };
  let selections = 0;
  function execute(env) {
    return runRafflePeriod({
      ...resolveCloudRun(env), store,
      now: () => new Date('2026-12-16T22:30:00-03:00'),
      loadMembers: () => [{ idMember: 1, displayName: 'Fixture' }],
      isCandidateEligible: () => true,
      randomIndex() { selections++; return 0; },
      renderEmail: ({ winner }) => ({ text: winner.name }),
      send(payload, key) {
        requests.push({ key, payload });
        return { id: 'receipt-' + key };
      },
    });
  }
  return { rows, requests, execute, get selections() { return selections; } };
}

test('two Wednesday dispatches and a rerun attempt deliver independently', async () => {
  const f = fixture();
  const legacy = { revision: 5, data: { schema: 1, mode: 'live', key: 'live-' + period, status: 'sent' } };
  f.rows.set(legacy.data.key, structuredClone(legacy));
  const rerun = { ...manual, GITHUB_RUN_ID: '103' };
  const runs = [manual, { ...manual, GITHUB_RUN_ID: '102' }, rerun, { ...rerun, GITHUB_RUN_ATTEMPT: '2' }];
  const results = await Promise.all(runs.map(env => f.execute(env)));
  const keys = ['live-run-101-1', 'live-run-102-1', 'live-run-103-1', 'live-run-103-2'];
  assert.deepEqual(f.requests.map(r => r.key).sort(), keys);
  for (const [i, key] of keys.entries()) {
    assert.equal(results[i].status, 'sent');
    const { data } = f.rows.get(key);
    assert.equal(data.key, key);
    assert.equal(data.runId, runs[i].GITHUB_RUN_ID);
    assert.equal(data.attempt, runs[i].GITHUB_RUN_ATTEMPT);
    assert.equal(data.referenceDate, period);
    assert.equal(data.status, 'sent');
    assert.equal(data.receipt.id, 'receipt-' + key);
  }
  assert.equal(f.selections, 4);
  assert.deepEqual(f.rows.get(legacy.data.key), legacy);
});
