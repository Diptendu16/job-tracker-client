import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";
import { useConfirm } from "../components/ConfirmDialog";
import { getErrorMessage } from "../utils/errors";
import type {
  Application,
  ApplicationFilters,
  Pagination as PaginationType,
} from "../types/application";
import * as applicationApi from "../api/applicationApi";
import { useSocketEvent } from "../hooks/useSocketEvent";
import { ApplicationModal } from "../components/ApplicationModal";
import { ApplicationsTable } from "../components/ApplicationsTable";
import { Pagination } from "../components/Pagination";
import { KanbanBoard } from "../components/KanbanBoard";
import { NeedsAttentionPanel } from "../components/NeedsAttentionPanel";
import { ActivityFeed } from "../components/ActivityFeed";
import { WorkspaceSwitcher } from "../components/WorkspaceSwitcher";
import { InviteMembersButton } from "../components/InviteMembersButton";
import { Page } from "../components/Page";

export default function Dashboard() {
  const { user, workspace, logout, resyncKey } = useAuth();
  const confirmAction = useConfirm();
  const [applications, setApplications] = useState<Application[]>([]);
  const [pagination, setPagination] = useState<PaginationType | null>(null);
  const [filters, setFilters] = useState<ApplicationFilters>({
    page: 1,
    sortBy: "createdAt",
    order: "desc",
  });
  const [companySearch, setCompanySearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<Application | null>(null);
  const [view, setView] = useState<"table" | "board">("table");
  const [activityOpen, setActivityOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Local changes (modal, drag) refresh the board AND the panel.
  // Remote changes patch the board directly, so only the panel and table are refetched for them.
  const [boardRefreshKey, setBoardRefreshKey] = useState(0);
  const [panelRefreshKey, setPanelRefreshKey] = useState(0);

  const remoteRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // `silent` skips the "Loading..." state, so live updates don't flash the list.
  const loadApplications = useCallback(
    async (silent = false) => {
      if (!workspace) return;
      if (!silent) setLoading(true);
      try {
        const result = await applicationApi.fetchApplications(
          workspace.id,
          filters,
        );
        setApplications(result.applications);
        setPagination(result.pagination);
      } catch {
        console.error("Failed to load applications");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [workspace, filters],
  );

  // Always points at the latest loadApplications, for use inside timers.
  const loadApplicationsRef = useRef(loadApplications);
  useEffect(() => {
    loadApplicationsRef.current = loadApplications;
  }, [loadApplications]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    if (view === "table") {
      loadApplications();
    }
  }, [view, loadApplications]);

  // After a reconnect, refetch the table silently (the board and panel pick up resyncKey via their keys).
  useEffect(() => {
    if (resyncKey > 0) loadApplicationsRef.current(true);
  }, [resyncKey]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setFilters((f) => ({
        ...f,
        company: companySearch || undefined,
        page: 1,
      }));
    }, 400);
    return () => clearTimeout(timeout);
  }, [companySearch]);

  useEffect(() => {
    return () => {
      if (remoteRefreshTimer.current) clearTimeout(remoteRefreshTimer.current);
    };
  }, []);

  // A burst of events (e.g. someone dragging several cards) causes one refetch, not many.
  function scheduleRemoteRefresh() {
    if (remoteRefreshTimer.current) clearTimeout(remoteRefreshTimer.current);
    remoteRefreshTimer.current = setTimeout(() => {
      loadApplicationsRef.current(true);
      setPanelRefreshKey((k) => k + 1);
    }, 400);
  }

  function handleRemoteChange(payload: { workspaceId: string }) {
    if (payload.workspaceId === workspace?.id) scheduleRemoteRefresh();
  }

  useSocketEvent<{ workspaceId: string }>(
    "application.created",
    handleRemoteChange,
  );
  useSocketEvent<{ workspaceId: string }>(
    "application.updated",
    handleRemoteChange,
  );
  useSocketEvent<{ workspaceId: string }>(
    "application.deleted",
    handleRemoteChange,
  );

  async function refreshAllData() {
    await loadApplications();
    setBoardRefreshKey((k) => k + 1);
    setPanelRefreshKey((k) => k + 1);
  }

  function openCreateModal() {
    setEditingApp(null);
    setModalOpen(true);
  }

  function openEditModal(app: Application) {
    setEditingApp(app);
    setModalOpen(true);
  }

  async function handleSubmit(data: any) {
    if (!workspace) return;
    // Errors are deliberately not caught here: the modal shows them inline next to the form
    if (editingApp) {
      await applicationApi.updateApplication(
        workspace.id,
        editingApp._id,
        data,
      );
      toast.success("Application updated");
    } else {
      await applicationApi.createApplication(workspace.id, data);
      toast.success("Application created");
    }
    await refreshAllData();
  }

  async function handleDelete(id: string) {
    if (!workspace) return;

    const app = applications.find((a) => a._id === id);
    const confirmed = await confirmAction({
      title: "Delete this application?",
      message: app
        ? `${app.company} (${app.role}) will be removed for everyone in this workspace. This can't be undone.`
        : "It will be removed for everyone in this workspace. This can't be undone.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return;

    try {
      await applicationApi.deleteApplication(workspace.id, id);
      toast.success("Application deleted");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not delete the application."));
    }
    // Refresh either way: if someone else already deleted it, this clears the stale row
    await refreshAllData();
  }

  const hasFilters = Boolean(filters.status || filters.company);

  return (
    <Page
      title="Dashboard"
      className="min-h-screen bg-gray-900 text-white p-4 md:p-8"
    >
      <header className="flex flex-wrap items-start md:items-center justify-between gap-3 mb-6">
        <div className="flex flex-col items-start gap-2 min-w-0">
          <h1 className="text-xl md:text-2xl font-bold">
            Welcome, {user?.name}
          </h1>
          <WorkspaceSwitcher />
        </div>

        <button
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="main-nav"
          className="md:hidden ml-auto bg-gray-700 hover:bg-gray-600 px-3 py-1.5 rounded text-sm"
        >
          {menuOpen ? "✕ Close" : "☰ Menu"}
        </button>

        {/* One nav for both layouts: a row on the right on wide screens, a toggled panel on phones */}
        <nav
          id="main-nav"
          className={`${menuOpen ? "flex" : "hidden"} md:flex w-full md:w-auto md:ml-auto flex-col md:flex-row md:items-center gap-3 md:gap-4 bg-gray-800 md:bg-transparent rounded-lg p-3 md:p-0`}
        >
          <InviteMembersButton />
          <Link
            to="/resume-versions"
            className="text-blue-400 hover:underline text-sm py-1 md:py-0"
          >
            Resume Versions
          </Link>
          <Link
            to="/analytics"
            className="text-blue-400 hover:underline text-sm py-1 md:py-0"
          >
            Analytics
          </Link>
          <button
            onClick={logout}
            className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded font-semibold"
          >
            Logout
          </button>
        </nav>
      </header>

      {workspace && (
        <NeedsAttentionPanel
          key={workspace.id}
          workspaceId={workspace.id}
          refreshKey={panelRefreshKey + resyncKey}
          onItemClick={openEditModal}
        />
      )}

      <div className="flex gap-2 mb-4 items-center">
        <button
          aria-pressed={view === "table"}
          onClick={() => setView("table")}
          className={`px-3 py-1 rounded text-sm ${view === "table" ? "bg-blue-600" : "bg-gray-700"}`}
        >
          Table
        </button>
        <button
          aria-pressed={view === "board"}
          onClick={() => setView("board")}
          className={`px-3 py-1 rounded text-sm ${view === "board" ? "bg-blue-600" : "bg-gray-700"}`}
        >
          Board
        </button>
        <button
          onClick={() => setActivityOpen((open) => !open)}
          aria-expanded={activityOpen}
          className={`ml-auto px-3 py-1 rounded text-sm ${activityOpen ? "bg-blue-600" : "bg-gray-700"}`}
        >
          Activity
        </button>
      </div>

      {activityOpen && workspace && (
        <ActivityFeed
          key={workspace.id}
          workspaceId={workspace.id}
          refreshKey={resyncKey}
          onClose={() => setActivityOpen(false)}
        />
      )}

      {view === "table" && (
        <>
          <div className="flex flex-wrap gap-3 mb-4 items-center">
            <input
              aria-label="Search by company"
              value={companySearch}
              onChange={(e) => setCompanySearch(e.target.value)}
              className="bg-gray-800 p-2 rounded flex-1 min-w-50"
            />

            <select
              aria-label="Filter by status"
              value={filters.status ?? ""}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  status: (e.target.value || undefined) as any,
                  page: 1,
                }))
              }
              className="bg-gray-800 p-2 rounded"
            >
              <option value="">All statuses</option>
              <option value="APPLIED">Applied</option>
              <option value="OA">OA</option>
              <option value="INTERVIEW">Interview</option>
              <option value="OFFER">Offer</option>
              <option value="REJECTED">Rejected</option>
            </select>

            <button
              onClick={openCreateModal}
              className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded font-semibold ml-auto"
            >
              + New Application
            </button>
          </div>

          <ApplicationsTable
            applications={applications}
            loading={loading}
            hasFilters={hasFilters}
            onEdit={openEditModal}
            onDelete={handleDelete}
          />

          {pagination && (
            <Pagination
              pagination={pagination}
              onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
            />
          )}
        </>
      )}

      {view === "board" && workspace && (
        <KanbanBoard
          key={workspace.id}
          workspaceId={workspace.id}
          onCardClick={openEditModal}
          refreshKey={boardRefreshKey + resyncKey}
          onStatusUpdated={refreshAllData}
        />
      )}

      <ApplicationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        initialData={editingApp}
        workspaceId={workspace?.id ?? ""}
      />
    </Page>
  );
}
