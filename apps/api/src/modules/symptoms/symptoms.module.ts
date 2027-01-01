import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  type SymptomInput,
  symptomInputSchema,
  type SymptomSavedDto,
  type SymptomsDto,
} from '@consilium/shared';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { SymptomsRepository } from './symptoms.repository';
import { SymptomsService } from './symptoms.service';

@Controller('symptoms')
export class SymptomsController {
  constructor(private readonly symptoms: SymptomsService) {}

  @Get()
  list(@CurrentAuth() auth: RequestAuth): Promise<SymptomsDto> {
    return this.symptoms.list(auth.user.id);
  }

  @Post()
  add(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(symptomInputSchema)) body: SymptomInput,
  ): Promise<SymptomSavedDto> {
    return this.symptoms.add(auth.user.id, body);
  }

  @Put(':id')
  update(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(symptomInputSchema)) body: SymptomInput,
  ): Promise<SymptomSavedDto> {
    return this.symptoms.update(auth.user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.symptoms.delete(auth.user.id, id);
  }
}

@Module({
  controllers: [SymptomsController],
  providers: [SymptomsService, SymptomsRepository],
  exports: [SymptomsRepository],
})
export class SymptomsModule {}
