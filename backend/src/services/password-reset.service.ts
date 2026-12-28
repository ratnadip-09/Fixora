import bcrypt from 'bcrypt';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/ApiError';
import { canSendMail, sendMail } from '../utils/mailer';
import {
  RESET_TOKEN_MINUTES,
  isValidResetToken,
  readResetTokenUser,
  signResetToken,
} from '../utils/passwordResetToken';
import { BCRYPT_ROUNDS } from './auth.service';

const invalidLink = () => ApiError.badRequest('This reset link is invalid or has expired. Request a new one.');

export const passwordResetService = {
  /** Never reveals whether the email belongs to an account. */
  async request(email: string) {
    if (!canSendMail()) {
      throw new ApiError(503, 'Password reset by email is not available yet.', 'EMAIL_DISABLED');
    }
    const user = await userRepository.findByEmail(email);
    if (!user || user.status === 'SUSPENDED') return;

    // The token sits after "#", so it is never sent to the web server or written to its logs.
    const link = `${env.CLIENT_URL}/reset-password#token=${signResetToken(user.id, user.passwordHash)}`;
    // Not awaited: waiting for the provider would make known emails answer more slowly.
    void sendMail({
      to: user.email,
      subject: 'Reset your Fixora password',
      text: `Open this link to choose a new password. It works once and expires in ${RESET_TOKEN_MINUTES} minutes.\n\n${link}\n\nIf you did not ask for this, ignore this email. Your password has not changed.`,
    }).catch((err) => logger.error({ err, userId: user.id }, 'Password reset email failed'));
  },

  /** Sets the new password and signs out every device. */
  async reset(token: string, newPassword: string) {
    const userId = readResetTokenUser(token);
    const user = userId ? await userRepository.findById(userId) : null;
    if (!user || user.status === 'SUSPENDED' || !isValidResetToken(token, user.passwordHash)) throw invalidLink();

    const hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    // Conditional on the old hash, so two simultaneous uses of one link cannot both succeed.
    const { count } = await userRepository.replacePassword(
      user.id,
      user.passwordHash,
      hash,
      user.emailVerifiedAt ?? new Date(), // using an emailed link proves the address
    );
    if (count !== 1) throw invalidLink();
  },
};
