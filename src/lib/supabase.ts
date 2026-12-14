import { createClient } from "@supabase/supabase-js";

// URL e chave pública (anon) do Supabase. A chave anon é feita para ficar no
// navegador: sozinha ela não dá acesso a nada, porque todas as tabelas têm RLS
// e só usuários logados e autorizados leem ou gravam os próprios dados.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Configuração do Supabase ausente (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: "pkce",
  },
});

/** Confere se o usuário logado está na lista de acesso */
export async function usuarioTemAcesso(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("usuarios_permitidos")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return false;
  return !!data;
}
