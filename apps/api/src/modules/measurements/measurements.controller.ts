import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  type BatchResultDto,
  type DevicesDto,
  type ImportOptions,
  importOptionsSchema,
  type ImportPreviewDto,
  type ImportResultDto,
  MAX_IMPORT_BYTES,
  type MeasurementBatch,
  measurementBatchSchema,
  type MeasurementsDto,
  type MeasurementSeriesDto,
  type MeasurementSeriesQuery,
  measurementSeriesQuerySchema,
  type MeasurementsOverviewDto,
  type MeasurementsQuery,
  measurementsQuerySchema,
  type ReadingInput,
  readingInputSchema,
} from '@consilium/shared';
import { ApiException } from '../../common/errors/api.exception';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { type ImportFile, MeasurementsService } from './measurements.service';

// The file stays in memory and is never stored.
const importInterceptor = FileInterceptor('file', {
  limits: { fileSize: MAX_IMPORT_BYTES, files: 1 },
  defParamCharset: 'utf8',
});

/** Every change of a column asks for a new preview. */
const IMPORT_RATE = { default: { limit: 60, ttl: 60_000 } };

@Controller()
export class MeasurementsController {
  constructor(private readonly measurements: MeasurementsService) {}

  @Get('measurements')
  list(
    @CurrentAuth() auth: RequestAuth,
    @Query(new ZodValidationPipe(measurementsQuerySchema))
    query: MeasurementsQuery,
  ): Promise<MeasurementsDto> {
    return this.measurements.list(auth.user.id, query.kind, query.days);
  }

  @Get('measurements/series')
  series(
    @CurrentAuth() auth: RequestAuth,
    @Query(new ZodValidationPipe(measurementSeriesQuerySchema))
    { kind, from, to }: MeasurementSeriesQuery,
  ): Promise<MeasurementSeriesDto> {
    return this.measurements.series(auth.user.id, {
      kind,
      from: new Date(from),
      to: new Date(to),
    });
  }

  @Get('measurements/overview')
  overview(@CurrentAuth() auth: RequestAuth): Promise<MeasurementsOverviewDto> {
    return this.measurements.overview(auth.user.id);
  }

  @Post('measurements')
  @HttpCode(HttpStatus.NO_CONTENT)
  add(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(readingInputSchema)) body: ReadingInput,
  ): Promise<void> {
    return this.measurements.add(auth.user.id, body);
  }

  /** The Android app sends what it read from Health Connect. */
  @Post('measurements/batch')
  @HttpCode(HttpStatus.OK)
  batch(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(measurementBatchSchema)) body: MeasurementBatch,
  ): Promise<BatchResultDto> {
    return this.measurements.sync(auth.user.id, body);
  }

  @Post('measurements/import/preview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle(IMPORT_RATE)
  @UseInterceptors(importInterceptor)
  previewImport(
    @CurrentAuth() auth: RequestAuth,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('options') options: unknown,
  ): Promise<ImportPreviewDto> {
    return this.measurements.previewImport(
      auth.user.id,
      importFile(file),
      importOptions(options),
    );
  }

  @Post('measurements/import')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle(IMPORT_RATE)
  @UseInterceptors(importInterceptor)
  import(
    @CurrentAuth() auth: RequestAuth,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('options') options: unknown,
  ): Promise<ImportResultDto> {
    return this.measurements.import(
      auth.user.id,
      importFile(file),
      importOptions(options),
    );
  }

  @Delete('measurements/imports/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeImport(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.measurements.removeImport(auth.user.id, id);
  }

  @Delete('measurements/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.measurements.remove(auth.user.id, id);
  }

  @Get('devices')
  devices(@CurrentAuth() auth: RequestAuth): Promise<DevicesDto> {
    return this.measurements.devices(auth.user.id);
  }

  @Delete('devices/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeDevice(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.measurements.removeDevice(auth.user.id, id);
  }
}

function importFile(file: Express.Multer.File | undefined): ImportFile {
  // A binary file (an .xlsx, for example) has zero bytes in it.
  const utf16 = file?.buffer[0] === 0xff && file.buffer[1] === 0xfe;
  if (!file || file.size === 0 || (!utf16 && file.buffer.includes(0))) {
    throw new ApiException(
      HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      'unsupported_file',
      'A CSV text file is expected',
    );
  }
  return { buffer: file.buffer, originalName: file.originalname };
}

/** Form fields are text: the options come as JSON. */
function importOptions(field: unknown): ImportOptions {
  let value: unknown = null;
  try {
    value = JSON.parse(String(field));
  } catch {
    // Refused by the schema below.
  }
  return new ZodValidationPipe(importOptionsSchema).transform(value);
}
