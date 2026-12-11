import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import * as inviteApi from "../api/inviteApi";
import { getErrorMessage } from "../utils/errors";
import { useModalBehavior } from "../hooks/useModalBehavior";

export function InviteMembersButton() {
  const { workspace } = useAuth();
  const [open, setOpen] = useState(false);
  // Remembered per workspace, so one workspace's link can never be shown for another
  const [invite, setInvite] = useState<{
    workspaceId: string;
    link: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const dialogRef = useModalBehavior<HTMLDivElement>(open, () =>
    setOpen(false),
  );

  if (!workspace || workspace.role !== "OWNER") return null;

  const workspaceId = workspace.id;
  const link = invite?.workspaceId === workspaceId ? invite.link : "";

  async function handleOpen() {
    setOpen(true);
    if (link) return;

    setLoading(true);
    try {
      const result = await inviteApi.createInvite(workspaceId);
      setInvite({ workspaceId, link: result.link });
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not create an invite link."));
      setOpen(false);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success("Invite link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be refused by the browser
      toast.error(
        "Couldn't copy automatically. Select the link and copy it manually.",
      );
    }
  }

  return (
    <>
      <button
        onClick={handleOpen}
        className="text-blue-400 hover:underline text-sm text-left py-1 md:py-0"
      >
        Invite Members
      </button>

      {open && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-title"
            tabIndex={-1}
            className="bg-gray-800 rounded-lg w-full max-w-md p-6 outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="invite-title" className="text-xl font-bold text-white mb-3">
              Invite Members
            </h2>
            {loading ? (
              <p role="status" className="text-gray-400">
                Generating link...
              </p>
            ) : (
              <>
                <p className="text-gray-400 text-sm mb-3">
                  Anyone with this link can join within 7 days.
                </p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    aria-label="Invite link"
                    value={link}
                    onFocus={(e) => e.target.select()}
                    className="bg-gray-700 text-white p-2 rounded flex-1 min-w-0 text-sm"
                  />
                  <button
                    onClick={handleCopy}
                    className="bg-blue-600 hover:bg-blue-700 px-3 py-2 rounded text-sm"
                  >
                    {copied ? "Copied!" : "Copy"}
                  </button>
                </div>
              </>
            )}
            <div className="flex justify-end mt-4">
              <button
                onClick={() => setOpen(false)}
                className="text-gray-400 hover:text-white text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
