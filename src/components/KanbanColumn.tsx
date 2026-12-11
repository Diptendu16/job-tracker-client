import { useDroppable } from "@dnd-kit/core";
import type { Application, ApplicationStatus } from "../types/application";
import { KanbanCard } from "./KanbanCard";

interface Props {
  status: ApplicationStatus;
  title: string;
  applications: Application[];
  onCardClick: (app: Application) => void;
  onMoveCard: (app: Application, direction: -1 | 1) => void;
}

export function KanbanColumn({
  status,
  title,
  applications,
  onCardClick,
  onMoveCard,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const count = applications.length;

  return (
    <div
      ref={setNodeRef}
      className={`bg-gray-800 rounded-lg p-3 w-64 flex-shrink-0 ${isOver ? "ring-2 ring-blue-500" : ""}`}
    >
      <h3 className="text-gray-300 font-semibold text-sm mb-3 flex justify-between">
        {title}
        <span className="text-gray-400">
          <span aria-hidden="true">{count}</span>
          <span className="sr-only">
            , {count} {count === 1 ? "application" : "applications"}
          </span>
        </span>
      </h3>
      <div className="min-h-[100px]">
        {applications.map((app) => (
          <KanbanCard
            key={app._id}
            application={app}
            onClick={() => onCardClick(app)}
            onMove={(direction) => onMoveCard(app, direction)}
          />
        ))}
      </div>
    </div>
  );
}
