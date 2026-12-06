var database = require("../database/config");

function cadastrar(nome, email, senha, cargo, area, idUnidade, cpf, idEmpresa) {
    var instrucaoSql = `
        INSERT INTO usuario
        (nome, email, senha, fk_cargo, id_unidade, cpf, area_atuacao)
        SELECT ?, ?, ?, c.id_cargo, un.id, ?, ?
        FROM unidade un
        JOIN cargo c ON c.id_cargo = ? AND c.fk_empresa = un.id_empresa AND c.nome = ?
        WHERE un.id = ? AND un.id_empresa = ?;
    `;
    // area pode ser null (coordenador/diretor não têm área de atuação)
    return database.executar(instrucaoSql, [nome, email, senha, cpf, area, cargo.id_cargo, cargo.nome, idUnidade, idEmpresa]);
}

function listarPorEmpresa(idEmpresa) {
    var instrucaoSql = `
        SELECT
            u.id,
            u.nome,
            u.email,
            u.cpf,
            u.fk_cargo,
            c.nome AS cargo,
            u.area_atuacao,
            un.nome AS nome_unidade,
            un.id AS id_unidade,
            m.nome_municipio
        FROM usuario u 
        JOIN unidade un ON u.id_unidade = un.id 
        LEFT JOIN municipio m ON un.co_municipio = m.co_municipio
        LEFT JOIN cargo c ON u.fk_cargo = c.id_cargo
        WHERE un.id_empresa = ?;
    `;
    console.log("Executando: " + instrucaoSql);
    return database.executar(instrucaoSql, [idEmpresa]);
}

function buscarPorId(id, idEmpresa) {
    var instrucaoSql = `
        SELECT u.id, u.nome, u.email, u.cpf, u.area_atuacao, u.id_unidade, u.fk_cargo, c.nome AS cargo
        FROM usuario u
        JOIN unidade un ON un.id = u.id_unidade
        JOIN cargo c ON c.id_cargo = u.fk_cargo
        WHERE u.id = ? AND un.id_empresa = ?;
    `;
    return database.executar(instrucaoSql, [id, idEmpresa]);
}

function buscarCargoPorUsuario(id) {
    var instrucaoSql = `
        SELECT c.nome AS cargo, un.id_empresa
        FROM usuario u
        JOIN cargo c ON u.fk_cargo = c.id_cargo
        JOIN unidade un ON un.id = u.id_unidade
        WHERE u.id = ?;
    `;
    return database.executar(instrucaoSql, [id]);
}

function atualizar(usuario, nome, email, cpf, cargo, area, idUnidade, idEmpresa) {
    var instrucaoSql = `
        UPDATE usuario u
        JOIN unidade un ON un.id = ? AND un.id_empresa = ?
        JOIN cargo novo ON novo.id_cargo = ? AND novo.fk_empresa = un.id_empresa AND novo.nome = ?
        JOIN cargo atual ON atual.id_cargo = u.fk_cargo AND atual.nome = ?
        SET u.nome = ?,
            u.email = ?,
            u.cpf = ?,
            u.fk_cargo = novo.id_cargo,
            u.area_atuacao = ?,
            u.id_unidade = un.id
        WHERE u.id = ? AND u.fk_cargo = ? AND u.id_unidade = ?;
    `;
    return database.executar(instrucaoSql, [
        idUnidade, idEmpresa, cargo.id_cargo, cargo.nome, usuario.cargo, nome, email, cpf, area,
        usuario.id, usuario.fk_cargo, usuario.id_unidade
    ]);
}

function deletar(usuario) {
    var instrucaoSql = `
        DELETE u FROM usuario u
        JOIN cargo c ON c.id_cargo = u.fk_cargo AND c.nome = ?
        WHERE u.id = ? AND u.fk_cargo = ? AND u.id_unidade = ?;
    `;
    return database.executar(instrucaoSql, [usuario.cargo, usuario.id, usuario.fk_cargo, usuario.id_unidade]);
}

module.exports = {
    cadastrar,
    listarPorEmpresa,
    buscarPorId,
    buscarCargoPorUsuario,
    atualizar,
    deletar
};
