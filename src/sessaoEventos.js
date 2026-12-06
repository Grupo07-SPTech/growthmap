var crypto = require("crypto");
var sessoes = new Map();

function criar(id, tipo = "usuario") {
    var token = crypto.randomBytes(32).toString("hex");
    sessoes.set(token, { id, tipo });
    setTimeout(function () {
        sessoes.delete(token);
    }, 8 * 60 * 60 * 1000).unref();
    return token;
}

function identificarConta(req) {
    var token = req.get("Authorization") || "";
    if (!token.startsWith("Bearer ")) {
        return undefined;
    }
    return sessoes.get(token.slice(7));
}

function identificar(req) {
    var conta = identificarConta(req);
    return conta && conta.tipo === "usuario" ? conta.id : undefined;
}

module.exports = { criar, identificar, identificarConta };
