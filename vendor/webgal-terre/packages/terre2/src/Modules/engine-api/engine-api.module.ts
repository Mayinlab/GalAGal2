import { Global, Module } from '@nestjs/common';
import { EngineApiBridge } from './engine-api.bridge';

@Global()
@Module({
  providers: [EngineApiBridge],
  exports: [EngineApiBridge],
})
export class EngineApiModule {}
