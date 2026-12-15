const status = document.querySelector("[data-copy-status]");
if (navigator.clipboard?.writeText) {
  for (const button of document.querySelectorAll("[data-copy]")) {
    button.hidden = false;
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        status.textContent = "Copied. Paste the address into Chrome.";
      } catch {
        status.textContent = "Couldn’t copy. Select the address and copy it manually.";
      }
    });
  }
}
