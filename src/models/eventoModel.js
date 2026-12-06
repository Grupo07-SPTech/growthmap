var database = require("../database/config");

function buscarAcesso(idUsuario) {
    return database.executar(
        `SELECT c.nivel_acesso, c.nome AS cargo, u.area_atuacao
         FROM usuario u
         JOIN cargo c ON c.id_cargo = u.fk_cargo
         JOIN cargo_modulo cm ON cm.fk_cargo = c.id_cargo
         JOIN modulo m ON m.id_modulo = cm.fk_modulo
         WHERE u.id = ? AND m.nome = 'Painel de Eventos';`,
        [idUsuario]
    );
}

function listar(idUsuario) {
    return database.executar(
        `SELECT e.id, e.tipo, e.nome, e.area,
                DATE_FORMAT(e.data, '%Y-%m-%d') AS data,
                e.rotulo, e.feita,
                (e.fk_usuario = ?) AS proprio,
                (e.fk_usuario = ? OR (
                    cargo_visualizador.nome LIKE 'Coordenador%'
                    AND autor.id_unidade = visualizador.id_unidade
                )) AS pode_alterar
         FROM evento e
         JOIN usuario autor ON autor.id = e.fk_usuario
         JOIN cargo cargo_autor ON cargo_autor.id_cargo = autor.fk_cargo
         JOIN usuario visualizador ON visualizador.id = ?
         JOIN cargo cargo_visualizador ON cargo_visualizador.id_cargo = visualizador.fk_cargo
         WHERE (
                cargo_visualizador.nome LIKE 'Coordenador%'
                AND autor.id_unidade = visualizador.id_unidade
            )
            OR (
                cargo_visualizador.nome NOT LIKE 'Professor%'
                AND cargo_visualizador.nome NOT LIKE 'Coordenador%'
                AND e.fk_usuario = ?
            )
            OR (
                cargo_visualizador.nome LIKE 'Professor%'
                AND TRIM(LOWER(e.area)) = TRIM(LOWER(visualizador.area_atuacao))
                AND (
                    e.fk_usuario = ?
                    OR (
                        autor.id_unidade = visualizador.id_unidade
                        AND cargo_autor.nome LIKE 'Coordenador%'
                    )
                )
            )
         ORDER BY e.data ASC;`,
        [idUsuario, idUsuario, idUsuario, idUsuario, idUsuario]
    );
}

function listarFiliaisPorEmpresa(idEmpresa) {
    return database.executar(
        `SELECT id, nome
         FROM unidade
         WHERE id_empresa = ?
         ORDER BY nome ASC;`,
        [idEmpresa]
    );
}

function listarPorEmpresa(idEmpresa, idUnidade) {
    var filtroUnidade = idUnidade ? " AND un.id = ?" : "";
    var parametros = idUnidade ? [idEmpresa, idUnidade] : [idEmpresa];
    return database.executar(
        `SELECT e.id, e.tipo, e.nome, e.area,
                DATE_FORMAT(e.data, '%Y-%m-%d') AS data,
                e.rotulo, e.feita, un.id AS id_unidade, un.nome AS nome_unidade,
                0 AS proprio, 0 AS pode_alterar
         FROM evento e
         JOIN usuario autor ON autor.id = e.fk_usuario
         JOIN unidade un ON un.id = autor.id_unidade
         WHERE un.id_empresa = ?${filtroUnidade}
         ORDER BY e.data ASC;`,
        parametros
    );
}

function cadastrar(tipo, nome, area, data, rotulo, idUsuario) {
    return database.executar(
        `INSERT INTO evento (tipo, nome, area, data, rotulo, feita, fk_usuario)
         VALUES (?, ?, ?, ?, ?, 0, ?);`,
        [tipo, nome, area, data, rotulo, idUsuario]
    );
}

function atualizar(idEvento, idUsuario, nome, area, feita) {
    return database.executar(
        `UPDATE evento
         SET nome = COALESCE(?, nome), area = COALESCE(?, area), feita = COALESCE(?, feita)
         WHERE id = ? AND (
            fk_usuario = ?
            OR EXISTS (
                SELECT 1
                FROM usuario editor
                JOIN cargo cargo_editor ON cargo_editor.id_cargo = editor.fk_cargo
                JOIN usuario autor ON autor.id = evento.fk_usuario
                WHERE editor.id = ?
                  AND cargo_editor.nome LIKE 'Coordenador%'
                  AND editor.id_unidade = autor.id_unidade
            )
         );`,
        [nome, area, feita, idEvento, idUsuario, idUsuario]
    );
}

function deletar(idEvento, idUsuario) {
    return database.executar(
        `DELETE FROM evento
         WHERE id = ? AND (
            fk_usuario = ?
            OR EXISTS (
                SELECT 1
                FROM usuario editor
                JOIN cargo cargo_editor ON cargo_editor.id_cargo = editor.fk_cargo
                JOIN usuario autor ON autor.id = evento.fk_usuario
                WHERE editor.id = ?
                  AND cargo_editor.nome LIKE 'Coordenador%'
                  AND editor.id_unidade = autor.id_unidade
            )
         );`,
        [idEvento, idUsuario, idUsuario]
    );
}

module.exports = { buscarAcesso, listar, listarFiliaisPorEmpresa, listarPorEmpresa, cadastrar, atualizar, deletar };
