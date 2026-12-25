import { createModelCache } from "../auth/characterModelCache.js";
import { deleteUserCharacterModel, getCharacterModel, isCustomCharacterId } from "../auth/characterModels.js";
import { logServerError } from "../infra/logger.js";
import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";

const ONE_YEAR_S = 365 * 24 * 60 * 60;
const files = createModelCache(async (id) => (await getCharacterModel(id))?.bytes ?? null);
const defaults = { session: requestSession as (request: HttpRequest) => Promise<{ username: string } | null>, files, remove: deleteUserCharacterModel };

/** Deletes a character of the signed-in person. Its file leaves the memory too, otherwise it could still be loaded until the next restart. */
export async function characterModelDeletionEndpoint(request: HttpRequest, response: HttpResponse, overrides: Partial<typeof defaults> = {}) {
  const d = { ...defaults, ...overrides }, id = request.params.modelId ?? "";
  const session = await d.session(request);
  if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
  try {
    const result = await d.remove(session.username, id);
    if ("error" in result) { response.status(404).json(result); return; }
    d.files.forget(id);
    response.sendStatus(204);
  } catch (error) {
    logServerError("api", "character.model.delete.failed", error, { modelId: id });
    response.status(503).json({ error: "Could not delete this character. Try again." });
  }
}

/**
 * The file of an uploaded character, for everybody who is signed in: colleagues have to see it. Only its owner can
 * list, upload, delete or wear it. The id stands for exactly one file, so a browser keeps it and never asks again.
 */
export async function characterModelFileEndpoint(request: HttpRequest, response: HttpResponse, overrides: Partial<typeof defaults> = {}) {
  const d = { ...defaults, ...overrides }, id = request.params.modelId ?? "";
  if (!(await d.session(request))) {
    response.setHeader("Cache-Control", "no-store");
    response.status(401).json({ error: "Authentication required." });
    return;
  }
  if (!isCustomCharacterId(id)) { response.sendStatus(404); return; }
  const tag = `"${id}"`;
  const keep = () => { response.setHeader("Cache-Control", `private, max-age=${ONE_YEAR_S}, immutable`); response.setHeader("ETag", tag); };
  if (request.header("if-none-match")?.split(",").some((value) => value.trim().replace(/^W\//, "") === tag)) { keep(); response.sendStatus(304); return; }
  try {
    const bytes = await d.files.get(id);
    if (!bytes) { response.sendStatus(404); return; }
    keep();
    response.setHeader("Content-Type", "model/gltf-binary");
    response.setHeader("Content-Length", String(bytes.length));
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.send(bytes);
  } catch (error) {
    logServerError("api", "character.model.failed", error, { modelId: id });
    response.status(503).json({ error: "This character is not available right now." });
  }
}
