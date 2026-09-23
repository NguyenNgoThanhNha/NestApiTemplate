import { Injectable, Logger } from '@nestjs/common';
import { IEmailSender } from '../../application/common/interfaces/services.interface';

/** Dev: không gửi mail thật, chỉ ghi log (xem link reset mật khẩu trong console). */
@Injectable()
export class LoggingEmailSender extends IEmailSender {
  private readonly logger = new Logger('Email');

  async send(to: string, subject: string, htmlBody: string): Promise<void> {
    this.logger.log({ to, subject, body: htmlBody }, '[EMAIL]');
  }
}
