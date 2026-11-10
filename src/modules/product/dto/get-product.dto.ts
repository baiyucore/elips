import { IsNotEmpty, IsString } from 'class-validator';

export class GetProductDto {
  @IsString()
  @IsNotEmpty()
  product_id: string;
}