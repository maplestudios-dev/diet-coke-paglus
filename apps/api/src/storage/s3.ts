/**
 * S3-compatible object storage wrapper.
 *
 * One client lazily constructed on first use. Works against AWS S3,
 * Cloudflare R2, MinIO, Backblaze B2 — anything that speaks the S3
 * API. Endpoint, region, credentials, and bucket names all come from
 * env (validated in src/config/env.ts).
 *
 * Storage feature work (presigned uploads, ownership-by-prefix
 * checks, asset-row writes) lands in PR #6 (`feat/p7-storage`). This
 * file just exposes the primitives those features will compose:
 *   putObject, getObjectStream, getSignedPutUrl, getSignedGetUrl,
 *   objectExists.
 */

import { Readable } from "node:stream";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { env } from "../config/env.js";

let _client: S3Client | null = null;

/**
 * Lazy client builder. The S3Client itself doesn't open connections
 * on construction, but env values are read at call time, which makes
 * test setup easier (tests can swap the client via _setClientForTesting).
 */
function client(): S3Client {
  if (_client) return _client;

  const opts: ConstructorParameters<typeof S3Client>[0] = {
    region: env.S3_REGION,
  };

  if (env.S3_ENDPOINT) {
    opts.endpoint = env.S3_ENDPOINT;
    opts.forcePathStyle = true; // required for MinIO/R2 path-style
  }

  if (env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY) {
    opts.credentials = {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    };
  }

  _client = new S3Client(opts);
  return _client;
}

export interface PutObjectOptions {
  bucket: string;
  key: string;
  body: Buffer | Uint8Array | string | Readable;
  contentType?: string;
  cacheControl?: string;
  contentLength?: number;
}

export async function putObject(opts: PutObjectOptions): Promise<void> {
  await client().send(
    new PutObjectCommand({
      Bucket: opts.bucket,
      Key: opts.key,
      Body: opts.body,
      ContentType: opts.contentType,
      CacheControl: opts.cacheControl,
      ContentLength: opts.contentLength,
    }),
  );
}

export interface GetObjectResult {
  stream: Readable;
  contentType?: string;
  size?: number;
}

export async function getObjectStream(bucket: string, key: string): Promise<GetObjectResult> {
  const out = await client().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!out.Body) {
    throw new Error(`[s3] empty body for ${bucket}/${key}`);
  }
  return {
    stream: out.Body as Readable,
    contentType: out.ContentType,
    size: out.ContentLength,
  };
}

export interface SignedUrlOptions {
  bucket: string;
  key: string;
  /** Seconds until the URL expires. Default 300 (5 min). */
  expiresIn?: number;
}

export interface SignedPutOptions extends SignedUrlOptions {
  contentType?: string;
  /** Optional max body size enforced by the signed URL. */
  contentLength?: number;
}

export async function getSignedPutUrl(opts: SignedPutOptions): Promise<string> {
  return getSignedUrl(
    client(),
    new PutObjectCommand({
      Bucket: opts.bucket,
      Key: opts.key,
      ContentType: opts.contentType,
      ContentLength: opts.contentLength,
    }),
    { expiresIn: opts.expiresIn ?? 300 },
  );
}

export async function getSignedGetUrl(opts: SignedUrlOptions): Promise<string> {
  return getSignedUrl(
    client(),
    new GetObjectCommand({
      Bucket: opts.bucket,
      Key: opts.key,
    }),
    { expiresIn: opts.expiresIn ?? 300 },
  );
}

export async function objectExists(bucket: string, key: string): Promise<boolean> {
  try {
    await client().send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (err: unknown) {
    const errName = (err as { name?: string }).name;
    const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (errName === "NotFound" || status === 404) return false;
    throw err;
  }
}

export async function deleteObject(bucket: string, key: string): Promise<void> {
  await client().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/** Test seam — swap the underlying client for a mock. */
export function _setClientForTesting(c: S3Client | null): void {
  _client = c;
}
