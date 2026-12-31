import { Module } from '@nestjs/common';

import { ImageProcessorService } from './image-processor.service.js';
import { MediaStorageService } from './media-storage.service.js';

@Module({
  providers: [
    ImageProcessorService,
    MediaStorageService,
  ],
  exports: [
    ImageProcessorService,
    MediaStorageService,
  ],
})
export class MediaModule {}