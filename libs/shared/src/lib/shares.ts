import * as z from 'zod/mini';
import type { DocType } from './documents';

/** How long a link may live. */
export const shareDays = [1, 7, 30] as const;
export const SHARE_LABEL_MAX = 80;
export const MAX_DOCUMENTS_PER_SHARE = 50;

/** POST /shares */
export const shareInputSchema = z.object({
  documentIds: z
    .array(z.uuid())
    .check(z.minLength(1), z.maxLength(MAX_DOCUMENTS_PER_SHARE)),
  days: z.literal(shareDays),
  /** Who it is for; only the owner sees it. */
  label: z.nullable(
    z.string().check(z.trim(), z.minLength(1), z.maxLength(SHARE_LABEL_MAX)),
  ),
});
export type ShareInput = z.infer<typeof shareInputSchema>;

export interface ShareDto {
  id: string;
  label: string | null;
  /** Deleted documents are no longer here. */
  documents: { id: string; title: string }[];
  state: 'live' | 'expired' | 'revoked';
  expiresAt: string;
  openedCount: number;
}

/** GET /shares, newest first. */
export interface SharesDto {
  items: ShareDto[];
}

/** The only time the token leaves the server. */
export interface ShareCreatedDto {
  token: string;
  expiresAt: string;
}

/** GET /public/shares/:token, without signing in. */
export interface PublicShareDto {
  expiresAt: string;
  documents: {
    id: string;
    title: string;
    docType: DocType | null;
    documentDate: string | null;
    institution: string | null;
  }[];
}
