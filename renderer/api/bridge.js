// Einzige Stelle der Oberfläche, die window.api (preload/index.js) anfasst.

// Objekt mit den genannten Methoden der Brücke. Gelesen wird erst beim Zugriff;
// fehlt die Brücke oder eine Methode, ist der Wert undefined.
export function bridge(names) {
  const api = {}
  for (const name of names) {
    Object.defineProperty(api, name, { enumerable: true, get: () => window.api?.[name] })
  }
  return Object.freeze(api)
}
