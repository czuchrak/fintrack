let counter = 0;

/** Unique, readable value so data from different runs and tests never collides. */
export const unique = (prefix: string) => `${prefix} ${Date.now().toString(36)}${(++counter).toString(36)}${Cypress._.random(1e4)}`;

/** Local "YYYYMMDD", as used in export file names. */
export const localStamp = (d = new Date()) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

/** Fills i18next "{{name}}" placeholders of a translation template. */
export const tr = (template: string, vars: Record<string, string | number>) =>
  template.replace(/{{\s*(\w+)\s*}}/g, (_, key: string) => String(vars[key] ?? ""));
