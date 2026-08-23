import { getEventBySlug } from "@/lib/events";
import { loadConversation } from "@/lib/messages";
import { currentUser } from "@/lib/session";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const user = await currentUser();
  if (!user) return new Response("Connexion requise", { status: 401 });

  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) return new Response("Événement introuvable", { status: 404 });

  const conversation = await loadConversation(event.id, user.id);

  // The poll that changes nothing is the common case, so it should cost the
  // client nothing to handle and trigger no re-render.
  const known = new URL(request.url).searchParams.get("v");
  if (known && known === conversation.version) {
    return new Response(null, { status: 204 });
  }

  return Response.json(conversation, {
    headers: { "Cache-Control": "no-store" },
  });
}
