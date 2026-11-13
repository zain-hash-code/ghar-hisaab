import { isUnlocked } from "@/lib/auth";
import { ledgerWorkbook } from "@/lib/export";
import { today } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isUnlocked())) return new Response("Locked", { status: 401 });
  const buf = await ledgerWorkbook();
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="ghar-hisaab-ledger-${today()}.xlsx"`,
    },
  });
}
