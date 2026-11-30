import { Controller, Get, Param, Query } from '@nestjs/common';
import { DrawsService } from './draws.service';
import { DrawStatesService } from './draw-states.service';

@Controller('draws')
export class DrawsController {
  constructor(
    private readonly drawsService: DrawsService,
    private readonly drawStates: DrawStatesService,
  ) {}

  // ?state=LAG: only that state's draws (and any national draws).
  @Get('active')
  listActive(@Query('state') state?: string) {
    return this.drawsService.listActive(state && /^[A-Za-z]{2,3}$/.test(state) ? state : undefined);
  }

  // The states a buyer can choose; empty while draws are national.
  @Get('states')
  states() {
    return this.drawStates.activeStates();
  }

  @Get(':drawCode')
  getByCode(@Param('drawCode') drawCode: string) {
    return this.drawsService.getByCode(drawCode);
  }
}