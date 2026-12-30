/** « 0612345678 » devient « 06 12 34 56 78 » ; les autres numéros restent tels quels. */
export const telLisible = (t: string) => (/^0\d{9}$/.test(t) ? t.replace(/(\d{2})(?=\d)/g, "$1 ") : t);
/** Pour un tableur : sans « + » en tête, que l'export protège comme une formule. */
export const telExport = (t: string) => telLisible(t).replace(/^\+/, "00");
