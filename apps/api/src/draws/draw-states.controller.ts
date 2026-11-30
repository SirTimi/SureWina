import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AdminRole } from '@prisma/client';
import { IsBoolean, IsString, Length } from 'class-validator';

import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRoleGuard } from '../admin-auth/guards/admin-role.guard';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/guards/current-admin.decorator';
import { AdminJwtPayload } from '../admin-auth/admin-auth.types';
import { DrawStatesService } from './draw-states.service';

class SetStateDto {
  @IsBoolean() active!: boolean;
  @IsString() @Length(10, 500) reason!: string;
}

// The states SureWina runs draws in. Viewing: operations, finance and
// compliance. Switching on or off: Super Admin only (checked in the service).
@Controller('admin/draw-states')
@UseGuards(AdminJwtGuard, AdminRoleGuard)
@AdminRoles(AdminRole.OPERATOR, AdminRole.FINANCE_OFFICER, AdminRole.COMPLIANCE_OFFICER)
export class DrawStatesController {
  constructor(private readonly states: DrawStatesService) {}

  @Get()
  list() {
    return this.states.listForAdmin();
  }

  @Post(':stateCode')
  set(@Param('stateCode') stateCode: string, @Body() dto: SetStateDto, @CurrentAdmin() admin: AdminJwtPayload) {
    return this.states.setActive(stateCode, dto.active, dto.reason, admin);
  }
}
