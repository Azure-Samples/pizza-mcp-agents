import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { BlobService } from '../dist/src/blob-service.js';

const storageUrl = process.env.AZURE_STORAGE_URL;
delete process.env.AZURE_STORAGE_URL;
const blobService = await BlobService.getInstance();
if (storageUrl !== undefined) process.env.AZURE_STORAGE_URL = storageUrl;

const imagesDir = path.resolve('data', 'images');

test('reads a bundled image from the local fallback', async () => {
  const image = await fs.readFile(path.join(imagesDir, 'pizza-pic-1.jpg'));
  assert.deepEqual(await blobService.getBlob('pizza-pic-1.jpg'), image);
});

test('rejects an absolute image path without looking it up', async (t) => {
  const realpath = t.mock.method(fs, 'realpath', async () => {
    assert.fail('Absolute image paths must be rejected before filesystem lookup');
  });

  assert.equal(await blobService.getBlob(path.join(imagesDir, 'pizza-pic-1.jpg')), undefined);
  assert.equal(realpath.mock.callCount(), 0);
});

test('rejects a resolved path in a sibling of the images directory', async (t) => {
  const fileName = 'pizza-pic-1.jpg';
  const realImagesDir = await fs.realpath(imagesDir);
  t.mock.method(fs, 'realpath', async (filePath) => {
    if (filePath === imagesDir) return realImagesDir;
    assert.equal(filePath, path.join(imagesDir, fileName));
    return path.join(path.dirname(realImagesDir), 'images-other', fileName);
  });
  const stat = t.mock.method(fs, 'stat', async () => assert.fail('Must not inspect a file outside the image directory'));
  const readFile = t.mock.method(fs, 'readFile', async () => assert.fail('Must not read a file outside the image directory'));

  assert.equal(await blobService.getBlob(fileName), undefined);
  assert.equal(stat.mock.callCount(), 0);
  assert.equal(readFile.mock.callCount(), 0);
});
