import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BuyerCartController } from './presentation/buyer-cart.controller.js';
import { CartService } from './application/cart.service.js';

@Module({
  imports: [AuthModule],
  controllers: [BuyerCartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
