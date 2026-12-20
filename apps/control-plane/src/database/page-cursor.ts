import { BadRequestException } from '@nestjs/common';

export interface PageCursor {
  createdAt: string;
  id: string;
}

export function parsePageLimit(value?: string): number {
  const limit = value === undefined ? 25 : Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException('Invalid page limit');
  }
  return limit;
}

export function encodePageCursor(cursor: PageCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function decodePageCursor(value?: string): PageCursor | null {
  if (value === undefined) return null;
  try {
    if (value.length > 512) throw new Error();
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (
      typeof parsed !== 'object' || parsed === null ||
      !('createdAt' in parsed) || typeof parsed.createdAt !== 'string' ||
      !('id' in parsed) || typeof parsed.id !== 'string' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(parsed.createdAt) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(parsed.id)
    ) throw new Error();
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    throw new BadRequestException('Invalid page cursor');
  }
}
