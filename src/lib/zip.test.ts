import { describe, expect, it } from 'vitest';
import { crc32, makeZip } from './zip';

const enc = new TextEncoder();

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(enc.encode('hello'))).toBe(0x3610a686);
    expect(crc32(enc.encode(''))).toBe(0);
  });

  it('writes local headers, central directory and end record', () => {
    const zip = makeZip([{ name: 'a.txt', data: enc.encode('hi') }, { name: 'ö/b.xml', data: enc.encode('<x/>') }]);
    const v = new DataView(zip.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    const endAt = zip.length - 22;
    expect(v.getUint32(endAt, true)).toBe(0x06054b50);
    expect(v.getUint16(endAt + 10, true)).toBe(2);
    const cdOffset = v.getUint32(endAt + 16, true);
    expect(v.getUint32(cdOffset, true)).toBe(0x02014b50);
    expect(new TextDecoder().decode(zip.slice(30, 35))).toBe('a.txt');
    expect(new TextDecoder().decode(zip.slice(35, 37))).toBe('hi');
  });
});
