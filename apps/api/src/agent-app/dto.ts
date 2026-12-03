import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min, ValidateIf,
} from 'class-validator';

export class RegisterDeviceDto {
  // Expo push token: ExponentPushToken[...] (or ExpoPushToken[...]).
  @IsString()
  @Length(10, 255)
  @Matches(/^Expo(nent)?PushToken\[[^\]]+\]$/, { message: 'pushToken is not an Expo push token' })
  pushToken!: string;

  @IsIn(['android', 'ios'])
  platform!: string;

  @IsOptional()
  @IsString()
  @Length(1, 32)
  appVersion?: string;
}

export class RemoveDeviceDto {
  @IsString()
  @Length(10, 255)
  pushToken!: string;
}

export class ListQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50)
  pageSize?: number;
}

export class MarkReadDto {
  // Either all of them, or these ids.
  @IsOptional()
  @IsIn([true])
  all?: true;

  @ValidateIf((o: MarkReadDto) => !o.all)
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  ids?: string[];
}

export class KioskUnlockDto {
  @IsString()
  @Matches(/^\d{4,8}$/, { message: 'The supervisor PIN is 4 to 8 digits' })
  pin!: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  terminal?: string;
}

export class SetKioskPinDto {
  @IsString()
  @Matches(/^\d{6,8}$/, { message: 'The supervisor PIN must be 6 to 8 digits' })
  pin!: string;
}

export class AgentMessageDto {
  @IsString()
  @Length(3, 120)
  title!: string;

  @IsString()
  @Length(3, 1000)
  body!: string;

  // Only agents registered in this state; all agents when left out.
  @IsOptional()
  @Matches(/^[A-Z]{2,4}$/)
  stateCode?: string;
}

export class AppErrorDto {
  @IsString()
  @Length(1, 500)
  message!: string;

  @IsOptional()
  @IsString()
  @Length(0, 4000)
  stack?: string;

  @IsOptional()
  @IsString()
  @Length(1, 32)
  appVersion?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  updateId?: string;

  @IsOptional()
  @IsBoolean()
  fatal?: boolean;
}
