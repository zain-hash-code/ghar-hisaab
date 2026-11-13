"use client";
import { ActionButton } from "./ActionForm";
import { softDelete } from "@/lib/actions/trash";
import type { Entity } from "@/lib/entities";

export function DeleteButton({
  entity,
  id,
  label = "Delete",
  confirm = "Move to Trash?",
  redirect,
  testId,
}: {
  entity: Entity;
  id: number;
  label?: string;
  confirm?: string;
  redirect?: string;
  testId?: string;
}) {
  const fields: Record<string, string | number> = { entity, id };
  if (redirect) fields.redirect = redirect;
  return (
    <ActionButton action={softDelete} fields={fields} confirm={confirm} className="rounded px-2 py-1 text-xs text-critical-ink hover:bg-critical/10" testId={testId}>
      {label}
    </ActionButton>
  );
}
