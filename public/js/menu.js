
const btnMenu = document.getElementById('btn-menu');
const overlay = document.getElementById('overlay');

if(window.innerWidth <= 900) document.body.classList.add('menu-fechado');

if (btnMenu) btnMenu.addEventListener('click', () => document.body.classList.toggle('menu-fechado'));
if (overlay) {
    overlay.addEventListener('click', () => {
        document.body.classList.add('menu-fechado');
    });
}

const itensNav = [...document.querySelectorAll('.sidebar .nav-item')];
const indicador = document.getElementById('nav-indicador');
const topoDe = topo => `translateY(${topo}px)`;
let indicadorInicializado = false;
const topoAlvo = () => {
  const ativo = itensNav.find(i => i.classList.contains('ativo'));
  if (ativo) return ativo.offsetTop;

  const perfil = document.querySelector('.sidebar .perfil');
  return perfil ? perfil.offsetTop - 3 : null;
};

function posicionarIndicador(){
  const guardado = sessionStorage.getItem('navAnteriorTop');
  sessionStorage.removeItem('navAnteriorTop');
  const topoAtual = topoAlvo();
  if (topoAtual === null || !indicador) return;

  indicador.style.transition = 'none';
  indicador.style.transform = topoDe(guardado !== null && Number.isFinite(Number(guardado)) ? Number(guardado) : topoAtual);
  indicador.style.opacity = 1;
  void indicador.offsetHeight;
  indicadorInicializado = true;

  if (guardado !== null) {
    requestAnimationFrame(() => {
      indicador.style.transition = '';
      requestAnimationFrame(() => {
        const topoFinal = topoAlvo();
        if (topoFinal !== null) indicador.style.transform = topoDe(topoFinal);
      });
    });
  }
}

window.addEventListener('load', posicionarIndicador);
window.reposicionarIndicadorMenu = function(animar = false) {
  const topoAtual = topoAlvo();
  if (topoAtual === null || !indicador || !indicadorInicializado) return;

  indicador.style.transition = animar ? '' : 'none';
  indicador.style.transform = topoDe(topoAtual);
  if (!animar) {
    void indicador.offsetHeight;
    indicador.style.transition = '';
  }
};

window.addEventListener('resize', () => window.reposicionarIndicadorMenu(false));

itensNav.forEach(item => {
  item.addEventListener('click', () => {
    if(item.classList.contains('ativo')) return;
    const topoAtual = topoAlvo();
    if (topoAtual !== null && item.querySelector('a')) {
      sessionStorage.setItem('navAnteriorTop', topoAtual);
    }
  });
});

const perfil = document.querySelector('.sidebar .perfil');
const linkPerfil = perfil && perfil.closest('a');
if (linkPerfil) {
  linkPerfil.addEventListener('click', () => {
    if (perfil.classList.contains('ativo')) return;
    const topoAtual = topoAlvo();
    if (topoAtual !== null) sessionStorage.setItem('navAnteriorTop', topoAtual);
  });
}
