// Only used by compass-check-embed.html (the form shown in a pop-up on livingcompass.schoolerventures.com).
// When Escape is pressed while the form has focus, the parent page never sees the key, so tell it to close the pop-up.
// The message carries no data other than its type.
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && window.parent !== window) {
    window.parent.postMessage({ type: "compass-check-close" }, "*");
  }
});
