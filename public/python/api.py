from flask import Flask, request, send_file, jsonify
from flask_cors import CORS

from simbiose import gerar_relatorio

import traceback
import os
from datetime import datetime

app = Flask(__name__)
CORS(app)


@app.route("/gerar-relatorio", methods=["POST"])
def gerar():

    inicio = datetime.now()

    print("\n" + "=" * 60)
    print("INICIANDO GERAÇÃO DE RELATÓRIO")
    print(f"Horário: {inicio.strftime('%d/%m/%Y %H:%M:%S')}")
    print("=" * 60)

    try:
        # 1. Verificar recebimento da requisição
        print("\n[ETAPA 1] Recebendo requisição...")

        dados = request.get_json(silent=True)

        if dados is None:
            raise ValueError("O corpo da requisição não contém um JSON válido.")

        print("Dados recebidos:", dados)

        # 2. Validar parâmetros
        print("\n[ETAPA 2] Validando parâmetros...")

        tipo = dados.get("tipo")
        id_usuario = dados.get("id_usuario")

        print("TIPO DO RELATÓRIO:", tipo)
        print("ID DO USUÁRIO RECEBIDO:", id_usuario)

        if not tipo:
            raise ValueError("O parâmetro 'tipo' não foi enviado.")

        if id_usuario is None:
            raise ValueError("O parâmetro 'id_usuario' não foi enviado.")

        id_usuario = int(id_usuario)

        print("Tipo de relatório:", tipo)
        print("ID do usuário:", id_usuario)

        # 3. Gerar relatório
        print("\n[ETAPA 3] Executando gerar_relatorio()...")

        arquivo = gerar_relatorio(tipo, id_usuario)

        if arquivo is None:
            raise ValueError("A função gerar_relatorio retornou None.")

        print("Relatório gerado com sucesso!")
        print("Tipo do arquivo:", type(arquivo))

        # 4. Verificar arquivo
        print("\n[ETAPA 4] Verificando arquivo...")

        if hasattr(arquivo, "seek"):
            arquivo.seek(0)
            print("Arquivo reposicionado para o início.")

        elif isinstance(arquivo, str):
            if not os.path.exists(arquivo):
                raise FileNotFoundError(f"O arquivo não foi encontrado: {arquivo}")

            print("Caminho do arquivo:", arquivo)
            print("Tamanho:", os.path.getsize(arquivo), "bytes")

        else:
            print("Objeto recebido:", arquivo)

        # 5. Enviar arquivo
        print("\n[ETAPA 5] Enviando arquivo ao navegador...")

        resposta = send_file(
            arquivo,
            as_attachment=True,
            download_name=f"relatorio_{tipo}.xlsx",
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )

        print("Envio preparado com sucesso!")
        print(f"Tempo de execução: {(datetime.now() - inicio).total_seconds():.2f}s")
        print("=" * 60 + "\n")

        return resposta

    except Exception as erro:

        print("\n" + "!" * 60)
        print("ERRO NA GERAÇÃO DO RELATÓRIO")
        print("Tipo do erro:", type(erro).__name__)
        print("Mensagem:", str(erro))
        print("\nRastreamento completo:")
        traceback.print_exc()
        print("!" * 60 + "\n")

        return (
            jsonify(
                {
                    "sucesso": False,
                    "tipo_erro": type(erro).__name__,
                    "erro": str(erro),
                    "etapa": "Verifique o terminal da API para identificar a etapa que falhou.",
                }
            ),
            500,
        )


if __name__ == "__main__":
    print("\nAPI SIMBIOSE INICIADA")
    print("Endereço: http://127.0.0.1:5000")
    print("Endpoint: POST /gerar-relatorio\n")

    app.run(host="127.0.0.1", port=5000, debug=True)
