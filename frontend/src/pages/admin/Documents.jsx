import { useEffect, useMemo, useState } from "react";
import { Download, Send } from "lucide-react";
import { api, apiErrorMessage } from "../../api/client.js";
import { useResource } from "../../hooks/useResource.js";
import { useToast } from "../../context/ToastContext.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { Select } from "../../components/ui/Select.jsx";
import { downloadFromApi } from "../../utils/download.js";
import { formatDateTime } from "../../utils/format.js";

export default function Documents() {
  const [view, setView] = useState("standard");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const documentParams = useMemo(() => ({ page, source: view, search: search.trim() || undefined }), [page, search, view]);
  const { items, meta, loading, error, reload } = useResource("/documents", documentParams);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const toast = useToast();

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") reload({ quiet: true });
    };
    const intervalId = window.setInterval(refreshWhenVisible, 15000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [reload]);

  async function upload(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSaving(true);
    setFormError("");
    try {
      const form = new FormData(formElement);
      const employeeId = form.get("employeeId");
      await api.post(`/documents/${employeeId}`, form, { headers: { "Content-Type": "multipart/form-data" } });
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
        <h1 className="text-2xl font-semibold">Document Management</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Upload and share documents with employees. Previously uploaded documents remain available here.</p>
      </div>
      <Card>
        <CardHeader title="Upload Document" />
        <CardBody>
          {formError ? <p className="mb-3 text-sm text-red-600">{formError}</p> : null}
          <form className="grid gap-4 sm:grid-cols-4" onSubmit={upload}>
            <Input label="Employee ID or employee code" name="employeeId" required />
            <Input label="Document type" name="type" required />
            <Select label="Visibility" name="visibility" options={[{ value: "employee", label: "Employee" }, { value: "admin", label: "Admin only" }]} />
            <Input label="File" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" required />
            <div className="sm:col-span-4">
              <Button icon={Send} type="submit" loading={saving}>Send</Button>
            </div>
          </form>
        </CardBody>
      </Card>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter documents">
        <Button size="sm" variant={view === "standard" ? "primary" : "secondary"} aria-pressed={view === "standard"} onClick={() => { setPage(1); setView("standard"); }}>
          Documents
        </Button>
        <Button size="sm" variant={view === "shared" ? "primary" : "secondary"} aria-pressed={view === "shared"} onClick={() => { setPage(1); setView("shared"); }}>
          Sent to employees
        </Button>
      </div>
      <DataTable
        columns={[
          { key: "employee", label: "Employee", render: (row) => row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : "-" },
          { key: "type", label: "Type" },
          { key: "originalName", label: "File" },
          { key: "visibility", label: "Visibility" },
          { key: "createdAt", label: "Uploaded", render: (row) => formatDateTime(row.createdAt) },
          { key: "actions", label: "Actions", render: (row) => <Button icon={Download} variant="secondary" onClick={() => downloadFromApi(`/documents/${row._id}/download`, row.originalName)}>Download</Button> },
        ]}
        rows={items}
        loading={loading}
        error={error}
        meta={meta}
        onPage={setPage}
        search={search}
        searchPlaceholder="Search employee name or ID"
        onSearch={(value) => { setPage(1); setSearch(value); }}
        emptyTitle={view === "shared" ? "No documents sent to employees yet" : "No employee uploads or admin-only documents found"}
      />
    </div>
  );
}
