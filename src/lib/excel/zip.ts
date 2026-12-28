// src/lib/excel/zip.ts
// An .xlsx file is a ZIP of XML files. Packs and unpacks one with what browsers and Node
// have built in, so no package is needed.

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (data: Uint8Array) => {
  let c = 0xffffffff;
  for (const byte of data) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

async function through(
  data: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
) {
  const out = new Blob([data]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function zip(
  files: { name: string; text: string }[],
): Promise<Uint8Array<ArrayBuffer>> {
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const index: Uint8Array<ArrayBuffer>[] = [];
  let at = 0;
  for (const f of files) {
    const name = encoder.encode(f.name);
    const raw = encoder.encode(f.text);
    const data = await through(raw, new CompressionStream("deflate-raw"));
    // Version 2.0, names in UTF-8, deflated, dated 1 January 1980
    const about = new DataView(new ArrayBuffer(26));
    about.setUint16(0, 20, true);
    about.setUint16(2, 0x0800, true);
    about.setUint16(4, 8, true);
    about.setUint16(8, 0x21, true);
    about.setUint32(10, crc32(raw), true);
    about.setUint32(14, data.length, true);
    about.setUint32(18, raw.length, true);
    about.setUint16(22, name.length, true);
    const shared = new Uint8Array(about.buffer);

    const head = new Uint8Array(30);
    head.set([0x50, 0x4b, 3, 4]);
    head.set(shared, 4);
    parts.push(head, name, data);

    const entry = new Uint8Array(46);
    entry.set([0x50, 0x4b, 1, 2, 20, 0]);
    entry.set(shared, 6);
    new DataView(entry.buffer).setUint32(42, at, true);
    index.push(entry, name);
    at += head.length + name.length + data.length;
  }
  const size = index.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  return new Uint8Array(
    await new Blob([...parts, ...index, end.buffer]).arrayBuffer(),
  );
}

/** The files in a ZIP, read when asked for. Null when it isn't a ZIP. */
export function unzip(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) return null;
  const entries = new Map<
    string,
    { method: number; size: number; at: number }
  >();
  let p = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const name = view.getUint16(p + 28, true);
    entries.set(
      new TextDecoder().decode(new Uint8Array(buffer, p + 46, name)),
      {
        method: view.getUint16(p + 10, true),
        size: view.getUint32(p + 20, true),
        at: view.getUint32(p + 42, true),
      },
    );
    p +=
      46 + name + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return {
    async text(name: string): Promise<string | null> {
      const e = entries.get(name);
      if (!e) return null;
      const from =
        e.at +
        30 +
        view.getUint16(e.at + 26, true) +
        view.getUint16(e.at + 28, true);
      const data = new Uint8Array(buffer, from, e.size);
      return new TextDecoder().decode(
        e.method === 0
          ? data
          : await through(data, new DecompressionStream("deflate-raw")),
      );
    },
  };
}
