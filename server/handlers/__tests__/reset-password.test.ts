import { describe, expect, test } from 'bun:test';
import handleResetPassword from '../reset-password';
import type { ConnectionState } from '../../types';

// Minimal mock ConnectionState — reset-password handler doesn't use ws directly
function makeMockState(): ConnectionState {
  return {
    ws: {} as any
  };
}

function makeResetPasswordMessage(email: string, code: string, newPassword: string) {
  return {
    type: 'reset-password' as const,
    body: { email, code, newPassword }
  };
}

// Minimal mock Cognito client that can be configured per-test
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

function makeError(name: string, message: string): Error {
  const err: any = new Error(message);
  err.name = name;
  return err;
}

describe('reset-password handler', () => {
  test('success path returns reset_password_success', async () => {
    const state = makeMockState();
    const data = makeResetPasswordMessage('user@example.com', '123456', 'NewPassword1!');
    const client = makeMockCognitoClient('success');

    const result = await handleResetPassword(state, data, client);

    expect(result.type).toEqual('reset_password_success');
    expect(result.body).toBeUndefined();
  });

  test('CodeMismatchException returns reset_password_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = makeResetPasswordMessage('user@example.com', 'wrong-code', 'NewPassword1!');
    const client = makeMockCognitoClient({
      throw: makeError('CodeMismatchException', 'Invalid verification code provided, please try again.')
    });

    const result = await handleResetPassword(state, data, client);

    expect(result.type).toEqual('reset_password_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });

  test('ExpiredCodeException returns reset_password_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = makeResetPasswordMessage('user@example.com', 'expired-code', 'NewPassword1!');
    const client = makeMockCognitoClient({
      throw: makeError('ExpiredCodeException', 'Invalid code provided, please request a code again.')
    });

    const result = await handleResetPassword(state, data, client);

    expect(result.type).toEqual('reset_password_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });

  test('InvalidPasswordException returns reset_password_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = makeResetPasswordMessage('user@example.com', '123456', 'weak');
    const client = makeMockCognitoClient({
      throw: makeError('InvalidPasswordException', 'Password does not conform to policy.')
    });

    const result = await handleResetPassword(state, data, client);

    expect(result.type).toEqual('reset_password_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });
});
