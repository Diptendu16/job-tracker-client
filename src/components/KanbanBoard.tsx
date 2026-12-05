import { useState, useEffect, useCallback, useRef } from "react";
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { toast } from "sonner";
import type { Application, ApplicationStatus } from "../types/application";
import type {
  ApplicationEventPayload,
  ApplicationDeletedPayload,
} from "../types/events";
import * as applicationApi from "../api/applicationApi";
import { useSocketEvent } from "../hooks/useSocketEvent";
import { getErrorMessage } from "../utils/errors";
import { KanbanColumn } from "./KanbanColumn";
import { BoardSkeleton } from "./Skeleton";

const COLUMNS: { status: ApplicationStatus; title: string }[] = [
  { status: "APPLIED", title: "Applied" },
  { status: "OA", title: "OA" },
  { status: "INTERVIEW", title: "Interview" },
  { status: "OFFER", title: "Offer" },
  { status: "REJECTED", title: "Rejected" },
];

interface Props {
  workspaceId: string;
  onCardClick: (app: Application) => void;
  refreshKey: number;
  onStatusUpdated: () => Promise<void>;
}

export function KanbanBoard({
  workspaceId,
  onCardClick,
  refreshKey,
  onStatusUpdated,
}: Props) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  // IDs deleted during this session, so a late "updated" event can't resurrect a deleted card.
  const deletedIdsRef = useRef<Set<string>>(new Set());

  const sensors = useSensors(
    // Mouse: starts after moving 6px, so a plain click still opens the edit modal
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Touch: press and hold for 250ms to pick a card up. A quick tap opens the modal,
    // and swiping before the hold completes scrolls the page as normal.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor),
  );

  // Only the first load shows the skeleton. Later refetches are silent, so the board
  // doesn't flash. Dashboard remounts this component per workspace via key={workspace.id}.
  const loadBoard = useCallback(async () => {
    try {
      const data = await applicationApi.fetchBoardApplications(workspaceId);
      setApplications(data);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard, refreshKey]);

  function applyRemoteUpsert(incoming: Application) {
    if (deletedIdsRef.current.has(incoming._id)) return;

    setApplications((prev) => {
      const existing = prev.find((a) => a._id === incoming._id);

      // New card: insert at the top (the server sorts newest first).
      if (!existing) return [incoming, ...prev];

      // Older than what we already have: stale/out-of-order event, ignore it.
      if (new Date(incoming.updatedAt) < new Date(existing.updatedAt))
        return prev;

      // Same or newer: replace by _id. Applying the same event twice changes nothing.
      return prev.map((a) => (a._id === incoming._id ? incoming : a));
    });
  }

  useSocketEvent<ApplicationEventPayload>("application.created", (payload) => {
    if (payload.workspaceId === workspaceId)
      applyRemoteUpsert(payload.application);
  });

  useSocketEvent<ApplicationEventPayload>("application.updated", (payload) => {
    if (payload.workspaceId === workspaceId)
      applyRemoteUpsert(payload.application);
  });

  useSocketEvent<ApplicationDeletedPayload>(
    "application.deleted",
    (payload) => {
      if (payload.workspaceId !== workspaceId) return;
      deletedIdsRef.current.add(payload.applicationId);
      setApplications((prev) =>
        prev.filter((a) => a._id !== payload.applicationId),
      );
    },
  );

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;

    const applicationId = active.id as string;
    const newStatus = over.id as ApplicationStatus;

    const draggedApp = applications.find((a) => a._id === applicationId);
    if (!draggedApp || draggedApp.status === newStatus) return;

    const previousStatus = draggedApp.status;

    setApplications((prev) =>
      prev.map((a) =>
        a._id === applicationId ? { ...a, status: newStatus } : a,
      ),
    );

    try {
      await applicationApi.updateApplication(workspaceId, applicationId, {
        status: newStatus,
      });
      onStatusUpdated().catch(() => {
        console.error("Failed to refresh other views after status update");
      });
    } catch (err) {
      setApplications((prev) =>
        prev.map((a) =>
          a._id === applicationId ? { ...a, status: previousStatus } : a,
        ),
      );
      toast.error(`Couldn't move "${draggedApp.company}"`, {
        description: getErrorMessage(err),
      });
    }
  }

  if (loading) {
    return <BoardSkeleton />;
  }

  return (
    <div>
      {loadError && (
        <div className="bg-red-900/40 text-red-300 text-sm p-2 rounded mb-3">
          Could not load the board.{" "}
          <button onClick={loadBoard} className="underline ml-1">
            Retry
          </button>
        </div>
      )}
      <p className="md:hidden text-xs text-gray-500 mb-2">
        Press and hold a card to move it. Tap a card to edit it.
      </p>
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.status}
              status={col.status}
              title={col.title}
              applications={applications.filter((a) => a.status === col.status)}
              onCardClick={onCardClick}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}
