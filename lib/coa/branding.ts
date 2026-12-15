// Certificates can carry a different company identity than the rest of the app.
// The overrides live in the company config group under their own keys, so
// purchase orders and other documents, which read the base keys, never see them.

export const coaDetailKeys = {
  name: "coaName",
  phone: "coaPhone",
  email: "coaEmail",
  addressStreet1: "coaAddressStreet1",
  addressStreet2: "coaAddressStreet2",
  addressCity: "coaAddressCity",
  addressState: "coaAddressState",
  addressZipcode: "coaAddressZipcode",
} as const;

type CoaDetail = keyof typeof coaDetailKeys;

export type CoaCompany = Record<CoaDetail, string>;

const details = Object.keys(coaDetailKeys) as CoaDetail[];

// All or nothing: once any COA detail is filled in, only COA details print and
// blanks are left off. Falling back per field would mix two companies' details.
export const resolveCoaCompany = (configs: Record<string, string>): CoaCompany => {
  const read = (key: string) => (configs[key] ?? "").trim();
  const hasOverride = details.some((detail) => read(coaDetailKeys[detail]) !== "");
  return Object.fromEntries(
    details.map((detail) => [detail, read(hasOverride ? coaDetailKeys[detail] : detail)]),
  ) as CoaCompany;
};

const joinFilled = (parts: string[], separator: string) => parts.filter(Boolean).join(separator);

export const coaFooterLines = (company: CoaCompany): string[] => {
  const street = joinFilled([company.addressStreet1, company.addressStreet2], " ");
  const stateZip = joinFilled([company.addressState, company.addressZipcode], " ");
  const address = joinFilled([street, company.addressCity, stateZip], ", ");
  return [
    joinFilled([company.name, address], " | "),
    joinFilled([company.phone, company.email], " | "),
  ].filter(Boolean);
};
