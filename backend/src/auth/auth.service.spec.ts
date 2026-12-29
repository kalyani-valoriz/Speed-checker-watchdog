import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const createMocks = () => {
    const prisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
    };
    const jwtService = new JwtService({ secret: 'test-secret' });
    const service = new AuthService(prisma as never, jwtService);
    return { prisma, service };
  };

  it('registers a new user, hashes password, and returns a JWT', async () => {
    const { prisma, service } = createMocks();
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({
      id: 1,
      email: data.email,
      createdAt: new Date('2026-12-28T00:00:00Z'),
    }));

    const result = await service.register({
      email: 'Kalyani@Example.com',
      password: 'strongpassword',
    });

    expect(result.user.email).toBe('kalyani@example.com');
    expect(result.accessToken).toBeTruthy();
    const createCall = prisma.user.create.mock.calls[0][0];
    expect(createCall.data.passwordHash).not.toBe('strongpassword');
  });

  it('throws ConflictException when email already exists', async () => {
    const { prisma, service } = createMocks();
    prisma.user.findUnique.mockResolvedValue({ id: 1, email: 'a@b.com' });

    await expect(
      service.register({ email: 'a@b.com', password: 'strongpassword' }),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in with valid password and rejects invalid password', async () => {
    const { prisma, service } = createMocks();
    const bcrypt = await import('bcrypt');
    const passwordHash = await bcrypt.hash('strongpassword', 10);

    prisma.user.findUnique.mockResolvedValue({
      id: 7,
      email: 'user@example.com',
      passwordHash,
      createdAt: new Date(),
    });

    const ok = await service.login({
      email: 'user@example.com',
      password: 'strongpassword',
    });
    expect(ok.accessToken).toBeTruthy();
    expect(ok.user.id).toBe(7);

    await expect(
      service.login({ email: 'user@example.com', password: 'wrongpassword' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
