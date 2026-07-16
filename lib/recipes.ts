import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import { photosDir } from "./photos";

const execFileP = promisify(execFile);

export type FetchedRecipe = {
  title: string;
  imageFile: string | null; // stored locally under DATA_DIR/photos
  ingredients: string[]; // schema.org recipeIngredient lines
};

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Walk JSON-LD (including @graph and arrays) looking for a Recipe node. Exported for tests. */
export function findRecipeNode(node: any): any | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  const type = node["@type"];
  const types = Array.isArray(type) ? type : type ? [type] : [];
  if (types.some((t) => String(t).toLowerCase() === "recipe")) return node;
  if (node["@graph"]) return findRecipeNode(node["@graph"]);
  return null;
}

/** Image can be a URL string, an array, or an ImageObject. Exported for tests. */
export function imageUrlFrom(image: any): string | null {
  if (!image) return null;
  if (typeof image === "string") return image;
  if (Array.isArray(image)) return imageUrlFrom(image[0]);
  if (typeof image === "object") return image.url ?? imageUrlFrom(image.image) ?? null;
  return null;
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const BROWSER_HEADERS = {
  "User-Agent": UA,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Upgrade-Insecure-Requests": "1",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  "Cache-Control": "max-age=0",
};

/**
 * Some recipe networks (AllRecipes/Serious Eats and other Dotdash Meredith
 * sites) block Node's TLS fingerprint outright. curl's fingerprint passes,
 * and curl ships with both Windows and Raspberry Pi OS — so it's the
 * fallback whenever a site rejects the native fetch.
 */
async function curlGet(url: string, binary: false): Promise<string>;
async function curlGet(url: string, binary: true): Promise<Buffer>;
async function curlGet(url: string, binary: boolean): Promise<string | Buffer> {
  const { stdout } = await execFileP(
    "curl",
    ["-sL", "--fail", "--max-time", "20", "-A", UA, url],
    { maxBuffer: 30 * 1024 * 1024, encoding: binary ? "buffer" : "utf8" }
  );
  return stdout as string | Buffer;
}

async function getHtml(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(15_000),
      redirect: "follow",
    });
    if (res.ok) return await res.text();
    if (![403, 429, 503].includes(res.status)) {
      throw new Error(`Recipe page returned ${res.status}`);
    }
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Recipe page returned")) throw e;
    // network/timeout: fall through to curl
  }
  try {
    return await curlGet(url, false);
  } catch {
    throw new Error("The site refused both fetch attempts (bot protection)");
  }
}

async function getBinary(url: string): Promise<Buffer> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
  } catch {
    // fall through to curl
  }
  return curlGet(url, true);
}

/**
 * Fetch a recipe page and extract title + photo from its schema.org Recipe
 * JSON-LD (the standard embedded by allrecipes, recipes.com, NYT Cooking,
 * BBC Good Food, etc.). The photo is downloaded and stored locally so the
 * kiosk never depends on a third-party CDN.
 */
export async function fetchRecipe(url: string): Promise<FetchedRecipe> {
  const parsed = new URL(url);
  if (!/^https?:$/.test(parsed.protocol)) throw new Error("Only http(s) URLs supported");

  const html = await getHtml(url);

  // Pull every <script type="application/ld+json"> block.
  const blocks = [...html.matchAll(
    /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  )].map((m) => m[1]);

  let recipe: any = null;
  for (const block of blocks) {
    try {
      recipe = findRecipeNode(JSON.parse(block.trim()));
    } catch {
      // Some sites ship slightly invalid JSON-LD; skip those blocks.
    }
    if (recipe) break;
  }
  if (!recipe) {
    throw new Error(
      "No recipe data found on that page (it doesn't embed schema.org Recipe markup)"
    );
  }

  const title: string = String(recipe.name ?? "").trim();
  if (!title) throw new Error("Recipe found but it has no name");

  const ingredients: string[] = Array.isArray(recipe.recipeIngredient)
    ? recipe.recipeIngredient
        .map((x: unknown) => String(x).replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 40)
    : [];

  let imageFile: string | null = null;
  const imageUrl = imageUrlFrom(recipe.image);
  if (imageUrl) {
    try {
      const buf = await getBinary(imageUrl);
      const out = await sharp(buf)
        .resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      imageFile = `dinner-${crypto.randomBytes(6).toString("hex")}.webp`;
      await fs.writeFile(path.join(photosDir(), imageFile), out);
    } catch {
      // Image is a nice-to-have; the title alone is still useful.
    }
  }

  return { title, imageFile, ingredients };
}

export async function deleteRecipeImage(imageFile: string | null | undefined) {
  if (!imageFile) return;
  // Only ever touch our own generated files.
  const base = path.basename(imageFile);
  if (!base.startsWith("dinner-")) return;
  await fs.unlink(path.join(photosDir(), base)).catch(() => {});
}
