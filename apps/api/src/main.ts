import 'reflect-metadata';

import { ConfigService } from '@nestjs/config';
import { createApp } from './bootstrap.js';

async function bootstrap(): Promise<void> {
  const app = await createApp();
  const configService = app.get(ConfigService);

  const port = configService.getOrThrow<number>('PORT');

  await app.listen(port, '0.0.0.0');
}

await bootstrap();