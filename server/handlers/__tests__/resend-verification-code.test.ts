import { describe, expect, test } from 'bun:test';
import handleResendVerificationCode from '../resend-verification-code';
import type { ConnectionState } from '../../types';

// Minimal mock ConnectionState — resend-verification-code handler doesn't use ws directly
function makeMockState(): ConnectionState {
  return {
    ws: {} as any
  };
}

function makeResendVerificationCodeMessage(email: string) {
  return {
    type: 'resend-verification-code' as const,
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

describe('resend-verification-code handler', () => {
  test('success path returns resend_verification_code_success', async () => {
    const state = makeMockState();
    const data = makeResendVerificationCodeMessage('user@example.com');
    const client = makeMockCognitoClient('success');

    const result = await handleResendVerificationCode(state, data, client);

    expect(result.type).toEqual('resend_verification_code_success');
    expect(result.body).toBeUndefined();
  });

  test('UserNotFoundException returns resend_verification_code_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = makeResendVerificationCodeMessage('nonexistent@example.com');
    const client = makeMockCognitoClient({
      throw: makeError('UserNotFoundException', 'User does not exist.')
    });

    const result = await handleResendVerificationCode(state, data, client);

    expect(result.type).toEqual('resend_verification_code_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });

  test('NotAuthorizedException returns resend_verification_code_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = makeResendVerificationCodeMessage('confirmed@example.com');
    const client = makeMockCognitoClient({
      throw: makeError('NotAuthorizedException', 'User is already confirmed.')
    });

    const result = await handleResendVerificationCode(state, data, client);

    expect(result.type).toEqual('resend_verification_code_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });
});
