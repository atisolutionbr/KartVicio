export const normalizarNome = nome => String(nome || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
export const chavePenalidade = (nome, etapaId) => `${normalizarNome(nome)}||${etapaId}`;

export function pontosParticipacao(resultado) {
  const participante = Number(resultado.posicao) > 0 || ['NC', 'DQ'].includes(resultado.status);
  const piloto = resultado.piloto_id === '68afb75582eaf03023cf1ed0' || normalizarNome(resultado.piloto_nome) === 'jonatha soares';
  return participante && piloto ? 1 : 0;
}

export function computarPontos(resultado, etapaInfo = {}, tabelaMap = {}, penalidadesPorChave = {}) {
  const semColocacao = ['NC', 'DQ'].includes(resultado.status);
  const chave = chavePenalidade(resultado.piloto_nome, resultado.etapa_id);
  const penalidade = Math.abs(Number(penalidadesPorChave[chave] ?? penalidadesPorChave[`${resultado.piloto_nome}||${resultado.etapa_id}`]) || 0);
  const pontos = semColocacao ? 0 : (Number(tabelaMap[resultado.posicao]?.pontos) || 0) * (etapaInfo?.dobrar_pontos ? 2 : 1);
  const melhorVolta = semColocacao ? 0 : Number(resultado.pontos_melhor_volta) || 0;
  const extras = semColocacao ? 0 : Array.isArray(resultado.tipos_ponto_aplicados)
    ? resultado.tipos_ponto_aplicados.reduce((soma, tipo) => soma + (Number(tipo.valor) || 0), 0)
    : Number(resultado.pontos_tipo_extra) || 0;
  return {
    pontos,
    pontos_melhor_volta: melhorVolta,
    pontos_tipo_extra: extras,
    pontos_penalidade: penalidade,
    pontos_totais: Number((pontos + melhorVolta + extras + pontosParticipacao(resultado) - penalidade).toFixed(8)),
  };
}
