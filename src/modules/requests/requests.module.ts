import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EmployeeRequest, EmployeeRequestSchema } from './request.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: EmployeeRequest.name, schema: EmployeeRequestSchema },
    ]),
  ],
})
export class RequestsModule {}
