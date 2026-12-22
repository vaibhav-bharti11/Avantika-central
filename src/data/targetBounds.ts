/**
 * The bounds a target must fall in. The server enforces the same numbers in
 * netlify/functions/_targets.mjs; tests/targetBounds.test.ts fails if the two drift apart.
 */
export const MIN_TARGET = 10000
export const MAX_TARGET = 100000000

export const targetInBounds = (digits: string): boolean => {
  const n = Number(digits)
  return /^\d{5,9}$/.test(digits) && n >= MIN_TARGET && n <= MAX_TARGET
}
