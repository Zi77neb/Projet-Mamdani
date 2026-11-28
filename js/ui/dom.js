CMFuzzy.dom = (() => {
  const byId = id => document.getElementById(id);
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
  const number = new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
  const format = value => value === null || value === undefined ? "—" : number.format(value);

  function options(select, entries, preferred = select.value) {
    select.replaceChildren(...entries.map(([id,label]) => new Option(label,id)));
    if (entries.some(([id]) => id === preferred)) select.value = preferred;
  }

  let toastTimer;
  function showToast(message) {
    const toast = byId("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"),4200);
  }

  return {byId,escape,format,options,showToast};
})();
