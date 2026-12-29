import { bffFetch } from "@/lib/api/bff";

export type FormFieldType =
  | "SHORT_TEXT"
  | "LONG_TEXT"
  | "NUMBER"
  | "SELECT"
  | "RADIO"
  | "CHECKBOX"
  | "DATE"
  | "FILE";

export interface FormFieldOption {
  label: string;
  labelSi?: string;
}

export interface CeremonyFormField {
  id: string;
  ceremonyId: string;
  key: string;
  label: string;
  labelSi: string | null;
  helpText: string | null;
  helpTextSi: string | null;
  type: FormFieldType;
  options: FormFieldOption[] | null;
  required: boolean;
  isActive: boolean;
  sortOrder: number;
}

export function listFormFields(ceremonyId: string): Promise<CeremonyFormField[]> {
  return bffFetch<CeremonyFormField[]>(`admin/ceremonies/${ceremonyId}/form-fields`);
}

export function createFormField(
  ceremonyId: string,
  body: {
    label: string;
    labelSi?: string;
    helpText?: string;
    helpTextSi?: string;
    type: FormFieldType;
    options?: FormFieldOption[];
    required?: boolean;
    isActive?: boolean;
  },
): Promise<CeremonyFormField> {
  return bffFetch<CeremonyFormField>(`admin/ceremonies/${ceremonyId}/form-fields`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateFormField(
  id: string,
  body: Partial<{
    label: string;
    labelSi: string | null;
    helpText: string | null;
    helpTextSi: string | null;
    type: FormFieldType;
    options: FormFieldOption[];
    required: boolean;
    isActive: boolean;
  }>,
): Promise<CeremonyFormField> {
  return bffFetch<CeremonyFormField>(`admin/form-fields/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deleteFormField(id: string): Promise<void> {
  return bffFetch<void>(`admin/form-fields/${id}`, { method: "DELETE" });
}

export function reorderFormFields(
  ceremonyId: string,
  fieldIds: string[],
): Promise<CeremonyFormField[]> {
  return bffFetch<CeremonyFormField[]>(
    `admin/ceremonies/${ceremonyId}/form-fields/reorder`,
    {
      method: "POST",
      body: JSON.stringify({ fieldIds }),
    },
  );
}
