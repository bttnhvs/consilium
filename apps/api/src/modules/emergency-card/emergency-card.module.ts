import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Module,
  Post,
  StreamableFile,
} from '@nestjs/common';
import {
  type EmergencyCardDto,
  type EmergencyExport,
  emergencyExportSchema,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { AllowInDemo } from '../demo/demo.guard';
import { dayOf } from '../conversations/day';
import { ProfileModule } from '../profile/profile.module';
import { ProfileService } from '../profile/profile.service';
import { emergencyCard } from './emergency-card';
import { emergencyPdf } from './emergency-pdf';

@Controller()
export class EmergencyCardController {
  constructor(
    private readonly profile: ProfileService,
    private readonly clock: Clock,
  ) {}

  @Get('emergency-card')
  async card(@CurrentAuth() { user }: RequestAuth): Promise<EmergencyCardDto> {
    return emergencyCard(
      await this.profile.get(user.id),
      dayOf(this.clock.now()),
    );
  }

  /** Made on request and sent once; nothing of it is kept. */
  @AllowInDemo()
  @Post('export/emergency-card')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async pdf(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(emergencyExportSchema)) body: EmergencyExport,
  ): Promise<StreamableFile> {
    const pdf = await emergencyPdf(await this.card(auth), body);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: 'attachment; filename="consilium-emergency-card.pdf"',
      length: pdf.length,
    });
  }
}

@Module({
  imports: [ProfileModule],
  controllers: [EmergencyCardController],
  providers: [Clock],
})
export class EmergencyCardModule {}
