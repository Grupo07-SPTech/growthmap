var express = require("express");
var router = express.Router();
var notificacaoController = require("../controllers/notificacaoController");

router.get("/parametros/:idEmpresa", notificacaoController.buscar);
router.put("/parametros/:idEmpresa", notificacaoController.salvar);

module.exports = router;