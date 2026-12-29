import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, it, expect, jest } from '@jest/globals';
import { PermissionsGuard } from './permissions.guard';
import { Permission } from '../types/permission.enum';
import { Role } from '../types/role.enum';

describe('PermissionsGuard', () => {
  const make = (roles: Role[], required: Permission[]) => {
    const reflector = new Reflector();
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(required);
    const guard = new PermissionsGuard(reflector);
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ user: { roles } }) }),
    } as unknown as ExecutionContext;
    return guard.canActivate(ctx);
  };

  it('allows when no permissions are required', () => {
    expect(make([Role.USER], [])).toBe(true);
  });

  it('allows SUPER_ADMIN for any permission', () => {
    expect(make([Role.SUPER_ADMIN], [Permission.STAFF_WRITE])).toBe(true);
  });

  it('allows WORKER to write leads but not verify payments', () => {
    expect(make([Role.WORKER], [Permission.LEADS_WRITE])).toBe(true);
    expect(make([Role.WORKER], [Permission.PAYMENTS_VERIFY])).toBe(false);
  });

  it('allows ADMIN to verify payments but not write staff', () => {
    expect(make([Role.ADMIN], [Permission.PAYMENTS_VERIFY])).toBe(true);
    expect(make([Role.ADMIN], [Permission.STAFF_WRITE])).toBe(false);
  });

  it('denies VIEWER from writing ceremonies', () => {
    expect(make([Role.VIEWER], [Permission.CEREMONIES_WRITE])).toBe(false);
  });

  it('denies USER any admin permission', () => {
    expect(make([Role.USER], [Permission.LEADS_READ])).toBe(false);
  });

  it('denies when user has no roles', () => {
    expect(make([], [Permission.LEADS_READ])).toBe(false);
  });
});
