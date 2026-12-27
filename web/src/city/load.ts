/** Where a file comes from: an address, or its bytes if the page has asked for it already. */
export type Source = string | ArrayBuffer;

/** The data files are gzipped on disk, so their size does not depend on how the host is set up. */
async function unpack(data: ArrayBuffer): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = new Uint8Array(data);
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes; // a server that unpacked it on the way
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

export async function load(from: Source): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof from !== 'string') return unpack(from);
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 800 * 2 ** attempt));
    try {
      const res = await fetch(`${from}?${import.meta.env.DATA}`);
      if (!res.ok) throw new Error(`${from}: HTTP ${res.status}`);
      return await unpack(await res.arrayBuffer());
    } catch (error) {
      last = error;
    }
  }
  throw last;
}

export const json = async <T>(from: Source): Promise<T> => JSON.parse(new TextDecoder().decode(await load(from))) as T;
