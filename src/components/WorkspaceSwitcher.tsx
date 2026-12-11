import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";

export function WorkspaceSwitcher() {
  const { workspace, workspaces, switchWorkspace } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    // Tabbing out of the open list closes it
    function handleFocusIn(event: FocusEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", handleFocusIn);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, [open]);

  if (!workspace) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="workspace-list"
        aria-label={`Workspace: ${workspace.name}. Switch workspace`}
        className="bg-gray-700 hover:bg-gray-600 px-3 py-1.5 rounded text-sm flex items-center gap-2"
      >
        {workspace.name}
        <span aria-hidden="true" className="text-gray-400">
          ▾
        </span>
      </button>

      {open && (
        <ul
          id="workspace-list"
          className="absolute mt-1 bg-gray-800 border border-gray-700 rounded-lg shadow-lg w-56 z-40"
        >
          {workspaces.map((ws) => (
            <li key={ws.id}>
              <button
                onClick={() => {
                  switchWorkspace(ws.id);
                  setOpen(false);
                  buttonRef.current?.focus();
                }}
                aria-current={ws.id === workspace.id ? "true" : undefined}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-700 ${
                  ws.id === workspace.id ? "text-blue-400" : "text-white"
                }`}
              >
                {ws.name}
                <span className="text-gray-400 text-xs block">
                  {ws.role}
                  {ws.isPersonal ? " · Personal" : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
