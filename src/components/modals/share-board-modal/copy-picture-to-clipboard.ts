const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob =>
      blob ? resolve(blob) : reject(new Error('There is no picture')),
    )
  })

/** To paste what is on it into a chat or a slide. */
export async function copyPictureToClipboard(canvas: HTMLCanvasElement) {
  try {
    // With the promise, not what comes of it: Safari only allows it right after
    // a click.
    const picture = new ClipboardItem({ 'image/png': toPng(canvas) })
    await navigator.clipboard.write([picture])
    return true
  } catch {
    return false
  }
}
