import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class GetUserListDto {
  @IsOptional()
  @IsString()
  username?: string;

  @IsOptional()
  @IsString()
  nickname?: string;

  @IsOptional()
  @IsString()
  sex?: string;

  @IsOptional()
  @IsString()
  create_time_start?: string;

  @IsOptional()
  @IsString()
  create_time_end?: string;

  @IsString()
  @IsNotEmpty()
  page: string;

  @IsString()
  @IsNotEmpty()
  size: string;
}
