import type { TranscribedPage } from '../steps';

/** Page texts in tags, so the model can cite pages and tell data from rules. */
export function pagesAsDocument(
  pages: Pick<TranscribedPage, 'pageNo' | 'text'>[],
): string {
  return pages
    .map((page) => `<page number="${page.pageNo}">\n${page.text}\n</page>`)
    .join('\n');
}

export const SUMMARY_LANGUAGE: Record<string, string> = {
  hu: 'Hungarian',
  en: 'English',
};
