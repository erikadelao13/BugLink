import "server-only";

type EnvName = "SUPABASE_URL" | "SUPABASE_SERVICE_ROLE_KEY" | "OPENAI_API_KEY" | "OPENAI_MODEL";

export class MissingEnvError extends Error {}

export function requiredEnv(name: EnvName): string {
  const value = process.env[name];
  if (!value) {
    throw new MissingEnvError(
      `${name} is not set. Copy .env.example to .env.local and fill it in.`,
    );
  }
  return value;
}
