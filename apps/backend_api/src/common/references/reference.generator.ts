import { randomUUID } from 'node:crypto';
import { REFERENCE_PREFIXES, type ReferenceKind } from './reference.constants.js';

export function generateReference(kind: ReferenceKind): string {
  return `${REFERENCE_PREFIXES[kind]}${randomUUID().replaceAll('-', '')}`;
}
