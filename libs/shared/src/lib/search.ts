import * as z from 'zod/mini';
import {
  type DocType,
  docTypeSchema,
  isoDateSchema,
  type Specialty,
  specialtySchema,
} from './documents';

export const SEARCH_QUERY_MAX_LENGTH = 200;

/** GET /search. Dates filter by document date, both ends included. */
export const searchQuerySchema = z.object({
  q: z
    .string()
    .check(z.trim(), z.minLength(1), z.maxLength(SEARCH_QUERY_MAX_LENGTH)),
  type: z.optional(docTypeSchema),
  specialty: z.optional(specialtySchema),
  from: z.optional(isoDateSchema),
  to: z.optional(isoDateSchema),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

/** A piece of a snippet; `match` pieces are the words that were searched. */
export interface SnippetPart {
  text: string;
  match: boolean;
}

/** One document with its best passage. */
export interface SearchHitDto {
  documentId: string;
  title: string;
  docType: DocType | null;
  specialty: Specialty | null;
  documentDate: string | null;
  institution: string | null;
  /** Page of the best passage; the viewer opens here. */
  page: number;
  snippet: SnippetPart[];
  /** words: contains a searched word; meaning: found by similarity only. */
  matchedBy: 'words' | 'meaning';
  /** Further matching passages in the same document. */
  moreMatches: number;
}

export interface SearchResultDto {
  /** words: no search by meaning this time (no consent or service down). */
  mode: 'hybrid' | 'words';
  items: SearchHitDto[];
  /** Hits per type before the type filter, for the filter chips. */
  countsByType: Partial<Record<DocType, number>>;
}
