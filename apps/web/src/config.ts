import { apiOrigin } from "@web/api-origin";

export const API_URL = apiOrigin(
  import.meta.env.PUBLIC_API_URL,
  import.meta.env.PROD,
  window.location.origin
);
