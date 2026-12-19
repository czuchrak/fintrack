/** A "ym" is a month index: year * 12 + monthIndex (0-11). It avoids timezone issues with Date objects. */
export const ymOf = (s: string) => {
  const [y, m] = s.slice(0, 7).split("-").map(Number);
  return y * 12 + m - 1;
};
export const yearOf = (ym: number) => Math.floor(ym / 12);
export const monthOf = (ym: number) => ((ym % 12) + 12) % 12;
export const ymFromDate = (d: Date) => d.getFullYear() * 12 + d.getMonth();
export const currentYm = () => ymFromDate(new Date());
export const ymToIsoDate = (ym: number) => `${yearOf(ym)}-${String(monthOf(ym) + 1).padStart(2, "0")}-01`;
export const ymToDateTime = (ym: number) => `${ymToIsoDate(ym)}T00:00:00`;

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
