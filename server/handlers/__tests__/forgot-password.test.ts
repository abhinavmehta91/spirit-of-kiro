import { describe, expect, test } from 'bun:test';
import handleForgotPassword from '../forgot-password';
import type { ConnectionState } from '../../types';

// Minimal mock ConnectionState — forgot-password handler doesn't use ws directly
function makeMockState(): ConnectionState {
  return {
    ws: {} as any
  };
}

function makeForgotPasswordMessage(email: string) {
  return {
    type: 'forgot-password' as const,
    body: { email }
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

describe('forgot-password handler', () => {
  test('confirmed account returns forgot_password_success with email in body', async () => {
    const state = makeMockState();
    const data = makeForgotPasswordMessage('user@example.com');
    const client = makeMockCognitoClient('success');

    const result = await handleForgotPassword(state, data, client);

    expect(result.type).toEqual('forgot_password_success');
    expect(result.body).toBeDefined();
    expect(result.body.email).toEqual('user@example.com');
  });

  test('UserNotFoundException still returns forgot_password_success (account enumeration prevention)', async () => {
    const state = makeMockState();
    const data = makeForgotPasswordMessage('nonexistent@example.com');
    const client = makeMockCognitoClient({
      throw: makeError('UserNotFoundException', 'User does not exist.')
    });

    const result = await handleForgotPassword(state, data, client);

    expect(result.type).toEqual('forgot_password_success');
    expect(result.body).toBeDefined();
    expect(result.body.email).toEqual('nonexistent@example.com');
  });

  test('LimitExceededException still returns forgot_password_success (account enumeration prevention)', async () => {
    const state = makeMockState();
    const data = makeForgotPasswordMessage('user@example.com');
    const client = makeMockCognitoClient({
      throw: makeError('LimitExceededException', 'Attempt limit exceeded, please try after some time.')
    });

    const result = await handleForgotPassword(state, data, client);

    expect(result.type).toEqual('forgot_password_success');
    expect(result.body).toBeDefined();
    expect(result.body.email).toEqual('user@example.com');
  });

  test('any other error still returns forgot_password_success (account enumeration prevention)', async () => {
    const state = makeMockState();
    const data = makeForgotPasswordMessage('user@example.com');
    const client = makeMockCognitoClient({
      throw: makeError('InternalErrorException', 'An internal error occurred.')
    });

    const result = await handleForgotPassword(state, data, client);

    expect(result.type).toEqual('forgot_password_success');
    expect(result.body).toBeDefined();
    expect(result.body.email).toEqual('user@example.com');
  });
});
