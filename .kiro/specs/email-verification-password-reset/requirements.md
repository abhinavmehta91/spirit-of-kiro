# Requirements Document

## Introduction

This feature adds email verification during sign-up and a self-service password reset flow to the Spirit of Kiro game. Currently, new accounts are auto-confirmed server-side using `AdminConfirmSignUpCommand`, bypassing Cognito's built-in email verification. Password reset is not supported at all.

The feature replaces auto-confirmation with a proper email verification step (Cognito sends a code to the user's email), and adds a forgot-password / reset-password flow using Cognito's `ForgotPassword` and `ConfirmForgotPassword` APIs. Both flows are driven through the existing WebSocket message protocol and surfaced in new Vue views on the client.

## Glossary

- **Client**: The Vue 3 frontend application running in the player's browser.
- **Server**: The Bun WebSocket server that handles all game and auth messages.
- **Cognito**: Amazon Cognito User Pool used for user identity and authentication.
- **Verification_Code**: A short numeric code (typically 6 digits) that Cognito sends to a user's email address to confirm ownership.
- **Player**: A human user of the Spirit of Kiro game.
- **Email_Address**: The string used as both the Cognito username and the player's contact address.
- **Access_Token**: A short-lived JWT issued by Cognito upon successful authentication.
- **Reset_Token**: The Verification_Code used specifically in the password reset flow.
- **Verification_View**: The client-side Vue view that collects the Verification_Code after sign-up.
- **Forgot_Password_View**: The client-side Vue view where a Player requests a password reset link.
- **Reset_Password_View**: The client-side Vue view where a Player submits a Reset_Token and new password.

---

## Requirements

### Requirement 1: Email Verification on Sign-Up

**User Story:** As a Player, I want to verify my email address after signing up, so that my account is tied to a real email I control.

#### Acceptance Criteria

1. WHEN a Player submits a valid sign-up form, THE Server SHALL register the account in Cognito without auto-confirming it, causing Cognito to send a Verification_Code to the Player's Email_Address.
2. WHEN sign-up registration succeeds, THE Server SHALL respond with a `signup_verify_required` message containing the Email_Address so the Client knows to prompt for verification.
3. WHEN the Client receives a `signup_verify_required` message, THE Client SHALL navigate the Player to the Verification_View.
4. THE Verification_View SHALL display an input field for the Verification_Code and a submit button.
5. WHEN a Player submits a Verification_Code, THE Client SHALL send a `verify-email` WebSocket message containing the Email_Address and Verification_Code to the Server.
6. WHEN the Server receives a `verify-email` message with a valid Verification_Code, THE Server SHALL confirm the Cognito account and respond with a `verify_email_success` message.
7. WHEN the Server receives a `verify-email` message with an invalid or expired Verification_Code, THE Server SHALL respond with a `verify_email_failure` message containing a descriptive error string.
8. WHEN the Client receives a `verify_email_success` message, THE Client SHALL navigate the Player to the sign-in page.
9. IF a Player attempts to sign in before verifying their email, THEN THE Server SHALL respond with a `signin_failure` message indicating the account is unconfirmed.

### Requirement 2: Resend Verification Code

**User Story:** As a Player, I want to request a new verification code if mine expired or never arrived, so that I can still complete account verification.

#### Acceptance Criteria

1. THE Verification_View SHALL display a "Resend Code" button.
2. WHEN a Player activates the "Resend Code" button, THE Client SHALL send a `resend-verification-code` WebSocket message containing the Player's Email_Address to the Server.
3. WHEN the Server receives a `resend-verification-code` message for a valid unconfirmed account, THE Server SHALL trigger Cognito to resend the Verification_Code and respond with a `resend_verification_code_success` message.
4. WHEN the Server receives a `resend-verification-code` message for an already-confirmed or non-existent account, THE Server SHALL respond with a `resend_verification_code_failure` message containing a descriptive error string.
5. WHEN the Client receives a `resend_verification_code_success` message, THE Client SHALL display a confirmation message to the Player that a new code has been sent.

### Requirement 3: Forgot Password — Request Reset

**User Story:** As a Player, I want to request a password reset by entering my email address, so that I can regain access to my account if I forget my password.

#### Acceptance Criteria

1. THE Sign_In view SHALL display a "Forgot Password?" link.
2. WHEN a Player activates the "Forgot Password?" link, THE Client SHALL navigate the Player to the Forgot_Password_View.
3. THE Forgot_Password_View SHALL display an input field for the Player's Email_Address and a submit button.
4. WHEN a Player submits an Email_Address in the Forgot_Password_View, THE Client SHALL send a `forgot-password` WebSocket message containing the Email_Address to the Server.
5. WHEN the Server receives a `forgot-password` message for a confirmed Cognito account, THE Server SHALL initiate the Cognito forgot-password flow and respond with a `forgot_password_success` message.
6. WHEN the Server receives a `forgot-password` message for a non-existent account, THE Server SHALL respond with a `forgot_password_success` message to avoid disclosing whether an account exists.
7. WHEN the Client receives a `forgot_password_success` message, THE Client SHALL navigate the Player to the Reset_Password_View, passing the Email_Address as context.

### Requirement 4: Forgot Password — Submit New Password

**User Story:** As a Player, I want to enter the reset code from my email and choose a new password, so that I can regain access to my account.

#### Acceptance Criteria

1. THE Reset_Password_View SHALL display input fields for the Reset_Token, a new password, and a password confirmation field.
2. THE Reset_Password_View SHALL display the same password strength requirements shown on the sign-up form (minimum 8 characters, uppercase, lowercase, number, symbol).
3. WHEN a Player submits the Reset_Password_View form, THE Client SHALL validate that the new password and confirmation field match before sending a message to the Server.
4. IF the new password and confirmation field do not match, THEN THE Client SHALL display an inline error message and SHALL NOT send a message to the Server.
5. WHEN a Player submits a valid Reset_Password_View form, THE Client SHALL send a `reset-password` WebSocket message containing the Email_Address, Reset_Token, and new password to the Server.
6. WHEN the Server receives a `reset-password` message with a valid Reset_Token and a password that meets Cognito's policy, THE Server SHALL update the Cognito account password and respond with a `reset_password_success` message.
7. WHEN the Server receives a `reset-password` message with an invalid or expired Reset_Token, THE Server SHALL respond with a `reset_password_failure` message containing a descriptive error string.
8. WHEN the Server receives a `reset-password` message with a password that does not meet Cognito's policy, THE Server SHALL respond with a `reset_password_failure` message containing a descriptive error string.
9. WHEN the Client receives a `reset_password_success` message, THE Client SHALL navigate the Player to the sign-in page and display a confirmation message that the password has been reset.

### Requirement 5: Input Validation

**User Story:** As a Player, I want clear feedback when I enter invalid data in auth forms, so that I can correct mistakes without confusion.

#### Acceptance Criteria

1. THE Verification_View SHALL validate that the Verification_Code field is non-empty before enabling the submit button.
2. THE Forgot_Password_View SHALL validate that the Email_Address field contains a syntactically valid email format before enabling the submit button.
3. THE Reset_Password_View SHALL disable the submit button until the Reset_Token field is non-empty, the new password meets all strength requirements, and the confirmation field matches the new password.
4. WHEN any auth form is in a submitting state, THE Client SHALL disable all form inputs and the submit button to prevent duplicate submissions.

### Requirement 6: Error Handling and User Feedback

**User Story:** As a Player, I want to see clear error messages when something goes wrong during verification or password reset, so that I know what to do next.

#### Acceptance Criteria

1. WHEN the Client receives any `*_failure` message from the Server during the verification or password reset flows, THE Client SHALL display the error body as a human-readable message in the relevant view.
2. WHEN a WebSocket connection is unavailable during any auth flow action, THE Client SHALL display a connection error message and SHALL NOT leave the Player on a blank or broken screen.
3. IF a Player navigates directly to the Verification_View or Reset_Password_View without the required context (Email_Address), THEN THE Client SHALL redirect the Player to the sign-in page.

### Requirement 7: New WebSocket Message Types

**User Story:** As a developer, I want all new auth flows to follow the existing WebSocket message protocol, so that the client-server contract remains consistent.

#### Acceptance Criteria

1. THE Server SHALL accept a `verify-email` message with body `{ email: string, code: string }`.
2. THE Server SHALL accept a `resend-verification-code` message with body `{ email: string }`.
3. THE Server SHALL accept a `forgot-password` message with body `{ email: string }`.
4. THE Server SHALL accept a `reset-password` message with body `{ email: string, code: string, newPassword: string }`.
5. THE Server SHALL respond to all new message types using the existing `formatMessage` utility to maintain consistent response envelope format.
6. THE Server SHALL add all new message types to the `WebSocketMessage` union type in `types.ts`.
