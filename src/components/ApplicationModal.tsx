import { useState, useEffect, type FormEvent } from "react";
import { getErrorMessage } from "../utils/errors";
import { useModalBehavior } from "../hooks/useModalBehavior";
import type {
  Application,
  ApplicationFormData,
  ApplicationPlatform,
  ApplicationStatus,
} from "../types/application";
import type { ResumeVersion } from "../types/resumeVersion";
import * as resumeVersionApi from "../api/resumeVersionApi";
import { todayLocalInputValue, toDateInputValue } from "../utils/dates";

const PLATFORMS: ApplicationPlatform[] = [
  "INTERNSHALA",
  "LINKEDIN",
  "NAUKRI",
  "COMPANY_WEBSITE",
  "WELLFOUND",
  "REFERRAL",
  "CAMPUS_PLACEMENT",
  "OTHER",
];

const STATUSES: ApplicationStatus[] = [
  "APPLIED",
  "OA",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
];

// Fields the server lets you remove by sending null
const CLEARABLE_KEYS = [
  "deadline",
  "oaDate",
  "interviewDate",
  "followUpDate",
  "resumeVersion",
] as const;

type Payload = Record<string, unknown>;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Payload) => Promise<void>;
  initialData?: Application | null;
  workspaceId: string;
}

// A function (not a constant) so "today" is computed when the modal opens, not when the app loads
function makeEmptyForm(): ApplicationFormData {
  return {
    company: "",
    role: "",
    platform: "LINKEDIN",
    status: "APPLIED",
    appliedDate: todayLocalInputValue(),
    deadline: "",
    oaDate: "",
    interviewDate: "",
    followUpDate: "",
    notes: "",
    resumeVersion: "",
  };
}

function formFromApplication(app: Application): ApplicationFormData {
  return {
    company: app.company,
    role: app.role,
    platform: app.platform,
    status: app.status,
    appliedDate: toDateInputValue(app.appliedDate),
    deadline: toDateInputValue(app.deadline),
    oaDate: toDateInputValue(app.oaDate),
    interviewDate: toDateInputValue(app.interviewDate),
    followUpDate: toDateInputValue(app.followUpDate),
    notes: app.notes ?? "",
    resumeVersion: app.resumeVersion ?? "",
  };
}

// Create: send everything except blank optional fields
function buildCreatePayload(form: ApplicationFormData): Payload {
  const payload: Payload = { ...form };
  for (const key of CLEARABLE_KEYS) {
    if (payload[key] === "") delete payload[key];
  }
  if (payload.notes === "") delete payload.notes;
  return payload;
}

// Edit: send ONLY the fields the user changed. Anything they didn't touch (like a status a
// teammate just changed) is left alone. A date or resume that was emptied becomes null,
// which tells the server to remove it.
function buildEditPayload(
  form: ApplicationFormData,
  baseline: ApplicationFormData,
): Payload {
  const payload: Payload = {};
  for (const key of Object.keys(form) as (keyof ApplicationFormData)[]) {
    if (form[key] === baseline[key]) continue;
    const isClearable = (CLEARABLE_KEYS as readonly string[]).includes(key);
    payload[key] = isClearable && form[key] === "" ? null : form[key];
  }
  return payload;
}

export function ApplicationModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  workspaceId,
}: Props) {
  const [form, setForm] = useState<ApplicationFormData>(makeEmptyForm);
  const [baseline, setBaseline] = useState<ApplicationFormData>(makeEmptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [resumeVersions, setResumeVersions] = useState<ResumeVersion[]>([]);

  useEffect(() => {
    if (isOpen && workspaceId) {
      resumeVersionApi
        .fetchResumeVersions(workspaceId)
        .then(setResumeVersions)
        .catch(() => setResumeVersions([]));
    }
  }, [isOpen, workspaceId]);

  useEffect(() => {
    const next = initialData
      ? formFromApplication(initialData)
      : makeEmptyForm();
    setForm(next);
    setBaseline(next); // what the form looked like when it opened, to detect changes
    setError("");
  }, [initialData, isOpen]);

  const dialogRef = useModalBehavior<HTMLDivElement>(isOpen, onClose);
  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const payload = initialData
      ? buildEditPayload(form, baseline)
      : buildCreatePayload(form);

    // Nothing changed: no request, no activity entry
    if (initialData && Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center z-50 sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-modal-title"
        tabIndex={-1}
        className="bg-gray-800 w-full sm:max-w-lg rounded-t-xl sm:rounded-lg max-h-[92dvh] sm:max-h-[90dvh] flex flex-col outline-none"
      >
        <h2
          id="application-modal-title"
          className="text-xl font-bold text-white px-4 pt-4 pb-3 sm:px-6 sm:pt-6"
        >
          {initialData ? "Edit Application" : "New Application"}
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          {/* Only this area scrolls */}
          <div className="overflow-y-auto px-4 sm:px-6 pb-3 space-y-3 flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="app-company" className="text-gray-400 text-sm">
                  Company
                </label>
                <input
                  id="app-company"
                  value={form.company}
                  onChange={(e) =>
                    setForm({ ...form, company: e.target.value })
                  }
                  className="bg-gray-700 text-white p-2 rounded w-full"
                  required
                />
              </div>
              <div>
                <label htmlFor="app-role" className="text-gray-400 text-sm">
                  Role
                </label>
                <input
                  id="app-role"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="bg-gray-700 text-white p-2 rounded w-full"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="app-platform" className="text-gray-400 text-sm">
                  Platform
                </label>
                <select
                  id="app-platform"
                  value={form.platform}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      platform: e.target.value as ApplicationPlatform,
                    })
                  }
                  className="bg-gray-700 text-white p-2 rounded w-full"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="app-status" className="text-gray-400 text-sm">
                  Status
                </label>
                <select
                  id="app-status"
                  value={form.status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value as ApplicationStatus,
                    })
                  }
                  className="bg-gray-700 text-white p-2 rounded w-full"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="app-applied" className="text-gray-400 text-sm">
                Applied Date
              </label>
              <input
                id="app-applied"
                type="date"
                value={form.appliedDate}
                onChange={(e) =>
                  setForm({ ...form, appliedDate: e.target.value })
                }
                className="bg-gray-700 text-white p-2 rounded w-full"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="app-deadline" className="text-gray-400 text-sm">
                  Deadline
                </label>
                <input
                  id="app-deadline"
                  type="date"
                  value={form.deadline ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, deadline: e.target.value })
                  }
                  className="bg-gray-700 text-white p-2 rounded w-full"
                />
              </div>
              <div>
                <label htmlFor="app-oa" className="text-gray-400 text-sm">
                  OA Date
                </label>
                <input
                  id="app-oa"
                  type="date"
                  value={form.oaDate ?? ""}
                  onChange={(e) => setForm({ ...form, oaDate: e.target.value })}
                  className="bg-gray-700 text-white p-2 rounded w-full"
                />
              </div>
              <div>
                <label
                  htmlFor="app-interview"
                  className="text-gray-400 text-sm"
                >
                  Interview Date
                </label>
                <input
                  id="app-interview"
                  type="date"
                  value={form.interviewDate ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, interviewDate: e.target.value })
                  }
                  className="bg-gray-700 text-white p-2 rounded w-full"
                />
              </div>
              <div>
                <label htmlFor="app-followup" className="text-gray-400 text-sm">
                  Follow-up Date
                </label>
                <input
                  id="app-followup"
                  type="date"
                  value={form.followUpDate ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, followUpDate: e.target.value })
                  }
                  className="bg-gray-700 text-white p-2 rounded w-full"
                />
              </div>
            </div>

            <div>
              <label htmlFor="app-resume" className="text-gray-400 text-sm">
                Resume Version (optional)
              </label>
              <select
                id="app-resume"
                value={form.resumeVersion ?? ""}
                onChange={(e) =>
                  setForm({ ...form, resumeVersion: e.target.value })
                }
                className="bg-gray-700 text-white p-2 rounded w-full"
              >
                <option value="">None</option>
                {resumeVersions.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="app-notes" className="text-gray-400 text-sm">
                Notes
              </label>
              <textarea
                id="app-notes"
                value={form.notes ?? ""}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="bg-gray-700 text-white p-2 rounded w-full"
                rows={3}
              />
            </div>
          </div>

          {/* Always visible, outside the scrolling area */}
          {error && (
            <p role="alert" className="text-red-400 text-sm px-4 sm:px-6 pt-2">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-3 px-4 py-3 sm:px-6 sm:py-4 border-t border-gray-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-gray-600 hover:bg-gray-700 text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
            >
              {submitting ? "Saving..." : initialData ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
