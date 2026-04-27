export interface PasswordValidation {
  length: boolean // >= 8 characters
  lowercase: boolean // contains [a-z]
  uppercase: boolean // contains [A-Z]
  number: boolean // contains [0-9]
  symbol: boolean // contains special character
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function validatePassword(password: string): PasswordValidation {
  return {
    length: password.length >= 8,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  }
}

export function meetsPasswordRequirements(password: string): boolean {
  return Object.values(validatePassword(password)).every(Boolean)
}

export function isVerifyFormValid(code: string): boolean {
  return code.trim().length > 0
}

export function isResetFormValid({
  code,
  password,
  confirmation,
}: {
  code: string
  password: string
  confirmation: string
}): boolean {
  return code.trim().length > 0 && meetsPasswordRequirements(password) && password === confirmation
}
