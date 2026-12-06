// controllers/relatorioController.js
const { execFile } = require("child_process");
const path = require("path");
const SCRIPT = path.join(__dirname, "..", "python", "gerar_cli.py");
const TIPOS = ["professor", "coordenador"];

function gerar(req, res) {
  const { tipo, id_usuario, id_unidade } = req.body;
  if (!TIPOS.includes(tipo) || !Number.isInteger(id_usuario)) {
    return res.status(400).json({ erro: "Parâmetros inválidos." });
  }
  const args = [SCRIPT, tipo, String(id_usuario)];
  if (Number.isInteger(id_unidade)) args.push(String(id_unidade));

  execFile("python3", args,
    { encoding: "buffer", maxBuffer: 50 * 1024 * 1024, timeout: 60000 },
    (erro, stdout, stderr) => {
      if (erro) {
        console.error("Falha no relatório:", stderr.toString());
        return res.status(500).json({ erro: "Não foi possível gerar o relatório." });
      }
      res.set({
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="relatorio_${tipo}.xlsx"`,
      });
      res.send(stdout);
    });
}
module.exports = { gerar };
