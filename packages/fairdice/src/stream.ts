import { HmacSha256 } from './sha256.js';
import { utf8 } from './encoding.js';

const TWO_32 = 4294967296;

/**
 * FairDice protocol v1 byte stream.
 *
 * For one draw (identified by its nonce) the stream is the concatenation of
 *   HMAC-SHA256(key = UTF8(serverSeed), msg = UTF8(`${clientSeed}:${nonce}:${block}`))
 * for block = 0, 1, 2, ...  Every value of the draw is read from this stream in
 * order, so a draw can consume as many bytes as it needs (e.g. a full deck shuffle).
 */
export class ByteStream {
  private block = 0;
  private buf: Uint8Array = new Uint8Array(0);
  private pos = 0;
  private readonly prefix: string;

  constructor(
    private readonly mac: HmacSha256,
    clientSeed: string,
    nonce: number,
  ) {
    this.prefix = `${clientSeed}:${nonce}:`;
  }

  /** Number of bytes consumed so far (useful for audits and test vectors). */
  consumed = 0;

  byte(): number {
    if (this.pos >= this.buf.length) {
      this.buf = this.mac.digest(utf8(this.prefix + this.block));
      this.block++;
      this.pos = 0;
    }
    this.consumed++;
    return this.buf[this.pos++];
  }

  /** Next 4 bytes as a big-endian unsigned 32-bit integer. */
  uint32(): number {
    return ((this.byte() << 24) >>> 0) + (this.byte() << 16) + (this.byte() << 8) + this.byte();
  }

  /**
   * Uniform integer in [0, n) without modulo bias (rejection sampling).
   * n must be an integer in [1, 2^32]. n = 1 returns 0 and consumes nothing.
   */
  int(n: number): number {
    if (!Number.isInteger(n) || n < 1 || n > TWO_32) throw new RangeError(`int(n): n must be an integer in [1, 2^32], got ${n}`);
    if (n === 1) return 0;
    const limit = TWO_32 - (TWO_32 % n);
    for (;;) {
      const x = this.uint32();
      if (x < limit) return x % n;
    }
  }

  /** Uniform float in [0, 1) with 53 bits of precision. */
  float(): number {
    const a = this.uint32() >>> 5; // 27 bits
    const b = this.uint32() >>> 6; // 26 bits
    return (a * 67108864 + b) / 9007199254740992;
  }
}
