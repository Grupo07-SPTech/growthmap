var dashboardCoordenadorModel = require("../models/dashboardCoordenadorModel");

function normalizar(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase();
}

// Mesmo critério da dashboard do professor (ano atual e 1º/2º semestre),
// para os dois lerem e gravarem a meta do MESMO período.
function periodoAtual() {
    var agora = new Date();
    return {
        ano: agora.getFullYear(),
        semestre: agora.getMonth() < 6 ? 1 : 2
    };
}

/*
 * GET /dashboardCoordenador/unidade/:idUnidade
 * Dados básicos da unidade — resolve co_municipio e id_empresa a partir da sessão.
 */
function buscarUnidade(req, res) {
    var idUnidade = Number(req.params.idUnidade);
    if (!Number.isInteger(idUnidade) || idUnidade <= 0) {
        return res.status(400).json({ mensagem: "ID de unidade inválido." });
    }
    dashboardCoordenadorModel.buscarDadosUnidade(idUnidade)
        .then(function (resultado) {
            if (!resultado.length) {
                return res.status(404).json({ mensagem: "Unidade não encontrada." });
            }
            res.status(200).json(resultado[0]);
        })
        .catch(function (erro) {
            console.error("Erro ao buscar unidade:", erro);
            res.status(500).json(erro.sqlMessage || erro);
        });
}

/*
 * GET /dashboardCoordenador/unidades/:idEmpresa
 * Lista todas as unidades da empresa para o modal de seleção.
 */
function listarUnidades(req, res) {
    var idEmpresa = Number(req.params.idEmpresa);
    if (!Number.isInteger(idEmpresa) || idEmpresa <= 0) {
        return res.status(400).json({ mensagem: "ID de empresa inválido." });
    }
    dashboardCoordenadorModel.listarUnidadesDaEmpresa(idEmpresa)
        .then(function (resultado) {
            res.status(200).json(resultado);
        })
        .catch(function (erro) {
            console.error("Erro ao listar unidades:", erro);
            res.status(500).json(erro.sqlMessage || erro);
        });
}

/*
 * GET /dashboardCoordenador/dados/:idUnidade
 *
 * Payload completo da dashboard em um único fetch:
 *   unidade, areaFraca, variacaoMedia, totalRegistros,
 *   historico, eventosPorMes, professores, atividadeRecente
 *
 * Query param opcional: ?ano=<ano>  (padrão = ano atual)
 */
function obterDadosDashboard(req, res) {
    var idUnidade = Number(req.params.idUnidade);
    if (!Number.isInteger(idUnidade) || idUnidade <= 0) {
        return res.status(400).json({ mensagem: "ID de unidade inválido." });
    }

    var anoAtual = Number(req.query.ano) || new Date().getFullYear();
    var periodo = periodoAtual();

    /* Passo 1 — resolve co_municipio a partir do idUnidade */
    dashboardCoordenadorModel.buscarDadosUnidade(idUnidade)
        .then(function (unidadeRows) {
            if (!unidadeRows.length) {
                return res.status(404).json({ mensagem: "Unidade não encontrada." });
            }
            var unidade     = unidadeRows[0];
            var coMunicipio = unidade.co_municipio;

            /* Passo 2 — 7 queries em paralelo */
            return Promise.all([
                dashboardCoordenadorModel.buscarAreaMaisFraca(coMunicipio),
                dashboardCoordenadorModel.buscarVariacaoMediaGeral(coMunicipio),
                dashboardCoordenadorModel.buscarTotalRegistros(idUnidade),
                dashboardCoordenadorModel.buscarHistoricoDesempenho(coMunicipio),
                dashboardCoordenadorModel.buscarEventosPorMes(idUnidade, anoAtual),
                dashboardCoordenadorModel.buscarRegistrosPorProfessor(idUnidade),
                dashboardCoordenadorModel.buscarAtividadeRecente(idUnidade),
                dashboardCoordenadorModel.buscarMeta(idUnidade, periodo.ano, periodo.semestre),
            ]).then(function (r) {
                res.status(200).json({
                    unidade:          unidade,
                    areaFraca:        r[0][0] || null,
                    variacaoMedia:    r[1],
                    totalRegistros:   Number((r[2][0] || {}).total_registros) || 0,
                    historico:        r[3],
                    eventosPorMes:    r[4],
                    professores:      r[5],
                    atividadeRecente: r[6],
                    metaRegistros:    Number((r[7][0] || {}).meta_eventos) || 10,
                });
            });
        })
        .catch(function (erro) {
            console.error("Erro ao obter dados da dashboard do coordenador:", erro);
            res.status(500).json(erro.sqlMessage || erro);
        });
}

/*
 * PUT /dashboardCoordenador/meta/:idUnidade
 * Body: { meta: <1..999>, idUsuario: <id de quem está alterando> }
 *
 * Grava a meta em meta_planejamento. A dashboard do professor lê essa mesma
 * tabela, então ela passa a mostrar a meta nova na próxima vez que carregar.
 * Só Coordenador/Diretor da MESMA empresa da unidade podem alterar.
 */
function atualizarMeta(req, res) {
    var idUnidade = Number(req.params.idUnidade);
    var meta = Number(req.body.meta);
    var idUsuario = Number(req.body.idUsuario);

    if (!Number.isInteger(idUnidade) || idUnidade <= 0) {
        return res.status(400).json({ mensagem: "ID de unidade inválido." });
    }
    if (!Number.isInteger(meta) || meta < 1 || meta > 999) {
        return res.status(400).json({ mensagem: "A meta deve ser um número inteiro de 1 a 999." });
    }
    if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
        return res.status(400).json({ mensagem: "Usuário não identificado." });
    }

    Promise.all([
        dashboardCoordenadorModel.buscarDadosUnidade(idUnidade),
        dashboardCoordenadorModel.buscarPermissaoUsuario(idUsuario)
    ])
        .then(function (r) {
            var unidades = r[0];
            var usuarios = r[1];

            if (!unidades.length) {
                return res.status(404).json({ mensagem: "Unidade não encontrada." });
            }
            if (!usuarios.length) {
                return res.status(403).json({ mensagem: "Usuário não encontrado." });
            }

            var cargo = normalizar(usuarios[0].cargo);
            var cargoPermitido = cargo.indexOf("coordenador") === 0 || cargo.indexOf("diretor") === 0;
            var mesmaEmpresa = Number(usuarios[0].id_empresa) === Number(unidades[0].id_empresa);

            if (!cargoPermitido || !mesmaEmpresa) {
                return res.status(403).json({ mensagem: "Seu cargo não pode alterar a meta desta unidade." });
            }

            var periodo = periodoAtual();
            return dashboardCoordenadorModel.salvarMeta(idUnidade, periodo.ano, periodo.semestre, meta)
                .then(function () {
                    res.status(200).json({ meta: meta, ano: periodo.ano, semestre: periodo.semestre });
                });
        })
        .catch(function (erro) {
            console.error("Erro ao atualizar meta:", erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Não foi possível salvar a meta." });
        });
}

module.exports = {
    atualizarMeta,
    buscarUnidade,
    listarUnidades,
    obterDadosDashboard,
};
