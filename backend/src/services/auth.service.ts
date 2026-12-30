import bcrypt from 'bcrypt';
import { userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/ApiError';
import { signAccessToken, verifyRefreshToken } from '../utils/jwt';
import { canSendMail } from '../utils/mailer';
import type { LoginInput, RegisterInput } from '../validators/auth.validators';
import { sendVerificationEmail } from './email-verification.service';
import { sessionService } from './session.service';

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

const accessTokenFor = (user: Pick<UserRecord, 'id' | 'role'>) => signAccessToken({ sub: user.id, role: user.role });

async function signIn(user: UserRecord, userAgent?: string) {
  const refreshToken = await sessionService.start(user, userAgent);
  return { user: toPublicUser(user), accessToken: accessTokenFor(user), refreshToken };
}

function assertActive(user: UserRecord) {
  if (user.status === 'SUSPENDED') {
    throw ApiError.forbidden('This account has been suspended. Contact support for help.');
  }
}

export const authService = {
  async register(input: RegisterInput, userAgent?: string) {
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
    return signIn(user, userAgent);
  },

  async login(input: LoginInput, userAgent?: string) {
    const user = await userRepository.findByEmail(input.email);
    const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw ApiError.unauthorized('Incorrect email or password');
    assertActive(user);
    return signIn(user, userAgent);
  },

  /** Rotates the refresh token and returns a fresh access token. */
  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) throw ApiError.unauthorized();
    const payload = verifyRefreshToken(refreshToken);
    const user = await userRepository.findById(payload.sub);
    if (!user || user.tokenVersion !== payload.tv) throw ApiError.unauthorized('Session expired. Please sign in again.');
    assertActive(user);
    const next = await sessionService.rotate(refreshToken, payload);
    return { user: toPublicUser(user), accessToken: accessTokenFor(user), refreshToken: next };
  },

  /** Signs out this device only. */
  async logout(refreshToken: string | undefined) {
    if (!refreshToken) return;
    try {
      await sessionService.end(refreshToken);
    } catch (e) {
      if (!(e instanceof ApiError)) throw e; // a database failure must not look like a successful sign-out
    }
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string, userAgent?: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.unauthorized();
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw ApiError.badRequest('Your current password is incorrect', [{ field: 'currentPassword', message: 'Incorrect password' }]);
    }
    const updated = await userRepository.updatePassword(userId, await bcrypt.hash(newPassword, BCRYPT_ROUNDS));
    await sessionService.endAll(userId);
    return signIn(updated, userAgent); // this device stays signed in
  },

  async me(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.unauthorized();
    assertActive(user);
    return toPublicUser(user);
  },
};
