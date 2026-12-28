import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  AllergyDto,
  AllergyInput,
  ConditionDto,
  ConditionInput,
  ProfileBasics,
  ProfileDto,
} from '@consilium/shared';
import { ApiException } from '../../common/errors/api.exception';
import type { AllergyRow, ConditionRow } from '../../db/schema';
import { DocumentsRepository } from '../documents/documents.repository';
import { ProfileRepository } from './profile.repository';
import { suggestConditions } from './suggestions';

@Injectable()
export class ProfileService {
  constructor(
    private readonly repository: ProfileRepository,
    private readonly documents: DocumentsRepository,
  ) {}

  async get(userId: string): Promise<ProfileDto> {
    const [profile, conditions, allergies, diagnoses] = await Promise.all([
      this.repository.find(userId),
      this.repository.listConditions(userId),
      this.repository.listAllergies(userId),
      this.repository.diagnoses(userId),
    ]);
    return {
      birthDate: profile?.birthDate ?? null,
      sex: profile?.sex ?? null,
      heightCm: profile?.heightCm ?? null,
      bloodType: profile?.bloodType ?? null,
      conditions: conditions.map(toCondition),
      allergies: allergies.map(toAllergy),
      suggestions: suggestConditions(
        diagnoses,
        conditions,
        profile?.dismissedSuggestions ?? [],
      ),
    };
  }

  async save(userId: string, basics: ProfileBasics): Promise<ProfileDto> {
    await this.repository.save(userId, basics);
    return this.get(userId);
  }

  dismissSuggestion(userId: string, key: string): Promise<void> {
    return this.repository.dismiss(userId, key);
  }

  async addCondition(
    userId: string,
    input: ConditionInput,
  ): Promise<ConditionDto> {
    await this.requireOwnSource(userId, input);
    return toCondition(
      found(await this.repository.addCondition(userId, input)),
    );
  }

  async updateCondition(
    userId: string,
    id: string,
    input: ConditionInput,
  ): Promise<ConditionDto> {
    await this.requireOwnSource(userId, input);
    return toCondition(
      found(await this.repository.updateCondition(userId, id, input)),
    );
  }

  async deleteCondition(userId: string, id: string): Promise<void> {
    found((await this.repository.deleteCondition(userId, id)) || undefined);
  }

  async addAllergy(userId: string, input: AllergyInput): Promise<AllergyDto> {
    return toAllergy(found(await this.repository.addAllergy(userId, input)));
  }

  async updateAllergy(
    userId: string,
    id: string,
    input: AllergyInput,
  ): Promise<AllergyDto> {
    return toAllergy(
      found(await this.repository.updateAllergy(userId, id, input)),
    );
  }

  async deleteAllergy(userId: string, id: string): Promise<void> {
    found((await this.repository.deleteAllergy(userId, id)) || undefined);
  }

  /** A source must be the user's own document. */
  private async requireOwnSource(
    userId: string,
    { sourceDocumentId }: ConditionInput,
  ): Promise<void> {
    if (sourceDocumentId) {
      found(await this.documents.findById(userId, sourceDocumentId));
    }
  }
}

function found<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'Not found');
  }
  return value;
}

function toCondition(row: ConditionRow): ConditionDto {
  const { id, name, status, sinceYear, icd10Code, sourceDocumentId } = row;
  return { id, name, status, sinceYear, icd10Code, sourceDocumentId };
}

function toAllergy(row: AllergyRow): AllergyDto {
  const { id, substance, reaction, severity } = row;
  return { id, substance, reaction, severity };
}
