// Draait in de pagina zelf (MAIN world): blokkeert pop-ups/pop-unders zonder gebruikersactie.
(() => {
  try {
    const orig = window.open;
    window.open = function (...args) {
      try {
        if (navigator.userActivation && !navigator.userActivation.isActive) return null;
      } catch (e) {}
      return orig.apply(this, args);
    };
  } catch (e) {}
})();
