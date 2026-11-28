import { Global, Module } from '@nestjs/common';
import { ReferenceService } from './reference.service.js';
import { ReferenceResolutionGuard } from './reference-resolution.guard.js';

@Global()
@Module({ providers: [ReferenceService, ReferenceResolutionGuard], exports: [ReferenceService, ReferenceResolutionGuard] })
export class ReferenceModule {}
