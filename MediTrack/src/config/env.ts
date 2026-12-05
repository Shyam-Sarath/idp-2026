const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
const aiApiUrl = (
  process.env.EXPO_PUBLIC_AI_API_URL ?? 'http://localhost:8000'
).trim();

const missingEnvVars: string[] = [];
if (!supabaseUrl) {
  missingEnvVars.push('EXPO_PUBLIC_SUPABASE_URL');
}
if (!supabaseAnonKey) {
  missingEnvVars.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');
}

export const env = {
  supabaseUrl,
  supabaseAnonKey,
  aiApiUrl,
  missingEnvVars,
  isSupabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
} as const;
