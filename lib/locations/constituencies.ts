import telanganaMlas from "../../public/data/telangana-mlas.json";

export const TELANGANA_CONSTITUENCIES = Array.from(
  new Set(
    telanganaMlas
      .map((mla) => mla.constituency.trim())
      .filter(Boolean),
  ),
).sort((a, b) => a.localeCompare(b));

export function isValidTelanganaConstituency(value: string): boolean {
  return TELANGANA_CONSTITUENCIES.includes(value);
}