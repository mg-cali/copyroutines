import { feedbackHandler } from "@/lib/feedbackRoute";
import { feedbackConfigured } from "@/lib/feedback";
import { getRoutine } from "@/lib/content";
import { prismaRateStore } from "@/lib/rateStore";
import { sendRoutineReport } from "@/lib/mail";
export const POST = feedbackHandler({
  available: feedbackConfigured,
  publishedRoutine: getRoutine,
  store: prismaRateStore,
  send: sendRoutineReport,
});
