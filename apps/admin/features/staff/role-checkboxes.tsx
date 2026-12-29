"use client";

import { useId } from "react";
import { Checkbox } from "@workspace/ui/components/checkbox";
import type { Role } from "@/lib/permissions";

export const ASSIGNABLE_ROLES: { role: Role; description: string }[] = [
  { role: "SUPER_ADMIN", description: "Everything, including managing staff & workers" },
  { role: "ADMIN", description: "See all workers, approve receipts, manage ceremonies & settings" },
  { role: "WORKER", description: "WhatsApp coordinator — manages own leads & follow-ups" },
  { role: "EDITOR", description: "Manage ceremonies & packages" },
  { role: "VIEWER", description: "Read-only access" },
];

export function RoleCheckboxes({
  value,
  onChange,
  disabled = false,
}: {
  value: Role[];
  onChange: (roles: Role[]) => void;
  disabled?: boolean;
}) {
  const prefix = useId();

  function toggle(role: Role, checked: boolean) {
    onChange(checked ? [...value, role] : value.filter((r) => r !== role));
  }

  return (
    <div className="space-y-3">
      {ASSIGNABLE_ROLES.map(({ role, description }) => {
        const id = `${prefix}-${role}`;

        return (
          <div key={role} className="flex items-start gap-3 text-sm">
            <Checkbox
              id={id}
              checked={value.includes(role)}
              onCheckedChange={(checked) => toggle(role, checked === true)}
              disabled={disabled}
              aria-describedby={`${id}-description`}
            />
            <div className="grid gap-0.5 leading-tight">
              <label htmlFor={id} className="font-medium">
                {role}
              </label>
              <span id={`${id}-description`} className="text-xs text-muted-foreground">
                {description}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
