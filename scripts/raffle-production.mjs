import { liveKey, originalKey } from './raffle-schedule.mjs';
import { selectEligibleCandidate } from './raffle-selection.mjs';

function checkSendingWindow(sendingAt, now) {
  const start = new Date(sendingAt);
  const elapsed = now().getTime() - start.getTime();
  const iso = Number.isFinite(elapsed) ? start.toISOString() : '';
  if (!iso || (sendingAt !== iso && sendingAt !== iso.replace('.000Z', 'Z')) ||
      elapsed < 0 || elapsed >= 23 * 60 * 60 * 1000) {
    throw new Error('Email state uncertain beyond safe idempotency window. Inspect inbox; do not resend automatically.');
  }
}

function checkIdentity(key, { runId, attempt }) {
  if (liveKey(runId, attempt) !== key) throw new Error('Live identity mismatch.');
}

function checkTarget(key) {
  try {
    if (originalKey(key) === key) return;
  } catch {
    // Invalid legacy Sunday or non-canonical attempt. Do not look it up.
  }
  throw new Error('Invalid legacy or attempt target.');
}

export async function runRafflePeriod({ store, key, mode, loadMembers, renderEmail, send, randomIndex, now = () => new Date(), recoverOnly = false, allowSend = true, isCandidateEligible, replacementOf, runId, attempt, referenceDate }) {
  if (!['mock', 'live'].includes(mode) || typeof key !== 'string' || !/^(mock|live)-[a-z0-9-]{1,70}$/.test(key) || !key.startsWith(`${mode}-`)) throw new Error('Invalid raffle period.');
  const identity = {};
  if (replacementOf !== undefined) {
    if (mode !== 'live' || key !== `${replacementOf}-replacement`) throw new Error('Invalid replacement target.');
    checkTarget(replacementOf);
  } else if (mode === 'live') {
    if (recoverOnly) checkTarget(key);
    if (!recoverOnly || runId !== undefined || attempt !== undefined) {
      checkIdentity(key, { runId, attempt });
      Object.assign(identity, { runId, attempt });
      if (referenceDate !== undefined) identity.referenceDate = referenceDate;
    }
  }
  const checkRecord = data => {
    if (data.schema !== 1 || data.key !== key || data.mode !== mode || data.replacementOf !== replacementOf) throw new Error('Saved state mismatch.');
    if (key.startsWith('live-run-') && !replacementOf) checkIdentity(key, data);
  };
  let record = await store.read(key);
  if (!record) {
    if (recoverOnly) throw new Error('No saved result for recovery.');
    if (mode === 'live' && typeof isCandidateEligible !== 'function') throw new Error('Live draw requires financial validation.');
    let original;
    if (replacementOf) {
      original = await store.read(replacementOf);
      if (original?.data.schema !== 1 || original.data.key !== replacementOf || original.data.mode !== 'live' || original.data.status !== 'sent' || !Number.isSafeInteger(original.data.winner?.id) || original.data.winner.id <= 0) throw new Error('Replacement requires a completed original draw.');
      if (replacementOf.startsWith('live-run-')) checkIdentity(replacementOf, original.data);
      identity.replacementOf = replacementOf;
      identity.originalRevision = original.revision;
      const originalEligible = await isCandidateEligible({ idMember:original.data.winner.id });
      if (originalEligible !== false) throw new Error('Replacement requires confirmed overdue debt on original winner.');
    }
    const loaded = await loadMembers();
    const members = original ? loaded.filter(member => member.idMember !== original.data.winner.id) : loaded;
    if (!Array.isArray(members) || !members.length) throw new Error('Empty eligible participant pool.');
    const claimedAt = now();
    record = await store.create(key, { schema: 1, key, mode, ...identity, status: 'claimed', claimedAt: claimedAt.toISOString() });
    checkRecord(record.data);
    const selection = mode === 'mock'
      ? { member: members.at(-1), members, rejectedIds: [] }
      : await selectEligibleCandidate({ members, randomIndex, isCandidateEligible });
    const { member, rejectedIds } = selection;
    const winner = { id: member.idMember, name: member.displayName };
    record = await store.update(key, { ...record.data, status: 'selected', winner, members: selection.members, rejectedIds, selectedAt: now().toISOString() }, record.revision);
  }
  checkRecord(record.data);
  if (!['claimed', 'selected', 'rendered', 'sending', 'sent'].includes(record.data.status)) throw new Error('Saved state mismatch.');
  const retry = record.data.status === 'sending';
  if (retry) checkSendingWindow(record.data.sendingAt, now);
  if (record.data.status === 'sent') return { status: 'already_sent' };
  if (record.data.status === 'claimed') throw new Error('Ambiguous claimed period; manual investigation required. Do not redraw.');
  if (record.data.status === 'selected') {
    const payload = await renderEmail(record.data);
    record = await store.update(key, { ...record.data, status: 'rendered', payload }, record.revision);
  }
  if (!allowSend) return { status: 'rendered' };
  record = await store.update(key, { ...record.data, status: 'sending', sendingAt: retry ? record.data.sendingAt : now().toISOString() }, record.revision);
  checkRecord(record.data);
  // The checkpoint and its readback can outlast the remaining retry window.
  if (retry) checkSendingWindow(record.data.sendingAt, now);
  const receipt = await send(record.data.payload, key);
  await store.update(key, { ...record.data, status: 'sent', receipt, sentAt: now().toISOString() }, record.revision);
  return { status: 'sent', receipt };
}
