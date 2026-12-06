
var database = require("../database/config");

function listarModulos() {
    var instrucaoSql = `
        SELECT * FROM modulo;
    `;

    return database.executar(instrucaoSql);
}

function listarCargos(idEmpresa) {
    var instrucaoSql = `
        SELECT
            c.id_cargo,
            c.nome,
            c.nivel_acesso,
            m.id_modulo,
            m.nome AS nome_modulo
        FROM cargo c
        LEFT JOIN cargo_modulo cm ON c.id_cargo = cm.fk_cargo
        LEFT JOIN modulo m ON cm.fk_modulo = m.id_modulo
        WHERE c.fk_empresa = ?
        ORDER BY c.id_cargo;
    `;

    return database.executar(instrucaoSql, [idEmpresa]);
}

function buscarPorId(idCargo, idEmpresa) {
    return database.executar("SELECT id_cargo, nome FROM cargo WHERE id_cargo = ? AND fk_empresa = ?;", [idCargo, idEmpresa]);
}

function cadastrarModulos(executar, idCargo, modulos) {
    if (modulos.length === 0) return;

    var valores = modulos.map(function (idModulo) { return [idCargo, idModulo]; });
    return executar("INSERT INTO cargo_modulo (fk_cargo, fk_modulo) VALUES ?;", [valores]);
}

function cadastrar(idEmpresa, nome, nivelAcesso, modulos) {
    return database.executarTransacao(async function (executar) {
        var resultado = await executar(
            "INSERT INTO cargo (fk_empresa, nome, nivel_acesso) VALUES (?, ?, ?);",
            [idEmpresa, nome, nivelAcesso]
        );
        await cadastrarModulos(executar, resultado.insertId, modulos);
        return resultado;
    });
}

function atualizar(idCargo, idEmpresa, nomeAnterior, nome, nivelAcesso, modulos) {
    return database.executarTransacao(async function (executar) {
        var resultado = await executar(
            "UPDATE cargo SET nome = ?, nivel_acesso = ? WHERE id_cargo = ? AND fk_empresa = ? AND nome = ?;",
            [nome, nivelAcesso, idCargo, idEmpresa, nomeAnterior]
        );
        if (resultado.affectedRows === 0) return resultado;

        await executar("DELETE FROM cargo_modulo WHERE fk_cargo = ?;", [idCargo]);
        await cadastrarModulos(executar, idCargo, modulos);
        return resultado;
    });
}

function deletar(idCargo, idEmpresa, nome) {
    return database.executar("DELETE FROM cargo WHERE id_cargo = ? AND fk_empresa = ? AND nome = ?;", [idCargo, idEmpresa, nome]);
}

module.exports = {
    listarModulos,
    listarCargos,
    buscarPorId,
    cadastrar,
    atualizar,
    deletar
};
