function toBase36(bytes: number[]): string {
  return bytes.map(b => b.toString(36).padStart(2, "0")).join("");
}

export function encodeOrder(input: string, passphrase = "festGroup"): string {
  const bytes: number[] = [];

  for (let i = 0; i < input.length; i++) {
    const xor = input.charCodeAt(i) ^ passphrase.charCodeAt(i % passphrase.length);
    bytes.push(xor);
  }

  return toBase36(bytes);
}

export function decodeOrder(encoded: string, passphrase = "festGroup"): string {
  const bytes: number[] = [];

  // Split into 2-character chunks and parse Base36
  for (let i = 0; i < encoded.length; i += 2) {
    const chunk = encoded.slice(i, i + 2);
    bytes.push(parseInt(chunk, 36));
  }

  let output = "";
  for (let i = 0; i < bytes.length; i++) {
    const xor = bytes[i] ^ passphrase.charCodeAt(i % passphrase.length);
    output += String.fromCharCode(xor);
  }

  return output;
}
