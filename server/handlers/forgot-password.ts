import { ForgotPasswordMessage, ConnectionState } from '../types';
import { COGNITO_CONFIG } from '../config';
import {
  ForgotPasswordCommand,
  CognitoIdentityProviderClient
} from '@aws-sdk/client-cognito-identity-provider';

const defaultCognitoClient = new CognitoIdentityProviderClient({
  region: COGNITO_CONFIG.region
});

interface ForgotPasswordResponse {
  type: string;
  body?: any;
}

export default async function handleForgotPassword(
  state: ConnectionState,
  data: ForgotPasswordMessage,
  cognitoClient: Pick<CognitoIdentityProviderClient, 'send'> = defaultCognitoClient
): Promise<ForgotPasswordResponse> {
  // Always return success regardless of outcome — never reveal whether an account exists
  // (account enumeration prevention: Requirements 3.5, 3.6, 7.3, 7.5)
  try {
    const command = new ForgotPasswordCommand({
      ClientId: COGNITO_CONFIG.clientId,
      Username: data.body.email
    });

    await cognitoClient.send(command);
  } catch (_error: any) {
    // Swallow all errors — UserNotFoundException, LimitExceededException, and any
    // other exception must not be surfaced to the caller to prevent account enumeration.
  }

  return {
    type: 'forgot_password_success',
    body: { email: data.body.email }
  };
}
