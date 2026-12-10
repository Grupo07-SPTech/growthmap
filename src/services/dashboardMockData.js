// Fonte única de dados fictícios compartilhada pelas quatro dashboards.
const municipios = [
  { co_municipio: 3550308, nome_municipio: "São Paulo", uf: "SP" },
  { co_municipio: 3509502, nome_municipio: "Campinas", uf: "SP" },
  { co_municipio: 3304557, nome_municipio: "Rio de Janeiro", uf: "RJ" }
];
const unidades = [
  { id: 1, id_unidade: 1, nome: "Unidade Centro", nome_unidade: "Unidade Centro", id_empresa: 1, co_municipio: 3550308, nome_municipio: "São Paulo", uf: "SP" },
  { id: 2, id_unidade: 2, nome: "Unidade Campinas", nome_unidade: "Unidade Campinas", id_empresa: 1, co_municipio: 3509502, nome_municipio: "Campinas", uf: "SP" },
  { id: 3, id_unidade: 3, nome: "Unidade Rio", nome_unidade: "Unidade Rio", id_empresa: 1, co_municipio: 3304557, nome_municipio: "Rio de Janeiro", uf: "RJ" }
];
const regional = [
  [2022, 510, 520, 505, 515, 590], [2023, 518, 527, 514, 526, 605], [2024, 526, 535, 522, 538, 620]
].map(([ano, media_cn, media_ch, media_lc, media_mt, media_redacao]) => ({ ano, media_cn, media_ch, media_lc, media_mt, media_redacao }));
const estatal = { media_cn: 515, media_ch: 525, media_lc: 510, media_mt: 530, media_redacao: 610, taxa_abstencao_dia1: 18.2, taxa_abstencao_dia2: 21.4 };
const professores = [
  { id: 101, nome: "Ana Souza", area_atuacao: "Matemática", unidade: 1 },
  { id: 102, nome: "Bruno Lima", area_atuacao: "Linguagens", unidade: 1 },
  { id: 103, nome: "Carla Mendes", area_atuacao: "Ciências da Natureza", unidade: 1 },
  { id: 201, nome: "Diego Alves", area_atuacao: "Matemática", unidade: 2 },
  { id: 202, nome: "Elisa Rocha", area_atuacao: "Ciências Humanas", unidade: 2 },
  { id: 301, nome: "Felipe Costa", area_atuacao: "Redação", unidade: 3 }
];
const eventos = Array.from({ length: 24 }, (_, i) => {
  const p = professores[i % professores.length];
  const month = (i % 12) + 1;
  return { id: i + 1, id_evento: i + 1, id_usuario: p.id, fk_usuario: p.id, unidade: p.unidade, area: p.area_atuacao,
    nome: ["Plano de aula", "Avaliação diagnóstica", "Atividade colaborativa"][i % 3], tipo: ["Planejamento", "Avaliação", "Atividade"][i % 3],
    data: `${new Date().getFullYear()}-${String(month).padStart(2, "0")}-${String((i % 25) + 1).padStart(2, "0")}`, feita: i % 4 !== 0, nome_professor: p.nome, area_atuacao: p.area_atuacao };
});
const metas = new Map();
function unidade(id) { return unidades.find(x => x.id === Number(id)) || unidades[0]; }
function professor(id) { return professores.find(x => x.id === Number(id)) || professores[0]; }
function historico(codigo) {
  const m = municipios.find(x => x.co_municipio === Number(codigo)) || municipios[0];
  const delta = m.co_municipio === 3509502 ? -8 : m.co_municipio === 3304557 ? -15 : 0;
  return regional.map(r => ({ co_municipio: m.co_municipio, nome_municipio: m.nome_municipio, uf: m.uf, ano: r.ano,
    municipio_mt: r.media_mt + delta, municipio_lc: r.media_lc + delta, municipio_ch: r.media_ch + delta, municipio_cn: r.media_cn + delta,
    municipio_redacao: r.media_redacao + delta, media_cn: r.media_cn + delta, media_ch: r.media_ch + delta, media_lc: r.media_lc + delta,
    media_mt: r.media_mt + delta, media_redacao: r.media_redacao + delta, media_comp1: 150, media_comp2: 145, media_comp3: 138, media_comp4: 152, media_comp5: 155,
    taxa_abstencao_dia1: 18.2, taxa_abstencao_dia2: 21.4, qtd_inscritos: 1200, qtd_participantes: 980,
    estado_mt: estatal.media_mt, estado_lc: estatal.media_lc, estado_ch: estatal.media_ch, estado_cn: estatal.media_cn, estado_redacao: estatal.media_redacao,
    estado_abstencao_dia1: 19.1, estado_abstencao_dia2: 22.3 }));
}
function eventosUnidade(id, inicio, fim) { const idFixture = unidade(id).id; return eventos.filter(e => e.unidade === idFixture && (!inicio || e.data >= inicio) && (!fim || e.data < fim)); }
function metaKey(id, ano, semestre) { return `${id}:${ano}:${semestre}`; }
module.exports = { municipios, unidades, regional, estatal, professores, eventos, metas, unidade, professor, historico, eventosUnidade, metaKey };
