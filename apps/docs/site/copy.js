/** Copies exactly what stands in `source`. When the browser doesn't let us, it selects the text, so one key or a tap copies it. */
export async function copy(source, {clipboard, selection}) {
  try {
    await clipboard.writeText(source.textContent.trimEnd());
    return true;
  } catch {
    selection.selectAllChildren(source);
    return false;
  }
}
