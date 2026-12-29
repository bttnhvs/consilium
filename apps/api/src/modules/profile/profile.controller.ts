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
  Put,
} from '@nestjs/common';
import {
  type AllergyDto,
  type AllergyInput,
  allergyInputSchema,
  type ConditionDto,
  type ConditionInput,
  conditionInputSchema,
  type DismissSuggestion,
  dismissSuggestionSchema,
  type MedicationDto,
  type MedicationInput,
  medicationInputSchema,
  type ProfileBasics,
  profileBasicsSchema,
  type ProfileDto,
} from '@consilium/shared';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { ProfileService } from './profile.service';

@Controller()
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get('profile')
  get(@CurrentAuth() auth: RequestAuth): Promise<ProfileDto> {
    return this.profile.get(auth.user.id);
  }

  @Put('profile')
  save(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(profileBasicsSchema)) body: ProfileBasics,
  ): Promise<ProfileDto> {
    return this.profile.save(auth.user.id, body);
  }

  @Post('profile/suggestions/dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  dismiss(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(dismissSuggestionSchema))
    body: DismissSuggestion,
  ): Promise<void> {
    return this.profile.dismissSuggestion(auth.user.id, body.key);
  }

  @Post('conditions')
  addCondition(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(conditionInputSchema)) body: ConditionInput,
  ): Promise<ConditionDto> {
    return this.profile.addCondition(auth.user.id, body);
  }

  @Put('conditions/:id')
  updateCondition(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(conditionInputSchema)) body: ConditionInput,
  ): Promise<ConditionDto> {
    return this.profile.updateCondition(auth.user.id, id, body);
  }

  @Delete('conditions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteCondition(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.profile.deleteCondition(auth.user.id, id);
  }

  @Post('allergies')
  addAllergy(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(allergyInputSchema)) body: AllergyInput,
  ): Promise<AllergyDto> {
    return this.profile.addAllergy(auth.user.id, body);
  }

  @Put('allergies/:id')
  updateAllergy(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(allergyInputSchema)) body: AllergyInput,
  ): Promise<AllergyDto> {
    return this.profile.updateAllergy(auth.user.id, id, body);
  }

  @Delete('allergies/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAllergy(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.profile.deleteAllergy(auth.user.id, id);
  }

  @Post('medications')
  addMedication(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(medicationInputSchema)) body: MedicationInput,
  ): Promise<MedicationDto> {
    return this.profile.addMedication(auth.user.id, body);
  }

  @Put('medications/:id')
  updateMedication(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(medicationInputSchema)) body: MedicationInput,
  ): Promise<MedicationDto> {
    return this.profile.updateMedication(auth.user.id, id, body);
  }

  @Delete('medications/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMedication(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.profile.deleteMedication(auth.user.id, id);
  }
}
