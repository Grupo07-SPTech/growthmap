var modal = document.getElementById("modal-permissao");
var form = document.getElementById("form-permissao");
var tabela = document.getElementById("tabela-permissoes-corpo");
var cargoLogado = sessionStorage.getItem("CARGO_USUARIO") || "";
var ehDiretor = sessionStorage.getItem("TIPO_CONTA") === "empresa";
var podeGerenciar = ehDiretor || normalizar(cargoLogado).startsWith("coordenador");
var tokenPermissoes = sessionStorage.getItem("TOKEN_GESTAO") || sessionStorage.getItem("TOKEN_EVENTOS");

var cargos = [];
var idEditando = null;

function normalizar(texto) {
    return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
}

function podeGerenciarCargo(nome) {
    return ehDiretor || (podeGerenciar && normalizar(nome).startsWith("professor"));
}

async function requisitarPermissoes(caminho, opcoes = {}) {
    var resposta = await fetch(caminho, {
        ...opcoes,
        headers: { ...opcoes.headers, Authorization: "Bearer " + tokenPermissoes }
    });
    if (resposta.status === 401) {
        window.location = "../login.html";
    }
    if (!resposta.ok) {
        throw new Error(await resposta.text());
    }
    return resposta;
}

function configurarTela() {
    var botaoNovo = document.getElementById("btn-abrir-modal");
    var orientacao = document.getElementById("orientacao-cargos");

    if (!podeGerenciar) {
        botaoNovo.style.display = "none";
        orientacao.textContent = "Seu cargo não pode gerenciar cargos nesta tela.";
        tabela.innerHTML = '<tr><td colspan="4">Não há cargos disponíveis para gerenciamento.</td></tr>';
        return;
    }

    orientacao.textContent = ehDiretor ? "Você pode gerenciar os cargos da sua empresa." : "Você pode criar, editar e excluir cargos de professor.";
    document.getElementById("label-cargo").textContent = ehDiretor ? "Nome do Cargo:" : "Nome do cargo de professor:";
    document.getElementById("inp-cargo").placeholder = ehDiretor ? "Ex.: Coordenador Pedagógico" : "Ex.: Professor de Matemática";
    document.getElementById("ajuda-cargo").textContent = ehDiretor ? "" : "O nome do cargo deve começar com “Professor”.";
}

// LISTAR MÓDULOS
function listarModulos() {
    requisitarPermissoes("/permissoes/modulos")
        .then(function (resposta) { return resposta.json(); })
        .then(function (modulos) {
            var grupo = document.getElementById("grupo-modulos");
            grupo.innerHTML = "";

            for (var i = 0; i < modulos.length; i++) {
                var label = document.createElement("label");
                var checkbox = document.createElement("input");
                checkbox.type = "checkbox";
                checkbox.value = modulos[i].id_modulo;
                label.appendChild(checkbox);
                label.appendChild(document.createTextNode(" " + modulos[i].nome));
                grupo.appendChild(label);
            }
        })
        .catch(function (erro) { console.log(erro); });
}

// LISTAR SOMENTE OS CARGOS QUE O PERFIL ATUAL PODE GERENCIAR
function listarCargos() {
    if (!podeGerenciar) return;

    requisitarPermissoes("/permissoes/cargos")
        .then(function (resposta) { return resposta.json(); })
        .then(function (resultado) {
            cargos = resultado.filter(function (cargo) { return podeGerenciarCargo(cargo.nome); });
            tabela.innerHTML = "";

            if (cargos.length === 0) {
                tabela.innerHTML = '<tr><td colspan="4">Nenhum cargo disponível para gerenciamento.</td></tr>';
                return;
            }

            for (var i = 0; i < cargos.length; i++) {
                var cargo = cargos[i];
                var nomesModulos = cargo.modulos.map(function (modulo) { return modulo.nome; }).join(", ");
                var linha = document.createElement("tr");
                var colunaCargo = document.createElement("td");
                colunaCargo.textContent = cargo.nome;

                var colunaNivel = document.createElement("td");
                var badge = document.createElement("span");
                badge.className = "badge " + cargo.nivel_acesso.toLowerCase();
                badge.textContent = cargo.nivel_acesso;
                colunaNivel.appendChild(badge);

                var colunaModulos = document.createElement("td");
                colunaModulos.textContent = nomesModulos || "Nenhum";

                var colunaAcoes = document.createElement("td");
                var divAcoes = document.createElement("div");
                divAcoes.className = "acoes-tabela";
                var botaoEditar = document.createElement("button");
                botaoEditar.className = "btn-acao editar";
                botaoEditar.textContent = "Editar";
                botaoEditar.onclick = criarEdicao(cargo.id_cargo);
                divAcoes.appendChild(botaoEditar);
                var botaoExcluir = document.createElement("button");
                botaoExcluir.className = "btn-acao excluir";
                botaoExcluir.textContent = "Excluir";
                botaoExcluir.onclick = criarExclusao(cargo.id_cargo);
                divAcoes.appendChild(botaoExcluir);
                colunaAcoes.appendChild(divAcoes);
                linha.appendChild(colunaCargo);
                linha.appendChild(colunaNivel);
                linha.appendChild(colunaModulos);
                linha.appendChild(colunaAcoes);
                tabela.appendChild(linha);
            }
        })
        .catch(function (erro) { console.log(erro); });
}

function criarEdicao(id) { return function () { editarCargo(id); }; }
function criarExclusao(id) { return function () { excluirCargo(id); }; }

document.getElementById("btn-abrir-modal").onclick = function () {
    if (!podeGerenciar) return;
    idEditando = null;
    form.reset();
    document.getElementById("modal-titulo").textContent = ehDiretor ? "Adicionar novo cargo" : "Adicionar cargo de professor";
    modal.classList.remove("oculto");
};

document.getElementById("btn-fechar-modal").onclick = function () { modal.classList.add("oculto"); };

function editarCargo(id) {
    var cargo = cargos.find(function (item) { return item.id_cargo == id; });
    if (!cargo || !podeGerenciarCargo(cargo.nome)) return;

    idEditando = id;
    document.getElementById("inp-cargo").value = cargo.nome;
    document.getElementById("inp-nivel").value = cargo.nivel_acesso;
    document.getElementById("modal-titulo").textContent = "Editar cargo";
    var checkboxes = document.querySelectorAll("#grupo-modulos input");

    for (var i = 0; i < checkboxes.length; i++) {
        checkboxes[i].checked = cargo.modulos.some(function (modulo) { return checkboxes[i].value == modulo.id_modulo; });
    }
    modal.classList.remove("oculto");
}

function excluirCargo(id) {
    var cargo = cargos.find(function (item) { return item.id_cargo == id; });
    if (!cargo || !podeGerenciarCargo(cargo.nome)) return;

    if (confirm("Deseja excluir este cargo?")) {
        requisitarPermissoes("/permissoes/cargos/" + id, { method: "DELETE" })
            .then(function () {
                alert("Cargo excluído com sucesso!");
                listarCargos();
            })
            .catch(function (erro) { alert(erro.message || "Não foi possível excluir o cargo."); });
    }
}

form.onsubmit = function (evento) {
    evento.preventDefault();
    if (!podeGerenciar) return;

    var nome = document.getElementById("inp-cargo").value.trim();
    if (!podeGerenciarCargo(nome)) {
        alert("O nome do cargo deve começar com “Professor”.");
        return;
    }

    var nivel = document.getElementById("inp-nivel").value;
    var checkboxes = document.querySelectorAll("#grupo-modulos input:checked");
    var modulos = Array.from(checkboxes).map(function (checkbox) { return Number(checkbox.value); });
    var url = "/permissoes/cargos";
    var metodo = "POST";

    if (idEditando != null) {
        var cargoEditado = cargos.find(function (item) { return item.id_cargo == idEditando; });
        if (!cargoEditado || !podeGerenciarCargo(cargoEditado.nome)) return;
        url += "/" + idEditando;
        metodo = "PUT";
    }

    requisitarPermissoes(url, {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: nome, nivel_acesso: nivel, modulos: modulos })
    })
        .then(function () {
            alert("Cargo e permissões salvos com sucesso!");
            modal.classList.add("oculto");
            form.reset();
            listarCargos();
        })
        .catch(function (erro) { alert(erro.message || "Não foi possível salvar o cargo."); });
};

configurarTela();
if (podeGerenciar) listarModulos();
listarCargos();
