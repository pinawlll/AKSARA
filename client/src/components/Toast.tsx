import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type ToastType = 'success' | 'error';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

const ToastContext = {
  toasts: [] as Toast[],
  listeners: [] as ((toasts: Toast[]) => void)[],
  add(message: string, type: ToastType) {
    const id = Math.random().toString(36).slice(2);
    this.toasts.push({ id, message, type });
    this.listeners.forEach((l) => l([...this.toasts]));
    setTimeout(() => this.remove(id), 5000);
  },
  remove(id: string) {
    this.toasts = this.toasts.filter((t) => t.id !== id);
    this.listeners.forEach((l) => l([...this.toasts]));
  },
  subscribe(listener: (toasts: Toast[]) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  },
};

export function toast(message: string, type: ToastType = 'success') {
  ToastContext.add(message, type);
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    return ToastContext.subscribe(setToasts);
  }, []);

  return createPortal(
    <div className="toast-container">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.type}`} role="alert">
          {t.message}
        </div>
      ))}
    </div>,
    document.body,
  );
}