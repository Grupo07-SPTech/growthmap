
var permissaoModel = require("../models/permissaoModel");
var professorModel = require("../models/professorModel");
var sessaoEventos = require("../sessaoEventos");

async function buscarConta(req, res) {
    var conta = sessaoEventos.identificarConta(req);
    if (!conta) {
        res.status(401).send("Sessão inválida ou expirada. Faça login novamente.");
        return;
    }

    if (conta.tipo === "empresa") {
        return { idEmpresa: conta.id, ehDiretor: true, ehCoordenador: false };
    }

    try {
        var [usuario] = await professorModel.buscarCargoPorUsuario(conta.id);
        if (!usuario) {
            res.status(401).send("Usuário da sessão não encontrado.");
            return;
        }
        return {
            idEmpresa: usuario.id_empresa,
            ehDiretor: false,
            ehCoordenador: normalizarCargo(usuario.cargo).startsWith("coordenador")
        };
    } catch (erro) {
        responderErro(res, erro);
    }
}

function normalizarCargo(nome) {
    return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
}

function podeEditarCargo(conta, nome) {
    return conta.ehDiretor || (conta.ehCoordenador && normalizarCargo(nome).startsWith("professor"));
}

function validarDados(req, res, conta) {
    var { nome, nivel_acesso, modulos } = req.body || {};
    if (typeof nome !== "string" || !nome.trim() || nome.trim().length > 100 ||
        !["Administrativo", "Operacional", "Visualizador"].includes(nivel_acesso) || !Array.isArray(modulos)) {
        res.status(400).send("Preencha os campos do cargo corretamente.");
        return;
    }
    if (modulos.some(function (idModulo) { return !Number.isSafeInteger(idModulo) || idModulo <= 0; })) {
        res.status(400).send("Módulo inválido.");
        return;
    }
    if (!podeEditarCargo(conta, nome)) {
        res.status(403).send("Seu perfil não pode cadastrar ou alterar esse cargo.");
        return;
    }

    return { nome: nome.trim(), nivelAcesso: nivel_acesso, modulos: [...new Set(modulos)] };
}

function responderErro(res, erro) {
    if (erro.code === "ER_NO_REFERENCED_ROW_2") {
        return res.status(400).send("Módulo inválido.");
    }
    if (erro.code === "ER_ROW_IS_REFERENCED_2") {
        return res.status(409).send("O cargo possui usuários vinculados.");
    }
    console.log(erro);
    res.status(500).send("Não foi possível concluir a operação de permissões.");
}

async function listarModulos(req, res) {
    var conta = await buscarConta(req, res);
    if (!conta) return;

    permissaoModel.listarModulos()
        .then(function (resultado) {
            res.status(200).json(resultado);
        })
        .catch(function (erro) {
            responderErro(res, erro);
        });
}

async function listarCargos(req, res) {
    var conta = await buscarConta(req, res);
    if (!conta) return;

    permissaoModel.listarCargos(conta.idEmpresa)
        .then(function (resultado) {
            var cargos = [];

            for (var i = 0; i < resultado.length; i++) {
                var item = resultado[i];
                var cargo = null;

                for (var j = 0; j < cargos.length; j++) {
                    if (cargos[j].id_cargo == item.id_cargo) {
                        cargo = cargos[j];
                    }
                }

                if (cargo == null) {
                    cargo = {
                        id_cargo: item.id_cargo,
                        nome: item.nome,
                        nivel_acesso: item.nivel_acesso,
                        modulos: []
                    };

                    cargos.push(cargo);
                }

                if (item.id_modulo != null) {
                    cargo.modulos.push({
                        id_modulo: item.id_modulo,
                        nome: item.nome_modulo
                    });
                }
            }

            res.status(200).json(cargos);
        })
        .catch(function (erro) {
            responderErro(res, erro);
        });
}

async function cadastrar(req, res) {
    var conta = await buscarConta(req, res);
    if (!conta) return;

    var dados = validarDados(req, res, conta);
    if (!dados) return;

    try {
        await permissaoModel.cadastrar(conta.idEmpresa, dados.nome, dados.nivelAcesso, dados.modulos);
        res.status(201).send("Cargo cadastrado com sucesso!");
    } catch (erro) {
        responderErro(res, erro);
    }
}

async function atualizar(req, res) {
    var conta = await buscarConta(req, res);
    if (!conta) return;

    var id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).send("Cargo inválido.");
    }
    var dados = validarDados(req, res, conta);
    if (!dados) return;

    try {
        var [cargo] = await permissaoModel.buscarPorId(id, conta.idEmpresa);
        if (!cargo) {
            return res.status(404).send("Cargo não encontrado.");
        }
        if (!podeEditarCargo(conta, cargo.nome)) {
            return res.status(403).send("Seu perfil não pode alterar esse cargo.");
        }

        var resultado = await permissaoModel.atualizar(id, conta.idEmpresa, cargo.nome, dados.nome, dados.nivelAcesso, dados.modulos);
        if (resultado.affectedRows === 0) {
            return res.status(409).send("O cargo mudou. Recarregue a lista e tente novamente.");
        }
        res.status(200).send("Cargo atualizado com sucesso!");
    } catch (erro) {
        responderErro(res, erro);
    }
}

async function deletar(req, res) {
    var conta = await buscarConta(req, res);
    if (!conta) return;
    if (!conta.ehDiretor && !conta.ehCoordenador) {
        return res.status(403).send("Seu perfil não pode excluir cargos.");
    }

    var id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).send("Cargo inválido.");
    }

    try {
        var [cargo] = await permissaoModel.buscarPorId(id, conta.idEmpresa);
        if (!cargo) {
            return res.status(404).send("Cargo não encontrado.");
        }
        if (!podeEditarCargo(conta, cargo.nome)) {
            return res.status(403).send("Seu perfil não pode excluir esse cargo.");
        }

        var resultado = await permissaoModel.deletar(id, conta.idEmpresa, cargo.nome);
        if (resultado.affectedRows === 0) {
            return res.status(409).send("O cargo mudou. Recarregue a lista e tente novamente.");
        }
        res.status(200).json(resultado);
    } catch (erro) {
        responderErro(res, erro);
    }
}

module.exports = {
    listarModulos,
    listarCargos,
    cadastrar,
    atualizar,
    deletar
};
