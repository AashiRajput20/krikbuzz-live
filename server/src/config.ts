try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch {
  // Hosted environments provide variables directly
}

function required(name: string, minLength = 1) {
  const value = process.env[name];
  if (!value || value.length < minLength) {
    throw new Error(`${name} must be set in .env (at least ${minLength} characters)`);
  }
  return value;
}

export const loadConfig = () => ({
  port: Number(process.env.PORT) || 4000,
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET', 32),
});