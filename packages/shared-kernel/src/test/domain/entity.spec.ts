import { Entity, generateId } from '../../domain/entity';

class FakeEntity extends Entity {}
class OtherEntity extends Entity {}

describe('Entity', () => {
  it('exposes its id', () => {
    expect(new FakeEntity('abc').id).toBe('abc');
  });

  it('is equal to itself', () => {
    const entity = new FakeEntity('abc');

    expect(entity.equals(entity)).toBe(true);
  });

  it('is equal to another instance of the same class with the same id', () => {
    expect(new FakeEntity('abc').equals(new FakeEntity('abc'))).toBe(true);
  });

  it('is not equal when the id differs', () => {
    expect(new FakeEntity('abc').equals(new FakeEntity('xyz'))).toBe(false);
  });

  it('is not equal when the class differs, even with the same id', () => {
    expect(new FakeEntity('abc').equals(new OtherEntity('abc'))).toBe(false);
  });

  it('is not equal to null or undefined', () => {
    const entity = new FakeEntity('abc');

    expect(entity.equals(null)).toBe(false);
    expect(entity.equals(undefined)).toBe(false);
  });
});

describe('generateId', () => {
  it('returns a UUID v4', () => {
    expect(generateId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('returns a different value on each call', () => {
    expect(generateId()).not.toBe(generateId());
  });
});
