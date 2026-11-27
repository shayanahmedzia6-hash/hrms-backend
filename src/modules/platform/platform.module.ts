import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Business, BusinessSchema } from './business.schema.js';
import { Branch, BranchSchema } from './branch.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Business.name, schema: BusinessSchema },
      { name: Branch.name, schema: BranchSchema },
    ]),
  ],
})
export class PlatformModule {}
