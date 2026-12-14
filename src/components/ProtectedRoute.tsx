import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase, usuarioTemAcesso } from "@/lib/supabase";

type Estado = "carregando" | "ok" | "sem-login" | "sem-acesso";

/** Só deixa passar quem está logado (validado no servidor) e autorizado */
export const ProtectedRoute = () => {
  const [estado, setEstado] = useState<Estado>("carregando");
  const queryClient = useQueryClient();

  useEffect(() => {
    let ativo = true;

    const verificar = async () => {
      // getUser valida o token no servidor (não confia só no navegador)
      const { data: { user } } = await supabase.auth.getUser();
      if (!ativo) return;
      if (!user) {
        setEstado("sem-login");
        return;
      }
      const permitido = await usuarioTemAcesso(user.id);
      if (!ativo) return;
      if (!permitido) {
        await supabase.auth.signOut();
        queryClient.clear();
        setEstado("sem-acesso");
        return;
      }
      setEstado("ok");
    };

    verificar();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        queryClient.clear();
        setEstado("sem-login");
      }
    });

    return () => {
      ativo = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  if (estado === "carregando") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (estado === "sem-acesso") return <Navigate to="/login?erro=sem-acesso" replace />;
  if (estado === "sem-login") return <Navigate to="/login" replace />;
  return <Outlet />;
};
