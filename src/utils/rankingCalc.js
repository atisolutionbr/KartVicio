import { base44 } from "@/api/base44Client";
import { chavePenalidade, computarPontos } from "./scoring.mjs";
export { computarPontos } from "./scoring.mjs";

/**
 * Carrega penalidades e tabela de pontos de um campeonato.
 * Retorna mapas de lookup para recálculo rápido dos pontos_totais.
 */
export async function carregarDadosRanking(campeonatoId) {
  const [penalidades, tabelaGlobal, tabelaCamp] = await Promise.all([
    base44.entities.Penalidade.aggregate({ query: { campeonato_id: campeonatoId }, groupBy: ['piloto_nome', 'etapa_id', 'pontos_penalidade'], sum: 'pontos_penalidade', limit: 1000 }),
    base44.entities.TabelaPontos.list({ sort: 'posicao', limit: 50 }),
    base44.entities.TabelaPontosCampeonato.filter({ campeonato_id: campeonatoId }, { sort: 'posicao', limit: 50 }),
  ]);
  if (penalidades.truncated) throw new Error('A consulta de penalidades excedeu o limite; não é seguro exibir um ranking incompleto.');
  const tabelaEfetiva = tabelaCamp.items.length ? tabelaCamp.items : tabelaGlobal.items;
  const tabelaMap = Object.fromEntries(tabelaEfetiva.map(t => [t.posicao, t]));
  const penalidadesPorChave = {};
  for (const p of penalidades.rows) {
    const chave = chavePenalidade(p.piloto_nome, p.etapa_id);
    penalidadesPorChave[chave] = (penalidadesPorChave[chave] || 0) + Math.abs(Number(p.sum_pontos_penalidade) || 0);
  }
  return { penalidadesPorChave, tabelaMap, tabelaEfetiva };
}

/**
 * Recalcula pontos_totais de uma lista de resultados usando penalidades + tabela ao vivo.
 * Retorna uma nova lista com os campos de pontos atualizados.
 */
export function recalcularResultados(resultados, etapas, penalidadesPorChave, tabelaMap) {
  const etapasMap = {};
  etapas.forEach(e => { etapasMap[e.id] = e; });

  return resultados.map(r => {
    const etapaInfo = etapasMap[r.etapa_id];
    const calculado = computarPontos(r, etapaInfo, tabelaMap, penalidadesPorChave);
    return { ...r, ...calculado };
  });
}