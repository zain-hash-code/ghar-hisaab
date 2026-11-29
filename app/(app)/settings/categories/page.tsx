import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { ActionButton, ActionForm } from "@/components/ActionForm";
import { Reveal } from "@/components/inputs";
import { ChevronDownIcon } from "@/components/icons";
import { Badge, btn, btnPrimary, Card, Field, inputCls, PageHeader } from "@/components/ui";
import { moveCategory, saveCategory, saveSubCategory } from "@/lib/actions/settings";

export default async function CategoriesPage() {
  const [cats, s] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: { subCategories: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }, _count: { select: { expenses: true } } },
    }),
    getSettings(),
  ]);
  const system = new Set([s.catMaterialsId, s.catLabourId, s.catContractorId]);
  const tabCls = (active: boolean) =>
    `inline-flex items-center rounded-lg px-3 py-2 text-sm transition-colors sm:rounded-b-none sm:rounded-t-lg sm:border-b-2 ${
      active
        ? "bg-accent-soft/75 font-semibold text-accent-ink sm:border-accent sm:bg-transparent"
        : "text-ink-2 hover:bg-surface-2 hover:text-ink sm:border-transparent"
    }`;

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Categories"
        subtitle="Rename, reorder or archive. Archived categories stay on old entries but are hidden from new ones."
      />
      <nav aria-label="Settings sections" className="no-print mb-5 flex flex-wrap gap-1.5 border-b border-line pb-2 sm:gap-1 sm:pb-0">
        <Link href="/settings" className={tabCls(false)}>
          General
        </Link>
        <Link href="/settings/categories" className={tabCls(true)} aria-current="page">
          Categories
        </Link>
        <Link href="/settings/backup" className={tabCls(false)} data-testid="goto-backup">
          Backup and restore
        </Link>
        <Link href="/settings/trash" className={tabCls(false)} data-testid="goto-trash">
          Trash
        </Link>
      </nav>

      <Card title="Add category" className="mb-5">
        <ActionForm action={saveCategory} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" testId="category-form">
          <Field label="Name">
            <input name="name" required className={inputCls} data-testid="new-category" />
          </Field>
          <Field label="Roman Urdu name">
            <input name="urduName" className={inputCls} />
          </Field>
          <div>
            <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="new-category-save">
              Add
            </button>
          </div>
        </ActionForm>
      </Card>
      <div className="space-y-4">
        {cats.map((c, i) => (
          <Card
            key={c.id}
            title={
              <span className="flex flex-wrap items-center gap-2">
                <span>{c.name}</span>
                {c.archived ? <Badge>Archived</Badge> : null}
                {system.has(c.id) ? <Badge tone="info">Used by app</Badge> : null}
                <span className="text-xs font-normal text-muted">{c._count.expenses} expenses</span>
              </span>
            }
            actions={
              <div className="flex items-center gap-1">
                {i > 0 ? (
                  <ActionButton action={moveCategory} fields={{ id: c.id, dir: "up" }} className="inline-flex items-center justify-center rounded-lg px-2.5 py-1.5 text-xs hover:bg-surface-2">
                    <ChevronDownIcon size={14} className="rotate-180" />
                    <span className="sr-only">Move up</span>
                  </ActionButton>
                ) : null}
                {i < cats.length - 1 ? (
                  <ActionButton action={moveCategory} fields={{ id: c.id, dir: "down" }} className="inline-flex items-center justify-center rounded-lg px-2.5 py-1.5 text-xs hover:bg-surface-2">
                    <ChevronDownIcon size={14} />
                    <span className="sr-only">Move down</span>
                  </ActionButton>
                ) : null}
              </div>
            }
          >
            <ActionForm action={saveCategory} reset={false} className="mb-3 grid items-end gap-2.5 sm:grid-cols-[1fr_1fr_auto_auto]">
              <input type="hidden" name="id" value={c.id} />
              <Field label="Name">
                <input name="name" defaultValue={c.name} required className={inputCls} />
              </Field>
              <Field label="Roman Urdu">
                <input name="urduName" defaultValue={c.urduName} className={inputCls} />
              </Field>
              <label className="flex items-center gap-2 text-sm sm:pb-2">
                <input type="checkbox" name="archived" defaultChecked={c.archived} disabled={system.has(c.id)} className="shrink-0" />
                <span>Archived</span>
              </label>
              <div>
                <button type="submit" className={`${btn} w-full sm:w-auto`}>
                  Save
                </button>
              </div>
            </ActionForm>
            {c.subCategories.length ? (
              <div className="space-y-2 border-t border-line pt-3">
                <div className="text-xs font-bold uppercase tracking-wider text-muted">Sub-categories</div>
                {c.subCategories.map((sc) => (
                  <ActionForm
                    key={sc.id}
                    action={saveSubCategory}
                    reset={false}
                    className="grid items-center gap-2 rounded-xl border border-line/70 bg-surface-2/20 p-2.5 sm:grid-cols-[1fr_1fr_auto_auto] sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0"
                  >
                    <input type="hidden" name="id" value={sc.id} />
                    <input name="name" defaultValue={sc.name} className={inputCls} aria-label="Sub-category name" />
                    <input name="urduName" defaultValue={sc.urduName} className={inputCls} aria-label="Roman Urdu" />
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="archived" defaultChecked={sc.archived} className="shrink-0" />
                      <span>Archived</span>
                    </label>
                    <button type="submit" className={`${btn} w-full sm:w-auto`}>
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
                  <input name="name" required placeholder="Name" className={`${inputCls} w-full sm:w-48`} aria-label="Name" />
                  <input name="urduName" placeholder="Roman Urdu" className={`${inputCls} w-full sm:w-48`} aria-label="Roman Urdu" />
                  <button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>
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
