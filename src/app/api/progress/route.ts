import { NextRequest, NextResponse } from "next/server";
import { getProgress, saveProgress } from "@/lib/data-store";
import type {
  BankModelTestAttempt,
  ModelTestAttempt,
  TypingLogEntry,
  UserSettings,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const progress = await getProgress();
    return NextResponse.json({ progress });
  } catch (error) {
    return NextResponse.json(
      { error: "প্রগ্রেস ডেটা লোড করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}

type PatchBody =
  | {
      action: "setTopicStatus";
      topicKey: string;
      completed: boolean;
      autoMarked?: boolean;
      manuallyUnmarked?: boolean;
    }
  | {
      action: "setWeekStatus";
      week: number;
      completed: boolean;
    }
  | {
      action: "toggleBookmark";
      questionId: string;
    }
  | {
      action: "saveModelTestAttempt";
      attempt: ModelTestAttempt;
    }
  | {
      action: "logTyping";
      entry: TypingLogEntry;
    }
  | {
      action: "updateSettings";
      settings: Partial<UserSettings>;
    }
  | {
      action: "setBankModuleStatus";
      slug: string;
      completed: boolean;
      autoMarked?: boolean;
      manuallyUnmarked?: boolean;
    }
  | {
      action: "toggleBankChecklist";
      itemId: string;
      completed: boolean;
    }
  | {
      action: "saveBankTestAttempt";
      attempt: BankModelTestAttempt;
    }
  | {
      action: "toggleAnalysisTopic";
      topicId: string;
      completed: boolean;
    };

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as PatchBody;
    const progress = await getProgress();

    switch (body.action) {
      case "setTopicStatus": {
        progress.topics[body.topicKey] = {
          completed: body.completed,
          completedAt: body.completed ? new Date().toISOString() : undefined,
          autoMarked: Boolean(body.autoMarked),
          manuallyUnmarked: Boolean(body.manuallyUnmarked),
        };
        break;
      }
      case "setWeekStatus": {
        progress.weeks[String(body.week)] = {
          completed: body.completed,
          completedAt: body.completed ? new Date().toISOString() : undefined,
        };
        break;
      }
      case "toggleBookmark": {
        const exists = progress.bookmarks.includes(body.questionId);
        progress.bookmarks = exists
          ? progress.bookmarks.filter((id) => id !== body.questionId)
          : [...progress.bookmarks, body.questionId];
        break;
      }
      case "saveModelTestAttempt": {
        progress.modelTestAttempts = [
          body.attempt,
          ...progress.modelTestAttempts.slice(0, 49),
        ];
        break;
      }
      case "logTyping": {
        const idx = progress.typingLogs.findIndex((l) => l.date === body.entry.date);
        if (idx >= 0) {
          progress.typingLogs[idx] = body.entry;
        } else {
          progress.typingLogs = [body.entry, ...progress.typingLogs.slice(0, 89)];
        }
        break;
      }
      case "updateSettings": {
        progress.settings = {
          ...progress.settings,
          ...body.settings,
        };
        break;
      }
      case "setBankModuleStatus": {
        progress.bankModules = progress.bankModules ?? {};
        progress.bankModules[body.slug] = {
          completed: body.completed,
          completedAt: body.completed ? new Date().toISOString() : undefined,
          autoMarked: Boolean(body.autoMarked),
          manuallyUnmarked: Boolean(body.manuallyUnmarked),
        };
        break;
      }
      case "toggleBankChecklist": {
        progress.bankChecklist = progress.bankChecklist ?? {};
        progress.bankChecklist[body.itemId] = Boolean(body.completed);
        break;
      }
      case "saveBankTestAttempt": {
        progress.bankTestAttempts = [
          body.attempt,
          ...(progress.bankTestAttempts ?? []).slice(0, 49),
        ];
        break;
      }
      case "toggleAnalysisTopic": {
        progress.analysisCompleted = progress.analysisCompleted ?? {};
        progress.analysisCompleted[body.topicId] = Boolean(body.completed);
        break;
      }
      default:
        return NextResponse.json({ error: "অজানা অ্যাকশন।" }, { status: 400 });
    }

    const saved = await saveProgress(progress);
    return NextResponse.json({ progress: saved });
  } catch (error) {
    return NextResponse.json(
      { error: "প্রগ্রেস আপডেট করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
