import { describe, expect, it } from 'vitest';
import { generateReference } from './reference.generator.js';
import { REFERENCE_PREFIXES, type ReferenceKind } from './reference.constants.js';

describe('generateReference', () => {
  it('uses the registered prefix and a 32 character lowercase hexadecimal UUID suffix', () => {
    for (const kind of Object.keys(REFERENCE_PREFIXES) as ReferenceKind[]) {
      expect(generateReference(kind)).toMatch(new RegExp(`^${REFERENCE_PREFIXES[kind]}[0-9a-f]{32}$`));
    }
  });

  it('generates unique references across a batch', () => {
    const refs = new Set(Array.from({ length: 1000 }, () => generateReference('project')));
    expect(refs.size).toBe(1000);
  });
});
