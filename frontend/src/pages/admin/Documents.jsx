import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Send } from "lucide-react";
import { api, apiErrorMessage, unwrap } from "../../api/client.js";
import { useResource } from "../../hooks/useResource.js";
import { useToast } from "../../context/ToastContext.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Input } from "../../components/ui/Input.jsx";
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
  const [employeeQuery, setEmployeeQuery] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeSuggestions, setEmployeeSuggestions] = useState([]);
  const [employeeSearchLoading, setEmployeeSearchLoading] = useState(false);
  const [employeeSearchError, setEmployeeSearchError] = useState("");
  const employeeSearchRequestId = useRef(0);
  const toast = useToast();

  useEffect(() => {
    let lastRefreshAt = 0;
    const refreshWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastRefreshAt < 1000) return;
      lastRefreshAt = now;
      reload({ quiet: true });
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [reload]);

  useEffect(() => {
    const requestId = employeeSearchRequestId.current + 1;
    employeeSearchRequestId.current = requestId;
    const query = employeeQuery.trim();
    if (selectedEmployee || query.length < 2) {
      setEmployeeSuggestions([]);
      setEmployeeSearchLoading(false);
      setEmployeeSearchError("");
      return undefined;
    }

    const timeoutId = window.setTimeout(async () => {
      setEmployeeSearchLoading(true);
      setEmployeeSearchError("");
      try {
        const response = await api.get("/employees", {
          params: { search: query, page: 1, limit: 8 },
        });
        if (employeeSearchRequestId.current === requestId) {
          setEmployeeSuggestions(unwrap(response) || []);
        }
      } catch (requestError) {
        if (employeeSearchRequestId.current === requestId) {
          setEmployeeSuggestions([]);
          setEmployeeSearchError(apiErrorMessage(requestError));
        }
      } finally {
        if (employeeSearchRequestId.current === requestId) setEmployeeSearchLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timeoutId);
      if (employeeSearchRequestId.current === requestId) {
        employeeSearchRequestId.current += 1;
      }
    };
  }, [employeeQuery, selectedEmployee]);

  async function upload(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setFormError("");
    if (!selectedEmployee) {
      setFormError("Choose an employee from the suggestions.");
      return;
    }
    setSaving(true);
    try {
      const form = new FormData(formElement);
      await api.post(`/documents/${selectedEmployee._id}`, form, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Document uploaded");
      formElement.reset();
      setEmployeeQuery("");
      setSelectedEmployee(null);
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
          <form className="grid gap-4 sm:grid-cols-3" onSubmit={upload}>
            <div className="relative">
              <Input
                label="Send to employee"
                value={employeeQuery}
                placeholder="Search by name or employee code"
                autoComplete="off"
                required
                error={employeeSearchError}
                onChange={(event) => {
                  setEmployeeQuery(event.target.value);
                  setSelectedEmployee(null);
                  setFormError("");
                  setEmployeeSearchError("");
                }}
              />
              {employeeQuery.trim().length >= 2 && !selectedEmployee && !employeeSearchError ? (
                <div
                  className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
                  role="listbox"
                  aria-label="Employee suggestions"
                >
                  {employeeSearchLoading ? (
                    <p className="px-3 py-2 text-sm text-slate-500">Searching employees...</p>
                  ) : employeeSuggestions.length ? (
                    employeeSuggestions.map((employee) => (
                      <button
                        key={employee._id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        className="w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100 focus-ring dark:hover:bg-slate-800"
                        onClick={() => {
                          setSelectedEmployee(employee);
                          setEmployeeQuery(`${employee.firstName} ${employee.lastName} (${employee.employeeCode})`);
                          setEmployeeSuggestions([]);
                        }}
                      >
                        <span className="block text-sm font-medium text-slate-900 dark:text-white">
                          {employee.firstName} {employee.lastName}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {employee.employeeCode}{employee.department ? ` · ${employee.department}` : ""}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-2 text-sm text-slate-500">No matching employees found.</p>
                  )}
                </div>
              ) : null}
            </div>
            <Input label="Document type" name="type" required />
            <Input label="File" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" required />
            <div className="sm:col-span-3">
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
