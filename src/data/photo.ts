// A photo as it's sent: small enough to be kept next to the messages. Drawing it again also leaves out where it was taken.

const SIDE = 1600;
/** What fits in a document, with room to spare. */
const MOST = 700_000;

async function open(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

export async function shrink(file: File): Promise<{ bytes: Uint8Array<ArrayBuffer>; w: number; h: number }> {
  const img = await open(file);
  const canvas = document.createElement('canvas');
  for (let side = SIDE, quality = 0.84; ; side *= 0.82, quality = Math.max(0.6, quality - 0.06)) {
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const [w, h] = [Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k))];
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#fff'; // behind what you can see through
    c.fillRect(0, 0, w, h);
    c.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (!blob) throw new Error('No picture came out');
    if (blob.size <= MOST) return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h };
  }
}
