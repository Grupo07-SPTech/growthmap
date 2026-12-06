import sys
saida = sys.stdout.buffer
sys.stdout = sys.stderr          # prints de debug vão para o log, não para o arquivo

import simbiose

tipo = sys.argv[1]
id_usuario = int(sys.argv[2])
id_unidade = int(sys.argv[3]) if len(sys.argv) > 3 else None

arquivo = simbiose.gerar_relatorio(tipo, id_usuario, id_unidade)
if arquivo is None:
    sys.exit("Tipo de relatório inválido.")

saida.write(arquivo.getvalue())
saida.flush()
