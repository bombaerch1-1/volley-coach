import { useEffect } from 'react';
import { create } from 'zustand';

interface ToastState {
  msg: string | null;
  show: (msg: string) => void;
}
export const useToast = create<ToastState>()((set) => ({ msg: null, show: (msg) => set({ msg }) }));
export const toast = (msg: string) => useToast.getState().show(msg);

export function Toaster() {
  const msg = useToast((s) => s.msg);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => useToast.setState({ msg: null }), 2600);
    return () => clearTimeout(id);
  }, [msg]);
  return msg ? (
    <div className="toast" role="status" aria-live="polite">
      {msg}
    </div>
  ) : null;
}
