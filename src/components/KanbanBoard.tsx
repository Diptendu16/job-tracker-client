import { useState, useEffect, useCallback, useRef } from "react";
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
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

function columnTitle(status: string): string {
  return COLUMNS.find((c) => c.status === status)?.title ?? status;
}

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
  const [announcement, setAnnouncement] = useState("");
  // IDs deleted during this session, so a late "updated" event can't resurrect a deleted card.
  const deletedIdsRef = useRef<Set<string>>(new Set());
  // A card that was moved by keyboard, so focus can follow it into its new column
  const pendingFocusRef = useRef<string | null>(null);
  const announceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sensors = useSensors(
    // Mouse: starts after moving 6px, so a plain click still opens the edit modal
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Touch: press and hold for 250ms to pick a card up. A quick tap opens the modal,
    // and swiping before the hold completes scrolls the page as normal.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    // No dnd-kit keyboard sensor: Enter and the arrow keys are handled by the cards themselves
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

  // A moved card lands in a different column, so React creates a new element for it.
  // Put focus on that new element, or a keyboard user would be dropped back at the top of the page.
  useEffect(() => {
    const id = pendingFocusRef.current;
    if (!id) return;
    pendingFocusRef.current = null;
    document.querySelector<HTMLElement>(`[data-card-id="${id}"]`)?.focus();
  }, [applications]);

  useEffect(() => {
    return () => {
      if (announceTimer.current) clearTimeout(announceTimer.current);
    };
  }, []);

  // Text for the hidden live region that screen readers speak. Cleared first, so saying the
  // same sentence twice in a row is still announced.
  function announce(message: string) {
    setAnnouncement("");
    if (announceTimer.current) clearTimeout(announceTimer.current);
    announceTimer.current = setTimeout(() => setAnnouncement(message), 50);
  }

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

  // One move routine for mouse, touch and keyboard: optimistic update, save, roll back on failure
  async function moveApplication(
    applicationId: string,
    newStatus: ApplicationStatus,
    refocus = false,
  ) {
    const app = applications.find((a) => a._id === applicationId);
    if (!app || app.status === newStatus) return;

    const previousStatus = app.status;
    if (refocus) pendingFocusRef.current = applicationId;

    setApplications((prev) =>
      prev.map((a) =>
        a._id === applicationId ? { ...a, status: newStatus } : a,
      ),
    );

    try {
      await applicationApi.updateApplication(workspaceId, applicationId, {
        status: newStatus,
      });
      announce(`Moved ${app.company} to ${columnTitle(newStatus)}.`);
      onStatusUpdated().catch(() => {
        console.error("Failed to refresh other views after status update");
      });
    } catch (err) {
      if (refocus) pendingFocusRef.current = applicationId;
      setApplications((prev) =>
        prev.map((a) =>
          a._id === applicationId ? { ...a, status: previousStatus } : a,
        ),
      );
      announce(
        `Couldn't move ${app.company}. It is back in ${columnTitle(previousStatus)}.`,
      );
      toast.error(`Couldn't move "${app.company}"`, {
        description: getErrorMessage(err),
      });
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    moveApplication(String(active.id), over.id as ApplicationStatus);
  }

  function handleKeyboardMove(app: Application, direction: -1 | 1) {
    const index = COLUMNS.findIndex((c) => c.status === app.status);
    const target = COLUMNS[index + direction];

    if (!target) {
      announce(
        `${app.company} is already in the ${direction === -1 ? "first" : "last"} column, ${columnTitle(app.status)}.`,
      );
      return;
    }
    moveApplication(app._id, target.status, true);
  }

  const cardName = (id: string | number) =>
    applications.find((a) => a._id === String(id))?.company ?? "card";
  const columnName = (id: string | number) => columnTitle(String(id));

  // Replaces dnd-kit's default spoken messages, which would read out raw database IDs.
  // The final "Moved ..." message is spoken after the server confirms, so drop is silent here.
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${cardName(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${cardName(active.id)} is over ${columnName(over.id)}.`
        : `${cardName(active.id)} is not over a column.`,
    onDragEnd: ({ active, over }) =>
      over
        ? undefined
        : `${cardName(active.id)} was dropped outside the columns and did not move.`,
    onDragCancel: ({ active }) => `Cancelled moving ${cardName(active.id)}.`,
  };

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

      <p className="md:hidden text-xs text-gray-400 mb-2">
        Press and hold a card to move it. Tap a card to edit it.
      </p>
      <p className="hidden md:block text-xs text-gray-400 mb-2">
        Keyboard: select a card, press Enter to edit it, or ← / → to move it
        between columns.
      </p>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <DndContext
        sensors={sensors}
        onDragEnd={handleDragEnd}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "Press Enter to edit this application. Press the left or right arrow key to move it to the previous or next column.",
          },
        }}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.status}
              status={col.status}
              title={col.title}
              applications={applications.filter((a) => a.status === col.status)}
              onCardClick={onCardClick}
              onMoveCard={handleKeyboardMove}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}
