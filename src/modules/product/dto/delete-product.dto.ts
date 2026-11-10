import { IsNotEmpty, IsString } from 'class-validator';

export class DeleteProductDto {
  @IsString()
  @IsNotEmpty()
  product_id: string;
}
