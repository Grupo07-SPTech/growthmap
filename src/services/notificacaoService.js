var notificacaoModel = require("../models/notificacaoModel");

function postar(endpoint, payload) {
    if (!process.env.EMAIL_API_URL) {
        console.log("EMAIL_API_URL não configurada, e-mail não enviado.");
        return Promise.resolve();
    }


    const urlBase = process.env.EMAIL_API_URL.replace(/\/+$/, "");
    const caminhoFormatado = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;

    
    return fetch(`${urlBase}${caminhoFormatado}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
    })
        .then(function (response) {
            if (!response.ok) {
                console.log("Serviço de e-mail respondeu " + response.status);
            }
        })
        .catch(function (err) {
            console.log("Serviço de e-mail indisponível:", err.message);
        });
}

// Sem empresa ou sem preferência salva, o e-mail é enviado.
// Se a consulta falhar, não envia e não derruba o cadastro.
function avisarCadastro(idEmpresa, nome, email) {
    var consulta = idEmpresa ? notificacaoModel.buscar(idEmpresa) : Promise.resolve([]);

    return consulta
        .then(function (resultado) {
            if (resultado.length > 0 && resultado[0].cadastro_ativo != 1) {
                return;
            }
            return postar("/api/emails/cadastro", { nome: nome, email: email });
        })
        .catch(function (err) {
            console.log("Erro ao verificar preferências:", err.message);
        });
}

function avisarEvento(idEmpresa, nome, email, evento, area, data) {
    return notificacaoModel.buscar(idEmpresa)
        .then(function (resultado) {
            if (resultado.length > 0) {
                var areas = resultado[0].areas.split(",");

                if (resultado[0].evento_ativo != 1 || (area && areas.indexOf(area) < 0)) {
                    return;
                }
            }
            return postar("/api/emails/evento", {
                nome: nome,
                email: email,
                evento: evento,
                area: area,
                data: data,
            });
        })
        .catch(function (err) {
            console.log("Erro ao verificar preferências:", err.message);
        });
}

module.exports = { avisarCadastro, avisarEvento };