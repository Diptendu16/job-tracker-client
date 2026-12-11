import { useEffect, type ReactNode } from "react";

interface Props {
  title: string;
  className?: string;
  children: ReactNode;
}

// The <main> landmark every page needs, plus a tab title that says where you are
export function Page({ title, className = "", children }: Props) {
  useEffect(() => {
    document.title = `${title} · Job Tracker`;
  }, [title]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={`min-h-screen bg-gray-900 text-white outline-none ${className}`}
    >
      {children}
    </main>
  );
}
