import { BadRequestException } from '@nestjs/common';
import { RegisterDto } from '../../../../../src/module/auth/dto/register.dto.js';

describe('RegisterDto', () => {
  it('accepts an eight-character password and preserves its value', () => {
    const dto = RegisterDto.fromInput({
      email: ' Learner@Example.com ',
      password: 'あ'.repeat(8),
    });

    expect(dto.email).toBe('learner@example.com');
    expect(dto.password).toBe('あ'.repeat(8));
  });

  it.each(['1234567', 'あ'.repeat(7)])(
    'rejects a password shorter than eight Unicode characters (%#)',
    (password) => {
      expect(() =>
        RegisterDto.fromInput({ email: 'learner@example.com', password }),
      ).toThrow(BadRequestException);
    },
  );

  it('rejects a password longer than 128 Unicode characters', () => {
    expect(() =>
      RegisterDto.fromInput({
        email: 'learner@example.com',
        password: 'x'.repeat(129),
      }),
    ).toThrow(BadRequestException);
  });
});
