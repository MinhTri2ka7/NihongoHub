import { ValidationPipe, type Type } from '@nestjs/common';

const validation = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});

export async function validateMcpInput<T extends object>(
  metatype: Type<T>,
  value: unknown,
): Promise<T> {
  return (await validation.transform(value, { type: 'body', metatype })) as T;
}
