import { Download } from "lucide-react";
import { useResource } from "../../hooks/useResource.js";
import { apiErrorMessage } from "../../api/client.js";
import { useToast } from "../../context/ToastContext.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { downloadFromApi } from "../../utils/download.js";
import { formatDateTime } from "../../utils/format.js";

export default function EmployeeDocuments() {
  const { items, loading, error } = useResource("/documents", { source: "received" });
  const toast = useToast();

  async function download(row) {
    try {
      await downloadFromApi(`/documents/${row._id}/download`, row.originalName);
    } catch (requestError) {
      toast.error(apiErrorMessage(requestError));
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="page-accent-text mb-1 text-[10px] font-bold uppercase tracking-[0.16em]">Employee workspace</p>
        <h1 className="text-2xl font-semibold">Documents</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Documents shared by your admin appear here. You can view and download them.</p>
      </div>
      <DataTable
        columns={[
          { key: "type", label: "Type" },
          { key: "originalName", label: "File" },
          { key: "uploadedBy", label: "Sent by", render: (row) => row.uploadedBy?.name || "Admin" },
          { key: "createdAt", label: "Uploaded", render: (row) => formatDateTime(row.createdAt) },
          { key: "actions", label: "Actions", render: (row) => <Button icon={Download} variant="secondary" onClick={() => download(row)}>Download</Button> },
        ]}
        rows={items}
        loading={loading}
        error={error}
        emptyTitle="No documents shared by your admin yet"
      />
    </div>
  );
}
