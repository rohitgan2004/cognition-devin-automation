import { z } from "zod";

const envSchema = z.object({
  GITHUB_TOKEN: z.string().min(1, "GitHub token is required"),
  DEVIN_API_KEY: z.string().min(1, "Devin API key is required"),
  DEFAULT_REPO: z.string().optional(),
  DATABASE_URL: z.string().default("file:./dev.db"),
});

export type Env = z.infer<typeof envSchema>;

function getEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error("Environment validation failed:", parsed.error.flatten().fieldErrors);
    throw new Error("Invalid environment variables");
  }

  return parsed.data;
}

export const env = getEnv();
