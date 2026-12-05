import axios from "axios";

interface FieldError {
  field: string;
  message: string;
}

// True when the request never got any response: server down, no internet, blocked by the browser
export function isNetworkError(err: unknown): boolean {
  return axios.isAxiosError(err) && !err.response;
}

// Turns any failed request into one accurate, user-readable sentence
export function getErrorMessage(
  err: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (!axios.isAxiosError(err)) return fallback;

  if (!err.response) {
    return "Can't reach the server. Check your connection and try again.";
  }

  const { status, data } = err.response;

  // Validation errors: list the reasons the server sent, field by field
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return (data.errors as FieldError[])
      .map((e) => `${e.field}: ${e.message}`)
      .join(", ");
  }

  if (status === 401) return "Your session has expired. Please log in again.";

  // Our own 4xx messages ("Resume version not found...", rate limit text) are written for users
  if (typeof data?.message === "string" && data.message && status < 500)
    return data.message;

  if (status === 429)
    return "Too many requests. Please wait a moment and try again.";
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "That item no longer exists.";
  if (status >= 500)
    return "Something went wrong on our side. Please try again.";
  return fallback;
}
