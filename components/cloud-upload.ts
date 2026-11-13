/** Upload large files directly to private storage, keeping Vercel actions small. */
const receipts = new WeakMap<File, number>();

async function api(body: object) {
  const response = await fetch("/api/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error("Could not upload the file. Check its size and try again.");
  return response.json();
}

export async function prepareCloudUploads(fd: FormData) {
  if (document.body.dataset.cloud !== "true") return;
  for (const field of ["receipts", "backup"] as const) {
    const files = fd.getAll(field).filter((v): v is File => v instanceof File && v.size > 0);
    if (!files.length) continue;
    if (field === "backup" && fd.get("confirm") !== "RESTORE") throw new Error("Type RESTORE to confirm. All current data will be replaced.");
    fd.delete(field);
    for (const file of files) {
      if (field === "receipts" && receipts.has(file)) {
        fd.append("receiptId", String(receipts.get(file)));
        continue;
      }
      const kind = field === "backup" ? "backup" : "receipt";
      const max = kind === "backup" ? 50 : 25;
      if (file.size > max * 1024 * 1024) throw new Error(`"${file.name}" is larger than ${max} MB.`);
      const signed = await api({ kind, name: file.name, type: file.type, size: file.size });
      const uploaded = await fetch(signed.url, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
      if (!uploaded.ok) throw new Error(`Could not upload "${file.name}". Please try again.`);
      if (kind === "receipt") {
        const complete = await api({ ticket: signed.ticket });
        receipts.set(file, complete.receiptId);
        fd.append("receiptId", String(complete.receiptId));
      } else fd.set("backupTicket", signed.ticket);
    }
  }
}
