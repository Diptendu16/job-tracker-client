import type { Application } from "../types/application";
import { StatusBadge } from "./StatusBadge";
import { formatDateOnly } from "../utils/dates";
import { ApplicationsSkeleton } from "./Skeleton";

interface Props {
  applications: Application[];
  loading: boolean;
  hasFilters: boolean;
  onEdit: (app: Application) => void;
  onDelete: (id: string) => void;
}

export function ApplicationsTable({
  applications,
  loading,
  hasFilters,
  onEdit,
  onDelete,
}: Props) {
  if (loading) return <ApplicationsSkeleton />;

  if (applications.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg p-6 text-center text-gray-400">
        {hasFilters
          ? "No applications match your search or filter."
          : "No applications yet. Add your first one."}
      </div>
    );
  }

  return (
    <>
      {/* Wide screens: the table, unchanged */}
      <div className="hidden md:block bg-gray-800 rounded-lg overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-gray-700 text-gray-300 text-sm">
            <tr>
              <th scope="col" className="p-3">Company</th>
              <th scope="col" className="p-3">Role</th>
              <th scope="col" className="p-3">Platform</th>
              <th scope="col" className="p-3">Status</th>
              <th scope="col" className="p-3">Applied</th>
              <th scope="col" className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {applications.map((app) => (
              <tr key={app._id} className="border-t border-gray-700">
                <td className="p-3 font-medium">{app.company}</td>
                <td className="p-3 text-gray-300">{app.role}</td>
                <td className="p-3 text-gray-400 text-sm">
                  {app.platform.replace("_", " ")}
                </td>
                <td className="p-3">
                  <StatusBadge status={app.status} />
                </td>
                <td className="p-3 text-gray-400 text-sm">
                  {formatDateOnly(app.appliedDate)}
                </td>
                <td className="p-3 space-x-2">
                  <button
                    onClick={() => onEdit(app)}
                    className="text-blue-400 hover:underline text-sm"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => onDelete(app._id)}
                    className="text-red-400 hover:underline text-sm"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phones: one compact card per application */}
      <ul className="md:hidden space-y-3">
        {applications.map((app) => (
          <li key={app._id} className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-white truncate">
                  {app.company}
                </p>
                <p className="text-sm text-gray-300 truncate">{app.role}</p>
              </div>
              <StatusBadge status={app.status} />
            </div>
            <p className="text-xs text-gray-400 mt-2">
              {app.platform.replace("_", " ")} · Applied{" "}
              {formatDateOnly(app.appliedDate)}
            </p>
            <div className="flex gap-5 mt-3">
              <button
                onClick={() => onEdit(app)}
                className="text-blue-400 text-sm py-1"
              >
                Edit
              </button>
              <button
                onClick={() => onDelete(app._id)}
                className="text-red-400 text-sm py-1"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
