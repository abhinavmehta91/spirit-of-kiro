# Implementation Plan: Email Verification & Password Reset

## Overview

Implement email verification on sign-up and a forgot-password / reset-password flow using Cognito's native APIs. The work spans three layers: server handlers, server type definitions + router, and Vue client views + routing. Each task builds incrementally so the feature is testable end-to-end after task 5.

## Tasks

- [x] 1. Extend server types and update the message router
  - Add `VerifyEmailMessage`, `ResendVerificationCodeMessage`, `ForgotPasswordMessage`, and `ResetPasswordMessage` interfaces to `server/types.ts`
  - Add all four new types to the `WebSocketMessage` union
  - Add four new `case` branches in `server/server.ts` (import stubs that will be filled in tasks 2–3; each branch can return a placeholder until the handlers exist)
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

- [x] 2. Modify the signup handler to require email verification
  - In `server/handlers/signup.ts`, remove the `AdminConfirmSignUpCommand` call and its import
  - Change the success response type from `signup_success` to `signup_verify_required` with body `{ email: username }`
  - Remove the `state.userId` / `state.username` assignment from the success path (user is not yet authenticated)
  - _Requirements: 1.1, 1.2_

  - [x] 2.1 Write unit tests for the modified signup handler
    - In `server/handlers/__tests__/signup.test.ts`, add a test asserting `AdminConfirmSignUpCommand` is never called (mock Cognito client)
    - Add a test asserting the success response type is `signup_verify_required` with `email` in the body
    - Update the existing `signup_success` test to expect `signup_verify_required`
    - _Requirements: 1.1, 1.2_

- [x] 3. Implement the four new server handlers
  - [x] 3.1 Implement `server/handlers/verify-email.ts`
    - Accept `(state: ConnectionState, data: VerifyEmailMessage)`
    - Call `ConfirmSignUpCommand` with `ClientId`, `Username: data.body.email`, `ConfirmationCode: data.body.code`
    - On success return `{ type: 'verify_email_success' }`
    - Map `CodeMismatchException` → `verify_email_failure` with "Invalid verification code"
    - Map `ExpiredCodeException` → `verify_email_failure` with "Code has expired, please request a new one"
    - Map `NotAuthorizedException` → `verify_email_failure` with "Account is already confirmed"
    - Map `LimitExceededException` → `verify_email_failure` with "Too many attempts, please try again later"
    - Map any other error → `verify_email_failure` with `error.message`
    - _Requirements: 1.6, 1.7, 7.1, 7.5_

  - [x] 3.2 Write unit tests for `verify-email` handler
    - In `server/handlers/__tests__/verify-email.test.ts`, mock `CognitoIdentityProviderClient`
    - Test success path returns `verify_email_success`
    - Test `CodeMismatchException` returns `verify_email_failure` with non-empty body
    - Test `ExpiredCodeException` returns `verify_email_failure` with non-empty body
    - _Requirements: 1.6, 1.7_

  - [x] 3.3 Implement `server/handlers/resend-verification-code.ts`
    - Accept `(state: ConnectionState, data: ResendVerificationCodeMessage)`
    - Call `ResendConfirmationCodeCommand` with `ClientId`, `Username: data.body.email`
    - On success return `{ type: 'resend_verification_code_success' }`
    - Map `UserNotFoundException` → `resend_verification_code_failure` with "No account found for this email"
    - Map `NotAuthorizedException` (already confirmed) → `resend_verification_code_failure` with "Account is already confirmed"
    - Map `LimitExceededException` → `resend_verification_code_failure` with "Too many attempts, please try again later"
    - Map any other error → `resend_verification_code_failure` with `error.message`
    - _Requirements: 2.3, 2.4, 7.2, 7.5_

  - [x] 3.4 Write unit tests for `resend-verification-code` handler
    - In `server/handlers/__tests__/resend-verification-code.test.ts`, mock Cognito client
    - Test success path returns `resend_verification_code_success`
    - Test `UserNotFoundException` returns `resend_verification_code_failure` with non-empty body
    - Test `NotAuthorizedException` returns `resend_verification_code_failure` with non-empty body
    - _Requirements: 2.3, 2.4_

  - [x] 3.5 Implement `server/handlers/forgot-password.ts`
    - Accept `(state: ConnectionState, data: ForgotPasswordMessage)`
    - Call `ForgotPasswordCommand` with `ClientId`, `Username: data.body.email`
    - On success return `{ type: 'forgot_password_success', body: { email: data.body.email } }`
    - Catch `UserNotFoundException` and still return `forgot_password_success` (account enumeration prevention)
    - Map `LimitExceededException` → `forgot_password_success` (same reason — do not reveal account existence)
    - Map any other error → `forgot_password_success` (same reason)
    - _Requirements: 3.5, 3.6, 7.3, 7.5_

  - [x] 3.6 Write unit tests for `forgot-password` handler
    - In `server/handlers/__tests__/forgot-password.test.ts`, mock Cognito client
    - Test confirmed account path returns `forgot_password_success` with email in body
    - Test `UserNotFoundException` still returns `forgot_password_success` (Property 3)
    - _Requirements: 3.5, 3.6_

  - [x] 3.7 Implement `server/handlers/reset-password.ts`
    - Accept `(state: ConnectionState, data: ResetPasswordMessage)`
    - Call `ConfirmForgotPasswordCommand` with `ClientId`, `Username: data.body.email`, `ConfirmationCode: data.body.code`, `Password: data.body.newPassword`
    - On success return `{ type: 'reset_password_success' }`
    - Map `CodeMismatchException` → `reset_password_failure` with "Invalid verification code"
    - Map `ExpiredCodeException` → `reset_password_failure` with "Code has expired, please request a new one"
    - Map `InvalidPasswordException` → `reset_password_failure` with Cognito's policy message (`error.message`)
    - Map `LimitExceededException` → `reset_password_failure` with "Too many attempts, please try again later"
    - Map any other error → `reset_password_failure` with `error.message`
    - _Requirements: 4.6, 4.7, 4.8, 7.4, 7.5_

  - [x] 3.8 Write unit tests for `reset-password` handler
    - In `server/handlers/__tests__/reset-password.test.ts`, mock Cognito client
    - Test success path returns `reset_password_success`
    - Test `CodeMismatchException` returns `reset_password_failure` with non-empty body
    - Test `ExpiredCodeException` returns `reset_password_failure` with non-empty body
    - Test `InvalidPasswordException` returns `reset_password_failure` with non-empty body
    - _Requirements: 4.6, 4.7, 4.8_

- [x] 4. Wire new handlers into `server/server.ts`
  - Replace the placeholder case branches from task 1 with real imports and calls to `handleVerifyEmail`, `handleResendVerificationCode`, `handleForgotPassword`, `handleResetPassword`
  - Each case follows the existing pattern: `result = await handleXxx(ws.data.state, data as XxxMessage); ws.send(formatMessage(result.type, result.body))`
  - Import the four new message types from `./types` in the switch type casts
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [x] 5. Checkpoint — Ensure all server tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Create shared client-side validation utilities
  - Create `client/src/utils/auth-validation.ts` exporting:
    - `isValidEmail(email: string): boolean` — regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`
    - `validatePassword(password: string): PasswordValidation` — returns the five-flag object (length, lowercase, uppercase, number, symbol); extract from `SignUpView`'s inline `validatePassword` function
    - `meetsPasswordRequirements(password: string): boolean` — returns `true` when all five flags are `true`
    - `isVerifyFormValid(code: string): boolean` — returns `true` when `code.trim()` is non-empty
    - `isResetFormValid({ code, password, confirmation }: { code: string; password: string; confirmation: string }): boolean` — returns `true` when code is non-empty, password meets all requirements, and password === confirmation
  - Export the `PasswordValidation` interface from this file
  - Refactor `SignUpView.vue` to import `validatePassword` and `PasswordValidation` from the new utility instead of duplicating the logic
  - _Requirements: 5.1, 5.2, 5.3_

  - [x] 6.1 Write property tests for client-side validation utilities
    - Create `client/src/utils/__tests__/auth-validation.test.ts` using Vitest + fast-check
    - **Property 7: Empty or whitespace verification code disables submission**
      - `fc.assert(fc.property(fc.stringMatching(/^\s*$/), (code) => !isVerifyFormValid(code)), { numRuns: 100 })`
      - **Validates: Requirements 5.1**
    - **Property 8: Syntactically invalid email disables forgot-password submission**
      - `fc.assert(fc.property(fc.string().filter(s => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)), (email) => !isValidEmail(email)), { numRuns: 100 })`
      - **Validates: Requirements 5.2**
    - **Property 4: Password confirmation mismatch blocks reset form**
      - `fc.assert(fc.property(fc.tuple(fc.string({ minLength: 1 }), fc.string({ minLength: 1 })).filter(([a, b]) => a !== b), ([password, confirmation]) => !isResetFormValid({ code: 'ABC123', password, confirmation })), { numRuns: 100 })`
      - **Validates: Requirements 4.3, 4.4**
    - **Property 9: Reset form invalid when any condition fails**
      - `fc.assert(fc.property(fc.record({ code: fc.oneof(fc.constant(''), fc.stringMatching(/^\s*$/), fc.string({ minLength: 1 })), password: fc.string(), confirmation: fc.string() }).filter(({ code, password, confirmation }) => code.trim() === '' || !meetsPasswordRequirements(password) || password !== confirmation), ({ code, password, confirmation }) => !isResetFormValid({ code, password, confirmation })), { numRuns: 100 })`
      - **Validates: Requirements 5.3**
    - _Requirements: 4.3, 4.4, 5.1, 5.2, 5.3_

- [x] 7. Create `VerificationView.vue`
  - Create `client/src/views/VerificationView.vue` using `<script setup lang="ts">`
  - On mount, read `window.history.state.email`; if absent, immediately `router.push('/signin')`
  - Reactive refs: `email` (from history state), `code` (v-model), `error`, `successMessage`, `isSubmitting`
  - Computed `isFormValid`: delegates to `isVerifyFormValid(code.value)` from `auth-validation.ts`
  - Submit handler: set `isSubmitting = true`, send `{ type: 'verify-email', body: { email, code } }` via `gameStore.ws.send`; handle missing `ws` with `gameStore.reconnect()` + error message
  - `addEventListener('verify_email_success')`: navigate to `/signin`
  - `addEventListener('verify_email_failure', data)`: set `error.value = data`
  - Resend button: send `{ type: 'resend-verification-code', body: { email } }`
  - `addEventListener('resend_verification_code_success')`: set `successMessage.value = 'A new code has been sent to your email'`
  - `addEventListener('resend_verification_code_failure', data)`: set `error.value = data`
  - Disable all inputs and both buttons when `isSubmitting` is `true`
  - Remove all event listeners in `onUnmounted`
  - Style consistent with `SignInView.vue` (dark background, green accents)
  - _Requirements: 1.3, 1.4, 1.5, 1.8, 2.1, 2.2, 2.5, 5.1, 5.4, 6.1, 6.2, 6.3_

  - [x] 7.1 Write unit tests for `VerificationView`
    - In `client/src/views/__tests__/VerificationView.test.ts` using Vitest + `@vue/test-utils`
    - Test: `verify_email_success` event triggers `router.push('/signin')`
    - Test: `verify_email_failure` event sets `error.value` to the received string
    - Test: `resend_verification_code_success` event sets `successMessage.value`
    - Test: submit button is disabled when `code` is empty
    - Test: all inputs and buttons are disabled when `isSubmitting` is `true`
    - Test: "Resend Code" button is present in the rendered template
    - Test: missing `window.history.state.email` on mount redirects to `/signin`
    - _Requirements: 1.3, 1.4, 1.8, 2.1, 2.5, 5.1, 5.4, 6.3_

- [x] 8. Create `ForgotPasswordView.vue`
  - Create `client/src/views/ForgotPasswordView.vue` using `<script setup lang="ts">`
  - Reactive refs: `emailInput`, `error`, `isSubmitting`
  - Computed `isFormValid`: delegates to `isValidEmail(emailInput.value)` from `auth-validation.ts`
  - Submit handler: set `isSubmitting = true`, send `{ type: 'forgot-password', body: { email: emailInput.value } }` via `gameStore.ws.send`; handle missing `ws` with reconnect + error
  - `addEventListener('forgot_password_success', data)`: navigate to `/reset-password` with `state: { email: data.email }`
  - Disable all inputs and submit button when `isSubmitting` is `true`
  - Submit button disabled when `!isFormValid`
  - Remove all event listeners in `onUnmounted`
  - Style consistent with `SignInView.vue`
  - _Requirements: 3.3, 3.4, 5.2, 5.4, 6.2_

  - [x] 8.1 Write unit tests for `ForgotPasswordView`
    - In `client/src/views/__tests__/ForgotPasswordView.test.ts`
    - Test: `forgot_password_success` event triggers `router.push('/reset-password')` with email in state
    - Test: submit button is disabled for invalid email inputs (empty string, missing `@`)
    - Test: all inputs and submit button are disabled when `isSubmitting` is `true`
    - _Requirements: 3.4, 5.2, 5.4_

- [x] 9. Create `ResetPasswordView.vue`
  - Create `client/src/views/ResetPasswordView.vue` using `<script setup lang="ts">`
  - On mount, read `window.history.state.email`; if absent, immediately `router.push('/signin')`
  - Reactive refs: `email` (from history state), `code`, `newPassword`, `confirmPassword`, `error`, `isSubmitting`
  - `passwordValidation` computed: delegates to `validatePassword(newPassword.value)` from `auth-validation.ts`
  - Computed `isFormValid`: delegates to `isResetFormValid({ code, password: newPassword, confirmation: confirmPassword })` from `auth-validation.ts`
  - Display the same five password strength requirement indicators as `SignUpView.vue`
  - Submit handler: set `isSubmitting = true`, send `{ type: 'reset-password', body: { email, code, newPassword } }` via `gameStore.ws.send`; handle missing `ws` with reconnect + error
  - `addEventListener('reset_password_success')`: navigate to `/signin` (router state can carry a confirmation message)
  - `addEventListener('reset_password_failure', data)`: set `error.value = data`
  - Disable all inputs and submit button when `isSubmitting` is `true`
  - Remove all event listeners in `onUnmounted`
  - Style consistent with `SignUpView.vue`
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.9, 5.3, 5.4, 6.1, 6.2, 6.3_

  - [x] 9.1 Write unit tests for `ResetPasswordView`
    - In `client/src/views/__tests__/ResetPasswordView.test.ts`
    - Test: `reset_password_success` event triggers `router.push('/signin')`
    - Test: `reset_password_failure` event sets `error.value` to the received string
    - Test: submit button is disabled when code is empty, password is weak, or passwords don't match
    - Test: all inputs and submit button are disabled when `isSubmitting` is `true`
    - Test: missing `window.history.state.email` on mount redirects to `/signin`
    - _Requirements: 4.3, 4.4, 4.9, 5.3, 5.4, 6.1, 6.3_

  - [x] 9.2 Write property test for `ResetPasswordView` failure message display
    - In `client/src/views/__tests__/ResetPasswordView.test.ts`
    - **Property 10: Any failure message body is displayed to the user**
      - For any non-empty string `errorBody`, mount the view, trigger `reset_password_failure` with `errorBody`, assert `error.value === errorBody`
      - `fc.assert(fc.property(fc.string({ minLength: 1 }), (errorBody) => { ... }), { numRuns: 100 })`
      - **Validates: Requirements 6.1**

- [x] 10. Add routes and update `SignUpView` and `SignInView`
  - [x] 10.1 Add three new routes to `client/src/router/index.ts`
    - `/verify-email` → `VerificationView`, `beforeEnter` guard: redirect to `/signin` if `window.history.state.email` is absent
    - `/forgot-password` → `ForgotPasswordView`, `beforeEnter` guard: redirect to `/play` if `gameStore.isAuthenticated`
    - `/reset-password` → `ResetPasswordView`, `beforeEnter` guard: redirect to `/signin` if `window.history.state.email` is absent
    - Add all three route names to the global `beforeEach` allow-list (alongside `home`, `signin`, `signup`)
    - _Requirements: 6.3_

  - [x] 10.2 Update `SignUpView.vue` to handle `signup_verify_required`
    - Replace the `signup_success` event listener with a `signup_verify_required` listener
    - On `signup_verify_required`, call `router.push({ name: 'verify-email', state: { email: data.email } })`
    - Remove the `gameStore.userId` assignment from the signup success path (user is not yet authenticated)
    - Keep the `signup_failure` listener unchanged
    - _Requirements: 1.3_

  - [x] 10.3 Add "Forgot Password?" link to `SignInView.vue`
    - Add a `<router-link to="/forgot-password">` element below the submit button and above the sign-up link
    - Style consistent with the existing `.toggle-button` class
    - _Requirements: 3.1, 3.2_

  - [x] 10.4 Write unit tests for router guards and view updates
    - In `client/src/router/__tests__/guards.test.ts`
    - Test: `beforeEnter` on `/verify-email` redirects to `/signin` when `window.history.state.email` is absent
    - Test: `beforeEnter` on `/reset-password` redirects to `/signin` when `window.history.state.email` is absent
    - Test: `beforeEnter` on `/forgot-password` redirects to `/play` when `isAuthenticated` is `true`
    - In `client/src/views/__tests__/SignUpView.test.ts`, add test: `signup_verify_required` event navigates to `/verify-email` with email in state
    - In `client/src/views/__tests__/SignInView.test.ts`, add test: "Forgot Password?" link is present in the rendered template
    - _Requirements: 3.1, 3.2, 6.3_

- [x] 11. Install fast-check and write server integration tests for correctness properties
  - [x] 11.1 Add `fast-check` to client dev dependencies
    - Run `bun add -d fast-check` in `client/`
    - Verify it is listed in `client/package.json` devDependencies
    - _Requirements: (test infrastructure)_

  - [x] 11.2 Write server integration tests for Properties 1, 2, 3, 5, 6
    - Create `server/__tests__/auth-properties.test.ts` using `bun:test`
    - **Property 2 — Unconfirmed account cannot sign in**: mock `InitiateAuthCommand` to throw `UserNotConfirmedException`; assert `signin` handler returns `signin_failure`
    - **Property 3 — Forgot-password never discloses account existence**: mock `ForgotPasswordCommand` to throw `UserNotFoundException`; assert `forgot-password` handler returns `forgot_password_success`
    - **Property 1 — Invalid verification code rejected**: mock `ConfirmSignUpCommand` to throw `CodeMismatchException`; assert `verify-email` handler returns `verify_email_failure` with non-empty body
    - **Property 5 — Invalid reset token rejected**: mock `ConfirmForgotPasswordCommand` to throw `CodeMismatchException`; assert `reset-password` handler returns `reset_password_failure` with non-empty body
    - **Property 6 — Password policy violations rejected**: mock `ConfirmForgotPasswordCommand` to throw `InvalidPasswordException`; assert `reset-password` handler returns `reset_password_failure` with non-empty body
    - _Requirements: 1.7, 1.9, 3.6, 4.7, 4.8_

- [x] 12. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests (Properties 4, 7, 8, 9, 10) validate pure client-side validation logic using fast-check
- Server integration tests (Properties 1, 2, 3, 5, 6) validate server handler correctness by mocking Cognito
- The `auth-validation.ts` utility (task 6) is the single source of truth for all client-side validation logic, shared across `SignUpView`, `VerificationView`, `ForgotPasswordView`, and `ResetPasswordView`
