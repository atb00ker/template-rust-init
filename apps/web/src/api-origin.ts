/** Separate origins are explicit in production. Development keeps the local API default. */
export function apiOrigin(configured: string | undefined, production: boolean, pageOrigin: string) {
  return configured?.trim() || (production ? pageOrigin : "http://localhost:3000");
}
