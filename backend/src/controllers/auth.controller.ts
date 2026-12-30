import type { CookieOptions, Response } from 'express';
import { env, isProd } from '../config/env';
import { authService } from '../services/auth.service';
import { emailVerificationService } from '../services/email-verification.service';
import { passwordResetService } from '../services/password-reset.service';
import { asyncHandler } from '../utils/asyncHandler';

const REFRESH_COOKIE = 'fixora_rt';

// Frontend (Vercel) and API (Render) live on different sites in production,
// so the cookie must be SameSite=None; Secure there. httpOnly keeps it away from JS (XSS).
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'lax',
  path: '/api/auth',
};

const setRefreshCookie = (res: Response, token: string) =>
  res.cookie(REFRESH_COOKIE, token, {
    ...cookieOptions,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });

export const authController = {
  register: asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.register(req.body, req.get('user-agent'));
    setRefreshCookie(res, refreshToken);
    res.status(201).json({ user, accessToken });
  }),

  login: asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.login(req.body, req.get('user-agent'));
    setRefreshCookie(res, refreshToken);
    res.json({ user, accessToken });
  }),

  refresh: asyncHandler(async (req, res) => {
    const cookieToken = req.cookies?.[REFRESH_COOKIE];
    if (!cookieToken) {
      res.json({ user: null, accessToken: null });
      return;
    }

    const { user, accessToken, refreshToken } = await authService.refresh(cookieToken);
    if (refreshToken) setRefreshCookie(res, refreshToken); // none: a parallel request is setting it
    res.json({ user, accessToken });
  }),

  logout: asyncHandler(async (req, res) => {
    await authService.logout(req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
    res.status(204).end();
  }),

  changePassword: asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.changePassword(
      req.auth!.userId,
      req.body.currentPassword,
      req.body.newPassword,
      req.get('user-agent'),
    );
    setRefreshCookie(res, refreshToken);
    res.json({ user, accessToken });
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    await passwordResetService.request(req.body.email);
    res.json({ message: 'If an account exists for that email, a reset link is on its way.' });
  }),

  resetPassword: asyncHandler(async (req, res) => {
    await passwordResetService.reset(req.body.token, req.body.newPassword);
    res.status(204).end();
  }),

  verifyEmail: asyncHandler(async (req, res) => {
    await emailVerificationService.verify(req.body.token);
    res.status(204).end();
  }),

  resendVerification: asyncHandler(async (req, res) => {
    await emailVerificationService.resend(req.auth!.userId);
    res.json({ message: 'If your email still needs verification, a new link is on its way.' });
  }),

  me: asyncHandler(async (req, res) => {
    res.json({ user: await authService.me(req.auth!.userId) });
  }),
};
