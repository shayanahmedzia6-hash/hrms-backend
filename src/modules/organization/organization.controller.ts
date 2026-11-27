import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { parseInput } from '../../common/http/parse-input.js';
import { BusinessPermissionGuard, RequirePermission } from '../identity/guards.js';
import type { AuthenticatedRequest } from '../identity/auth.types.js';
import { createDepartmentInput, createEmployeeInput, linkAccountInput, objectId, transferEmployeeInput, updateEmployeeInput } from './organization.dto.js';
import { OrganizationService } from './organization.service.js';

@Controller('business/organization')
@UseGuards(BusinessPermissionGuard)
export class OrganizationController {
  constructor(private organization: OrganizationService) {}

  @Get('departments')
  @RequirePermission('organization.read')
  departments(@Req() req: AuthenticatedRequest) { return this.organization.listDepartments(req.accessScope!); }

  @Post('departments')
  @RequirePermission('organization.manage')
  createDepartment(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    return this.organization.createDepartment(req.accessScope!, parseInput(createDepartmentInput, body));
  }

  @Get('employees')
  @RequirePermission('organization.read')
  employees(@Req() req: AuthenticatedRequest, @Query('branchId') branchId?: string) {
    return this.organization.listEmployees(req.accessScope!, branchId ? parseInput(objectId, branchId) : undefined);
  }

  @Post('employees')
  @RequirePermission('organization.manage')
  createEmployee(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    return this.organization.createEmployee(req.accessScope!, parseInput(createEmployeeInput, body));
  }

  @Get('employees/:id')
  @RequirePermission('organization.read')
  employee(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.organization.getEmployee(req.accessScope!, parseInput(objectId, id));
  }

  @Patch('employees/:id')
  @RequirePermission('organization.manage')
  updateEmployee(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: unknown) {
    return this.organization.updateEmployee(req.accessScope!, parseInput(objectId, id), parseInput(updateEmployeeInput, body));
  }

  @Post('employees/:id/transfer')
  @RequirePermission('organization.manage')
  transfer(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: unknown) {
    return this.organization.transferEmployee(req.accessScope!, parseInput(objectId, id), req.actor.id, parseInput(transferEmployeeInput, body));
  }

  @Post('employees/:id/link-account')
  @RequirePermission('organization.manage')
  linkAccount(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: unknown) {
    return this.organization.linkAccount(req.accessScope!, parseInput(objectId, id), parseInput(linkAccountInput, body).userId);
  }

  @Get('employees/:id/transfers')
  @RequirePermission('organization.read')
  transfers(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.organization.transferHistory(req.accessScope!, parseInput(objectId, id));
  }
}
