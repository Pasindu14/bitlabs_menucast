/* GENERATED from player-src by tools/build-player.mjs. Do not edit. */
if (typeof AbortSignal !== "undefined" && !AbortSignal.timeout) AbortSignal.timeout = (ms) => {
  const controller = new AbortController();
  setTimeout(() => controller.abort(new DOMException("The operation timed out.", "TimeoutError")), ms);
  return controller.signal;
};
if (typeof Element !== "undefined" && !Element.prototype.replaceChildren) Element.prototype.replaceChildren = function() {
  while (this.firstChild) this.removeChild(this.firstChild);
  for (const node of arguments) this.appendChild(typeof node === "string" ? document.createTextNode(node) : node);
};
if (!Object.fromEntries) Object.fromEntries = (entries) => {
  const result = {};
  for (const [key, value] of entries) result[key] = value;
  return result;
};
