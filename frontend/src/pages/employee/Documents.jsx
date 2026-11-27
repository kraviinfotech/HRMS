import { useState } from "react";
import { Download, Upload } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { api, apiErrorMessage } from "../../api/client.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useResource } from "../../hooks/useResource.js";
import { useToast } from "../../context/ToastContext.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { downloadFromApi } from "../../utils/download.js";
import { formatDateTime } from "../../utils/format.js";

export default function EmployeeDocuments() {
  const { user } = useAuth();
  const receiving = useLocation().pathname.endsWith("/received");
  const { items, loading, error, reload } = useResource("/documents", { source: receiving ? "received" : "mine" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const toast = useToast();

  async function upload(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSaving(true);
    setFormError("");
    try {
      const form = new FormData(formElement);
      await api.post(`/documents/${user.employee._id}`, form, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Document uploaded");
      formElement.reset();
      reload();
    } catch (requestError) {
      setFormError(apiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="page-accent-text mb-1 text-[10px] font-bold uppercase tracking-[0.16em]">Employee workspace</p>
        <h1 className="text-2xl font-semibold">{receiving ? "Received Documents" : "My Documents"}</h1>
      </div>
      <nav className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-700" aria-label="Document sections">
        <Link className={`rounded-xl px-4 py-2 text-sm font-semibold ${receiving ? "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800" : "page-accent-soft page-accent-strong-text"}`} to="/employee/documents">My uploads</Link>
        <Link className={`rounded-xl px-4 py-2 text-sm font-semibold ${receiving ? "page-accent-soft page-accent-strong-text" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`} to="/employee/documents/received">Received documents</Link>
      </nav>
      {!receiving ? (
        <Card>
          <CardHeader title="Upload Document" />
          <CardBody>
            {formError ? <p className="mb-3 text-sm text-red-600">{formError}</p> : null}
            <form className="grid gap-4 sm:grid-cols-3" onSubmit={upload}>
              <Input label="Document type" name="type" required />
              <Input label="File" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" required />
              <div className="flex items-end"><Button icon={Upload} type="submit" loading={saving}>Upload</Button></div>
            </form>
          </CardBody>
        </Card>
      ) : null}
      <DataTable
        columns={[
          { key: "type", label: "Type" },
          { key: "originalName", label: "File" },
          ...(receiving ? [{ key: "uploadedBy", label: "Sent by", render: (row) => row.uploadedBy?.name || "Admin" }] : []),
          { key: "createdAt", label: "Uploaded", render: (row) => formatDateTime(row.createdAt) },
          { key: "actions", label: "Actions", render: (row) => <Button icon={Download} variant="secondary" onClick={() => downloadFromApi(`/documents/${row._id}/download`, row.originalName)}>Download</Button> },
        ]}
        rows={items}
        loading={loading}
        error={error}
        emptyTitle={receiving ? "No documents received from admin yet" : "No documents uploaded yet"}
      />
    </div>
  );
}
