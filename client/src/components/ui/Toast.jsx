import { createContext, useState, useEffect } from 'react';
import { CircleCheck, X } from 'lucide-react';
export const Notify = createContext(null);
export default function ToastProvider({ children }) {
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  return (
    <Notify.Provider value={(message) => setNotice({ message })}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed right-4 bottom-4 left-4 z-30 sm:left-auto"
      >
        {notice && (
          <div className="panel flex items-center gap-3 p-4 shadow-xl">
            <CircleCheck size={18} className="text-success" />
            {notice.message}
            <button
              type="button"
              className="pointer-events-auto ml-auto cursor-pointer p-1"
              aria-label="Dismiss notification"
              onClick={() => setNotice(null)}
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>
    </Notify.Provider>
  );
}
