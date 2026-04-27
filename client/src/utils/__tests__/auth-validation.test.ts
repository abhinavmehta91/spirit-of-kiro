import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import {
  isValidEmail,
  validatePassword,
  meetsPasswordRequirements,
  isVerifyFormValid,
  isResetFormValid,
} from '../auth-validation'

describe('auth-validation', () => {
  describe('isValidEmail', () => {
    it('returns true for valid email addresses', () => {
      expect(isValidEmail('user@example.com')).toBe(true)
      expect(isValidEmail('a@b.co')).toBe(true)
      expect(isValidEmail('user+tag@domain.org')).toBe(true)
    })

    it('returns false for invalid email addresses', () => {
      expect(isValidEmail('')).toBe(false)
      expect(isValidEmail('notanemail')).toBe(false)
      expect(isValidEmail('@nodomain')).toBe(false)
      expect(isValidEmail('missing@tld')).toBe(false)
      expect(isValidEmail('spaces in@email.com')).toBe(false)
    })

    /**
     * Property 8: Syntactically invalid email disables forgot-password submission
     * Validates: Requirements 5.2
     */
    it('Property 8: returns false for any syntactically invalid email', () => {
      fc.assert(
        fc.property(
          fc.string().filter((s) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)),
          (invalidEmail) => {
            return !isValidEmail(invalidEmail)
          },
        ),
        { numRuns: 100 },
      )
    })
  })

  describe('validatePassword', () => {
    it('returns all true for a strong password', () => {
      const result = validatePassword('Abcdef1!')
      expect(result.length).toBe(true)
      expect(result.lowercase).toBe(true)
      expect(result.uppercase).toBe(true)
      expect(result.number).toBe(true)
      expect(result.symbol).toBe(true)
    })

    it('returns length false for short passwords', () => {
      expect(validatePassword('Ab1!').length).toBe(false)
    })

    it('returns lowercase false when no lowercase', () => {
      expect(validatePassword('ABCDEF1!').lowercase).toBe(false)
    })

    it('returns uppercase false when no uppercase', () => {
      expect(validatePassword('abcdef1!').uppercase).toBe(false)
    })

    it('returns number false when no digit', () => {
      expect(validatePassword('Abcdefg!').number).toBe(false)
    })

    it('returns symbol false when no special character', () => {
      expect(validatePassword('Abcdef12').symbol).toBe(false)
    })
  })

  describe('meetsPasswordRequirements', () => {
    it('returns true only when all five flags are true', () => {
      expect(meetsPasswordRequirements('Abcdef1!')).toBe(true)
      expect(meetsPasswordRequirements('weakpass')).toBe(false)
      expect(meetsPasswordRequirements('')).toBe(false)
    })
  })

  describe('isVerifyFormValid', () => {
    it('returns true for non-empty, non-whitespace codes', () => {
      expect(isVerifyFormValid('123456')).toBe(true)
      expect(isVerifyFormValid('  abc  ')).toBe(true)
    })

    it('returns false for empty string', () => {
      expect(isVerifyFormValid('')).toBe(false)
    })

    it('returns false for whitespace-only strings', () => {
      expect(isVerifyFormValid('   ')).toBe(false)
      expect(isVerifyFormValid('\t\n')).toBe(false)
    })

    /**
     * Property 7: Empty or whitespace verification code disables submission
     * Validates: Requirements 5.1
     */
    it('Property 7: returns false for any empty or whitespace-only code', () => {
      fc.assert(
        fc.property(
          fc.stringMatching(/^\s*$/),
          (code) => {
            return !isVerifyFormValid(code)
          },
        ),
        { numRuns: 100 },
      )
    })
  })

  describe('isResetFormValid', () => {
    it('returns true when all conditions are met', () => {
      expect(
        isResetFormValid({ code: 'ABC123', password: 'Abcdef1!', confirmation: 'Abcdef1!' }),
      ).toBe(true)
    })

    it('returns false when code is empty', () => {
      expect(
        isResetFormValid({ code: '', password: 'Abcdef1!', confirmation: 'Abcdef1!' }),
      ).toBe(false)
    })

    it('returns false when code is whitespace only', () => {
      expect(
        isResetFormValid({ code: '   ', password: 'Abcdef1!', confirmation: 'Abcdef1!' }),
      ).toBe(false)
    })

    it('returns false when password is weak', () => {
      expect(
        isResetFormValid({ code: 'ABC123', password: 'weakpass', confirmation: 'weakpass' }),
      ).toBe(false)
    })

    it('returns false when passwords do not match', () => {
      expect(
        isResetFormValid({ code: 'ABC123', password: 'Abcdef1!', confirmation: 'Different1!' }),
      ).toBe(false)
    })

    /**
     * Property 4: Password confirmation mismatch blocks reset form
     * Validates: Requirements 4.3, 4.4
     */
    it('Property 4: returns false when password and confirmation do not match', () => {
      fc.assert(
        fc.property(
          fc
            .tuple(fc.string({ minLength: 1 }), fc.string({ minLength: 1 }))
            .filter(([a, b]) => a !== b),
          ([password, confirmation]) => {
            return !isResetFormValid({ code: 'ABC123', password, confirmation })
          },
        ),
        { numRuns: 100 },
      )
    })

    /**
     * Property 9: Reset form invalid when any condition fails
     * Validates: Requirements 5.3
     */
    it('Property 9: returns false when any of the three conditions fails', () => {
      fc.assert(
        fc.property(
          fc
            .record({
              code: fc.oneof(
                fc.constant(''),
                fc.stringMatching(/^\s*$/),
                fc.string({ minLength: 1 }),
              ),
              password: fc.string(),
              confirmation: fc.string(),
            })
            .filter(
              ({ code, password, confirmation }) =>
                code.trim() === '' ||
                !meetsPasswordRequirements(password) ||
                password !== confirmation,
            ),
          ({ code, password, confirmation }) => {
            return !isResetFormValid({ code, password, confirmation })
          },
        ),
        { numRuns: 100 },
      )
    })
  })
})
