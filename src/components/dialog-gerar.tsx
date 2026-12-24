import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RegrasConfig } from "@/lib/types";
import { NOMES_MES, primeiroDia5x2 } from "@/lib/datas";
import { entradaCurta } from "@/lib/horarios";

export function DialogGerar({
  open,
  onOpenChange,
  ano,
  mes,
  regras,
  temEscala,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  ano: number;
  mes: number;
  regras: RegrasConfig;
  temEscala: boolean;
  onConfirm: () => void;
}) {
  const primeiro = primeiroDia5x2(ano, mes, regras.dataInicio5x2);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {temEscala ? "Gerar outra escala" : "Gerar escala"} de {NOMES_MES[mes - 1]} {ano}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm text-muted-foreground">
              <ul className="list-disc space-y-1 pl-5">
                <li>5x2: 2 folgas por semana (segunda a domingo), seguidas ou separadas</li>
                <li>Evita 3 folgas seguidas, como sábado, domingo e segunda</li>
                <li>Folgas espalhadas pela semana, sem esvaziar nenhum dia</li>
                <li>Cada técnico folga 2 fins de semana completos (sábado e domingo) no mês</li>
                <li>
                  Fim de semana com pelo menos {regras.minTrabalhandoFimSemana}, entrando às {entradaCurta(regras.turnoFdsA)} e às{" "}
                  {entradaCurta(regras.turnoFdsB)}
                </li>
                <li>Quando der, 4 no fim de semana (2 às {entradaCurta(regras.turnoFdsA)} e 2 às {entradaCurta(regras.turnoFdsB)})</li>
                <li>Mínimo de 2 dias trabalhando entre uma folga e outra</li>
                <li>Quem está de férias não entra na escala e volta trabalhando</li>
                <li>Máximo de {regras.maxDiasConsecutivos} dias seguidos trabalhando</li>
                <li>Continua a semana que começou no mês anterior</li>
              </ul>
              {primeiro !== null && primeiro > 1 && (
                <p>Os dias 1 a {primeiro - 1} ficam como estão. A escala nova começa no dia {primeiro}.</p>
              )}
              {temEscala && <p className="font-medium text-foreground">A escala atual será substituída e os ajustes feitos à mão neste mês serão perdidos. Você pode desfazer logo depois.</p>}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Gerar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
