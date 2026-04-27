import { describe, expect, test } from 'bun:test';
import handleSignin from '../handlers/signin';
import handleForgotPassword from '../handlers/forgot-password';
import handleVerifyEmail from '../handlers/verify-email';
import handleResetPassword from '../handlers/reset-password';
import type { ConnectionState } from '../types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeMockState(): ConnectionState {
  return { ws: {} as any };
}

function makeError(name: string, message: string): Error {
  const err: any = new Error(message);
  err.name = name;
  return err;
}

/**
 * Minimal mock Cognito client — either resolves successfully or throws the
 * supplied error on every `send()` call.
 */
function makeMockCognitoClient(behavior: 'success' | { throw: Error }) {
  return {
    send: async (_command: any) => {
      if (behavior === 'success') {
        return {};
      }
      throw behavior.throw;
    }
  };
}

// ---------------------------------------------------------------------------
// Property 2 — Unconfirmed account cannot sign in
// Validates: Requirements 1.9
// ---------------------------------------------------------------------------

describe('Property 2 — Unconfirmed account cannot sign in', () => {
  test('UserNotConfirmedException results in signin_failure', async () => {
    const state = makeMockState();
    const data = {
      type: 'signin' as const,
      body: { username: 'unconfirmed@example.com', password: 'SomePassword1!' }
    };
    const client = makeMockCognitoClient({
      throw: makeError('UserNotConfirmedException', 'User is not confirmed.')
    });

    const result = await handleSignin(state, data, client);

    expect(result.type).toEqual('signin_failure');
  });
});

// ---------------------------------------------------------------------------
// Property 3 — Forgot-password never discloses account existence
// Validates: Requirements 3.6
// ---------------------------------------------------------------------------

describe('Property 3 — Forgot-password never discloses account existence', () => {
  test('UserNotFoundException still returns forgot_password_success', async () => {
    const state = makeMockState();
    const data = {
      type: 'forgot-password' as const,
      body: { email: 'nonexistent@example.com' }
    };
    const client = makeMockCognitoClient({
      throw: makeError('UserNotFoundException', 'User does not exist.')
    });

    const result = await handleForgotPassword(state, data, client);

    expect(result.type).toEqual('forgot_password_success');
  });
});

// ---------------------------------------------------------------------------
// Property 1 — Invalid verification code rejected
// Validates: Requirements 1.7
// ---------------------------------------------------------------------------

describe('Property 1 — Invalid verification code rejected', () => {
  test('CodeMismatchException returns verify_email_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = {
      type: 'verify-email' as const,
      body: { email: 'user@example.com', code: 'wrong-code' }
    };
    const client = makeMockCognitoClient({
      throw: makeError('CodeMismatchException', 'Invalid verification code provided, please try again.')
    });

    const result = await handleVerifyEmail(state, data, client);

    expect(result.type).toEqual('verify_email_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Property 5 — Invalid reset token rejected
// Validates: Requirements 4.7
// ---------------------------------------------------------------------------

describe('Property 5 — Invalid reset token rejected', () => {
  test('CodeMismatchException returns reset_password_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = {
      type: 'reset-password' as const,
      body: { email: 'user@example.com', code: 'bad-token', newPassword: 'NewPassword1!' }
    };
    const client = makeMockCognitoClient({
      throw: makeError('CodeMismatchException', 'Invalid verification code provided, please try again.')
    });

    const result = await handleResetPassword(state, data, client);

    expect(result.type).toEqual('reset_password_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Property 6 — Password policy violations rejected by the server
// Validates: Requirements 4.8
// ---------------------------------------------------------------------------

describe('Property 6 — Password policy violations rejected by the server', () => {
  test('InvalidPasswordException returns reset_password_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = {
      type: 'reset-password' as const,
      body: { email: 'user@example.com', code: 'valid-token', newPassword: 'weak' }
    };
    const client = makeMockCognitoClient({
      throw: makeError(
        'InvalidPasswordException',
        'Password did not conform with policy: Password must have uppercase characters'
      )
    });

    const result = await handleResetPassword(state, data, client);

    expect(result.type).toEqual('reset_password_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });
});
