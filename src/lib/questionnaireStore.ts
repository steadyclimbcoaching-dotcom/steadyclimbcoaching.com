import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { questionnaireResponses, siteSections } from "@/lib/db/schema";
import { DEFAULT_QUESTIONNAIRE_CONFIG, normalizeConfig, type QuestionnaireConfig } from "@/lib/questionnaireConfig";

// Questions live in site_sections under this key, like pricing_config —
// one jsonb row, no migration when questions change.
const CONFIG_KEY = "questionnaire_config";

export async function getQuestionnaireConfig(): Promise<QuestionnaireConfig> {
  try {
    const [row] = await db.select().from(siteSections).where(eq(siteSections.key, CONFIG_KEY)).limit(1);
    return row ? normalizeConfig(row.content) : structuredClone(DEFAULT_QUESTIONNAIRE_CONFIG);
  } catch (err) {
    // The form must still work if this read fails.
    console.error("[questionnaire] config read failed — using defaults", err);
    return structuredClone(DEFAULT_QUESTIONNAIRE_CONFIG);
  }
}

export async function saveQuestionnaireConfig(config: QuestionnaireConfig): Promise<void> {
  const content = normalizeConfig(config);
  await db
    .insert(siteSections)
    .values({ key: CONFIG_KEY, content, visible: true, sortOrder: 0 })
    .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt: new Date() } });
}

export type QuestionnaireRow = typeof questionnaireResponses.$inferSelect;

// The current (latest) version in a response's edit chain.
export async function latestVersion(rootId: number): Promise<QuestionnaireRow | null> {
  const [row] = await db
    .select()
    .from(questionnaireResponses)
    .where(sql`coalesce(${questionnaireResponses.rootResponseId}, ${questionnaireResponses.id}) = ${rootId}`)
    .orderBy(sql`${questionnaireResponses.createdAt} desc, ${questionnaireResponses.id} desc`)
    .limit(1);
  return row ?? null;
}

// Every version in a chain, newest first.
export async function versionsOf(rootIds: number[]): Promise<QuestionnaireRow[]> {
  if (rootIds.length === 0) return [];
  return db
    .select()
    .from(questionnaireResponses)
    .where(inArray(sql`coalesce(${questionnaireResponses.rootResponseId}, ${questionnaireResponses.id})`, rootIds))
    .orderBy(sql`${questionnaireResponses.createdAt} desc, ${questionnaireResponses.id} desc`);
}

export const rootIdOf = (row: QuestionnaireRow) => row.rootResponseId ?? row.id;
