import { describe, it, expect } from "vitest";
import { hasPermission, ROLE_PERMISSIONS, type Role } from "./permissions";

describe("hasPermission", () => {
  it("grants SUPER_ADMIN everything", () => {
    expect(hasPermission(["SUPER_ADMIN"], "STAFF_WRITE")).toBe(true);
    expect(hasPermission(["SUPER_ADMIN"], "PAYMENTS_VERIFY")).toBe(true);
    expect(hasPermission(["SUPER_ADMIN"], "AUDIT_READ")).toBe(true);
  });

  it("gives WORKER scoped leads & registrations without global read or receipt verification", () => {
    expect(hasPermission(["WORKER"], "LEADS_READ")).toBe(true);
    expect(hasPermission(["WORKER"], "LEADS_WRITE")).toBe(true);
    expect(hasPermission(["WORKER"], "LEADS_READ_ALL")).toBe(false);
    expect(hasPermission(["WORKER"], "PAYMENTS_VERIFY")).toBe(false);
  });

  it("keeps VIEWER read-only", () => {
    expect(hasPermission(["VIEWER"], "LEADS_READ")).toBe(true);
    expect(hasPermission(["VIEWER"], "LEADS_WRITE")).toBe(false);
    expect(hasPermission(["VIEWER"], "PAYMENTS_VERIFY")).toBe(false);
  });

  it("reserves staff writes for SUPER_ADMIN — not even ADMIN", () => {
    expect(hasPermission(["ADMIN"], "STAFF_WRITE")).toBe(false);
    expect(hasPermission(["ADMIN"], "PAYMENTS_VERIFY")).toBe(true);
  });

  it("gives a plain USER no admin surface", () => {
    expect(hasPermission(["USER"], "LEADS_READ")).toBe(false);
    expect(ROLE_PERMISSIONS.USER).toEqual([]);
  });

  it("unions permissions across roles", () => {
    expect(hasPermission(["VIEWER", "EDITOR"], "CEREMONIES_WRITE")).toBe(true);
  });

  it("denies when the user has no roles", () => {
    expect(hasPermission([], "LEADS_READ")).toBe(false);
  });

  it("covers exactly the roles the backend defines", () => {
    const roles: Role[] = ["SUPER_ADMIN", "ADMIN", "WORKER", "EDITOR", "VIEWER", "USER"];
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual([...roles].sort());
  });
});
