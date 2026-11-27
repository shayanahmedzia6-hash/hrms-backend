import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { parseInput } from '../../common/http/parse-input.js';
import { PlatformGuard } from '../identity/guards.js';
import { PlatformService } from './platform.service.js';
import { adminInviteInput, createBranchInput, createBusinessInput, updateBusinessInput } from './platform.dto.js';

@Controller('platform')
@UseGuards(PlatformGuard)
export class PlatformController {
  constructor(private platform: PlatformService) {}

  @Get('businesses')
  list() { return this.platform.listBusinesses(); }

  @Post('businesses')
  create(@Body() body: unknown) { return this.platform.createBusiness(parseInput(createBusinessInput, body)); }

  @Get('businesses/:businessId')
  get(@Param('businessId') businessId: string) { return this.platform.getBusiness(businessId); }

  @Patch('businesses/:businessId')
  update(@Param('businessId') businessId: string, @Body() body: unknown) {
    return this.platform.updateBusiness(businessId, parseInput(updateBusinessInput, body));
  }

  @Get('businesses/:businessId/branches')
  branches(@Param('businessId') businessId: string) {
    return this.platform.listBranches({ businessId, branchIds: null });
  }

  @Post('businesses/:businessId/branches')
  addBranch(@Param('businessId') businessId: string, @Body() body: unknown) {
    return this.platform.addBranch(businessId, parseInput(createBranchInput, body));
  }

  @Post('businesses/:businessId/admin-invitations')
  adminInvite(@Param('businessId') businessId: string, @Body() body: unknown) {
    return this.platform.inviteBusinessAdmin(businessId, parseInput(adminInviteInput, body).adminEmail);
  }
}
