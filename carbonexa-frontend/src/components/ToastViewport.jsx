import { useCallback, useEffect, useState } from 'react';
import { Check, Info, X } from 'lucide-react';
import { toastEventName } from '../services/toastService';

function ToastItem({ toast, onDismiss }) {
  useEffect(() => {
    const timeout = window.setTimeout(() => onDismiss(toast.id), 4200);
    return () => window.clearTimeout(timeout);
  }, [onDismiss, toast.id]);

  return (
    <div className={`app-toast app-toast-${toast.type}`} role="status">
      {toast.type === 'success' ? <Check size={16} aria-hidden="true" /> : <Info size={16} aria-hidden="true" />}
      <span>{toast.message}</span>
      <button type="button" aria-label="Dismiss notification" onClick={() => onDismiss(toast.id)}>
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

function ToastViewport() {
  const [toasts, setToasts] = useState([]);
  const dismissToast = useCallback(
    (id) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    [],
  );

  useEffect(() => {
    const handleToast = (event) => {
      const { message, type = 'success' } = event.detail || {};
      if (!message) return;
      setToasts((current) => [
        ...current.slice(-2),
        { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`, message, type },
      ]);
    };
    window.addEventListener(toastEventName, handleToast);
    return () => window.removeEventListener(toastEventName, handleToast);
  }, []);

  return (
    <div className="app-toast-viewport" aria-live="polite" aria-relevant="additions">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
}

export default ToastViewport;
