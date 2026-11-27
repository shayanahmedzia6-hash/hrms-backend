import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ShiftTemplate,
  ShiftTemplateSchema,
  RawPunchEvent,
  RawPunchEventSchema,
} from './shift-template.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ShiftTemplate.name, schema: ShiftTemplateSchema },
      { name: RawPunchEvent.name, schema: RawPunchEventSchema },
    ]),
  ],
})
export class AttendanceModule {}
