import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { parseInput } from '../../common/http/parse-input.js';
import { BusinessPermissionGuard, RequirePermission } from '../identity/guards.js';
import type { AuthenticatedRequest } from '../identity/auth.types.js';
import { objectId } from '../organization/organization.dto.js';
import { assignShiftInput, createShiftInput } from './attendance.dto.js';
import { AttendanceService } from './attendance.service.js';

@Controller('business/attendance')
@UseGuards(BusinessPermissionGuard)
export class AttendanceController {
  constructor(private attendance: AttendanceService) {}

  @Get('shifts')
  @RequirePermission('attendance.read')
  listShifts(@Req() req: AuthenticatedRequest) { return this.attendance.listShifts(req.accessScope!); }

  @Post('shifts')
  @RequirePermission('attendance.manage')
  createShift(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    return this.attendance.createShift(req.accessScope!, parseInput(createShiftInput, body), req.actor.id);
  }

  @Patch('employees/:id/shift')
  @RequirePermission('attendance.manage')
  assignEmployee(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: unknown) {
    return this.attendance.assignEmployee(req.accessScope!, parseInput(objectId, id), parseInput(assignShiftInput, body).shiftTemplateId, req.actor.id);
  }

  @Patch('departments/:id/default-shift')
  @RequirePermission('attendance.manage')
  assignDepartment(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: unknown) {
    return this.attendance.assignDepartment(req.accessScope!, parseInput(objectId, id), parseInput(assignShiftInput, body).shiftTemplateId, req.actor.id);
  }
}
