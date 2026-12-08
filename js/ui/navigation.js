CMFuzzy.navigation = (() => {
  const titles = {
    dashboard:"Tableau de bord", player:"Nouveau joueur", ranking:"Classement",
    reference:"Population de référence", rules:"Moteur flou", presentation:"Présentation"
  };
  const {byId} = CMFuzzy.dom;

  function show(view) {
    document.querySelectorAll(".view").forEach(element => element.classList.toggle("active",element.id === view+"-view"));
    document.querySelectorAll(".nav-item").forEach(button => {
      const active = button.dataset.view === view;
      button.classList.toggle("active",active);
      if (active) button.setAttribute("aria-current","page");
      else button.removeAttribute("aria-current");
    });
    byId("page-title").textContent = titles[view];
    if (view === "presentation") byId("presentation-title").focus();
  }

  function bind() {
    document.querySelectorAll("[data-view], [data-view-target]").forEach(button =>
      button.addEventListener("click",() => show(button.dataset.view ?? button.dataset.viewTarget)));
    byId("new-player-btn").addEventListener("click",() => show("player"));
    byId("cancel-player").addEventListener("click",() => show("dashboard"));
  }

  return {bind,show};
})();
