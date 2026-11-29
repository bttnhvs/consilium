import { Injectable, type OnModuleInit } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * argon2id with the library defaults (64 MiB, 3 passes, 4 lanes), above the
 * OWASP minimum. The hash string carries its own parameters, so they can be
 * raised later without breaking existing hashes.
 */
@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash = '';

  async onModuleInit(): Promise<void> {
    // Used when the email is unknown, so both paths cost one verify.
    this.dummyHash = await argon2.hash('timing-equaliser-not-a-password');
  }

  hash(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  async verify(hash: string | undefined, password: string): Promise<boolean> {
    try {
      const ok = await argon2.verify(hash ?? this.dummyHash, password);
      return hash !== undefined && ok;
    } catch {
      return false;
    }
  }
}
