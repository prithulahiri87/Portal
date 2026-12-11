import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const publicRoot = new URL('../../frontend/public/portal/', import.meta.url);
const repositoryRoot = new URL('../../', import.meta.url);
const source = readFileSync(new URL('./seedPortal.js', import.meta.url), 'utf8');

test('seeded public media has the encoding declared by the media contract', () => {
  const media = [...source.matchAll(/\['([^']+\.(?:png|svg))', '(image\/[^']+)'\]/g)];
  assert.ok(media.length > 10);
  for (const [, file, mime] of media) {
    const bytes = readFileSync(new URL(file, publicRoot));
    if (mime === 'image/png') {
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
    } else {
      assert.equal(mime, 'image/svg+xml', file);
      assert.match(bytes.toString('utf8'), /^<svg xmlns=/, file);
      assert.doesNotMatch(bytes.toString('utf8'), /<(?:image|script|foreignObject)\b|data:|https?:\/\/(?!www\.w3\.org)/i);
    }
  }
});

test('every replacement public asset matches the original-art provenance record', () => {
  const manifest = JSON.parse(readFileSync(new URL('deployment-assets.json', repositoryRoot), 'utf8'));
  assert.equal(manifest.origin, 'original_procedural_geometry');
  assert.equal(manifest.source_image_pixels_reused, false);
  assert.equal(manifest.font_glyphs_used, false);
  assert.equal(manifest.assets.length, 82);
  for (const asset of manifest.assets) {
    const bytes = readFileSync(new URL(asset.path, repositoryRoot));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path);
  }
});
