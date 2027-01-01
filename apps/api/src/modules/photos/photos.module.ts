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
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  MAX_UPLOAD_BYTES,
  type PhotoSavedDto,
  type PhotoSeriesDetailDto,
  type PhotoSeriesListDto,
  type PhotoUpload,
  photoUploadSchema,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ApiException } from '../../common/errors/api.exception';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { Public } from '../auth/public.decorator';
import { PhotosRepository } from './photos.repository';
import { type PhotoSize, PhotosService } from './photos.service';

const sizes = { full: 'full', thumb: 'thumb' } as const;

@Controller()
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Get('photo-series')
  list(@CurrentAuth() auth: RequestAuth): Promise<PhotoSeriesListDto> {
    return this.photos.list(auth.user.id);
  }

  @Get('photo-series/:id')
  get(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PhotoSeriesDetailDto> {
    return this.photos.get(auth.user.id, id);
  }

  @Post('photos')
  @UseInterceptors(
    // In memory only, and encrypted before it is stored.
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    }),
  )
  add(
    @CurrentAuth() auth: RequestAuth,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body(new ZodValidationPipe(photoUploadSchema)) body: PhotoUpload,
  ): Promise<PhotoSavedDto> {
    if (!file) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'bad_request',
        'Photo missing',
      );
    }
    return this.photos.add(auth.user.id, file.buffer, body);
  }

  @Delete('photos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.photos.delete(auth.user.id, id);
  }

  /** Public route: the signed token is the authorisation (see documents). */
  @Public()
  @Get('photos/:id/:size')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async content(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('size', new ParseEnumPipe(sizes)) size: PhotoSize,
    @Query('token') token: string | undefined,
  ): Promise<StreamableFile> {
    const image = await this.photos.content(id, size, token ?? '');
    return new StreamableFile(image, {
      type: 'image/jpeg',
      length: image.length,
    });
  }
}

@Module({
  controllers: [PhotosController],
  providers: [PhotosService, PhotosRepository, Clock],
  exports: [PhotosRepository],
})
export class PhotosModule {}
