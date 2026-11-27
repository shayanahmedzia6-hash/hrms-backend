import { Body, Controller, ForbiddenException, Get, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { parseInput } from '../../common/http/parse-input.js';
import { AuthService } from './auth.service.js';
import { acceptInvitationInput, changePasswordInput, loginInput, mfaActivateInput, mfaDisableInput, mfaSetupInput } from './auth.dto.js';
import { Public } from './guards.js';
import type { AuthenticatedRequest } from './auth.types.js';
import { MfaService } from './mfa.service.js';

const COOKIE = 'hrms_refresh';
const ROUTE_HINT = 'hrms_signed_in';
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

function cookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/api/v1/auth' };
}

// Navigation hint only. Not an authentication credential: all data access goes
// through JWT verification and the NestJS business/branch permission guards.
function setRouteHint(res: Response) {
  res.cookie(ROUTE_HINT, '1', { ...cookieOptions(), path: '/', maxAge: MAX_AGE });
}

function clearRouteHint(res: Response) {
  res.clearCookie(ROUTE_HINT, { ...cookieOptions(), path: '/' });
}

function refreshCookie(request: Request): string | undefined {
  const cookie = request.headers.cookie?.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${COOKIE}=`));
  return cookie?.slice(COOKIE.length + 1);
}

// Cookie-backed actions must originate from our browser frontend, not another site.
function requireTrustedOrigin(request: Request) {
  const allowed = (process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000').split(',').map((origin) => origin.trim());
  if (!request.headers.origin || !allowed.includes(request.headers.origin)) {
    throw new ForbiddenException('Untrusted request origin');
  }
}

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService, private mfa: MfaService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(parseInput(loginInput, body), req.ip ?? req.socket.remoteAddress ?? 'unknown');
    if (result.mfaRequired) return { mfaRequired: true };
    res.cookie(COOKIE, result.refreshToken, { ...cookieOptions(), maxAge: MAX_AGE });
    setRouteHint(res);
    return { mfaRequired: false, accessToken: result.accessToken, account: result.account };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    requireTrustedOrigin(req);
    const token = refreshCookie(req);
    if (!token) throw new UnauthorizedException('Refresh cookie required');
    const result = await this.auth.refresh(token);
    res.cookie(COOKIE, result.refreshToken, { ...cookieOptions(), maxAge: MAX_AGE });
    setRouteHint(res);
    return { accessToken: result.accessToken, account: result.account };
  }

  @Public()
  @Post('invitations/accept')
  async acceptInvitation(@Body() body: unknown) {
    const input = parseInput(acceptInvitationInput, body);
    return this.auth.acceptInvitation(input.token, input.password);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    requireTrustedOrigin(req);
    await this.auth.logout(refreshCookie(req));
    res.clearCookie(COOKIE, cookieOptions());
    clearRouteHint(res);
  }

  @Get('me')
  me(@Req() req: AuthenticatedRequest) {
    return this.auth.me(req.actor);
  }

  @Post('logout-all')
  @HttpCode(204)
  async logoutAll(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    await this.auth.logoutAll(req.actor);
    res.clearCookie(COOKIE, cookieOptions());
    clearRouteHint(res);
  }

  @Post('change-password')
  @HttpCode(204)
  async changePassword(@Req() req: AuthenticatedRequest, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const input = parseInput(changePasswordInput, body);
    await this.auth.changePassword(req.actor, input.currentPassword, input.newPassword);
    res.clearCookie(COOKIE, cookieOptions());
    clearRouteHint(res);
  }

  @Get('mfa')
  mfaStatus(@Req() req: AuthenticatedRequest) { return this.mfa.status(req.actor); }

  @Post('mfa/setup')
  mfaSetup(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const input = parseInput(mfaSetupInput, body);
    return this.mfa.setup(req.actor, input.currentPassword);
  }

  @Post('mfa/activate')
  mfaActivate(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const input = parseInput(mfaActivateInput, body);
    return this.mfa.activate(req.actor, input.code);
  }

  @Post('mfa/disable')
  mfaDisable(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const input = parseInput(mfaDisableInput, body);
    return this.mfa.disable(req.actor, input.currentPassword, input.code);
  }
}
