import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  type DocumentFileDto,
  type PublicShareDto,
  type ShareCreatedDto,
  type ShareInput,
  shareInputSchema,
  type SharesDto,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { Public } from '../auth/public.decorator';
import { DocumentsModule } from '../documents/documents.module';
import { SharesRepository } from './shares.repository';
import { SharesService } from './shares.service';

@Controller('shares')
export class SharesController {
  constructor(private readonly shares: SharesService) {}

  @Get()
  list(@CurrentAuth() { user }: RequestAuth): Promise<SharesDto> {
    return this.shares.list(user.id);
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  create(
    @CurrentAuth() { user }: RequestAuth,
    @Body(new ZodValidationPipe(shareInputSchema)) body: ShareInput,
  ): Promise<ShareCreatedDto> {
    return this.shares.create(user.id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @CurrentAuth() { user }: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.shares.revoke(user.id, id);
  }
}

/** Without signing in: the token is the permission. */
@Public()
@UseGuards(ThrottlerGuard)
@Throttle({ default: { ttl: 60_000, limit: 60 } })
@Controller('public/shares')
export class PublicSharesController {
  constructor(private readonly shares: SharesService) {}

  @Get(':token')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex')
  open(@Param('token') token: string): Promise<PublicShareDto> {
    return this.shares.open(token);
  }

  @Get(':token/documents/:id/file')
  @Header('Cache-Control', 'private, no-store')
  file(
    @Param('token') token: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DocumentFileDto> {
    return this.shares.file(token, id);
  }
}

@Module({
  imports: [DocumentsModule],
  controllers: [SharesController, PublicSharesController],
  providers: [SharesService, SharesRepository, Clock],
})
export class SharesModule {}
