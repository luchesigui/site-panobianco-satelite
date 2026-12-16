import test from 'node:test';
import assert from 'node:assert/strict';
import { runRafflePeriod } from './raffle-production.mjs';

const live = { mode: 'live', key: 'live-run-101-1', runId: '101', attempt: '1' };
const members = [{ idMember: 1, firstName: 'Pessoa', lastName: 'Ficticia', displayName: 'Pessoa Ficticia' }, { idMember: 2, firstName: 'Outra', lastName: 'Pessoa', displayName: 'Outra Pessoa' }];
function memoryStore() {
  let saved = null; let version = 0;
  return {
    async read() { return structuredClone(saved); },
    async create(key, data) { if (saved) throw new Error('conflict'); saved = { data: structuredClone(data), revision: String(++version) }; return structuredClone(saved); },
    async update(key, data, revision) { if (saved?.revision !== revision) throw new Error('conflict'); saved = { data: structuredClone(data), revision: String(++version) }; return structuredClone(saved); },
  };
}
function options(store, extra = {}) {
  return { store, key: 'mock-fixture', mode: 'mock', loadMembers: async () => members, randomIndex: () => 1,
    renderEmail: async ({ winner }) => ({ text: winner.name, attachments: [{ content: 'Zml4dHVyZQ==' }] }),
    send: async () => 'fixture-receipt', now: () => new Date('2026-11-15T14:00:00Z'), ...extra };
}

test('replacement requires an existing sent indebted winner and preserves its checkpoint',async()=>{
 const original={revision:'original-revision',data:{schema:1,key:'live-2026-11-15',mode:'live',status:'sent',winner:{id:1,name:'Original'},receipt:'original-receipt'}};
 const store=memoryStore(); const read=store.read.bind(store);
 store.read=async key=>key==='live-2026-11-15'?structuredClone(original):read(key);
 const config=options(store,{mode:'live',key:'live-2026-11-15-replacement',replacementOf:'live-2026-11-15',randomIndex:()=>0,isCandidateEligible:async m=>m.idMember!==1});
 await runRafflePeriod(config);
 const saved=(await read()).data;
 assert.equal(saved.winner.id,2); assert.equal(saved.replacementOf,'live-2026-11-15');
 assert.equal(saved.originalRevision,'original-revision');
 assert.deepEqual(await store.read('live-2026-11-15'),original);
 assert.equal((await runRafflePeriod(config)).status,'already_sent');
 for (const source of [null,{...original,data:{...original.data,status:'selected'}},original]) {
   const other=memoryStore(); const otherRead=other.read.bind(other);
   other.read=async key=>key==='live-2026-11-15'?source:otherRead(key);
   await assert.rejects(runRafflePeriod({...config,store:other,isCandidateEligible:async()=>true}),/replacement/i);
   assert.equal(await otherRead(),null);
 }
});

test('live selection validates the candidate, rejects debt, and saves only the approved winner', async () => {
  const store = memoryStore(); const checked = [];
  await runRafflePeriod(options(store, { ...live, randomIndex:()=>0,
    isCandidateEligible: async member => { checked.push(member.idMember); return member.idMember === 2; } }));
  assert.deepEqual(checked,[1,2]);
  const saved = (await store.read()).data;
  assert.equal(saved.winner.id,2); assert.deepEqual(saved.rejectedIds,[1]);
  assert.deepEqual(saved.members.map(m=>m.idMember),[2]);
});

test('live candidate API failure never records a winner or sends an email', async () => {
  const store = memoryStore(); let sends=0;
  await assert.rejects(runRafflePeriod(options(store, { ...live,isCandidateEligible:async()=>{throw new Error('financial failure');},send:async()=>{sends++;} })),/financial failure/);
  assert.equal(sends,0); assert.equal((await store.read()).data.winner,undefined);
});

test('live draw refuses to run without financial validation', async () => {
  const store = memoryStore();
  await assert.rejects(runRafflePeriod(options(store,{...live})),/validation/);
  assert.equal(await store.read(),null);
});

test('eligibility failure before selection does not claim the period', async () => {
  const store = memoryStore();
  await assert.rejects(runRafflePeriod(options(store, { loadMembers: async () => { throw new Error('API unavailable'); } })));
  assert.equal(await store.read(), null);
});

test('unknown or stale sending state fails closed without email or draw', async () => {
  for (const status of ['unexpected', 'sending']) {
    const store = memoryStore();
    await store.create('mock-fixture', { schema: 1, key: 'mock-fixture', mode: 'mock', status, sendingAt: '2026-11-14T14:00:00Z', payload: {} });
    let sent = false;
    await assert.rejects(runRafflePeriod(options(store, { send: async () => { sent = true; }, loadMembers: async () => { throw new Error('must not load'); } })));
    assert.equal(sent, false);
  }
});

test('render failure resumes saved winner without loading or selecting again', async () => {
  const store = memoryStore();
  await assert.rejects(runRafflePeriod(options(store, { renderEmail: async () => { throw new Error('export failed'); } })));
  assert.equal((await store.read()).data.status, 'selected');
  assert.equal((await runRafflePeriod(options(store, { recoverOnly: true, loadMembers: async () => { throw new Error('must not reload'); }, randomIndex: () => { throw new Error('must not redraw'); } }))).status, 'sent');
});

test('uncertain email failure reuses byte-identical saved payload and idempotency key', async () => {
  const store = memoryStore(); let previous;
  await assert.rejects(runRafflePeriod(options(store, { send: async (payload, key) => { previous = { payload, key }; throw new Error('network timeout'); } })));
  assert.equal((await store.read()).data.status, 'sending');
  await runRafflePeriod(options(store, { recoverOnly: true, renderEmail: async () => { throw new Error('must not render'); }, send: async (payload, key) => { assert.deepEqual({ payload, key }, previous); return 'fixture-receipt'; } }));
});

test('ambiguous claimed state and missing recovery do not trigger a draw', async () => {
  const store = memoryStore();
  await assert.rejects(runRafflePeriod(options(store, { recoverOnly: true })));
  assert.equal(await store.read(), null);
  await store.create('mock-fixture', { schema: 1, key: 'mock-fixture', mode: 'mock', status: 'claimed' });
  await assert.rejects(runRafflePeriod(options(store)), /Ambiguous/);
});

test('concurrent period attempts commit and send one winner only', async () => {
  const store = memoryStore(); let selections = 0; let sends = 0;
  const config = options(store, { ...live, isCandidateEligible: async () => true, randomIndex: () => { selections++; return 0; }, send: async () => { sends++; return 'fixture-receipt'; } });
  const results = await Promise.allSettled([runRafflePeriod(config), runRafflePeriod(config)]);
  assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
  assert.equal(selections, 1); assert.equal(sends, 1);
});

test('persists selection before rendering and skips an already sent period', async () => {
  const store = memoryStore(); let renders = 0; let selections = 0; let sends = 0;
  const config = options(store, { ...live, isCandidateEligible: async () => true, randomIndex: () => { selections++; return 1; }, renderEmail: async ({ winner }) => {
    assert.equal((await store.read()).data.status, 'selected'); renders++; return { text: winner.name };
  }, send: async () => { assert.equal((await store.read()).data.status, 'sending'); sends++; return 'fixture-receipt'; } });
  assert.equal((await runRafflePeriod(config)).status, 'sent');
  assert.equal((await runRafflePeriod(config)).status, 'already_sent');
  assert.equal(selections, 1); assert.equal(renders, 1); assert.equal(sends, 1);
  assert.equal((await store.read()).data.winner.id, 2);
});

test('mock uses the fixed last fixture without selection or financial calls', async () => {
  const store = memoryStore();
  const forbidden = () => assert.fail('unexpected selection');
  await runRafflePeriod(options(store, { randomIndex: forbidden, isCandidateEligible: forbidden }));
  assert.equal((await store.read()).data.winner.id, 2);
});

test('independent attempts preserve claim identity and isolate uncertain sends', async () => {
  const rows = new Map();
  const store = {
    read: key => rows.get(key)?.read(),
    create(key, data) {
      assert.equal(data.status, 'claimed');
      assert.equal(data.runId, '101');
      assert.equal(key, 'live-run-101-' + data.attempt);
      assert.equal(data.referenceDate, '2026-11-15');
      assert.ok(!rows.has(key));
      rows.set(key, memoryStore());
      return rows.get(key).create(key, data);
    },
    update: (key, ...args) => rows.get(key).update(key, ...args),
  };
  let selections = 0;
  const deliveries = [];
  const config = options(store, {
    ...live, referenceDate: '2026-11-15', isCandidateEligible: () => true,
    randomIndex: () => selections++,
    send(payload, key) {
      deliveries.push([key, payload.text]);
      if (deliveries.length === 1) throw new Error('timeout');
      return 'receipt';
    },
  });
  await assert.rejects(runRafflePeriod(config), /timeout/);
  const next = { ...config, attempt: '2', key: 'live-run-101-2' };
  await runRafflePeriod(next);
  await runRafflePeriod(options(store, { mode: 'live', key: live.key, recoverOnly: true, send: config.send }));
  assert.equal((await runRafflePeriod(next)).status, 'already_sent');
  assert.equal(selections, 2);
  assert.deepEqual(deliveries, [[live.key, members[0].displayName], [next.key, members[1].displayName], deliveries[0]]);
});

test('live rejects inconsistent requests and saved identities before sending', async () => {
  const store = memoryStore();
  const config = options(store, { ...live, send: () => assert.fail('unexpected send') });
  await assert.rejects(runRafflePeriod({ ...config, attempt: '2' }), /mismatch/);
  await assert.rejects(runRafflePeriod({ ...config, recoverOnly: true }), /No saved/);
  await store.create(live.key, { ...live, schema: 1, status: 'rendered', runId: '102' });
  await assert.rejects(runRafflePeriod(config), /mismatch/);
});

test('legacy recovery reuses the original delivery key', async () => {
  const key = 'live-2026-11-15';
  await assert.rejects(runRafflePeriod(options(memoryStore(), {
    mode: 'live', key: 'live-2026-11-16', recoverOnly: true,
  })), /legacy/);
  const store = memoryStore();
  await store.create(key, { key, mode: 'live', schema: 1, status: 'rendered', payload: { text: 'fixture' } });
  await runRafflePeriod(options(store, {
    mode: 'live', key, recoverOnly: true,
    send(payload, id) {
      assert.equal(id, key);
      assert.equal(payload.text, 'fixture');
    },
  }));
});

test('replacement of a run is isolated and requires confirmed debt', async () => {
  const store = memoryStore();
  const original = { revision: '1', data: { ...live, schema: 1, status: 'sent', winner: { id: 1 } } };
  const read = store.read;
  store.read = key => key === live.key ? structuredClone(original) : read();
  const config = options(store, {
    mode: 'live', key: live.key + '-replacement', replacementOf: live.key,
    randomIndex: () => 0, isCandidateEligible: member => member.idMember !== 1,
  });
  await assert.rejects(runRafflePeriod({ ...config, isCandidateEligible: () => true }), /debt/);
  await runRafflePeriod(config);
  const { data } = await read();
  assert.equal(data.winner.id, 2);
  assert.equal(data.replacementOf, live.key);
  assert.equal(data.originalRevision, original.revision);
  const recovery = options(store, { mode: 'live', key: config.key, replacementOf: live.key, recoverOnly: true });
  assert.equal((await runRafflePeriod(recovery)).status, 'already_sent');
});

test('live render without release never sends and release uses exact saved payload', async()=>{
  const store=memoryStore(); let sends=0;
  const first=await runRafflePeriod(options(store,{...live,allowSend:false,isCandidateEligible:async()=>true,send:async(payload,key)=>{sends++;return 'bad';}}));
  assert.equal(first.status,'rendered'); assert.equal(sends,0);
  assert.equal((await store.read()).data.status,'rendered');
  const released=await runRafflePeriod(options(store,{...live,recoverOnly:true,send:async(payload,key)=>{sends++;assert.equal(key,live.key);assert.equal(payload.text,'Outra Pessoa');return 'release-receipt';}}));
  assert.equal(released.status,'sent'); assert.equal(sends,1);
  assert.equal((await store.read()).data.receipt,'release-receipt');
});
