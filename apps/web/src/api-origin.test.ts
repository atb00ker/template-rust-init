import assert from "node:assert/strict";
import { test } from "node:test";
import { apiOrigin } from "./api-origin.ts";

test("production defaults to the page origin and honors a configured API", () => {
  const page = "https://app.example.test";
  assert.equal(apiOrigin(undefined, true, page), page);
  assert.equal(apiOrigin("  ", true, page), page);
  const api = "https://api.example.test";
  assert.equal(apiOrigin(api, true, page), api);
  assert.equal(apiOrigin(undefined, false, page), "http://localhost:3000");
});
