import { OAuth2Client } from 'google-auth-library'

export function createGoogle(env) {
  if (!env.GOOGLE_CLIENT_ID) return null
  const client = () => new OAuth2Client({
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    redirectUri: `${env.APP_URL}/api/auth/google/callback`,
  })
  return {
    // same: the account that was just chosen. Google goes straight on with it, and only asks if it is not signed in there any more.
    authUrl: ({ state, nonce, challenge, same }) => client().generateAuthUrl({
      scope: ['openid', 'email', 'profile'],
      ...(same ? { login_hint: same } : { prompt: 'select_account' }),
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }),
    async exchange({ code, verifier }) {
      const google = client()
      const { tokens } = await google.getToken({ code, codeVerifier: verifier })
      const ticket = await google.verifyIdToken({ idToken: tokens.id_token, audience: env.GOOGLE_CLIENT_ID })
      const { sub, email, email_verified: emailVerified, name, nonce } = ticket.getPayload()
      return { sub, email, emailVerified, name, nonce }
    },
  }
}
