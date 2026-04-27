import { describe, expect, test, beforeEach } from 'bun:test';
import handleVerifyEmail from '../verify-email';
import type { ConnectionState } from '../../types';

// Minimal mock ConnectionState — verify-email handler doesn't use ws directly
function makeMockState(): ConnectionState {
  return {
    ws: {} as any
  };
}

function makeVerifyEmailMessage(email: string, code: string) {
  return {
    type: 'verify-email' as const,
    body: { email, code }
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

describe('verify-email handler', () => {
  test('success path returns verify_email_success', async () => {
    const state = makeMockState();
    const data = makeVerifyEmailMessage('user@example.com', '123456');
    const client = makeMockCognitoClient('success');

    const result = await handleVerifyEmail(state, data, client);

    expect(result.type).toEqual('verify_email_success');
    expect(result.body).toBeUndefined();
  });

  test('CodeMismatchException returns verify_email_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = makeVerifyEmailMessage('user@example.com', 'wrong-code');
    const client = makeMockCognitoClient({
      throw: makeError('CodeMismatchException', 'Invalid verification code provided, please try again.')
    });

    const result = await handleVerifyEmail(state, data, client);

    expect(result.type).toEqual('verify_email_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });

  test('ExpiredCodeException returns verify_email_failure with non-empty body', async () => {
    const state = makeMockState();
    const data = makeVerifyEmailMessage('user@example.com', 'expired-code');
    const client = makeMockCognitoClient({
      throw: makeError('ExpiredCodeException', 'Invalid code provided, please request a code again.')
    });

    const result = await handleVerifyEmail(state, data, client);

    expect(result.type).toEqual('verify_email_failure');
    expect(result.body).toBeTruthy();
    expect(typeof result.body).toEqual('string');
    expect((result.body as string).length).toBeGreaterThan(0);
  });
});
