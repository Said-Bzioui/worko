import { authClient } from '@/lib/auth-client';

type AuthResult = { error?: { message?: string | undefined } | null };

function assertAuthSuccess(result: AuthResult) {
  if (result.error) {
    throw new Error(result.error.message || 'Authentication failed. Try again.');
  }
}

export class AuthService {
  async getSession() {
    const result = await authClient.getSession();
    assertAuthSuccess(result);
    return result.data;
  }

  async signIn(email: string, password: string) {
    const result = await authClient.signInWithEmail({ email, password });
    assertAuthSuccess(result);
  }

  async signUp(name: string, email: string, password: string) {
    const result = await authClient.signUpWithEmail({ name, email, password });
    assertAuthSuccess(result);
  }

  async signOut() {
    const result = await authClient.signOut();
    assertAuthSuccess(result);
  }
}

export const authService = new AuthService();
