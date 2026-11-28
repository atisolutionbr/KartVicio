export function formatarPosicaoChegada(resultado) {
  if (!resultado) return "–";
  if (resultado.status === "NC" || resultado.status === "DQ") return resultado.status;
  const posicao = Number(resultado.posicao);
  return Number.isInteger(posicao) && posicao > 0 ? `${posicao}º` : "–";
}
