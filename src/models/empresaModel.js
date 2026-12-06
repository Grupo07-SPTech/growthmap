var database = require("../database/config");

function autenticar(email, senha) {
    console.log("ACESSEI O EMPRESA MODEL - function autenticar():", email);

    var instrucaoSql = `
        SELECT
            e.id,
            e.nome,
            e.email,
            e.cnpj,
            (
                SELECT u.id
                FROM usuario u
                JOIN unidade un ON u.id_unidade = un.id
                JOIN cargo c ON u.fk_cargo = c.id_cargo
                WHERE un.id_empresa = e.id
                AND c.nome = 'Diretor Geral'
                LIMIT 1
            ) AS idUsuario
        FROM empresa e
        WHERE e.email = ?
        AND e.senha = ?;
    `;

    console.log("Executando: " + instrucaoSql);
    return database.executar(instrucaoSql, [email, senha]);
}

function buscarPorEmail(email) {
    var instrucaoSql = `
        SELECT * FROM empresa WHERE email = '${email}';
    `;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql);
}

function buscarPorId(id) {
    var instrucaoSql = `
        SELECT * FROM empresa WHERE id = '${id}'
    `;

    return database.executar(instrucaoSql);
}

function listar() {
    var instrucaoSql = `
        SELECT id, nome, email, cnpj FROM empresa
    `;

    return database.executar(instrucaoSql);
}

function buscarPorCnpj(cnpj) {
    var instrucaoSql = `
        SELECT * FROM empresa WHERE cnpj = '${cnpj}'
    `;

    return database.executar(instrucaoSql);
}

function cadastrar(nome, email, cnpj, senha) {
    console.log("ACESSEI O EMPRESA MODEL - function cadastrar():", nome, email, cnpj);

    var instrucaoSql = `
        INSERT INTO empresa (nome, email, cnpj, senha) 
        VALUES (?, ?, ?, ?);
    `;

    return database.executarTransacao(async function (executar) {
        var resultado = await executar(instrucaoSql, [nome, email, cnpj, senha]);
        var idEmpresa = resultado.insertId;
        await executar(`
            INSERT INTO cargo (nome, nivel_acesso, fk_empresa)
            VALUES ('Coordenador', 'Operacional', ?), ('Professor', 'Operacional', ?);
        `, [idEmpresa, idEmpresa]);
        await executar(`
            INSERT INTO cargo_modulo (fk_cargo, fk_modulo)
            SELECT c.id_cargo, m.id_modulo
            FROM cargo c
            CROSS JOIN modulo m
            WHERE c.fk_empresa = ?
              AND (m.nome IN ('Painel de Eventos', 'Filiais')
                   OR (c.nome = 'Coordenador' AND m.nome = 'Gráficos / Dashboard'));
        `, [idEmpresa]);
        return resultado;
    });
}

module.exports = {
    autenticar,
    buscarPorEmail,
    buscarPorCnpj,
    buscarPorId,
    cadastrar,
    listar
};
