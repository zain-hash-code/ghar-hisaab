import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { isPinEnabled, isUnlocked } from "@/lib/auth";
import { Header, Sidebar } from "@/components/Shell";
import { ActionButton } from "@/components/ActionForm";
import { lockNow } from "@/lib/actions/settings";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!(await isUnlocked())) redirect("/unlock");
  const [project, pinOn] = await Promise.all([prisma.project.findUnique({ where: { id: 1 } }), isPinEnabled()]);
  return (
    <div className="flex min-h-screen">
      <Sidebar projectName={project?.name ?? "My House"} />
      <div className="min-w-0 flex-1">
        <Header
          pinOn={pinOn}
          lockAction={
            <ActionButton action={lockNow} fields={{}} className="rounded-md border border-line px-3 py-1.5 hover:bg-surface-2" testId="lock-now">
              🔒 Lock
            </ActionButton>
          }
        />
        <main className="print-full mx-auto max-w-[1400px] p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
