// Lazy-load a country's data on demand: const US = await loadCountry('US')
export const loadCountry = (id) => import(`./countries/${id}.js`).then((m) => m.default)
