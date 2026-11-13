import { isUnlocked } from "@/lib/auth";
import { expensesWorkbook } from "@/lib/export";
import { expenseWhere, listExpenses, parseExpenseFilters } from "@/lib/queries";
import { today } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await isUnlocked())) return new Response("Locked", { status: 401 });
  const sp = Object.fromEntries(new URL(req.url).searchParams.entries());
  const rows = await listExpenses(expenseWhere(parseExpenseFilters(sp)));
  const buf = await expensesWorkbook(rows);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="expenses-${today()}.xlsx"`,
    },
  });
}
