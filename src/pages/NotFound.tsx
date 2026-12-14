import { Link } from "react-router-dom";

const NotFound = () => (
  <div className="flex min-h-screen items-center justify-center bg-background">
    <div className="text-center">
      <h1 className="mb-2 text-4xl font-bold">404</h1>
      <p className="mb-4 text-muted-foreground">Página não encontrada</p>
      <Link to="/" className="text-primary underline hover:text-primary/90">
        Voltar para a escala
      </Link>
    </div>
  </div>
);

export default NotFound;
