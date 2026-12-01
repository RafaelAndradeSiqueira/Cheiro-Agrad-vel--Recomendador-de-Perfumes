import { ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { AppConfig } from '../../config/app-config';
import { sha256 } from '../../common/utils/text';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

export interface AuthTokens {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: { id: string; email: string; displayName: string };
}

export interface JwtPayload {
  sub: string;
  email: string;
}

const ARGON2_OPTIONS = { type: 2 as const, memoryCost: 19_456, timeCost: 2, parallelism: 1 };

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private dummyHash?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
  ) {}

  async register(dto: RegisterDto): Promise<AuthTokens> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existing) throw new ConflictException('Já existe uma conta com este e-mail.');
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        displayName: dto.displayName,
        passwordHash: await argon2.hash(dto.password, ARGON2_OPTIONS),
        profile: { create: {} },
      },
    });
    return this.issueTokens(user);
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) {
      this.dummyHash ??= argon2.hash('dummy-password-for-timing', ARGON2_OPTIONS);
      await argon2.verify(await this.dummyHash, dto.password).catch(() => false);
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }
    const valid = await argon2.verify(user.passwordHash, dto.password).catch(() => false);
    if (!valid) throw new UnauthorizedException('E-mail ou senha inválidos.');
    return this.issueTokens(user);
  }

  async refresh(rawToken: string | undefined): Promise<AuthTokens> {
    if (!rawToken) throw new UnauthorizedException('Sessão expirada. Faça login novamente.');
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
      include: { user: true },
    });
    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Sessão expirada. Faça login novamente.');
    }
    if (stored.revokedAt) {
      this.logger.warn(
        { userId: stored.userId },
        'Reuso de refresh token revogado detectado; revogando sessões',
      );
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Sessão inválida. Faça login novamente.');
    }
    const tokens = await this.issueTokens(stored.user);
    const replacement = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(tokens.refreshToken) },
      select: { id: true },
    });
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date(), replacedBy: replacement?.id },
    });
    return tokens;
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, displayName: true, createdAt: true },
    });
  }

  private async issueTokens(user: {
    id: string;
    email: string;
    displayName: string;
  }): Promise<AuthTokens> {
    const payload: JwtPayload = { sub: user.id, email: user.email };
    const expiresIn = this.config.env.JWT_ACCESS_TTL_SECONDS;
    const accessToken = await this.jwt.signAsync(payload, { expiresIn });
    const refreshToken = randomBytes(48).toString('base64url');
    const refreshExpiresAt = new Date(
      Date.now() + this.config.env.REFRESH_TOKEN_TTL_DAYS * 86_400_000,
    );
    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: sha256(refreshToken), expiresAt: refreshExpiresAt },
    });
    return {
      accessToken,
      expiresIn,
      refreshToken,
      refreshExpiresAt,
      user: { id: user.id, email: user.email, displayName: user.displayName },
    };
  }
}
