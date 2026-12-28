import { Module } from '@nestjs/common';
import { UsersRepository } from '../auth/users.repository';
import { SearchController } from './search.controller';
import { SearchRepository } from './search.repository';
import { SearchService } from './search.service';

@Module({
  controllers: [SearchController],
  providers: [SearchService, SearchRepository, UsersRepository],
  exports: [SearchService],
})
export class SearchModule {}
