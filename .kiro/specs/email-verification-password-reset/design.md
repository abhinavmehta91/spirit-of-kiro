# Design Document: Email Verification & Password Reset

## Overview

This feature adds two auth flows to Spirit of Kiro that are currently missing:

1. **Email verification on sign-up** — removes the `AdminConfirmSignUpCommand` auto-confirmation and lets Cognito send a real verification code to the user's email. A new `VerificationView` collects the code.
2. **Forgot-password / reset-password** — uses Cognito's `ForgotPassword` and `ConfirmForgotPassword` APIs. Two new views (`ForgotPasswordView`, `ResetPasswordView`) surface the flow.

Both flows follow the existing WebSocket message protocol: the client sends a typed JSON message, the server calls Cognito, and responds using `formatMessage`. New message types are added to `types.ts` and new handlers are added to `server/handlers/`. New Vue views follow the `<script setup>` + Pinia store pattern used by `SignInView` and `SignUpView`.

---

## Architecture

The feature touches three layers:

```mermaid
graph LR
    subgraph Client
        SU[SignUpView] -->|signup_verify_required| VV[VerificationView]
        SI[SignInView] -->|click| FP[ForgotPasswordView]
        FP -->|forgot_password_success| RP[ResetPasswordView]
        VV -->|verify_email_success| SI
        RP -->|reset_password_success| SI
    end

    subgraph Server
        SH[signup handler] -->|removes AdminConfirm| Cognito
        VH[verify-email handler] --> Cognito
        RVH[resend-verification-code handler] --> Cognito
        FPH[forgot-password handler] --> Cognito
        RPH[reset-password handler] --> Cognito
    end

    Client <-->|WebSocket| Server
```

The client-side navigation state (email address passed between views) is held in Vue Router's `state` object (passed via `router.push({ name: '...', state: { email } })`). This avoids adding transient auth-flow state to the Pinia store, which is reserved for persistent game state.

---

## Components and Interfaces

### Server: New Handlers

Each handler lives in `server/handlers/` and follows the existing pattern: receives `(state: ConnectionState, data: XxxMessage)` and returns `{ type: string; body?: any }`.

| File | Message type handled | Cognito API |
|---|---|---|
| `verify-email.ts` | `verify-email` | `ConfirmSignUpCommand` |
| `resend-verification-code.ts` | `resend-verification-code` | `ResendConfirmationCodeCommand` |
| `forgot-password.ts` | `forgot-password` | `ForgotPasswordCommand` |
| `reset-password.ts` | `reset-password` | `ConfirmForgotPasswordCommand` |

**Modified handler:**
- `signup.ts` — remove the `AdminConfirmSignUpCommand` call; change success response type from `signup_success` to `signup_verify_required`.

### Server: `types.ts` additions

Four new message interfaces are added and included in the `WebSocketMessage` union:

```typescript
interface VerifyEmailMessage {
  type: 'verify-email'
  body: { email: string; code: string }
}

interface ResendVerificationCodeMessage {
  type: 'resend-verification-code'
  body: { email: string }
}

interface ForgotPasswordMessage {
  type: 'forgot-password'
  body: { email: string }
}

interface ResetPasswordMessage {
  type: 'reset-password'
  body: { email: string; code: string; newPassword: string }
}
```

### Server: `server.ts` additions

Four new `case` branches in the `switch` statement, each importing and calling the corresponding handler.

### Client: New Views

| View file | Route path | Purpose |
|---|---|---|
| `VerificationView.vue` | `/verify-email` | Enter 6-digit code after sign-up; resend button |
| `ForgotPasswordView.vue` | `/forgot-password` | Enter email to trigger reset code |
| `ResetPasswordView.vue` | `/reset-password` | Enter code + new password to complete reset |

All three views follow the same `<script setup lang="ts">` pattern as `SignInView` and `SignUpView`: they use `useGameStore()` for WebSocket access, `useRouter()` for navigation, and `gameStore.addEventListener` / `gameStore.removeEventListener` for response handling.

### Client: Router additions

Three new routes added to `client/src/router/index.ts`:

```
/verify-email    → VerificationView   (guard: redirect to /signin if no email in history.state)
/forgot-password → ForgotPasswordView (guard: redirect to /signin if already authenticated)
/reset-password  → ResetPasswordView  (guard: redirect to /signin if no email in history.state)
```

The `beforeEnter` guard for `/verify-email` and `/reset-password` checks `window.history.state.email`; if absent, it redirects to `/signin` (satisfies Requirement 6.3).

### Client: `socket-system.ts` additions

The `onmessage` handler already fans all server messages to the event bus via `emitEvent`. The only change needed is to also set `isAuthenticated` on `signup_verify_required`? — **No.** Sign-up no longer authenticates the user; authentication only happens on `signin_success`. The `signup_verify_required` event is handled entirely in `SignUpView` (navigate to `/verify-email`), so no change to `socket-system.ts` is needed for that path.

---

## Data Models

### WebSocket Message Contracts

#### Client → Server

```
verify-email
  body: { email: string, code: string }

resend-verification-code
  body: { email: string }

forgot-password
  body: { email: string }

reset-password
  body: { email: string, code: string, newPassword: string }
```

#### Server → Client (new response types)

```
signup_verify_required
  body: { email: string }

verify_email_success
  body: (none)

verify_email_failure
  body: string  (human-readable error)

resend_verification_code_success
  body: (none)

resend_verification_code_failure
  body: string

forgot_password_success
  body: { email: string }

reset_password_success
  body: (none)

reset_password_failure
  body: string
```

### Client Navigation State

Email address is threaded between views using the History API state object (not query params, to avoid leaking PII in URLs):

```typescript
// SignUpView → VerificationView
router.push({ name: 'verify-email', state: { email: username.value } })

// ForgotPasswordView → ResetPasswordView
router.push({ name: 'reset-password', state: { email: emailInput.value } })
```

Views read it back via `window.history.state.email` on mount; if absent they redirect to `/signin`.

### Password Validation Model

Shared across `SignUpView` and `ResetPasswordView`:

```typescript
interface PasswordValidation {
  length: boolean      // >= 8 characters
  lowercase: boolean   // contains [a-z]
  uppercase: boolean   // contains [A-Z]
  number: boolean      // contains [0-9]
  symbol: boolean      // contains special character
}
```

The `isFormValid` computed property requires all five flags to be `true`.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Invalid or expired verification code is rejected

*For any* `verify-email` message containing a code that does not match the current Cognito-issued code for the given email (wrong code, expired code, or code for a different user), the server SHALL respond with `verify_email_failure` containing a non-empty descriptive error string.

**Validates: Requirements 1.7**

### Property 2: Unconfirmed account cannot sign in

*For any* account that has been registered but not yet confirmed (i.e. Cognito throws `UserNotConfirmedException`), a `signin` message with any credentials SHALL result in a `signin_failure` response — never `signin_success`.

**Validates: Requirements 1.9**

### Property 3: Forgot-password never discloses account existence

*For any* email address submitted in a `forgot-password` message, regardless of whether a Cognito account exists for that address, the server SHALL always respond with `forgot_password_success` — never a failure response that reveals whether the account exists.

**Validates: Requirements 3.6**

### Property 4: Password confirmation mismatch blocks form submission

*For any* pair of strings where the new password and the confirmation field are not identical, the `ResetPasswordView` `isFormValid` computed property SHALL return `false` and no `reset-password` WebSocket message SHALL be sent.

**Validates: Requirements 4.3, 4.4**

### Property 5: Invalid or expired reset token is rejected

*For any* `reset-password` message containing a code that does not match the current Cognito-issued reset token for the given email, the server SHALL respond with `reset_password_failure` containing a non-empty descriptive error string.

**Validates: Requirements 4.7**

### Property 6: Password policy violations are rejected by the server

*For any* `reset-password` message containing a password that violates Cognito's password policy (too short, missing required character classes, etc.), the server SHALL respond with `reset_password_failure` containing a non-empty descriptive error string.

**Validates: Requirements 4.8**

### Property 7: Empty or whitespace verification code disables submission

*For any* string composed entirely of whitespace characters, or the empty string, the `VerificationView` submit button SHALL be disabled and no `verify-email` message SHALL be sent.

**Validates: Requirements 5.1**

### Property 8: Syntactically invalid email disables forgot-password submission

*For any* string that is not a syntactically valid email address (e.g. missing `@`, missing domain), the `ForgotPasswordView` submit button SHALL be disabled and no `forgot-password` message SHALL be sent.

**Validates: Requirements 5.2**

### Property 9: Reset form is invalid unless all three conditions are met

*For any* combination of inputs to `ResetPasswordView` where at least one of the following is true — the reset token field is empty, the new password fails any strength requirement, or the confirmation field does not match the new password — the `isFormValid` computed property SHALL return `false` and the submit button SHALL be disabled.

**Validates: Requirements 5.3**

### Property 10: Any failure message body is displayed to the user

*For any* `*_failure` WebSocket message received during the verification or password reset flows, with any non-empty error body string, the relevant view SHALL set its `error` ref to that exact string so it is displayed to the user.

**Validates: Requirements 6.1**

---

## Error Handling

### Server-side

Each new handler wraps its Cognito call in a `try/catch`. Cognito errors are mapped to typed failure responses:

| Cognito exception | Handler response |
|---|---|
| `CodeMismatchException` | `verify_email_failure` / `reset_password_failure` with "Invalid verification code" |
| `ExpiredCodeException` | `verify_email_failure` / `reset_password_failure` with "Code has expired, please request a new one" |
| `NotAuthorizedException` | `verify_email_failure` with "Account is already confirmed" |
| `UserNotFoundException` | `resend_verification_code_failure` with "No account found for this email" |
| `InvalidPasswordException` | `reset_password_failure` with Cognito's policy message |
| `LimitExceededException` | appropriate `_failure` with "Too many attempts, please try again later" |
| Any other error | appropriate `_failure` with `error.message` (same pattern as existing handlers) |

The `forgot-password` handler is a special case: `UserNotFoundException` is swallowed and the handler still returns `forgot_password_success` to avoid account enumeration.

### Client-side

- All `*_failure` messages are displayed as inline error text in the relevant view (same `error.value` pattern as `SignInView`).
- If `gameStore.ws` is null when a form is submitted, the view calls `gameStore.reconnect()` and shows a connection error (same pattern as existing views).
- On mount, `/verify-email` and `/reset-password` check `window.history.state.email`; if absent they immediately `router.push('/signin')`.
- While a form is submitting (`isSubmitting` ref = `true`), all inputs and the submit button are disabled to prevent duplicate messages.

---

## Testing Strategy

### Unit Tests (Vitest — client)

- **Navigation on `signup_verify_required`**: assert the event listener calls `router.push('/verify-email')` with the email in state.
- **Navigation on `verify_email_success`**: assert the listener navigates to `/signin`.
- **Navigation on `forgot_password_success`**: assert the listener navigates to `/reset-password` with email in state.
- **Navigation on `reset_password_success`**: assert the listener navigates to `/signin` and sets a confirmation message.
- **Route guard — missing email context**: assert `beforeEnter` on `/verify-email` and `/reset-password` redirects to `/signin` when `window.history.state.email` is absent.
- **Submitting state disables inputs**: assert that when `isSubmitting` is `true`, all inputs and the submit button have the `disabled` attribute.
- **No-connection error**: assert that submitting any auth form when `gameStore.ws` is `null` shows a connection error message without throwing.
- **Resend button present**: component test asserting the "Resend Code" button renders in `VerificationView`.
- **Forgot Password link present**: component test asserting the "Forgot Password?" link renders in `SignInView`.

### Unit Tests (Bun test runner — server)

- **`signup` handler (modified)**: verify `AdminConfirmSignUpCommand` is never called and the success response type is `signup_verify_required` with `email` in the body.
- **`verify-email` handler**: mock `CognitoIdentityProviderClient`; test success path (`verify_email_success`), `CodeMismatchException` → `verify_email_failure`, `ExpiredCodeException` → `verify_email_failure`.
- **`resend-verification-code` handler**: mock Cognito; test success (`resend_verification_code_success`), `UserNotFoundException` → `resend_verification_code_failure`, `NotAuthorizedException` (already confirmed) → `resend_verification_code_failure`.
- **`forgot-password` handler**: mock Cognito; test confirmed account → `forgot_password_success`, non-existent account (`UserNotFoundException` swallowed) → `forgot_password_success`.
- **`reset-password` handler**: mock Cognito; test success → `reset_password_success`, `CodeMismatchException` → `reset_password_failure`, `ExpiredCodeException` → `reset_password_failure`, `InvalidPasswordException` → `reset_password_failure`.

### Property-Based Tests (Vitest + fast-check — client)

Property-based testing applies to the pure client-side validation logic. The test runner is Vitest; the PBT library is **fast-check** (TypeScript-native, works with Vitest out of the box).

Each property test runs a minimum of 100 iterations.

**Property 7 — Empty or whitespace code disables verification submit**
```typescript
// Feature: email-verification-password-reset, Property 7: empty or whitespace verification code disables submission
fc.assert(fc.property(
  fc.stringMatching(/^\s*$/),  // empty string or all-whitespace
  (code) => {
    return !isVerifyFormValid(code)
  }
), { numRuns: 100 })
```

**Property 8 — Syntactically invalid email disables forgot-password submit**
```typescript
// Feature: email-verification-password-reset, Property 8: syntactically invalid email disables forgot-password submission
fc.assert(fc.property(
  fc.string().filter(s => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)),
  (invalidEmail) => {
    return !isValidEmail(invalidEmail)
  }
), { numRuns: 100 })
```

**Property 4 — Password confirmation mismatch blocks reset form**
```typescript
// Feature: email-verification-password-reset, Property 4: password confirmation mismatch blocks form submission
fc.assert(fc.property(
  fc.tuple(fc.string({ minLength: 1 }), fc.string({ minLength: 1 }))
    .filter(([a, b]) => a !== b),
  ([password, confirmation]) => {
    return !isResetFormValid({ code: 'ABC123', password, confirmation })
  }
), { numRuns: 100 })
```

**Property 9 — Reset form invalid when any condition fails**
```typescript
// Feature: email-verification-password-reset, Property 9: reset form is invalid unless all three conditions are met
fc.assert(fc.property(
  fc.record({
    code: fc.oneof(fc.constant(''), fc.stringMatching(/^\s*$/), fc.string({ minLength: 1 })),
    password: fc.string(),
    confirmation: fc.string()
  }).filter(({ code, password, confirmation }) =>
    code.trim() === '' ||
    !meetsPasswordRequirements(password) ||
    password !== confirmation
  ),
  ({ code, password, confirmation }) => {
    return !isResetFormValid({ code, password, confirmation })
  }
), { numRuns: 100 })
```

**Property 10 — Any failure message body is displayed**
```typescript
// Feature: email-verification-password-reset, Property 10: any failure message body is displayed to the user
fc.assert(fc.property(
  fc.string({ minLength: 1 }),  // any non-empty error string
  (errorBody) => {
    const { error } = setupViewWithFailureHandler('verify_email_failure')
    triggerEvent('verify_email_failure', errorBody)
    return error.value === errorBody
  }
), { numRuns: 100 })
```

### Integration Tests (Bun test runner — server)

- **Property 2 — Unconfirmed account cannot sign in**: mock Cognito `InitiateAuthCommand` to throw `UserNotConfirmedException`; assert `signin` handler returns `signin_failure` for any credentials.
- **Property 3 — Forgot-password never discloses account existence**: mock Cognito `ForgotPasswordCommand` to throw `UserNotFoundException`; assert `forgot-password` handler always returns `forgot_password_success`.
- **Property 1 — Invalid verification code rejected**: mock Cognito `ConfirmSignUpCommand` to throw `CodeMismatchException`; assert `verify-email` handler returns `verify_email_failure` with a non-empty body.
- **Property 5 — Invalid reset token rejected**: mock Cognito `ConfirmForgotPasswordCommand` to throw `CodeMismatchException`; assert `reset-password` handler returns `reset_password_failure` with a non-empty body.
- **Property 6 — Password policy violations rejected**: mock Cognito `ConfirmForgotPasswordCommand` to throw `InvalidPasswordException`; assert `reset-password` handler returns `reset_password_failure` with a non-empty body.
