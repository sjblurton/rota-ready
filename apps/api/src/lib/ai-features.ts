import { anthropicAnswerModel, DEFAULT_DRAFT_MODEL, type AnswerModel } from '#src/lib/answer-model.js';

interface AiFeatureEnvironment {
  ANTHROPIC_API_KEY?: string | undefined;
  ANTHROPIC_BASE_URL?: string | undefined;
  DRAFT_ENABLED?: string | undefined;
  DRAFT_MODEL?: string | undefined;
}

interface AiFeatures {
  answerModel: AnswerModel | null;
  draftEnabled: boolean;
  startupLines: string[];
}

function routedVia(baseUrl: string | undefined) {
  return baseUrl && URL.canParse(baseUrl) ? `, via ${new URL(baseUrl).host}` : '';
}

function draftLine(isDraftEnabled: boolean, answerModel: AnswerModel | null, baseUrl: string | undefined) {
  if (!isDraftEnabled) {
    return `Draft with AI: off (DRAFT_ENABLED isn't "true")`;
  }
  if (!answerModel) {
    return `Draft with AI: off (ANTHROPIC_API_KEY isn't set)`;
  }
  return `Draft with AI: on for Preview Venues (model ${answerModel.draftModel}${routedVia(baseUrl)})`;
}

export function aiFeaturesFrom(environment: AiFeatureEnvironment): AiFeatures {
  const apiKey = environment.ANTHROPIC_API_KEY;
  const answerModel = apiKey
    ? anthropicAnswerModel({
        apiKey,
        draftModel: environment.DRAFT_MODEL ?? DEFAULT_DRAFT_MODEL,
        baseURL: environment.ANTHROPIC_BASE_URL,
      })
    : null;
  const isDraftEnabled = environment.DRAFT_ENABLED === 'true';
  return {
    answerModel,
    draftEnabled: isDraftEnabled,
    startupLines: [draftLine(isDraftEnabled, answerModel, environment.ANTHROPIC_BASE_URL)],
  };
}
