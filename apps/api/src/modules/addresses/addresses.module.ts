import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BuyerAddressesController } from './presentation/buyer-addresses.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [BuyerAddressesController],
})
export class AddressesModule {}
