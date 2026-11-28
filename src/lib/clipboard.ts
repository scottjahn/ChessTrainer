/**
 * Copy text, falling back to the old selection-based copy where the async
 * Clipboard API is missing or refused (some embedded browsers deny it outright).
 */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // fall through
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    if (!document.execCommand('copy')) throw new Error('Copy was blocked by the browser');
  } finally {
    area.remove();
  }
}
