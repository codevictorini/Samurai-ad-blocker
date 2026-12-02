// Runs inside the page itself (MAIN world): blocks pop-ups/pop-unders without a user gesture.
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
