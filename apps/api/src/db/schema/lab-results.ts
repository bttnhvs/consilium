import type { Confidence, LabFlag } from '@consilium/shared';
import {
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { documents } from './documents';
import { users } from './users';

/**
 * Laboratory values of a document, rebuilt from its extraction. The value,
 * unit and range are in the unit of the trend; `printed_*` keep what the
 * document says. The date is the document's own (documents.document_date),
 * so a corrected date needs no copy here.
 */
export const labResults = pgTable(
  'lab_results',
  {
    id: id(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Order on the document, from 0. */
    position: integer('position').notNull(),
    /** Values with the same key form one trend. */
    analyteKey: text('analyte_key').notNull(),
    valueNum: doublePrecision('value_num'),
    /** Non-numeric result ("negatív"). */
    valueText: text('value_text'),
    unit: text('unit'),
    refLow: doublePrecision('ref_low'),
    refHigh: doublePrecision('ref_high'),
    flag: text('flag').$type<LabFlag>(),
    printedName: text('printed_name').notNull(),
    printedValue: doublePrecision('printed_value'),
    printedUnit: text('printed_unit'),
    pageNo: integer('page_no'),
    confidence: text('confidence').$type<Confidence>().notNull(),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('lab_results_document_position_key').on(
      t.documentId,
      t.position,
    ),
    index('lab_results_user_analyte_idx').on(t.userId, t.analyteKey),
  ],
);

export type LabResultRow = typeof labResults.$inferSelect;
export type NewLabResultRow = typeof labResults.$inferInsert;
