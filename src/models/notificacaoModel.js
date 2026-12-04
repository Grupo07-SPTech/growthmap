var database = require("../database/config");

function buscar(idEmpresa) {
    var instrucao = `
        SELECT cadastro_ativo, evento_ativo, areas
        FROM parametro_notificacao
        WHERE fk_empresa = ${Number(idEmpresa)};
    `;
    return database.executar(instrucao);
}

function salvar(idEmpresa, cadastroAtivo, eventoAtivo, areas) {
    var instrucao = `
        INSERT INTO parametro_notificacao (fk_empresa, cadastro_ativo, evento_ativo, areas)
        VALUES (${Number(idEmpresa)}, ${Number(cadastroAtivo)}, ${Number(eventoAtivo)}, '${areas}')
        ON DUPLICATE KEY UPDATE
            cadastro_ativo = ${Number(cadastroAtivo)},
            evento_ativo = ${Number(eventoAtivo)},
            areas = '${areas}';
    `;
    return database.executar(instrucao);
}

module.exports = { buscar, salvar };