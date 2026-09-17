import { createAuthClient } from 'better-auth/react';

// baseURL is left implicit (same origin): the Vite dev proxy forwards
// /api/auth/* to the Express server, and in production both are served from
// the same origin, so the session cookie always lands on the right host.
export const authClient = createAuthClient();

export const { signIn, signUp, signOut } = authClient;

// createAuthClient() has no compile-time link to the server's auth config
// (that would bundle server code into the client), so useSession's inferred
// session type collapses to `never`. This is the shape Better Auth actually
// returns at runtime (per its own docs: user.id/name/email plus a session id
// and expiry) - declared explicitly instead of fighting the generic.
export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface AuthSession {
  user: AuthUser;
}

export function useSession(): {
  data: AuthSession | null | undefined;
  isPending: boolean;
} {
  return authClient.useSession() as unknown as { data: AuthSession | null | undefined; isPending: boolean };
}
