import bcrypt from 'bcrypt';
import { userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/ApiError';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { canSendMail } from '../utils/mailer';
import type { LoginInput, RegisterInput } from '../validators/auth.validators';
import { sendVerificationEmail } from './email-verification.service';

export const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

type UserRecord = NonNullable<Awaited<ReturnType<typeof userRepository.findById>>>;

/** Strips secrets before anything leaves the service layer. */
export function toPublicUser(user: UserRecord) {
  const { passwordHash: _p, tokenVersion: _t, ...safe } = user;
  // Only ask for verification when an email can actually be sent.
  return { ...safe, emailVerificationPending: !user.emailVerifiedAt && canSendMail() };
}

function issueTokens(user: Pick<UserRecord, 'id' | 'role' | 'tokenVersion'>) {
  return {
    accessToken: signAccessToken({ sub: user.id, role: user.role }),
    refreshToken: signRefreshToken({ sub: user.id, tv: user.tokenVersion }),
  };
}

function assertActive(user: UserRecord) {
  if (user.status === 'SUSPENDED') {
    throw ApiError.forbidden('This account has been suspended. Contact support for help.');
  }
}

export const authService = {
  async register(input: RegisterInput) {
    if (await userRepository.findByEmail(input.email)) {
      throw ApiError.conflict('An account with this email already exists');
    }
    const user = await userRepository.create({
      email: input.email,
      name: input.name,
      phone: input.phone,
      role: input.role,
      businessName: input.businessName,
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
    });
    sendVerificationEmail(user);
    return { user: toPublicUser(user), ...issueTokens(user) };
  },

  async login(input: LoginInput) {
    const user = await userRepository.findByEmail(input.email);
    const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw ApiError.unauthorized('Incorrect email or password');
    assertActive(user);
    return { user: toPublicUser(user), ...issueTokens(user) };
  },

  /** Rotates the refresh token and returns a fresh access token. */
  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) throw ApiError.unauthorized();
    const payload = verifyRefreshToken(refreshToken);
    const user = await userRepository.findById(payload.sub);
    if (!user || user.tokenVersion !== payload.tv) throw ApiError.unauthorized('Session expired. Please sign in again.');
    assertActive(user);
    return { user: toPublicUser(user), ...issueTokens(user) };
  },

  /** Invalidates every refresh token for the user (all devices). */
  async logout(refreshToken: string | undefined) {
    if (!refreshToken) return;
    try {
      const payload = verifyRefreshToken(refreshToken);
      await userRepository.bumpTokenVersion(payload.sub);
    } catch {
      /* already invalid – nothing to revoke */
    }
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.unauthorized();
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw ApiError.badRequest('Your current password is incorrect', [{ field: 'currentPassword', message: 'Incorrect password' }]);
    }
    const updated = await userRepository.updatePassword(userId, await bcrypt.hash(newPassword, BCRYPT_ROUNDS));
    return { user: toPublicUser(updated), ...issueTokens(updated) }; // this device stays signed in
  },

  async me(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.unauthorized();
    assertActive(user);
    return toPublicUser(user);
  },
};
