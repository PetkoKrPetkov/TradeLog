// Detects the image type from the first bytes. The name and MIME type sent by the client are not trusted.
const startsWith = (buf, bytes, offset = 0) => buf.subarray(offset, offset + bytes.length).equals(Buffer.from(bytes));

export function detectImageType(buf) {
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: '.png' };
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: '.jpg' };
  if (['GIF87a', 'GIF89a'].includes(buf.toString('latin1', 0, 6))) return { mime: 'image/gif', ext: '.gif' };
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return { mime: 'image/webp', ext: '.webp' };
  return null;
}
