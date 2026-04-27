import { VerifyEmailMessage, ConnectionState } from '../types';
import { COGNITO_CONFIG } from '../config';
import {
  ConfirmSignUpCommand,
  CognitoIdentityProviderClient
} from '@aws-sdk/client-cognito-identity-provider';

const defaultCognitoClient = new CognitoIdentityProviderClient({
  region: COGNITO_CONFIG.region
});

interface VerifyEmailResponse {
  type: string;
  body?: any;
}

export default async function handleVerifyEmail(
  state: ConnectionState,
  data: VerifyEmailMessage,
  cognitoClient: Pick<CognitoIdentityProviderClient, 'send'> = defaultCognitoClient
): Promise<VerifyEmailResponse> {
  try {
    const command = new ConfirmSignUpCommand({
      ClientId: COGNITO_CONFIG.clientId,
      Username: data.body.email,
      ConfirmationCode: data.body.code
    });

    await cognitoClient.send(command);

    return {
      type: 'verify_email_success'
    };
  } catch (error: any) {
    const errorCode = error.name || error.__type;

    if (errorCode === 'CodeMismatchException') {
      return {
        type: 'verify_email_failure',
        body: 'Invalid verification code'
      };
    }

    if (errorCode === 'ExpiredCodeException') {
      return {
        type: 'verify_email_failure',
        body: 'Code has expired, please request a new one'
      };
    }

    if (errorCode === 'NotAuthorizedException') {
      return {
        type: 'verify_email_failure',
        body: 'Account is already confirmed'
      };
    }

    if (errorCode === 'LimitExceededException') {
      return {
        type: 'verify_email_failure',
        body: 'Too many attempts, please try again later'
      };
    }

    return {
      type: 'verify_email_failure',
      body: error.message
    };
  }
}
