import { Role } from './role.enum';

/**
 * The permission vocabulary every feature guards against.
 * Mirror any changes to `apps/admin/lib/permissions.ts`.
 */
export enum Permission {
  STAFF_READ = 'STAFF_READ',
  STAFF_WRITE = 'STAFF_WRITE',
  CEREMONIES_READ = 'CEREMONIES_READ',
  CEREMONIES_WRITE = 'CEREMONIES_WRITE',
  PACKAGES_READ = 'PACKAGES_READ',
  PACKAGES_WRITE = 'PACKAGES_WRITE',
  LEADS_READ = 'LEADS_READ',
  LEADS_WRITE = 'LEADS_WRITE',
  LEADS_READ_ALL = 'LEADS_READ_ALL',
  REGISTRATIONS_READ = 'REGISTRATIONS_READ',
  REGISTRATIONS_WRITE = 'REGISTRATIONS_WRITE',
  REGISTRATIONS_READ_ALL = 'REGISTRATIONS_READ_ALL',
  PAYMENTS_READ = 'PAYMENTS_READ',
  PAYMENTS_VERIFY = 'PAYMENTS_VERIFY',
  SETTINGS_READ = 'SETTINGS_READ',
  SETTINGS_WRITE = 'SETTINGS_WRITE',
  ASSETS_READ = 'ASSETS_READ',
  ASSETS_WRITE = 'ASSETS_WRITE',
  AUDIT_READ = 'AUDIT_READ',
}

const ALL_PERMISSIONS: Permission[] = Object.values(Permission);

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.SUPER_ADMIN]: ALL_PERMISSIONS,
  [Role.ADMIN]: [
    Permission.STAFF_READ,
    Permission.CEREMONIES_READ,
    Permission.CEREMONIES_WRITE,
    Permission.PACKAGES_READ,
    Permission.PACKAGES_WRITE,
    Permission.LEADS_READ,
    Permission.LEADS_WRITE,
    Permission.LEADS_READ_ALL,
    Permission.REGISTRATIONS_READ,
    Permission.REGISTRATIONS_WRITE,
    Permission.REGISTRATIONS_READ_ALL,
    Permission.PAYMENTS_READ,
    Permission.PAYMENTS_VERIFY,
    Permission.SETTINGS_READ,
    Permission.SETTINGS_WRITE,
    Permission.ASSETS_READ,
    Permission.ASSETS_WRITE,
    Permission.AUDIT_READ,
  ],
  [Role.WORKER]: [
    Permission.CEREMONIES_READ,
    Permission.PACKAGES_READ,
    Permission.LEADS_READ,
    Permission.LEADS_WRITE,
    Permission.REGISTRATIONS_READ,
    Permission.REGISTRATIONS_WRITE,
    Permission.PAYMENTS_READ,
    Permission.ASSETS_READ,
    Permission.ASSETS_WRITE,
  ],
  [Role.EDITOR]: [
    Permission.CEREMONIES_READ,
    Permission.CEREMONIES_WRITE,
    Permission.PACKAGES_READ,
    Permission.PACKAGES_WRITE,
    Permission.ASSETS_READ,
    Permission.ASSETS_WRITE,
  ],
  [Role.VIEWER]: [
    Permission.CEREMONIES_READ,
    Permission.PACKAGES_READ,
    Permission.LEADS_READ,
    Permission.LEADS_READ_ALL,
    Permission.REGISTRATIONS_READ,
    Permission.REGISTRATIONS_READ_ALL,
    Permission.PAYMENTS_READ,
    Permission.SETTINGS_READ,
    Permission.ASSETS_READ,
  ],
  // A self-registered end user. Deliberately empty: the admin console is not for them.
  [Role.USER]: [],
};

export function permissionsForRoles(roles: Role[]): Set<Permission> {
  const set = new Set<Permission>();
  for (const role of roles) {
    for (const perm of ROLE_PERMISSIONS[role] ?? []) set.add(perm);
  }
  return set;
}

/** Every role whose permission set includes `permission`. Derived, never hardcoded. */
export function rolesWithPermission(permission: Permission): Role[] {
  return (Object.keys(ROLE_PERMISSIONS) as Role[]).filter((role) =>
    ROLE_PERMISSIONS[role].includes(permission),
  );
}
