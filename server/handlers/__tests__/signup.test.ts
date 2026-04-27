import { describe, beforeAll, afterAll, expect, test } from 'bun:test';
import { eventToData, formatMessage, once, setupDatabase } from '../../__tests__/util';

let socket: WebSocket;

beforeAll(async () => {
  await setupDatabase();
  // amazonq-ignore-next-line
  socket = new WebSocket("ws://localhost:8080");

  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
});

afterAll(() => {
  if (socket) {
    socket.close();
  }
});

// A password that satisfies Cognito's policy: uppercase, lowercase, number, symbol
const TEST_PASSWORD = process.env.TEST_PASSWORD || 'TestPassword1!';

describe('Signup handler', () => {
  test('should handle missing username during signup', async () => {
    socket.send(formatMessage('signup', {
      password: TEST_PASSWORD
    }));
    const event = await once(socket, 'message');
    const data = eventToData(event);
    expect(data.type).toEqual('signup_failure');
    expect(data.body).toContain('`username` is required');
  });

  test('should handle missing password during signup', async () => {
    socket.send(formatMessage('signup', {
      username: 'testuser@example.com'
    }));
    const event = await once(socket, 'message');
    const data = eventToData(event);
    expect(data.type).toEqual('signup_failure');
    expect(data.body).toContain('`password` is required');
  });

  test('should return signup_verify_required (not signup_success) on successful signup', async () => {
    // Use a unique email to avoid conflicts with previous test runs
    const uniqueEmail = `newuser-${Date.now()}@example.com`;
    socket.send(formatMessage('signup', {
      username: uniqueEmail,
      password: TEST_PASSWORD
    }));
    const event = await once(socket, 'message');
    const data = eventToData(event);
    // Must be signup_verify_required — auto-confirmation is removed
    expect(data.type).toEqual('signup_verify_required');
    // Body must contain the email address
    expect(data.body).toHaveProperty('email', uniqueEmail);
    // Must NOT contain userId or userConfirmed (user is not yet authenticated)
    expect(data.body.userId).toBeUndefined();
    expect(data.body.userConfirmed).toBeUndefined();
  });

  test('should handle username already taken during signup', async () => {
    const dupeEmail = `dupeuser-${Date.now()}@example.com`;

    // First create a valid user — now returns signup_verify_required
    socket.send(formatMessage('signup', {
      username: dupeEmail,
      password: TEST_PASSWORD
    }));
    const firstEvent = await once(socket, 'message');
    const firstData = eventToData(firstEvent);
    expect(firstData.type).toEqual('signup_verify_required');

    // Now attempt to create the user again
    socket.send(formatMessage('signup', {
      username: dupeEmail,
      password: TEST_PASSWORD
    }));
    const secondEvent = await once(socket, 'message');
    const secondData = eventToData(secondEvent);
    expect(secondData.type).toEqual('signup_failure');
  });
});
