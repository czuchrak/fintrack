import { userApi } from "@/api/endpoints";
import { notifyError } from "@/lib/errors";
import { downloadBlob } from "@/lib/utils";

export async function exportCsv() {
  try {
    const blob = await userApi.exportData();
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    downloadBlob(new Blob([blob], { type: "text/csv" }), `fintrack_export_${stamp}.csv`);
    return true;
  } catch (e) {
    notifyError(e);
    return false;
  }
}
