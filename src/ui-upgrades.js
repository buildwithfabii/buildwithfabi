// BuildWithFabi — UI upgrade add-ons
(function () {
  "use strict";

  // Spotlight effect on service cards
  document.querySelectorAll(".service-card").forEach(function (card) {
    card.addEventListener("mousemove", function (event) {
      var rect = card.getBoundingClientRect();

      card.style.setProperty("--mx", (event.clientX - rect.left) + "px");
      card.style.setProperty("--my", (event.clientY - rect.top) + "px");
    });
  });

  // Header scroll effect
  var header = document.querySelector(".header");

  if (header) {
    var updateHeader = function () {
      if (window.scrollY > 40) {
        header.classList.add("scrolled");
      } else {
        header.classList.remove("scrolled");
      }
    };

    window.addEventListener("scroll", updateHeader, { passive: true });
    updateHeader();
  }
})();
