var eventoModel = require("../models/eventoModel");

var usuarioModel = require("../models/usuarioModel");
var notificacaoService = require("../services/notificacaoService");
var sessaoEventos = require("../sessaoEventos");

// Resposta de erro SEMPRE com texto: antes saia vazia (erro.sqlMessage undefined)
// e o navegador mostrava um alerta em branco.
function responderErro(res, erro, mensagem) {
    console.error(erro);
    return res.status(500).send((erro && erro.sqlMessage) || mensagem);
}

// Usada por atualizar() e deletar(): antes não existia e causava ReferenceError (erro 500)
function responderAlteracao(res, resultado) {
    if (!resultado || !resultado.affectedRows) {
        return res.status(404).send("Evento não encontrado.");
    }
    return res.status(200).json({ sucesso: true });
}

function ehProfessor(usuario) {
    return String(usuario && usuario.cargo || "").trim().toLowerCase().startsWith("professor");
}

function areaNormalizada(area) {
    return String(area || "").trim().toLowerCase();
}

async function verificarAcesso(req, res, exigeAlteracao) {
    var idUsuario = sessaoEventos.identificar(req);
    if (!idUsuario) {
        res.status(401).send("Entre novamente com uma conta de colaborador.");
        return;
    }

    try {
        var usuarios = await eventoModel.buscarAcesso(idUsuario);
        if (!usuarios.length) {
            res.status(403).send("Seu cargo não possui acesso ao Painel de Eventos.");
            return;
        }

        var nivel = usuarios[0].nivel_acesso.trim().toLowerCase();
        var podeAlterar = nivel === "administrativo" || nivel === "operacional";
        res.locals.eventosUsuario = usuarios[0];
        res.set("X-Eventos-Area-Atuacao", encodeURIComponent(usuarios[0].area_atuacao || ""));
        if (exigeAlteracao && !podeAlterar) {
            res.status(403).send("Seu nível permite apenas consultar eventos.");
            return;
        }

        res.set("X-Eventos-Pode-Alterar", String(podeAlterar));
        return idUsuario;
    } catch (erro) {
        console.error(erro);
        res.status(500).send("Não foi possível verificar o acesso aos eventos.");
    }
}

async function listar(req, res) {
    var conta = sessaoEventos.identificarConta(req);
    if (conta && conta.tipo === "empresa") {
        var idUnidade = req.query.idUnidade;
        if (idUnidade !== undefined &&
            (!/^\d+$/.test(String(idUnidade)) || Number(idUnidade) < 1)) {
            return res.status(400).send("Filial inválida.");
        }

        res.set("X-Eventos-Pode-Alterar", "false");
        return eventoModel.listarPorEmpresa(conta.id, idUnidade ? Number(idUnidade) : null)
            .then(function (resultado) {
                res.status(200).json(resultado);
            })
            .catch(function (erro) {
                responderErro(res, erro, "Não foi possível listar os eventos da empresa.");
            });
    }

    var idUsuario = await verificarAcesso(req, res, false);
    if (!idUsuario) return;

    if (req.params.idUsuario !== String(idUsuario)) {
        return res.sendStatus(403);
    }

    eventoModel.listar(idUsuario)
        .then(function (resultado) {
            res.status(200).json(resultado);
        })
        .catch(function (erro) {
            responderErro(res, erro, "Não foi possível listar os eventos.");
        });
}

function listarFiliais(req, res) {
    var conta = sessaoEventos.identificarConta(req);
    if (!conta || conta.tipo !== "empresa") {
        return res.status(403).send("Apenas a conta da empresa pode consultar suas filiais.");
    }

    eventoModel.listarFiliaisPorEmpresa(conta.id)
        .then(function (resultado) {
            res.status(200).json(resultado);
        })
        .catch(function (erro) {
            responderErro(res, erro, "Não foi possível listar as filiais da empresa.");
        });
}

async function cadastrar(req, res) {
    var idUsuario = await verificarAcesso(req, res, true);
    if (!idUsuario) return;

    var tipo = req.body.tipoServer;
    var nome = req.body.nomeServer;
    var area = req.body.areaServer;
    var data = req.body.dataServer;
    var rotulo = req.body.rotuloServer;

    var usuario = res.locals.eventosUsuario;
    if (ehProfessor(usuario)) {
        var areaProfessor = String(usuario.area_atuacao || "").trim();
        if (!area || areaNormalizada(area) !== areaNormalizada(areaProfessor)) {
            return res.status(403).send("Você só pode cadastrar eventos da sua área de atuação.");
        }
        area = areaProfessor;
    }

    if (!nome || !data) {
        res.status(400).send("Dados obrigatórios não preenchidos!");
    } else {
        eventoModel.cadastrar(tipo || 'tarefa', nome, area || 'Geral', data, rotulo || 'Tarefa', idUsuario)
            .then(function (resultado) {
                res.status(201).json(resultado);
                avisarEventoPorEmail(idUsuario, nome, area || 'Geral', data);
            })
            .catch(function (erro) {
                responderErro(res, erro, "Não foi possível cadastrar o evento.");
            });
    }
}

async function atualizar(req, res) {
    var idUsuario = await verificarAcesso(req, res, true);
    if (!idUsuario) return;

    var idEvento = req.params.idEvento;
    var feita = req.body.feitaServer;
    var nome = req.body.nomeServer;
    var area = req.body.areaServer;

    if (area !== undefined && ehProfessor(res.locals.eventosUsuario) &&
        areaNormalizada(area) !== areaNormalizada(res.locals.eventosUsuario.area_atuacao)) {
        return res.status(403).send("Você só pode usar a sua área de atuação no evento.");
    }

    if (feita === undefined && nome === undefined && area === undefined) {
        return res.status(400).send("Nenhum campo para atualizar foi enviado!");
    }

    if (feita !== undefined && feita !== 0 && feita !== 1 && typeof feita !== "boolean") {
        return res.status(400).send("Status do evento inválido.");
    }
    if (nome !== undefined && (typeof nome !== "string" || !nome.trim())) {
        return res.status(400).send("Nome do evento inválido.");
    }
    if (area !== undefined && typeof area !== "string") {
        return res.status(400).send("Área do evento inválida.");
    }

    eventoModel.atualizar(idEvento, idUsuario, nome ?? null, area ?? null, feita ?? null)
        .then(resultado => responderAlteracao(res, resultado))
        .catch(erro => responderErro(res, erro, "Não foi possível atualizar o evento."));
}

async function deletar(req, res) {
    var idUsuario = await verificarAcesso(req, res, true);
    if (!idUsuario) return;

    var idEvento = req.params.idEvento;

    eventoModel.deletar(idEvento, idUsuario)
        .then(resultado => responderAlteracao(res, resultado))
        .catch(erro => responderErro(res, erro, "Não foi possível excluir o evento."));
}

function avisarEventoPorEmail(idUsuario, nomeEvento, area, data) {
    usuarioModel.buscarPorId(idUsuario)
        .then(function (usuarios) {
            if (usuarios.length > 0) {
                notificacaoService.avisarEvento(
                    usuarios[0].id_empresa,
                    usuarios[0].nome,
                    usuarios[0].email,
                    nomeEvento,
                    area,
                    data
                );
            }
        })
        .catch(function (erro) {
            console.log("Não foi possível buscar o e-mail do usuário:", erro.sqlMessage || erro);
        });

}

module.exports = {
    listar,
    listarFiliais,
    cadastrar,
    atualizar,
    deletar
};
