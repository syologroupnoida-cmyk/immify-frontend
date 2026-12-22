export const OPEN_QUOTE_EVENT = 'immify-open-quote';

export function openQuote(initialValues = {}) {
  window.dispatchEvent(new CustomEvent(OPEN_QUOTE_EVENT, { detail: initialValues }));
}
