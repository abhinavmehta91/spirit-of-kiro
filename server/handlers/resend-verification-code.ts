import { ResendVerificationCodeMessage, ConnectionState } from '../types';
import { COGNITO_CONFIG } from '../config';
import {
  ResendConfirmationCodeCommand,
  CognitoIdentityProviderClient
} from '@aws-sdk/client-cognito-identity-provider';

const defaultCognitoClient = new CognitoIdentityProviderClient({
  region: COGNITO_CONFIG.region
});

interface ResendVerificationCodeResponse {
  type: string;
  body?: any;
}

export default async function handleResendVerificationCode(
  state: ConnectionState,
  data: ResendVerificationCodeMessage,
  cognitoClient: Pick<CognitoIdentityProviderClient, 'send'> = defaultCognitoClient
): Promise<ResendVerificationCodeResponse> {
  try {
    const command = new ResendConfirmationCodeCommand({
      ClientId: COGNITO_CONFIG.clientId,
      Username: data.body.email
    });

    await cognitoClient.send(command);

    return {
      type: 'resend_verification_code_success'
    };
  } catch (error: any) {
    const errorCode = error.name || error.__type;

    if (errorCode === 'UserNotFoundException') {
      return {
        type: 'resend_verification_code_failure',
        body: 'No account found for this email'
      };
    }

    if (errorCode === 'NotAuthorizedException') {
      return {
        type: 'resend_verification_code_failure',
        body: 'Account is already confirmed'
      };
    }

    if (errorCode === 'LimitExceededException') {
      return {
        type: 'resend_verification_code_failure',
        body: 'Too many attempts, please try again later'
      };
    }

    return {
      type: 'resend_verification_code_failure',
      body: error.message
    };
  }
}
