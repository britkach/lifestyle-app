import { recipePhotos } from "@/data/recipe-photos";
import { recipePhotos2 } from "@/data/recipe-photos-2";
import { recipePhotos3 } from "@/data/recipe-photos-3";
import { recipePhotos4 } from "@/data/recipe-photos-4";
import { recipePhotos5 } from "@/data/recipe-photos-5";

// Photos are stored as base64 text in data/recipe-photos.ts because the
// GitHub push route for this app is UTF-8 text only (binary JPGs cannot
// be pushed as files). This route decodes and serves them as JPEGs.
// Server-side only: recipePhotos is imported here, never by client code.

export function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const base64 =
    recipePhotos[params.id] ??
    recipePhotos2[params.id] ??
    recipePhotos3[params.id] ??
    recipePhotos4[params.id] ??
    recipePhotos5[params.id];
  if (!base64) {
    return new Response("Not found", { status: 404 });
  }
  const bytes = Buffer.from(base64, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
