export function slugify(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "loja"
  );
}

export function makeAccountSlug(storeName: string, accountId: string): string {
  const suffix = accountId.replace(/[^a-z0-9]/gi, "").slice(0, 6).toLowerCase() || "000000";
  return `${slugify(storeName)}-${suffix}`;
}

export function isValidSlug(value: string): boolean {
  return value.length >= 3 && value.length <= 48 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}
