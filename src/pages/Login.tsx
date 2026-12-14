import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { LogIn, Loader2 } from "lucide-react";

// Limite de tentativas no navegador (o Supabase Auth também limita no servidor)
const CHAVE = "login-tentativas";
const MAX_TENTATIVAS = 5;

type Registro = { falhas: number; bloqueadoAte: number };

function lerRegistro(): Registro {
  try {
    const r = JSON.parse(localStorage.getItem(CHAVE) || "");
    if (typeof r?.falhas === "number" && typeof r?.bloqueadoAte === "number") return r;
  } catch {
    /* sem registro */
  }
  return { falhas: 0, bloqueadoAte: 0 };
}

function salvarRegistro(r: Registro) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(r));
  } catch {
    /* ignorado */
  }
}

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [agora, setAgora] = useState(Date.now());
  const [registro, setRegistro] = useState<Registro>(lerRegistro);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  useEffect(() => {
    if (params.get("erro") === "sem-acesso") {
      toast.error("Seu usuário não tem acesso a este painel.");
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate("/");
    });
  }, [navigate, params]);

  const bloqueado = registro.bloqueadoAte > agora;
  const segundos = Math.ceil((registro.bloqueadoAte - agora) / 1000);

  useEffect(() => {
    if (!bloqueado) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [bloqueado]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bloqueado || loading) return;
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      const falhas = registro.falhas + 1;
      // bloqueio cresce a cada rodada de 5 erros: 30s, 60s, 120s...
      const rodada = Math.floor(falhas / MAX_TENTATIVAS);
      const bloqueadoAte = falhas % MAX_TENTATIVAS === 0 ? Date.now() + 30_000 * 2 ** (rodada - 1) : 0;
      const novo = { falhas, bloqueadoAte };
      salvarRegistro(novo);
      setRegistro(novo);
      setAgora(Date.now());
      const muitas = error.status === 429;
      toast.error(muitas ? "Muitas tentativas. Tente de novo em alguns minutos." : "Email ou senha incorretos.");
      setPassword("");
    } else {
      salvarRegistro({ falhas: 0, bloqueadoAte: 0 });
      navigate("/");
    }
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6 rounded-xl border bg-card p-8 shadow-sm">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Painel de Escala</h1>
          <p className="text-sm text-muted-foreground">Entre com suas credenciais para acessar</p>
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              placeholder="seu@email.com"
              required
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              required
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>
          <Button type="submit" className="w-full gap-2" disabled={loading || bloqueado}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            {loading ? "Entrando..." : bloqueado ? `Aguarde ${segundos}s` : "Entrar"}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default Login;
