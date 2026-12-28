import { Controller, Get, Query } from '@nestjs/common';
import {
  type SearchQuery,
  searchQuerySchema,
  type SearchResultDto,
} from '@consilium/shared';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly service: SearchService) {}

  @Get()
  search(
    @CurrentAuth() auth: RequestAuth,
    @Query(new ZodValidationPipe(searchQuerySchema)) query: SearchQuery,
  ): Promise<SearchResultDto> {
    return this.service.search(auth.user.id, query);
  }
}
