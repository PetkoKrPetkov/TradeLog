// Shared runtime config. The API refuses to start without its own JWT secret.
const secret = (process.env.JWT_SECRET || '').trim();

// 'devsecret' was once published in the README, so it must not be used either
if (!secret || secret === 'devsecret') {
  throw new Error('JWT_SECRET is missing or uses the old public value. Set your own in server-2/.env (see .env.example).');
}

export const JWT_SECRET = secret;
