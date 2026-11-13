import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { ActionButton, ActionForm } from "@/components/ActionForm";
import { Reveal } from "@/components/inputs";
import { Badge, btn, btnPrimary, Card, Field, inputCls, PageHeader } from "@/components/ui";
import { moveCategory, saveCategory, saveSubCategory } from "@/lib/actions/settings";

export default async function CategoriesPage() {
  const [cats, s] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { subCategories: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }, _count: { select: { expenses: true } } } }),
    getSettings(),
  ]);
  const system = new Set([s.catMaterialsId, s.catLabourId, s.catContractorId]);
  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Categories"
        subtitle="Rename, reorder or archive. Archived categories stay on old entries but are hidden from new ones."
        actions={
          <Link href="/settings" className="text-ink-2 hover:underline">
            Back to settings
          </Link>
        }
      />
      <Card title="Add category" className="mb-5">
        <ActionForm action={saveCategory} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" testId="category-form">
          <Field label="Name">
            <input name="name" required className={inputCls} data-testid="new-category" />
          </Field>
          <Field label="Roman Urdu name">
            <input name="urduName" className={inputCls} />
          </Field>
          <button type="submit" className={btnPrimary} data-testid="new-category-save">
            Add
          </button>
        </ActionForm>
      </Card>
      <div className="space-y-4">
        {cats.map((c, i) => (
          <Card
            key={c.id}
            title={
              <span className="flex items-center gap-2">
                {c.name}
                {c.archived ? <Badge>Archived</Badge> : null}
                {system.has(c.id) ? <Badge tone="info">Used by app</Badge> : null}
                <span className="text-xs font-normal text-muted">{c._count.expenses} expenses</span>
              </span>
            }
            actions={
              <>
                {i > 0 ? (
                  <ActionButton action={moveCategory} fields={{ id: c.id, dir: "up" }} className="rounded px-2 py-0.5 text-xs hover:bg-surface-2">
                    ↑
                  </ActionButton>
                ) : null}
                {i < cats.length - 1 ? (
                  <ActionButton action={moveCategory} fields={{ id: c.id, dir: "down" }} className="rounded px-2 py-0.5 text-xs hover:bg-surface-2">
                    ↓
                  </ActionButton>
                ) : null}
              </>
            }
          >
            <ActionForm action={saveCategory} reset={false} className="mb-3 grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
              <input type="hidden" name="id" value={c.id} />
              <Field label="Name">
                <input name="name" defaultValue={c.name} required className={inputCls} />
              </Field>
              <Field label="Roman Urdu">
                <input name="urduName" defaultValue={c.urduName} className={inputCls} />
              </Field>
              <label className="flex items-center gap-1 pb-2 text-sm">
                <input type="checkbox" name="archived" defaultChecked={c.archived} disabled={system.has(c.id)} /> Archived
              </label>
              <button type="submit" className={btn}>
                Save
              </button>
            </ActionForm>
            {c.subCategories.length ? (
              <div className="space-y-1.5 border-t border-line pt-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted">Sub-categories</div>
                {c.subCategories.map((sc) => (
                  <ActionForm key={sc.id} action={saveSubCategory} reset={false} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
                    <input type="hidden" name="id" value={sc.id} />
                    <input name="name" defaultValue={sc.name} className={inputCls} aria-label="Sub-category name" />
                    <input name="urduName" defaultValue={sc.urduName} className={inputCls} aria-label="Roman Urdu" />
                    <label className="flex items-center gap-1 text-sm">
                      <input type="checkbox" name="archived" defaultChecked={sc.archived} /> Archived
                    </label>
                    <button type="submit" className={btn}>
                      Save
                    </button>
                  </ActionForm>
                ))}
              </div>
            ) : null}
            <div className="mt-3">
              <Reveal label="+ Sub-category">
                <ActionForm action={saveSubCategory} className="flex flex-wrap gap-2">
                  <input type="hidden" name="categoryId" value={c.id} />
                  <input name="name" required placeholder="Name" className={inputCls + " w-48"} aria-label="Name" />
                  <input name="urduName" placeholder="Roman Urdu" className={inputCls + " w-48"} aria-label="Roman Urdu" />
                  <button type="submit" className={btnPrimary}>
                    Add
                  </button>
                </ActionForm>
              </Reveal>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
