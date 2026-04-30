import { createClient } from '@supabase/supabase-js';

// Utilizando as credenciais diretas do projeto para o ambiente de visualização
const SUPABASE_URL = "https://cqrgwrkvaseoummesqjj.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxcmd3cmt2YXNlb3VtbWVzcWpqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc1MTM0OTAsImV4cCI6MjA5MzA4OTQ5MH0.UR04egUMSkdjYimJq8XG10ZoNj6xuBq-DkgDa4dYyd4";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);