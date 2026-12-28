import { env } from '../config/env';
import { logger } from '../config/logger';
import { userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/ApiError';
import { canSendMail, sendMail } from '../utils/mailer';
import { VERIFY_TOKEN_HOURS, readVerifyToken, signVerifyToken } from '../utils/verifyEmailToken';

/** Sends in the background: a slow or failing provider must not break sign-up. */
export function sendVerificationEmail(user: { id: string; email: string }) {
  if (!canSendMail()) return;
  const link = `${env.CLIENT_URL}/verify-email#token=${signVerifyToken(user.id, user.email)}`;
  void sendMail({
    to: user.email,
    subject: 'Verify your Fixora email',
    text: `Open this link to confirm your email address. It expires in ${VERIFY_TOKEN_HOURS} hours.\n\n${link}\n\nIf you did not create a Fixora account, do not open the link; you can ignore this email.`,
  }).catch((err) => logger.error({ err, userId: user.id }, 'Verification email failed'));
}

export const emailVerificationService = {
  async resend(userId: string) {
    if (!canSendMail()) throw new ApiError(503, 'Email verification is not available yet.', 'EMAIL_DISABLED');
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.unauthorized();
    if (!user.emailVerifiedAt) sendVerificationEmail(user);
  },

  /** Opening a valid link twice is fine: the second call changes nothing and still succeeds. */
  async verify(token: string) {
    const claim = readVerifyToken(token);
    const user = claim ? await userRepository.findById(claim.userId) : null;
    if (!claim || !user || user.email !== claim.email) {
      throw ApiError.badRequest('This verification link is invalid or has expired. Sign in to request a new one.');
    }
    if (!user.emailVerifiedAt) await userRepository.markEmailVerified(user.id, claim.email);
  },
};
