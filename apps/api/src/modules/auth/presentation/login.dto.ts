import { IsString, Length, MaxLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @Length(3, 254)
  identifier!: string;

  @IsString()
  @Length(1, 128)
  @MaxLength(128)
  password!: string;
}
