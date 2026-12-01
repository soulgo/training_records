import test from 'node:test';
import assert from 'node:assert/strict';

import { replayPendingRecognitionBatches } from '../src/app/use-cases/message-sync/image-processing.mjs';

function failingEntry(attemptCount) {
  return {
    batchId: 'telegram-chat-1-message-900',
    sourceChannel: 'telegram',
    attemptCount,
    failureCategory: 'ai_service',
    failureReason: 'previous failure',
    batch: {
      kind: 'image',
      batchId: 'telegram-chat-1-message-900',
      sourceChannel: 'telegram',
      messages: [{
        messageId: 900,
        updateId: 900,
        chatId: 1,
        dateUnix: Math.floor(new Date('2026-05-31T03:00:00Z').getTime() / 1000),
        photos: [{ fileId: 'file-900', source: 'photo' }],
      }],
    },
  };
}

async function runReplay(attemptCount) {
  const appended = [];
  const abandoned = [];
  const result = await replayPendingRecognitionBatches({
    entries: [failingEntry(attemptCount)],
    sourceChannel: 'telegram',
    recognizeBatchRunner: async () => {
      throw new Error('AI recognition failed with HTTP 403: insufficient balance');
    },
    persistBatch: async () => ({ status: 'stored' }),
    appendPendingRecognitionBatch: async (entry) => {
      appended.push(entry);
      return { status: 'queued', batchId: entry.batch.batchId };
    },
    markPendingRecognitionResolved: async () => ({ status: 'resolved' }),
    markPendingRecognitionAbandoned: async (entry) => {
      abandoned.push(entry);
      return { status: 'abandoned', batchId: entry.batchId };
    },
    backfillCoreSleep: async () => ({ status: 'skipped' }),
    now: new Date('2026-05-31T03:05:00.000Z'),
    env: {},
  });
  return { appended, abandoned, result };
}

test('pending replay requeues a failed batch while attempts are below the cap', async () => {
  const { appended, abandoned, result } = await runReplay(1);
  assert.equal(appended.length, 1);
  assert.equal(abandoned.length, 0);
  assert.equal(result.batches[0].recognitionPendingStatus, 'queued');
});

test('pending replay discards a failed batch after the third attempt', async () => {
  const { appended, abandoned, result } = await runReplay(2);
  assert.equal(appended.length, 0);
  assert.equal(abandoned.length, 1);
  assert.equal(abandoned[0].batchId, 'telegram-chat-1-message-900');
  assert.equal(result.batches[0].recognitionPendingStatus, 'abandoned');
});

