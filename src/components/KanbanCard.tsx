import type { KeyboardEvent } from "react";
import { useDraggable } from "@dnd-kit/core";
import type { Application } from "../types/application";
import { formatDateOnly } from "../utils/dates";

interface Props {
  application: Application;
  onClick: () => void;
  onMove: (direction: -1 | 1) => void;
}

export function KanbanCard({ application, onClick, onMove }: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: application._id,
    });

  const style = transform
    ? { transform: `translate(${transform.x}px, ${transform.y}px)` }
    : undefined;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Ignore keys pressed on anything inside the card
    if (event.target !== event.currentTarget) return;

    if (event.key === "Enter") {
      event.preventDefault();
      onClick();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault(); // also stops the arrow from scrolling the board sideways
      // Holding the key down fires repeats; one press should mean exactly one move
      if (!event.repeat) onMove(event.key === "ArrowLeft" ? -1 : 1);
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-card-id={application._id}
      {...listeners}
      {...attributes}
      onKeyDown={handleKeyDown}
      onClick={onClick}
      className={`bg-gray-700 rounded p-3 mb-2 cursor-grab active:cursor-grabbing select-none [-webkit-touch-callout:none] ${
        isDragging ? "opacity-50 z-50 relative" : ""
      }`}
    >
      <p className="font-semibold text-white text-sm">{application.company}</p>
      <p className="text-gray-300 text-xs">{application.role}</p>
      <p className="text-gray-400 text-xs mt-1">
        {formatDateOnly(application.appliedDate)}
      </p>
    </div>
  );
}
