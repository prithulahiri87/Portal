import assert from 'node:assert/strict';
import test from 'node:test';
import { uploadToLake } from './api.js';

test('lake upload rejects before constructing a request', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Unexpected outbound fetch');
  });
  const formData = t.mock.method(globalThis, 'FormData', function () {
    throw new Error('Unexpected multipart construction');
  });
  await assert.rejects(uploadToLake({ name: 'synthetic.txt' }, { sourceRecordId: 'synthetic' }), {
    message: 'Document uploads are disabled pending privacy validation and approval.',
  });
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(formData.mock.callCount(), 0);
});
