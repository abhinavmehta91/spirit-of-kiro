import { ResetPasswordMessage, ConnectionState } from '../types';
import { COGNITO_CONFIG } from '../config';
import {
  ConfirmForgotPasswordCommand,
  CognitoIdentityProviderClient
} from '@aws-sdk/client-cognito-identity-provider';

const defaultCognitoClient = new CognitoIdentityProviderClient({
  region: COGNITO_CONFIG.region
});

interface ResetPasswordResponse {
  type: string;
  body?: any;
}

export default async function handleResetPassword(
  state: ConnectionState,
  data: ResetPasswordMessage,
  cognitoClient: Pick<CognitoIdentityProviderClient, 'send'> = defaultCognitoClient
): Promise<ResetPasswordResponse> {
  try {
    const command = new ConfirmForgotPasswordCommand({
      ClientId: COGNITO_CONFIG.clientId,
      Username: data.body.email,
      ConfirmationCode: data.body.code,
      Password: data.body.newPassword
    });

    await cognitoClient.send(command);

    return {
      type: 'reset_password_success'
    };
  } catch (error: any) {
    const errorCode = error.name || error.__type;

    if (errorCode === 'CodeMismatchException') {
      return {
        type: 'reset_password_failure',
        body: 'Invalid verification code'
      };
    }

    if (errorCode === 'ExpiredCodeException') {
      return {
        type: 'reset_password_failure',
        body: 'Code has expired, please request a new one'
      };
    }

    if (errorCode === 'InvalidPasswordException') {
      return {
        type: 'reset_password_failure',
        body: error.message
      };
    }

    if (errorCode === 'LimitExceededException') {
      return {
        type: 'reset_password_failure',
        body: 'Too many attempts, please try again later'
      };
    }

    return {
      type: 'reset_password_failure',
      body: error.message
    };
  }
}
