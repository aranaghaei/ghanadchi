import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';

import { randomUUID } from 'node:crypto';

const required = [
  'S3_ENDPOINT',
  'S3_REGION',
  'S3_BUCKET',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
];

for (const key of required) {
  if (!process.env[key]?.trim()) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

if (process.env.NODE_ENV === 'production') {
  throw new Error('Storage smoke test is disabled in production.');
}

const client = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION,
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  },
});

const bucket = process.env.S3_BUCKET;
const key = `_diagnostics/smoke-${randomUUID()}.txt`;
const body = Buffer.from(
  'Ghanadchi Garage storage integration test',
  'utf8',
);

let uploaded = false;

function isNotFound(error) {
  return (
    error?.$metadata?.httpStatusCode === 404 ||
    error?.name === 'NotFound' ||
    error?.name === 'NoSuchKey'
  );
}

try {
  console.log('1. Uploading test object...');

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: 'text/plain',
      CacheControl: 'no-store',
    }),
  );

  uploaded = true;
  console.log('   PASS: Upload successful');

  console.log('2. Checking object metadata...');

  const result = await client.send(
    new HeadObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  if (result.ContentLength !== body.length) {
    throw new Error('Uploaded object size does not match');
  }

  if (result.ContentType !== 'text/plain') {
    throw new Error('Uploaded object content type does not match');
  }

  console.log('   PASS: Object exists and metadata is correct');

  console.log('3. Deleting test object...');

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  uploaded = false;
  console.log('   PASS: Delete request successful');

  console.log('4. Verifying deletion...');

  try {
    await client.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );

    throw new Error('Object still exists after deletion');
  } catch (error) {
    if (!isNotFound(error)) {
      throw error;
    }
  }

  console.log('   PASS: Object no longer exists');

  console.log('\nSUCCESS: Garage S3 integration test passed.');
} catch (error) {
  console.error('\nFAILED: Garage S3 integration test failed.');
  console.error('Error name:', error?.name ?? 'UnknownError');
  console.error('HTTP status:', error?.$metadata?.httpStatusCode ?? 'N/A');
  console.error('Message:', error?.message ?? 'Unknown error');

  process.exitCode = 1;
} finally {
  if (uploaded) {
    try {
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );

      console.log('Cleanup: test object deleted.');
    } catch {
      console.error(
        'WARNING: Automatic cleanup failed. Check the diagnostic object in Garage.',
      );
    }
  }

  client.destroy();
}