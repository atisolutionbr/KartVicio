// Todos os pilotos classificados usam as mesmas etapas e o mesmo divisor.
export function calcularMedias(resultados, etapas, criterio) {
  const ids = [...new Set(etapas)];
  const selecionadas = new Set(ids);
  const ranking = [];
  const excluidos = [];
  if (ids.length < 2) return { ranking, excluidos };

  // A exportação antiga tinha somente nomes; lançamentos novos também têm ID.
  const nomeNormalizado = nome => String(nome || "").normalize("NFC").trim().toLowerCase();
  const idsPorNome = new Map();
  for (const resultado of resultados) {
    if (!resultado.piloto_id) continue;
    const nome = nomeNormalizado(resultado.piloto_nome);
    if (!idsPorNome.has(nome)) idsPorNome.set(nome, new Set());
    idsPorNome.get(nome).add(resultado.piloto_id);
  }
  const pilotos = new Map();
  for (const resultado of resultados) {
    if (!selecionadas.has(resultado.etapa_id)) continue;
    const nome = nomeNormalizado(resultado.piloto_nome);
    const conhecidos = idsPorNome.get(nome);
    const pilotoId = resultado.piloto_id || (conhecidos?.size === 1 ? [...conhecidos][0] : null);
    if (!pilotoId && !nome) continue;
    const id = pilotoId ? `id:${pilotoId}` : `nome:${nome}`;
    if (!pilotos.has(id)) {
      pilotos.set(id, { id, nome: resultado.piloto_nome || id, resultados: new Map() });
    }
    const registros = pilotos.get(id).resultados;
    // Não escolhe arbitrariamente entre resultados duplicados.
    registros.set(resultado.etapa_id, registros.has(resultado.etapa_id) ? null : resultado);
  }

  for (const piloto of pilotos.values()) {
    const valores = ids.map(id => {
      const resultado = piloto.resultados.get(id);
      const bruto = criterio === "posicao" ? resultado?.posicao : resultado?.pontos_totais;
      let valor = typeof bruto === "number" || (typeof bruto === "string" && bruto.trim())
        ? Number(bruto) : NaN;
      const semColocacao = ["NC", "DQ"].includes(resultado?.status);
      if (semColocacao && criterio === "pontos") valor = 0;
      if (criterio === "posicao" && (semColocacao || !Number.isInteger(valor) || valor < 1)) valor = NaN;
      return valor;
    });
    if (!valores.every(Number.isFinite)) {
      excluidos.push({ id: piloto.id, nome: piloto.nome });
      continue;
    }
    const total = valores.reduce((soma, valor) => soma + valor, 0);
    ranking.push({ id: piloto.id, nome: piloto.nome, valores, total, media: total / ids.length });
  }

  // Reconhece empates afetados apenas pelo ruído numérico da soma de decimais.
  const comparar = (a, b) => {
    const diferenca = a.total - b.total;
    const tolerancia = Number.EPSILON * Math.max(1, Math.abs(a.total), Math.abs(b.total)) * ids.length * 4;
    if (Math.abs(diferenca) <= tolerancia) return 0;
    return criterio === "posicao" ? diferenca : -diferenca;
  };
  ranking.sort((a, b) => comparar(a, b) || a.nome.localeCompare(b.nome, "pt-BR"));
  ranking.forEach((piloto, indice) => {
    const anterior = ranking[indice - 1];
    piloto.lugar = anterior && comparar(piloto, anterior) === 0 ? anterior.lugar : indice + 1;
  });
  return { ranking, excluidos };
}
