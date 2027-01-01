import { Injectable } from '@nestjs/common';
import type {
  SymptomInput,
  SymptomSavedDto,
  SymptomsDto,
} from '@consilium/shared';
import { detectUrgent } from '../../agents/safety/emergency';
import { found } from '../../common/errors/found';
import { SymptomsRepository } from './symptoms.repository';

@Injectable()
export class SymptomsService {
  constructor(private readonly repository: SymptomsRepository) {}

  async list(userId: string): Promise<SymptomsDto> {
    return { items: await this.repository.list(userId) };
  }

  async add(userId: string, input: SymptomInput): Promise<SymptomSavedDto> {
    await this.repository.add(userId, clean(input));
    return { urgent: detectUrgent(input.text) };
  }

  async update(
    userId: string,
    id: string,
    input: SymptomInput,
  ): Promise<SymptomSavedDto> {
    found(await this.repository.update(userId, id, clean(input)));
    return { urgent: detectUrgent(input.text) };
  }

  async delete(userId: string, id: string): Promise<void> {
    found(await this.repository.delete(userId, id));
  }
}

const clean = (input: SymptomInput): SymptomInput => ({
  ...input,
  tags: [...new Set(input.tags)],
});
