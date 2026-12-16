import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {liveKey, resolveRaffleRun} from './raffle-schedule.mjs';
import {GitRaffleStore} from './raffle-git-store.mjs';
import {sendRaffleEmail} from './raffle-email.mjs';

const repository = 'luchesigui/site-panobianco-satelite';
const workflow = repository + '/.github/workflows/weekly-raffle.yml@';
const main = 'refs/heads/main';
const manual = {
  mode: 'live', eventName: 'workflow_dispatch', ref: main, repository, workflowRef: workflow + main,
  sha: 'b'.repeat(40), runId: '103', attempt: '1',
};

test('trigger and attempt, never a date, identify a new live result', () => {
  for (const input of [manual, {...manual, production: 'false'}]) {
    for (const now of ['2026-12-14T01:44-03:00', '2026-12-16T22:30-03:00', '2026-12-20T09:00-03:00']) {
      for (const period of [undefined, '2026-12-13', '2029-01-01', 'bad']) {
        const config = resolveRaffleRun({...input, now: new Date(now), period});
        assert.equal(config.key, 'live-run-103-1');
        assert.equal(config.recoverOnly, false);
      }
    }
    assert.equal(resolveRaffleRun({...input, attempt: '2'}).key, 'live-run-103-2');
    assert.equal(resolveRaffleRun({...input, runId: '104'}).key, 'live-run-104-1');
  }
});

test('only authorized manual modes are accepted', () => {
  for (const patch of [{mode: 'watchdog'}, {sha: ''},
    {eventName: 'repository_dispatch'}, {eventName: 'schedule', cron: '0 11 * * 0'},
    {mode: 'mock', eventName: 'push'}]) {
    assert.throws(() => resolveRaffleRun({...manual, ...patch}));
  }
  assert.equal(resolveRaffleRun({...manual, mode: 'mock'}).key, 'mock-103');
  assert.deepEqual(resolveRaffleRun({...manual, mode: 'preflight'}), {mode: 'preflight'});
  const ref = 'refs/heads/ci/raffle-cloud-acceptance';
  const push = {...manual, eventName: 'push', ref, workflowRef: workflow + ref};
  assert.throws(() => resolveRaffleRun(push));
  assert.equal(resolveRaffleRun({...push, mode: 'mock'}).key, 'mock-103');
});

test('recover and replace only address explicit historical keys', () => {
  for (const target of ['live-2026-12-13', 'live-run-123-3']) {
    const recover = period => resolveRaffleRun({...manual, mode: 'recover', period});
    assert.deepEqual(recover(target), {mode: 'live', key: target, recoverOnly: true});
    assert.deepEqual(recover(target + '-replacement'), {
      mode: 'live', key: target + '-replacement', replacementOf: target, recoverOnly: true,
    });
    assert.deepEqual(resolveRaffleRun({...manual, mode: 'replace', period: target}), {
      mode: 'live', key: target + '-replacement', replacementOf: target, recoverOnly: false,
    });
  }
  for (const mode of ['recover', 'replace']) {
    for (const period of ['2026-12-14', '2026-02-31', 'mock-103', 'live-run-123-0', '../live-2026-12-13']) {
      assert.throws(() => resolveRaffleRun({...manual, mode, period}));
    }
  }
});

test('store refs and provider idempotency preserve both large decimal components', async () => {
  const keys = [];
  const store = new GitRaffleStore();
  for (const attempt of ['1', '2', '9999999999']) {
    const key = liveKey('12345678901234567890', attempt);
    assert.equal(store.ref(key), 'refs/heads/' + key);
    assert.equal(store.ref(key + '-replacement'), 'refs/heads/' + key + '-replacement');
    await sendRaffleEmail({
      apiKey: 'synthetic', payload: {text: 'fixture'}, idempotencyKey: key,
      fetchImpl: async (_url, options) => {
        keys.push(options.headers['Idempotency-Key']);
        return Response.json({id: 'fixture'});
      },
    });
  }
  assert.deepEqual(keys, ['live-run-12345678901234567890-1', 'live-run-12345678901234567890-2',
    'live-run-12345678901234567890-9999999999']);
});

test('workflow is manual-dispatch only and exposes live with no shared concurrency group', () => {
  const yaml = readFileSync(new URL('../.github/workflows/weekly-raffle.yml', import.meta.url), 'utf8');
  assert.doesNotMatch(yaml, /^\s*schedule:/m);
  assert.doesNotMatch(yaml, /RAFFLE_CRON|RAFFLE_PRODUCTION_ENABLED|watchdog|schedule-keepalive/);
  assert.match(yaml, /options: \[mock, preflight, live, release, recover, replace\]\s+default: mock/);
  assert.doesNotMatch(yaml, /^\s*concurrency:/m);
  assert.match(yaml, /--authorize-only[\s\S]*npm run dev/);
});
