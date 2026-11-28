import React, { useEffect, useMemo, useState } from "react";
import { Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { carregarDadosRanking, recalcularResultados } from "@/utils/rankingCalc";
import { calcularMedias } from "./calcularMedias";

const formato = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

export default function MediaEtapas({ campeonatoId, etapas, resultados }) {
  const [escolhas, selecionar] = useState([]);
  const [criterio, definirCriterio] = useState("pontos");
  const [pontuacao, setPontuacao] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!campeonatoId || campeonatoId === "todos") return;
    let cancelado = false;
    carregarDadosRanking(campeonatoId).then(dados => {
      if (cancelado) return;
      setPontuacao({ resultados, etapas, campeonatoId, tentativa,
        calculados: recalcularResultados(resultados, etapas, dados.penalidadesPorChave, dados.tabelaMap) });
    }).catch(() => {
      if (!cancelado) setPontuacao({ resultados, etapas, campeonatoId, tentativa, erro: true });
    });
    return () => { cancelado = true; };
  }, [campeonatoId, resultados, etapas, tentativa]);

  const opcoes = useMemo(() => {
    const comResultado = new Set(resultados.map(resultado => resultado.etapa_id));
    return etapas.filter(etapa => etapa.campeonato_id === campeonatoId && comResultado.has(etapa.id))
      .sort((a, b) => Number(a.numero_etapa) - Number(b.numero_etapa) || String(a.categoria || "").localeCompare(String(b.categoria || "")));
  }, [etapas, resultados, campeonatoId]);
  const selecionadas = opcoes.filter(etapa => escolhas.includes(etapa.id));
  const ids = selecionadas.map(etapa => etapa.id);
  const pontos = criterio === "pontos";
  const dadosAtuais = pontuacao?.resultados === resultados && pontuacao?.etapas === etapas &&
    pontuacao?.campeonatoId === campeonatoId && pontuacao?.tentativa === tentativa;
  const carregando = pontos && !dadosAtuais;
  const erro = pontos && dadosAtuais && pontuacao?.erro;
  const base = pontos ? pontuacao?.calculados || [] : resultados;
  const { ranking, excluidos } = calcularMedias(carregando || erro ? [] : base, ids, criterio);
  const lideres = ranking.filter(piloto => piloto.lugar === 1);

  function alternarEtapa(id, marcado) {
    selecionar(atuais => marcado ? [...atuais, id] : atuais.filter(atual => atual !== id));
  }

  return (
    <Card id="media-etapas" className="shadow-lg">
      <CardHeader className="copa-gradient-navy text-white">
        <CardTitle className="flex items-center gap-3"><Trophy className="h-6 w-6" />Melhor média por etapas</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 p-3 sm:p-6">
        {!campeonatoId || campeonatoId === "todos" ? <p>Escolha um campeonato no filtro acima para comparar as etapas.</p> :
          opcoes.length < 2 ? <p>É preciso ter duas etapas com resultados neste campeonato, ano e categoria.</p> : <>
            <fieldset>
              <legend className="mb-2 font-semibold">Selecione duas ou mais etapas</legend>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => selecionar(opcoes.map(etapa => etapa.id))}>Selecionar todas</Button>
                <Button type="button" variant="ghost" size="sm" disabled={!ids.length} onClick={() => selecionar([])}>Limpar seleção</Button>
                <span className="text-sm text-slate-600">{ids.length} de {opcoes.length} selecionadas</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {opcoes.map(etapa => (
                  <label key={etapa.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${ids.includes(etapa.id) ? "border-emerald-600 bg-emerald-50" : "border-slate-200 bg-white"}`}>
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-700" checked={ids.includes(etapa.id)} onChange={event => alternarEtapa(etapa.id, event.target.checked)} />
                    <span><span className="font-semibold">{etapa.numero_etapa}ª etapa</span>
                      {[etapa.nome, etapa.categoria].filter(Boolean).length > 0 && <span className="block text-sm text-slate-600">{[etapa.nome, etapa.categoria].filter(Boolean).join(" · ")}</span>}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex flex-wrap items-center gap-3 font-semibold">Classificar por
              <select className="max-w-full rounded-md border bg-white p-3" value={criterio} onChange={event => definirCriterio(event.target.value)}>
                <option value="pontos">Maior média de pontos</option>
                <option value="posicao">Melhor média de posição</option>
              </select>
            </label>
            <p className="text-sm text-slate-600">{pontos
              ? "Média dos pontos recalculados pela tabela vigente, com bônus e penalidades, nas etapas escolhidas. Todos os resultados selecionados são considerados antes dos descartes. NC e DQ valem zero."
              : "Média das posições de chegada nas etapas escolhidas. A menor média lidera. NC, DQ e posições ausentes impedem a classificação nesta comparação."}
              {" "}Participam do ranking os pilotos com resultado válido em todas as etapas selecionadas. A soma é dividida pela quantidade de etapas escolhidas.
            </p>
            <div aria-live="polite" className="space-y-4">
              {ids.length < 2 ? <p className="rounded-lg bg-slate-50 p-4">Selecione pelo menos duas etapas para comparar.</p> :
                carregando ? <p role="status">Atualizando pontuações…</p> :
                  erro ? <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-800"><p>Não foi possível atualizar as pontuações.</p><Button type="button" variant="outline" className="mt-2" onClick={() => setTentativa(valor => valor + 1)}>Tentar novamente</Button></div> : <>
                    {ranking.length ? <>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
                        <p className="text-sm font-semibold">{lideres.length > 1 ? "Liderança empatada" : "Melhor piloto na seleção"}</p>
                        <p className="mt-1 text-lg font-bold">{lideres.map(piloto => piloto.nome).join(" · ")}</p>
                        <p className="mt-1"><strong className="text-2xl tabular-nums">{formato.format(ranking[0].media)}</strong> {pontos ? "pontos por etapa" : "de posição média"} · {ids.length} etapas</p>
                      </div>
                      <Table aria-label="Classificação pela média nas etapas selecionadas">
                        <TableHeader><TableRow className="bg-slate-50">
                          <TableHead className="text-center">Classificação</TableHead><TableHead>Piloto</TableHead>
                          {selecionadas.map(etapa => <TableHead key={etapa.id} className="whitespace-nowrap text-center">{etapa.numero_etapa}ª etapa{etapa.categoria && <span className="block text-xs">{etapa.categoria}</span>}</TableHead>)}
                          <TableHead className="whitespace-nowrap text-center">{pontos ? "Total de pontos" : "Soma das posições"}</TableHead><TableHead className="text-center">Média</TableHead>
                        </TableRow></TableHeader>
                        <TableBody>{ranking.map(piloto => <TableRow key={piloto.id} className={piloto.lugar === 1 ? "bg-emerald-50/60" : ""}>
                          <TableCell className="text-center font-bold">{piloto.lugar}º</TableCell><TableCell className="font-semibold">{piloto.nome}</TableCell>
                          {piloto.valores.map((valor, indice) => <TableCell key={ids[indice]} className="text-center tabular-nums">{formato.format(valor)}{!pontos && "º"}</TableCell>)}
                          <TableCell className="text-center tabular-nums">{formato.format(piloto.total)}</TableCell><TableCell className="text-center font-bold tabular-nums">{formato.format(piloto.media)}</TableCell>
                        </TableRow>)}</TableBody>
                      </Table>
                    </> : <p className="rounded-lg bg-amber-50 p-4 text-amber-900">Nenhum piloto tem resultado válido em todas as etapas selecionadas. Confira as etapas e o filtro de categoria.</p>}
                    {excluidos.length > 0 && <details className="rounded-lg border p-3 text-sm text-slate-600">
                      <summary className="cursor-pointer font-semibold">{excluidos.length} piloto(s) fora desta comparação</summary>
                      <p className="mt-2">Há etapas sem resultado válido ou com registros duplicados para estes pilotos.</p>
                      <p className="mt-1">{excluidos.map(piloto => piloto.nome).join(" · ")}</p>
                    </details>}
                  </>}
            </div>
          </>}
      </CardContent>
    </Card>
  );
}
