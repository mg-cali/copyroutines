import { getCurrentUser } from "@/lib/auth";
import { getRoutine } from "@/lib/content";
import { readLibraryState, upsertLibraryState } from "@/lib/library";
import { libraryStateHandlers } from "@/lib/libraryStateRoute";

export const dynamic = "force-dynamic";
const handlers = libraryStateHandlers({
  currentUser: getCurrentUser,
  publishedRoutine: getRoutine,
  read: readLibraryState,
  write: upsertLibraryState,
});
export const GET = handlers.GET;
export const POST = handlers.POST;
