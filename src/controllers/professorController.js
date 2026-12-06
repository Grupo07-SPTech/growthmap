var professorModel = require("../models/professorModel");
var permissaoModel = require("../models/permissaoModel");
var notificacaoService = require("../services/notificacaoService");
var sessaoEventos = require("../sessaoEventos");

async function autorizarGestao(req, res) {
    var conta = sessaoEventos.identificarConta(req);
    if (!conta) {
        res.status(401).send("Sessão inválida ou expirada. Faça login novamente.");
        return;
    }

    if (conta.tipo === "empresa") {
        return { idEmpresa: conta.id, ehCoordenador: false };
    }

    try {
        var [usuario] = await professorModel.buscarCargoPorUsuario(conta.id);
        if (!usuario) {
            res.status(401).send("Usuário da sessão não encontrado.");
            return;
        }
        if (!cargoEhCoordenacao(usuario.cargo)) {
            res.status(403).send("Seu cargo não pode gerenciar usuários.");
            return;
        }

        return { idEmpresa: usuario.id_empresa, ehCoordenador: true };
    } catch (erro) {
        console.log(erro);
        res.status(500).send("Não foi possível verificar a permissão.");
    }
}

async function buscarUsuarioDaEmpresa(idUsuario, idEmpresa, res) {
    var id = Number(idUsuario);
    if (!Number.isSafeInteger(id) || id <= 0) {
        res.status(400).send("Usuário inválido.");
        return;
    }

    try {
        var [usuario] = await professorModel.buscarPorId(id, idEmpresa);
        if (!usuario) {
            res.status(404).send("Usuário não encontrado.");
            return;
        }
        return usuario;
    } catch (erro) {
        console.log(erro);
        res.status(500).send("Não foi possível buscar o usuário.");
    }
}

async function buscarCargoDaEmpresa(idCargo, idEmpresa, res) {
    var id = Number(idCargo);
    if (!Number.isSafeInteger(id) || id <= 0) {
        res.status(400).send("Selecione um cargo válido.");
        return;
    }

    try {
        var [cargo] = await permissaoModel.buscarPorId(id, idEmpresa);
        if (!cargo) {
            res.status(400).send("Selecione um cargo da sua empresa.");
            return;
        }
        return cargo;
    } catch (erro) {
        console.log(erro);
        res.status(500).send("Não foi possível buscar o cargo.");
    }
}

async function cadastrar(req, res) {
    var gestao = await autorizarGestao(req, res);
    if (!gestao) return;

    var nome = req.body.nome;
    var email = req.body.email;
    var cpf = req.body.cpf;
    var cargo = await buscarCargoDaEmpresa(req.body.idCargo, gestao.idEmpresa, res);
    if (!cargo) return;
    var area = req.body.area;
    var idUnidade = Number(req.body.idUnidade);
    var senha = req.body.senha;

    // Área de atuação só é obrigatória para professores (coordenador/diretor não têm área)
    var exigeArea = ehProfessor(cargo.nome);

    if (!campoValido(nome) || !campoValido(email) || !campoValido(cpf) || (exigeArea && !campoValido(area)) ||
        !Number.isSafeInteger(idUnidade) || idUnidade <= 0 || !campoValido(senha)) {
        return res.status(400).send(exigeArea
            ? "Preencha todos os campos obrigatórios!"
            : "Preencha nome, e-mail, CPF, filial e senha!");
    }

    if (gestao.ehCoordenador && !exigeArea) {
        return res.status(403).send("Coordenadores só podem cadastrar professores.");
    }
    if (cargo.nome.trim().toLocaleLowerCase("pt-BR") === "diretor geral") {
        return res.status(400).send("O acesso de Diretor Geral pertence à conta empresa.");
    }

    var areaFinal = exigeArea ? area.trim() : null;
    professorModel.cadastrar(nome, email, senha, cargo, areaFinal, idUnidade, cpf, gestao.idEmpresa)
        .then(resultado => {
            if (resultado.affectedRows === 0) {
                return res.status(400).send("Selecione uma filial da sua empresa.");
            }
            res.json(resultado);
            notificacaoService.avisarCadastro(gestao.idEmpresa, nome, email);
        })
        .catch(erro => {
            console.log(erro);
            res.status(500).json(erro.sqlMessage);
        });
}

async function listarPorEmpresa(req, res) {
    var gestao = await autorizarGestao(req, res);
    if (!gestao) return;

    var idEmpresa = Number(req.params.idEmpresa);
    if (!Number.isInteger(idEmpresa) || idEmpresa <= 0) {
        return res.status(400).send("Empresa inválida.");
    }
    if (idEmpresa !== gestao.idEmpresa) {
        return res.status(403).send("Você só pode listar usuários da sua empresa.");
    }

    professorModel.listarPorEmpresa(idEmpresa)
        .then(resultado => res.status(200).json(resultado))
        .catch(erro => res.status(500).json(erro.sqlMessage));
}

async function buscarPorId(req, res) {
    var gestao = await autorizarGestao(req, res);
    if (!gestao) return;

    var usuario = await buscarUsuarioDaEmpresa(req.params.id, gestao.idEmpresa, res);
    if (!usuario) return;

    res.status(200).json([usuario]);
}

async function atualizar(req, res) {
    var gestao = await autorizarGestao(req, res);
    if (!gestao) return;

    var usuario = await buscarUsuarioDaEmpresa(req.params.id, gestao.idEmpresa, res);
    if (!usuario) return;

    var nome = req.body.nome;
    var email = req.body.email;
    var cpf = req.body.cpf;
    var cargo = await buscarCargoDaEmpresa(req.body.idCargo, gestao.idEmpresa, res);
    if (!cargo) return;
    var area = req.body.area;
    var idUnidade = Number(req.body.idUnidade);

    if (!campoValido(nome) || !campoValido(email) || !campoValido(cpf) ||
        (ehProfessor(cargo.nome) && !campoValido(area)) || !Number.isSafeInteger(idUnidade) || idUnidade <= 0) {
        return res.status(400).send("Campos obrigatórios ausentes para atualização.");
    }

    if (gestao.ehCoordenador && (!ehProfessor(usuario.cargo) || !ehProfessor(cargo.nome))) {
        return res.status(403).send("Coordenadores só podem editar professores e atribuir cargos de professor.");
    }
    if (cargo.id_cargo !== usuario.fk_cargo && cargo.nome.trim().toLocaleLowerCase("pt-BR") === "diretor geral") {
        return res.status(400).send("O acesso de Diretor Geral pertence à conta empresa.");
    }

    var areaFinal = ehProfessor(cargo.nome) ? area.trim() : null;
    professorModel.atualizar(usuario, nome, email, cpf, cargo, areaFinal, idUnidade, gestao.idEmpresa)
        .then(resultado => {
            if (resultado.affectedRows === 0) {
                return res.status(409).send("Confira a filial selecionada e recarregue a lista de usuários.");
            }
            res.json(resultado);
        })
        .catch(erro => {
            console.log(erro);
            res.status(500).json(erro.sqlMessage);
        });
}

function campoValido(valor) {
    if (typeof valor !== "string") return false;
    var texto = valor.trim();
    return texto !== "" && texto.toLocaleLowerCase("pt-BR") !== "undefined" && texto.toLocaleLowerCase("pt-BR") !== "null";
}

async function deletar(req, res) {
    var gestao = await autorizarGestao(req, res);
    if (!gestao) return;

    var usuario = await buscarUsuarioDaEmpresa(req.params.id, gestao.idEmpresa, res);
    if (!usuario) return;

    if (gestao.ehCoordenador && !ehProfessor(usuario.cargo)) {
        return res.status(403).send("Coordenadores só podem excluir professores.");
    }

    professorModel.deletar(usuario)
        .then(resultado => {
            if (resultado.affectedRows === 0) {
                return res.status(409).send("O usuário mudou. Recarregue a lista e tente novamente.");
            }
            res.json(resultado);
        })
        .catch(erro => res.status(500).json(erro.sqlMessage));
}

function ehProfessor(cargo) {
    var cargoNormalizado = String(cargo || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
    return cargoNormalizado.indexOf("professor") === 0 || cargoNormalizado.indexOf("professora") === 0;
}

function cargoEhCoordenacao(cargo) {
    var cargoNormalizado = String(cargo || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
    return cargoNormalizado.indexOf("coordenador") === 0 || cargoNormalizado.indexOf("coordenadora") === 0;
}

module.exports = {
    cadastrar,
    listarPorEmpresa,
    buscarPorId,
    atualizar,
    deletar
};
