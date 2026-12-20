import { DomainError } from '../../domain/domain-error';

class SampleError extends DomainError {
  constructor(details?: Record<string, unknown>) {
    super('SAMPLE_ERROR', 'Sample error message', details);
  }
}

describe('DomainError', () => {
  it('exposes code, message and details', () => {
    const error = new SampleError({ field: 'email' });

    expect(error.code).toBe('SAMPLE_ERROR');
    expect(error.message).toBe('Sample error message');
    expect(error.details).toEqual({ field: 'email' });
  });

  it('has no details by default', () => {
    expect(new SampleError().details).toBeUndefined();
  });

  it('is an instance of Error and DomainError', () => {
    const error = new SampleError();

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(DomainError);
  });

  it('uses the subclass name as its name', () => {
    expect(new SampleError().name).toBe('SampleError');
  });
});
