// One-shot message for the next screen that shows toasts (Today). docs/spec.md "Empty states".
let next: string | null = null;

export const queueToast = (message: string) => {
  next = message;
};

export const takeToast = () => {
  const m = next;
  next = null;
  return m;
};
