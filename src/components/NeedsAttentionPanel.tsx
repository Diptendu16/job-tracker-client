import { useState, useEffect, useCallback } from "react";
import type { Application, NeedsAttentionItem } from "../types/application";
import * as applicationApi from "../api/applicationApi";

interface Props {
  workspaceId: string;
  refreshKey: number;
  onItemClick: (item: Application) => void;
}

const reasonStyles: Record<string, string> = {
  "Deadline passed": "bg-red-500/20 text-red-300",
  "Deadline soon": "bg-orange-500/20 text-orange-300",
  "Follow-up due": "bg-yellow-500/20 text-yellow-300",
  "Stale (no activity)": "bg-gray-500/20 text-gray-300",
};

export function NeedsAttentionPanel({
  workspaceId,
  refreshKey,
  onItemClick,
}: Props) {
  const [items, setItems] = useState<NeedsAttentionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  // Only the initial load counts as "loading". Later refetches are silent, otherwise the
  // panel would vanish and reappear on every live update. Dashboard remounts this per workspace.
  const load = useCallback(async () => {
    try {
      const data = await applicationApi.fetchNeedsAttention(workspaceId);
      setItems(data);
    } catch {
      console.error("Failed to load needs-attention items");
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (loading || items.length === 0) return null;

  const visibleItems = expanded ? items : items.slice(0, 3);

  return (
    <section
      aria-labelledby="needs-attention-title"
      className="bg-yellow-900/20 border border-yellow-700/40 rounded-lg p-4 mb-6"
    >
      <div className="flex justify-between items-center mb-3">
        <h2
          id="needs-attention-title"
          className="font-semibold text-yellow-300"
        >
          <span aria-hidden="true">⚠ </span>
          {items.length} application{items.length > 1 ? "s" : ""} need attention
        </h2>
        {items.length > 3 && (
          <button
            onClick={() => setExpanded((e) => !e)}
            aria-expanded={expanded}
            className="text-sm text-yellow-400 hover:underline"
          >
            {expanded ? "Show less" : `Show all ${items.length}`}
          </button>
        )}
      </div>

      <ul className="space-y-2">
        {visibleItems.map(({ application, reasons }) => (
          <li key={application._id}>
            {/* A real button, so it can be reached with Tab and opened with Enter or Space */}
            <button
              type="button"
              onClick={() => onItemClick(application)}
              className="w-full text-left bg-gray-800 hover:bg-gray-700 rounded p-3"
            >
              <span className="block font-medium text-white text-sm">
                {application.company} — {application.role}
              </span>
              <span className="flex flex-wrap gap-2 mt-1">
                {reasons.map((reason) => (
                  <span
                    key={reason}
                    className={`text-xs px-2 py-0.5 rounded ${reasonStyles[reason] ?? "bg-gray-600 text-gray-300"}`}
                  >
                    {reason}
                  </span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
