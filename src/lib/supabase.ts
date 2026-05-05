import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("Atenção: Variáveis de ambiente do Supabase não encontradas.");
}

export const supabase = createClient(
  supabaseUrl || "https://cqrgwrkvaseoummesqjj.supabase.co", 
  supabaseAnonKey || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxcmd3cmt2YXNlb3VtbWVzcWpqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc1MTM0OTAsImV4cCI6MjA5MzA4OTQ5MH0.UR04egUMSkdjYimJq8XG10ZoNj6xuBq-DkgDa4dYyd4"
);