import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";
import { fetchRecipe, deleteRecipeImage } from "@/lib/recipes";

/** Attach a recipe (title + downloaded photo) from a URL to a dinner day. */
export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const body = await req.json();
  const dayOfWeek = Number(body.dayOfWeek);
  if (!(dayOfWeek >= 0 && dayOfWeek <= 6) || !body.url?.trim()) {
    return NextResponse.json({ error: "dayOfWeek and url required" }, { status: 400 });
  }

  let recipe;
  try {
    recipe = await fetchRecipe(body.url.trim());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }

  const existing = await prisma.dinnerDay.findUnique({ where: { dayOfWeek } });
  if (recipe.imageFile) await deleteRecipeImage(existing?.imageFile);

  const data = {
    main: recipe.title,
    recipeUrl: body.url.trim(),
    ingredients: recipe.ingredients.length ? JSON.stringify(recipe.ingredients) : null,
    ...(recipe.imageFile ? { imageFile: recipe.imageFile } : {}),
  };
  const day = await prisma.dinnerDay.upsert({
    where: { dayOfWeek },
    update: data,
    create: { dayOfWeek, ...data },
  });
  notifyDisplay();
  return NextResponse.json(day);
}

/** Detach the recipe (and its image) from a dinner day; keeps the dish name. */
export async function DELETE(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const dayOfWeek = Number(req.nextUrl.searchParams.get("dayOfWeek"));
  if (!(dayOfWeek >= 0 && dayOfWeek <= 6)) {
    return NextResponse.json({ error: "dayOfWeek required" }, { status: 400 });
  }
  const existing = await prisma.dinnerDay.findUnique({ where: { dayOfWeek } });
  if (!existing) return NextResponse.json({ ok: true });
  await deleteRecipeImage(existing.imageFile);
  const day = await prisma.dinnerDay.update({
    where: { dayOfWeek },
    data: { recipeUrl: null, imageFile: null, ingredients: null },
  });
  notifyDisplay();
  return NextResponse.json(day);
}
