import assert from 'node:assert/strict';
import { calcularMedias } from '../src/components/relatorios/calcularMedias.js';

const resultado = (piloto, etapa, pontos, posicao, extra = {}) => ({ piloto_nome: piloto, etapa_id: etapa, pontos_totais: pontos, posicao, ...extra });
const resultados = [
  resultado('Ana', 'e1', 25, 1), resultado('Ana', 'e2', 15, 3),
  resultado('Bia', 'e1', 20, 2), resultado('Bia', 'e2', 20, 2),
  resultado('Caio', 'e1', 100, 1),
  resultado('Davi', 'e1', 40, 1), resultado('Davi', 'e2', 99, 1, { status: 'DQ' }),
  resultado('Eva', 'e1', 0, 8), resultado('Eva', 'e2', -4, 9),
  resultado('Fábio', 'e1', 30, 2), resultado('Fábio', 'e2', 40, 1, { descartado: true }),
  resultado('Ana', 'outra', 1000, 1),
];
const pontos = calcularMedias(resultados, ['e1', 'e2'], 'pontos');
assert.deepEqual(pontos.ranking.map(p => [p.nome, p.media, p.lugar]), [['Fábio', 35, 1], ['Ana', 20, 2], ['Bia', 20, 2], ['Davi', 20, 2], ['Eva', -2, 5]]);
assert.deepEqual(pontos.excluidos.map(p => p.nome), ['Caio']);
const posicoes = calcularMedias(resultados, ['e1', 'e2'], 'posicao');
assert.deepEqual(posicoes.ranking.map(p => [p.nome, p.media, p.lugar]), [['Fábio', 1.5, 1], ['Ana', 2, 2], ['Bia', 2, 2], ['Eva', 8.5, 4]]);
assert.deepEqual(posicoes.excluidos.map(p => p.nome), ['Caio', 'Davi']);
assert.deepEqual(calcularMedias(resultados, ['e1', 'e1'], 'pontos').ranking, []);
assert.deepEqual(calcularMedias([], ['e1', 'e2'], 'pontos'), { ranking: [], excluidos: [] });
assert.deepEqual(calcularMedias(resultados, ['e1', 'e2', 'e1'], 'pontos'), pontos);

for (const valor of [null, '', 0, -1, 1.5, 'NaN', Infinity, false]) {
  const dados = [resultado('Piloto', 'e1', 10, 1), resultado('Piloto', 'e2', 20, valor)];
  assert.equal(calcularMedias(dados, ['e1', 'e2'], 'posicao').ranking.length, 0);
}
const duplicado = [resultado('Piloto', 'e1', 10, 1), resultado('Piloto', 'e1', 20, 2), resultado('Piloto', 'e2', 10, 1)];
assert.equal(calcularMedias(duplicado, ['e1', 'e2'], 'pontos').ranking.length, 0);
const identidade = [resultado('Nome antigo', 'e1', '10', '1', { piloto_id: 'p1' }), resultado('Nome atual', 'e2', '20', '2', { piloto_id: 'p1' })];
assert.equal(calcularMedias(identidade, ['e1', 'e2'], 'pontos').ranking[0].media, 15);
const legado = [resultado(' Ana ', 'e1', 10, 1), resultado('ANA', 'e2', 20, 2, { piloto_id: 'p1' })];
assert.equal(calcularMedias(legado, ['e1', 'e2'], 'pontos').ranking[0].media, 15);
const homonimos = [resultado('Ana', 'e1', 10, 1, { piloto_id: 'p1' }), resultado('Ana', 'e2', 20, 2, { piloto_id: 'p2' })];
assert.equal(calcularMedias(homonimos, ['e1', 'e2'], 'pontos').ranking.length, 0);
const empateDecimal = [resultado('A', 'e1', 0.1, 1), resultado('A', 'e2', 0.2, 1), resultado('B', 'e1', 0.3, 2), resultado('B', 'e2', 0, 2)];
assert.deepEqual(calcularMedias(empateDecimal, ['e1', 'e2'], 'pontos').ranking.map(p => p.lugar), [1, 1]);
console.log('OK: médias por seleção, empates, ausências, DQ, valores inválidos, duplicação, identidade, zero/negativos e descarte.');
