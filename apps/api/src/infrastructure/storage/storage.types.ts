export interface UploadObjectInput {
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
  cacheControl?: string;
  metadata?: Record<string, string>;
}

export interface StoredObjectInfo {
  key: string;
  contentLength?: number;
  contentType?: string;
  etag?: string;
}