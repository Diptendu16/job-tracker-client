import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useModalBehavior } from "../hooks/useModalBehavior";

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  destructive?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Returns a promise that resolves true (confirmed) or false (cancelled)
  const confirm = useCallback<ConfirmFn>((opts) => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current?.(false); // if one is somehow already open, answer it "no"
      resolverRef.current = resolve;
      setOptions(opts);
    });
  }, []);

  function close(result: boolean) {
    resolverRef.current?.(result);
    resolverRef.current = null;
    setOptions(null);
  }

  // Esc cancels, Tab stays inside, and Cancel gets focus first so Enter never deletes by accident
  const dialogRef = useModalBehavior<HTMLDivElement>(
    options !== null,
    () => close(false),
    cancelRef,
  );

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-60 p-4"
          onClick={() => close(false)}
        >
          <div
            ref={dialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby={options.message ? "confirm-message" : undefined}
            tabIndex={-1}
            className="bg-gray-800 rounded-lg w-full max-w-sm p-6 outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirm-title" className="text-lg font-bold text-white">
              {options.title}
            </h2>
            {options.message && (
              <p id="confirm-message" className="text-gray-300 text-sm mt-2">
                {options.message}
              </p>
            )}
            <div className="flex justify-end gap-3 mt-6">
              <button
                ref={cancelRef}
                onClick={() => close(false)}
                className="px-4 py-2 rounded bg-gray-600 hover:bg-gray-700 text-white"
              >
                Cancel
              </button>
              <button
                onClick={() => close(true)}
                className={`px-4 py-2 rounded text-white ${
                  options.destructive
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {options.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext);
  if (!confirm)
    throw new Error("useConfirm must be used within ConfirmProvider");
  return confirm;
}
