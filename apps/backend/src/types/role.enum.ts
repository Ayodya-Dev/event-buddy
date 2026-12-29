/**
 * Roles must stay in sync with the `Role` enum in prisma/schema.prisma.
 *
 * SUPER_ADMIN — everything, including staff & worker management. Seeded, never self-assigned.
 * ADMIN       — runs the award ceremony day to day; sees all workers, approves bank receipts, manages packages/settings.
 * WORKER      — WhatsApp sales/outreach agent; manages their own leads, follow-ups, and referred registrations.
 * EDITOR      — manages ceremonies, packages, and public content.
 * VIEWER      — read-only access to the admin console.
 * USER        — self-registered end user. No admin surface at all.
 */
export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  WORKER = 'WORKER',
  EDITOR = 'EDITOR',
  VIEWER = 'VIEWER',
  USER = 'USER',
}
