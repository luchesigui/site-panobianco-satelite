import test from 'node:test';
import assert from 'node:assert/strict';
import { GitRaffleStore } from './raffle-git-store.mjs';
import { runRafflePeriod } from './raffle-production.mjs';

const key = 'live-run-101-1';
const live = { key, mode: 'live', runId: '101', attempt: '1' };
const ref = 'refs/heads/' + key;
const start = Date.parse('2026-01-01T00:00:00Z');
const limit = 23 * 3600000;
const payload = { text: 'Prêmio', attachments: [{ content: 'AQID' }] };

// Each runner gets its own simulated clone. Only the remote reference is shared.
function fixture() {
  let head, clock = start, selections = 0, renders = 0;
  const commits = new Map(), transactions = new Set(), requests = [], deliveries = new Map();
  function runner() {
    const store = new GitRaffleStore();
    let fetched, body;
    store.git = async (args, input) => {
      switch (args[0]) {
        case 'ls-remote':
          if (!head) throw Object.assign(new Error('missing'), { exitCode: 2 });
          return head + '\t' + ref;
        case 'fetch': fetched = head; return;
        case 'rev-parse': return args[1] === 'FETCH_HEAD' ? fetched : '0'.repeat(40);
        case 'show': return commits.get(args[1].split(':')[0]).body;
        case 'hash-object': body = input; return 'blob';
        case 'mktree': return 'tree';
        case '-c': {
          assert.ok(args.includes('commit-tree'));
          assert.match(input.trim(), /^Raffle checkpoint [a-f0-9-]{36}$/);
          assert.ok(!transactions.has(input));
          transactions.add(input);
          const revision = transactions.size.toString(16).padStart(40, '0');
          commits.set(revision, { body, parent: args.at(-1) });
          return revision;
        }
        case 'push': {
          const [revision, target] = args.at(-1).split(':');
          assert.equal(target, ref);
          const lease = args.find(arg => arg.startsWith('--force-with-lease='));
          assert.ok(lease?.startsWith('--force-with-lease=' + ref + ':'));
          const expected = lease.split(':')[1];
          assert.equal(commits.get(revision).parent, expected || '0'.repeat(40));
          if (expected !== (head || '')) throw new Error('lost CAS');
          head = revision;
          return;
        }
        default: assert.fail('Unexpected operation');
      }
    };
    return {
      ...live, isCandidateEligible: async () => true, store, now: () => new Date(clock),
      loadMembers: async () => [{ idMember: 1, displayName: 'Fixture' }],
      randomIndex: () => { selections++; return 0; },
      renderEmail: async ({ winner }) => {
        assert.equal(winner.id, 1);
        renders++;
        return payload;
      },
      send: async (data, id) => {
        const bytes = Buffer.from(JSON.stringify(data));
        requests.push({ id, bytes });
        if (deliveries.has(id)) assert.deepEqual(bytes, deliveries.get(id));
        else deliveries.set(id, bytes);
        return 'receipt';
      },
    };
  }
  return {
    runner, requests, deliveries, setTime(ms) { clock = start + ms; },
    counts: () => [selections, renders, requests.length],
    seed: (status, extra = {}) => runner().store.create(key, {
      ...live, schema: 1, status, winner: { id: 1 }, ...extra,
    }),
  };
}

for (const status of ['missing', 'selected', 'rendered', 'sending']) {
  test('same revision race from ' + status, async () => {
    const f = fixture();
    if (status !== 'missing') await f.seed(status, status === 'selected' ? {} :
      { payload, ...(status === 'sending' ? { sendingAt: new Date(start).toISOString() } : {}) });
    const results = await Promise.allSettled([runRafflePeriod(f.runner()), runRafflePeriod(f.runner())]);
    assert.deepEqual(results.map(r => r.value?.status || r.reason.message).sort(), ['lost CAS', 'sent']);
    assert.deepEqual(f.counts(), [Number(status === 'missing'), { missing: 1, selected: 2 }[status] || 0, 1]);
    assert.deepEqual(f.requests, [{ id: key, bytes: Buffer.from(JSON.stringify(payload)) }]);
    assert.equal((await runRafflePeriod(f.runner())).status, 'already_sent');
    assert.equal(f.requests.length, 1);
  });
}

test('overlapping provider requests reuse the initial checkpoint and deduplicate', async () => {
  const f = fixture();
  const first = f.runner();
  const originalSend = first.send;
  first.send = async (...args) => {
    const receipt = await originalSend(...args);
    f.setTime(limit - 1);
    assert.equal((await runRafflePeriod({ ...f.runner(), recoverOnly: true })).status, 'sent');
    return receipt;
  };
  await assert.rejects(runRafflePeriod(first), /lost CAS/);
  assert.deepEqual(f.counts(), [1, 1, 2]);
  assert.deepEqual(f.requests[0], f.requests[1]);
  assert.equal(f.deliveries.size, 1);
  const { data } = await first.store.read(key);
  assert.equal(data.status, 'sent');
  assert.equal(data.sendingAt, new Date(start).toISOString());
});

test('divergent readback stops before selection and leaves claimed blocked', async () => {
  const f = fixture();
  const worker = f.runner();
  const git = worker.store.git;
  worker.store.git = async (args, input) => {
    if (args[0] === 'push') {
      await git(args, input);
      const other = f.runner().store;
      const saved = await other.read(key);
      await other.update(key, saved.data, saved.revision);
    } else return git(args, input);
  };
  await assert.rejects(runRafflePeriod({ ...worker, recoverOnly: true }), /No saved/);
  assert.equal(await worker.store.read(key), null);
  await assert.rejects(runRafflePeriod(worker), /readback/);
  await assert.rejects(runRafflePeriod(f.runner()), /Ambiguous/);
  assert.deepEqual(f.counts(), [0, 0, 0]);
});

test('unsafe timestamps and clocks never reach the provider', async () => {
  for (const [elapsed, timestamp] of [[-1], [limit], [limit + 1], [NaN], [0, null], [0, 'bad'], [0, '2026-01-01']]) {
    const f = fixture();
    const saved = await f.seed('sending', { payload, sendingAt: timestamp === undefined ? new Date(start).toISOString() : timestamp });
    f.setTime(elapsed);
    await assert.rejects(runRafflePeriod(f.runner()), /window/);
    assert.deepEqual(await f.runner().store.read(key), saved);
    assert.deepEqual(f.counts(), [0, 0, 0]);
  }
});

test('window expires during the sending checkpoint', async () => {
  const f = fixture();
  await f.seed('sending', { payload, sendingAt: new Date(start).toISOString() });
  f.setTime(limit - 1);
  const worker = f.runner();
  const update = worker.store.update.bind(worker.store);
  worker.store.update = async (...args) => {
    const result = await update(...args);
    f.setTime(limit);
    return result;
  };
  await assert.rejects(runRafflePeriod(worker), /window/);
  assert.deepEqual(f.counts(), [0, 0, 0]);
});
