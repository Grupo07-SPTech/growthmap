async function baixarRelatorio(tipo) {
   const idUsuario = sessionStorage.getItem("ID_USUARIO");
   const idUnidade = sessionStorage.getItem("ID_UNIDADE");

   if (!idUsuario) {
      alert("Usuário não identificado.");
      return;
   }

   try {
      const resposta = await fetch("http://127.0.0.1:5000/gerar-relatorio", {
         method: "POST",
         headers: {
            "Content-Type": "application/json"
         },
         body: JSON.stringify({
            tipo: tipo,
            id_usuario: Number(idUsuario),
            id_unidade: idUnidade ? Number(idUnidade) : null
         })
      });

      if (!resposta.ok) {
         throw new Error("Erro ao gerar relatório.");
      }

      const arquivo = await resposta.blob();
      const url = URL.createObjectURL(arquivo);

      const link = document.createElement("a");
      link.href = url;
      link.download = `relatorio_${tipo}.xlsx`;
      link.click();

      URL.revokeObjectURL(url);

   } catch (erro) {
      console.error(erro);
      alert("Não foi possível gerar o relatório.");
   }
}