var dashboardProfessorModel = require("../models/dashboardProfessorModel");

function normalizar(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase();
}

function ehProfessor(cargo) {
    return normalizar(cargo).indexOf("professor") === 0;
}

/*
 * Descobre a unidade/município do usuário a partir de ?idUsuario=.
 * Resolve com:
 *   - null                  -> nenhum idUsuario informado (sem restrição)
 *   - { naoEncontrado: true } -> idUsuario informado mas não existe
 *   - { professor, ... }    -> dados da unidade do usuário
 */
function buscarContexto(idUsuarioBruto) {
    var idUsuario = Number(idUsuarioBruto);

    if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
        return Promise.resolve(null);
    }

    return dashboardProfessorModel.buscarRestricaoUsuario(idUsuario)
        .then(function (linhas) {
            if (!linhas.length) {
                return { naoEncontrado: true };
            }

            var u = linhas[0];
            return {
                professor: ehProfessor(u.cargo),
                idUsuario: u.id_usuario,
                idUnidade: u.id_unidade,
                nomeUnidade: u.nome_unidade,
                coMunicipio: u.co_municipio,
                nomeMunicipio: u.nome_municipio,
                uf: u.uf
            };
        });
}

/*
 * GET /dashboardProfessor/municipios/:uf?idUsuario=ID
 *
 * Resposta (o front espera exatamente este formato):
 *   { municipios: [...], restricao: null | { bloqueado, uf, ... } }
 *
 * Professor  -> só o município da unidade dele + restricao.bloqueado = true
 * Outros     -> todos os municípios da UF, sem restrição
 */
function listarMunicipios(req, res) {
    var uf = req.params.uf;

    if (!uf) {
        return res.status(400).json({ mensagem: "A UF não foi informada." });
    }

    buscarContexto(req.query.idUsuario)
        .then(function (contexto) {
            if (contexto && contexto.naoEncontrado) {
                return res.status(403).json({ mensagem: "Usuário não encontrado." });
            }

            if (contexto && contexto.professor) {
                return res.status(200).json({
                    municipios: [{
                        co_municipio: contexto.coMunicipio,
                        nome_municipio: contexto.nomeMunicipio,
                        uf: contexto.uf
                    }],
                    restricao: {
                        bloqueado: true,
                        uf: contexto.uf,
                        coMunicipio: contexto.coMunicipio,
                        nomeMunicipio: contexto.nomeMunicipio,
                        idUnidade: contexto.idUnidade,
                        nomeUnidade: contexto.nomeUnidade
                    }
                });
            }

            return dashboardProfessorModel.listarMunicipiosPorUf(uf.toUpperCase())
                .then(function (municipios) {
                    res.status(200).json({ municipios: municipios, restricao: null });
                });
        })
        .catch(function (erro) {
            console.error("Erro ao listar municípios:", erro);
            res.status(500).json(erro.sqlMessage || String(erro));
        });
}

/*
 * GET /dashboardProfessor/dados/:coMunicipio?idUsuario=ID
 *
 * Professor só pode consultar o município da própria unidade (senão 403),
 * e a meta de planejamento é buscada pela unidade dele.
 */
function obterDadosDashboard(req, res) {
    var coMunicipio = req.params.coMunicipio;

    var dataAtual = new Date();
    var anoAtual = Number(req.query.ano) || dataAtual.getFullYear();
    var semestreAtual = Number(req.query.semestre) || (dataAtual.getMonth() < 6 ? 1 : 2);

    if (!coMunicipio || !Number.isInteger(Number(coMunicipio))) {
        return res.status(400).json({ mensagem: "O código do município (coMunicipio) é obrigatório." });
    }

    buscarContexto(req.query.idUsuario)
        .then(function (contexto) {
            if (contexto && contexto.naoEncontrado) {
                return res.status(403).json({ mensagem: "Usuário não encontrado." });
            }

            if (contexto && contexto.professor && String(contexto.coMunicipio) !== String(coMunicipio)) {
                return res.status(403).json({ mensagem: "Você só pode consultar o município da sua unidade." });
            }

            var idUnidade = contexto ? contexto.idUnidade : (req.query.idUnidade || null);
            var idUsuario = contexto ? contexto.idUsuario : null;

            return Promise.all([
                dashboardProfessorModel.buscarHistoricoDesempenho(Number(coMunicipio)),
                dashboardProfessorModel.buscarProgressoPlanejamento(idUnidade, idUsuario, anoAtual, semestreAtual)
            ]).then(function (resultados) {
                var historico = resultados[0];
                var plan = resultados[1][0] || { total_eventos: 0, eventos_concluidos: 0, meta_eventos: 10 };

                res.status(200).json({
                    historico: historico,
                    planejamento: {
                        cadastrados: Number(plan.total_eventos) || 0,
                        concluidos: Number(plan.eventos_concluidos) || 0,
                        meta: Number(plan.meta_eventos) || 10
                    }
                });
            });
        })
        .catch(function (erro) {
            console.error("Erro ao obter dados da dashboard:", erro);
            res.status(500).json(erro.sqlMessage || String(erro));
        });
}

module.exports = {
    listarMunicipios,
    obterDadosDashboard
};
