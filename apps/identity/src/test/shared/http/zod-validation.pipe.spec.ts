import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

import { ZodValidationPipe } from '../../../shared/http/zod-validation.pipe';

const schema = z.strictObject({ name: z.string(), age: z.number() });

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(schema);

  it('returns the parsed value when it is valid', () => {
    expect(pipe.transform({ name: 'Victor', age: 30 })).toEqual({ name: 'Victor', age: 30 });
  });

  it('throws a VALIDATION_FAILED error listing every issue', () => {
    let error: unknown;
    try {
      pipe.transform({ name: 1 });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(BadRequestException);
    const body = (error as BadRequestException).getResponse() as {
      code: string;
      details: { issues: { path: string }[] };
    };
    expect(body.code).toBe('VALIDATION_FAILED');
    expect(body.details.issues.map((issue) => issue.path).sort()).toEqual(['age', 'name']);
  });

  it('rejects unknown fields when the schema is strict', () => {
    expect(() => pipe.transform({ name: 'Victor', age: 30, role: 'admin' })).toThrow(
      BadRequestException,
    );
  });
});
