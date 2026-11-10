import { IsNotEmpty, IsString } from 'class-validator';

export class GetProductListDto {
  @IsString()
  @IsNotEmpty()
  page: string;

  @IsString()
  @IsNotEmpty()
  size: string;
}
