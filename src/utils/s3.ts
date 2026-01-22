import crypto from "crypto";
import path from "path";
import { toNonEmptyString } from "./validation";

const DEFAULT_UPLOAD_PREFIX = "properties";

type S3Config = {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken: string | null;
  endpoint: string;
  forcePathStyle: boolean;
};

let cachedConfig: S3Config | null = null;

function resolveRegion(): string | null {
  return toNonEmptyString(process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION);
}

export function getS3Config(): { config?: S3Config; error?: string } {
  if (cachedConfig) {
    return { config: cachedConfig };
  }

  const region = resolveRegion();
  if (!region) {
    return { error: "AWS_REGION is not configured" };
  }

  const bucket = toNonEmptyString(process.env.S3_BUCKET);
  if (!bucket) {
    return { error: "S3_BUCKET is not configured" };
  }

  const accessKeyId = toNonEmptyString(process.env.AWS_ACCESS_KEY_ID);
  const secretAccessKey = toNonEmptyString(process.env.AWS_SECRET_ACCESS_KEY);
  if (!accessKeyId || !secretAccessKey) {
    return { error: "AWS credentials are not configured" };
  }

  const defaultEndpoint = `https://s3.${region}.amazonaws.com`;

  cachedConfig = {
    bucket,
    region,
    accessKeyId,
    secretAccessKey,
    sessionToken: toNonEmptyString(process.env.AWS_SESSION_TOKEN),
    endpoint: toNonEmptyString(process.env.S3_ENDPOINT) ?? defaultEndpoint,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true"
  };

  return { config: cachedConfig };
}

function sanitizeFileName(fileName: string): string {
  return fileName
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-");
}

export function buildPropertyImageKey(ownerId: string | null, fileName: string): string {
  const prefix = toNonEmptyString(process.env.S3_UPLOAD_PREFIX) ?? DEFAULT_UPLOAD_PREFIX;
  const cleanedFileName = sanitizeFileName(fileName);
  const safeOwnerSegment = ownerId ? sanitizeFileName(ownerId) : "anonymous";
  const keyName = `${crypto.randomUUID()}-${cleanedFileName}`;
  return path.posix.join(prefix, safeOwnerSegment, keyName);
}

function sha256(payload: string): string {
  return crypto.createHash("sha256").update(payload, "utf8").digest("hex");
}

function hmac(key: crypto.BinaryLike, payload: string): Buffer {
  return crypto.createHmac("sha256", key).update(payload, "utf8").digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function buildCredentialScope(date: string, region: string): string {
  return `${date}/${region}/s3/aws4_request`;
}

function deriveSigningKey(secretAccessKey: string, date: string, region: string): Buffer {
  const kDate = hmac(`AWS4${secretAccessKey}`, date);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "s3");
  return hmac(kService, "aws4_request");
}

function buildCanonicalQuery(params: Record<string, string>): string {
  return Object.keys(params)
    .sort()
    .map((key) => `${encodeRfc3986(key)}=${encodeRfc3986(params[key])}`)
    .join("&");
}

function buildRequestTarget(options: {
  bucket: string;
  key: string;
  endpoint: string;
  forcePathStyle: boolean;
}): { host: string; canonicalUri: string; baseUrl: string } {
  const endpointUrl = new URL(options.endpoint);
  const hostBase = endpointUrl.host;
  const usePathStyle = options.forcePathStyle || Boolean(process.env.S3_ENDPOINT);

  if (usePathStyle) {
    const canonicalUri = path.posix.join("/", options.bucket, options.key);
    return {
      host: hostBase,
      canonicalUri,
      baseUrl: `${endpointUrl.protocol}//${hostBase}`
    };
  }

  const host = `${options.bucket}.${hostBase}`;
  const canonicalUri = path.posix.join("/", options.key);
  return {
    host,
    canonicalUri,
    baseUrl: `${endpointUrl.protocol}//${host}`
  };
}

function encodeCanonicalUri(canonicalUri: string): string {
  return canonicalUri
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPublicObjectUrl(key: string): string {
  const { config, error } = getS3Config();
  if (!config) {
    throw new Error(error ?? "S3 configuration missing");
  }

  const { baseUrl, canonicalUri } = buildRequestTarget({
    bucket: config.bucket,
    key,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle
  });

  return `${baseUrl}${encodeCanonicalUri(canonicalUri)}`;
}

export function createPresignedReadUrl(options: {
  key: string;
  expiresIn: number;
  responseContentDisposition?: string;
}): { url: string; bucket: string; key: string; expiresIn: number } {
  const { config, error } = getS3Config();
  if (!config) {
    throw new Error(error ?? "S3 configuration missing");
  }

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);

  const { host, canonicalUri, baseUrl } = buildRequestTarget({
    bucket: config.bucket,
    key: options.key,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle
  });

  const signedHeaders = "host";
  const queryParams: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${config.accessKeyId}/${buildCredentialScope(
      dateStamp,
      config.region
    )}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(options.expiresIn),
    "X-Amz-SignedHeaders": signedHeaders
  };

  if (config.sessionToken) {
    queryParams["X-Amz-Security-Token"] = config.sessionToken;
  }

  const responseContentDisposition = options.responseContentDisposition ?? "inline";
  if (responseContentDisposition) {
    queryParams["response-content-disposition"] = responseContentDisposition;
  }

  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = [
    "GET",
    canonicalUri,
    buildCanonicalQuery(queryParams),
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD"
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    buildCredentialScope(dateStamp, config.region),
    sha256(canonicalRequest)
  ].join("\n");

  const signingKey = deriveSigningKey(config.secretAccessKey, dateStamp, config.region);
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign, "utf8")
    .digest("hex");

  const finalQuery = `${buildCanonicalQuery(queryParams)}&X-Amz-Signature=${signature}`;
  const url = `${baseUrl}${canonicalUri}?${finalQuery}`;

  return {
    url,
    bucket: config.bucket,
    key: options.key,
    expiresIn: options.expiresIn
  };
}

export function createPresignedUploadUrl(options: {
  key: string;
  contentType: string;
  expiresIn: number;
}): { url: string; bucket: string; key: string; expiresIn: number } {
  const { config, error } = getS3Config();
  if (!config) {
    throw new Error(error ?? "S3 configuration missing");
  }

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);

  const { host, canonicalUri, baseUrl } = buildRequestTarget({
    bucket: config.bucket,
    key: options.key,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle
  });

  const signedHeaders = "content-type;host";
  const queryParams: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${config.accessKeyId}/${buildCredentialScope(
      dateStamp,
      config.region
    )}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(options.expiresIn),
    "X-Amz-SignedHeaders": signedHeaders
  };

  if (config.sessionToken) {
    queryParams["X-Amz-Security-Token"] = config.sessionToken;
  }

  const canonicalHeaders = `content-type:${options.contentType}\nhost:${host}\n`;
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    buildCanonicalQuery(queryParams),
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD"
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    buildCredentialScope(dateStamp, config.region),
    sha256(canonicalRequest)
  ].join("\n");

  const signingKey = deriveSigningKey(config.secretAccessKey, dateStamp, config.region);
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign, "utf8")
    .digest("hex");

  const finalQuery = `${buildCanonicalQuery(queryParams)}&X-Amz-Signature=${signature}`;
  const url = `${baseUrl}${canonicalUri}?${finalQuery}`;

  return {
    url,
    bucket: config.bucket,
    key: options.key,
    expiresIn: options.expiresIn
  };
}
