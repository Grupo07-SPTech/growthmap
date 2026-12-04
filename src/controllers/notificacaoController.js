var notificacaoModel = require("../models/notificacaoModel");

var AREAS = ["Ciências Exatas", "Ciências Naturais", "Ciências Humanas", "Linguagens"];

function buscar(req, res) {
    var idEmpresa = Number(req.params.idEmpresa);

    if (!(idEmpresa > 0)) {
        return res.status(400).send("Empresa inválida.");
    }

    notificacaoModel.buscar(idEmpresa)
        .then(function (resultado) {
            // Empresa que nunca salvou: tudo ligado
            if (resultado.length == 0) {
                return res.json({ cadastroAtivo: true, eventoAtivo: true, areas: AREAS });
            }

            res.json({
                cadastroAtivo: resultado[0].cadastro_ativo == 1,
                eventoAtivo: resultado[0].evento_ativo == 1,
                areas: resultado[0].areas ? resultado[0].areas.split(",") : []
            });
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).send("Erro ao buscar preferências.");
        });
}

function salvar(req, res) {
    var idEmpresa = Number(req.params.idEmpresa);
    var dados = req.body;

    if (!(idEmpresa > 0) || typeof dados.cadastroAtivo != "boolean" ||
        typeof dados.eventoAtivo != "boolean" || !Array.isArray(dados.areas)) {
        return res.status(400).send("Dados inválidos.");
    }

    for (var i = 0; i < dados.areas.length; i++) {
        if (AREAS.indexOf(dados.areas[i]) < 0) {
            return res.status(400).send("Área inválida.");
        }
    }

    notificacaoModel.salvar(idEmpresa, dados.cadastroAtivo, dados.eventoAtivo, dados.areas.join(","))
        .then(function () {
            res.sendStatus(200);
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).send("Erro ao salvar preferências.");
        });
}

module.exports = { buscar, salvar };