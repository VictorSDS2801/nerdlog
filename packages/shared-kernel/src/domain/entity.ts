import { randomUUID } from 'node:crypto';

export function generateId(): string {
  return randomUUID();
}

export abstract class Entity {
  constructor(public readonly id: string) {}

  equals(other: Entity | null | undefined): boolean {
    if (other === null || other === undefined) {
      return false;
    }
    if (this === other) {
      return true;
    }
    return this.constructor === other.constructor && this.id === other.id;
  }
}
