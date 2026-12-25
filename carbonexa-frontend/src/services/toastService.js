export const toastEventName = 'carbonexa:toast';

export function showToast(message, type = 'success') {
  if (!message || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(toastEventName, {
    detail: { message, type },
  }));
}
