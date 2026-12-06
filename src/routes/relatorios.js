// routes/relatorios.js
const router = require("express").Router();
router.post("/gerar", require("../controllers/relatorioController").gerar);
module.exports = router;
