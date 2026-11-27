import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongoSchema } from 'mongoose';

// Monetary amounts are decimal128. No balance field is ever directly edited.
@Schema({ collection: 'journal_entries', timestamps: true })
export class JournalEntry {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true }) sourceType: string;
  @Prop({ required: true }) sourceId: string;
  @Prop({ required: true }) postingKey: string;
  @Prop({ required: true }) entryDate: Date;
  @Prop({ enum: ['posted', 'reversed'], default: 'posted' }) status: string;
  @Prop({ type: String, default: null }) reversalOfId?: string | null;
  @Prop({ required: true }) currency: string;
  @Prop({ type: MongoSchema.Types.Decimal128, required: true })
  totalDebit: string;
  @Prop({ type: MongoSchema.Types.Decimal128, required: true })
  totalCredit: string;
}
export const JournalEntrySchema = SchemaFactory.createForClass(JournalEntry);
JournalEntrySchema.index({ businessId: 1, postingKey: 1 }, { unique: true });

@Schema({ collection: 'journal_lines', timestamps: true })
export class JournalLine {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true, index: true }) journalId: string;
  @Prop({ type: String, default: null, index: true }) branchId?: string | null;
  @Prop({ type: String, default: null }) costCenterId?: string | null;
  @Prop({ required: true }) accountId: string;
  @Prop({ required: true, min: 1 }) lineNo: number;
  @Prop({ type: MongoSchema.Types.Decimal128, required: true }) debit: string;
  @Prop({ type: MongoSchema.Types.Decimal128, required: true }) credit: string;
  @Prop({ default: '' }) memo: string;
}
export const JournalLineSchema = SchemaFactory.createForClass(JournalLine);
JournalLineSchema.index(
  { businessId: 1, journalId: 1, lineNo: 1 },
  { unique: true },
);
JournalLineSchema.index({ businessId: 1, accountId: 1, branchId: 1 });
