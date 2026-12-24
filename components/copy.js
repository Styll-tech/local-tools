import { showToast } from './toast.js';

function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';

  const previousFocus = document.activeElement;
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, text.length);

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    textarea.remove();
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
  }

  return copied;
}

export async function copyToClipboard(
  text,
  {
    successMessage = 'Copied to clipboard.',
    emptyMessage = 'Nothing to copy.',
    errorMessage = 'Could not copy to clipboard.'
  } = {}
) {
  const value = text == null ? '' : String(text);
  if (value.length === 0) {
    showToast(emptyMessage, 'warning');
    return false;
  }

  try {
    if (window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(value);
      showToast(successMessage, 'success');
      return true;
    }
  } catch {
    // Fall back to execCommand below when Clipboard API is blocked or unavailable.
  }

  if (fallbackCopy(value)) {
    showToast(successMessage, 'success');
    return true;
  }

  showToast(errorMessage, 'error');
  return false;
}
