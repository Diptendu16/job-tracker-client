import { useState, useEffect, useCallback, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { useConfirm } from "../components/ConfirmDialog";
import { ListSkeleton } from "../components/Skeleton";
import type { ResumeVersion } from "../types/resumeVersion";
import * as resumeVersionApi from "../api/resumeVersionApi";
import { getErrorMessage } from "../utils/errors";
import { Page } from "../components/Page";

export default function ResumeVersions() {
  const { workspace } = useAuth();
  const confirmAction = useConfirm();

  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  // Only the first load shows the skeleton; reloads after adding or deleting are silent
  const loadVersions = useCallback(async () => {
    if (!workspace) return;
    try {
      const data = await resumeVersionApi.fetchResumeVersions(workspace.id);
      setVersions(data);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [workspace]);

  useEffect(() => {
    loadVersions();
  }, [loadVersions]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!workspace) return;
    setError("");
    setAdding(true);
    try {
      await resumeVersionApi.createResumeVersion(workspace.id, {
        name,
        url,
        notes,
      });
      setName("");
      setUrl("");
      setNotes("");
      toast.success("Resume version added");
      await loadVersions();
    } catch (err) {
      // A form problem (like an invalid link) stays next to the form
      setError(getErrorMessage(err, "Could not add this resume version."));
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(version: ResumeVersion) {
    if (!workspace) return;

    const confirmed = await confirmAction({
      title: "Delete this resume version?",
      message: `"${version.name}" will be removed for everyone in this workspace.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return;

    try {
      await resumeVersionApi.deleteResumeVersion(workspace.id, version._id);
      toast.success("Resume version deleted");
      await loadVersions();
    } catch (err) {
      // Includes "used by N applications" when the server refuses the delete
      toast.error(
        getErrorMessage(err, "Could not delete this resume version."),
      );
    }
  }

  return (
    <Page
      title="Resume versions"
      className="min-h-screen bg-gray-900 text-white p-4 md:p-8"
    >
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Resume Versions</h1>
        <Link to="/" className="text-blue-400 hover:underline text-sm">
          ← Back to Dashboard
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-gray-800 rounded-lg p-4 mb-6 space-y-3"
      >
        <h2 className="font-semibold text-gray-300">Add New Version</h2>
        {error && (
          <p role="alert" className="text-red-400 text-sm">
            {error}
          </p>
        )}
        <div>
          <label htmlFor="rv-name" className="text-gray-400 text-sm">
            Name
          </label>
          <input
            id="rv-name"
            placeholder="e.g. Frontend Resume v3"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bg-gray-700 p-2 rounded w-full"
            required
          />
        </div>
        <div>
          <label htmlFor="rv-url" className="text-gray-400 text-sm">
            Link to file (optional)
          </label>
          <input
            id="rv-url"
            inputMode="url"
            placeholder="Drive, Dropbox, etc."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="bg-gray-700 p-2 rounded w-full"
          />
        </div>
        <div>
          <label htmlFor="rv-notes" className="text-gray-400 text-sm">
            Notes (optional)
          </label>
          <textarea
            id="rv-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="bg-gray-700 p-2 rounded w-full"
            rows={2}
          />
        </div>
        <button
          type="submit"
          disabled={adding}
          className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded font-semibold disabled:opacity-50"
        >
          {adding ? "Adding..." : "Add Version"}
        </button>
      </form>

      {loadError && (
        <p className="text-red-300 text-sm mb-3">
          Could not load your resume versions.{" "}
          <button onClick={loadVersions} className="underline ml-1">
            Retry
          </button>
        </p>
      )}

      <div className="bg-gray-800 rounded-lg divide-y divide-gray-700">
        {loading ? (
          <div className="p-4">
            <ListSkeleton rows={3} label="Loading resume versions..." />
          </div>
        ) : versions.length === 0 && !loadError ? (
          <p className="p-4 text-gray-400">No resume versions yet.</p>
        ) : (
          versions.map((v) => (
            <div
              key={v._id}
              className="p-4 flex justify-between items-start gap-3"
            >
              <div className="min-w-0">
                <p className="font-semibold">{v.name}</p>
                {v.url && (
                  <a
                    href={v.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 text-sm hover:underline"
                  >
                    View file
                  </a>
                )}
                {v.notes && (
                  <p className="text-gray-400 text-sm mt-1">{v.notes}</p>
                )}
              </div>
              <button
                onClick={() => handleDelete(v)}
                className="text-red-400 hover:underline text-sm"
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </Page>
  );
}
