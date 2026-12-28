/** The page in a `?page=` link; anything but a positive integer means 1. */
export function startPage(param: string | null): number {
  return param && /^[1-9]\d{0,3}$/.test(param) ? Number(param) : 1;
}
