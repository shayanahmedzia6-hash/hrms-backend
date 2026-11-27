import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Account, AccountSchema } from './account.schema.js';
import {
  JournalEntry,
  JournalEntrySchema,
  JournalLine,
  JournalLineSchema,
} from './journal.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Account.name, schema: AccountSchema },
      { name: JournalEntry.name, schema: JournalEntrySchema },
      { name: JournalLine.name, schema: JournalLineSchema },
    ]),
  ],
})
export class FinanceModule {}
