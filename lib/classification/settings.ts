import "server-only";

import { createAnthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";

export const DEFAULT_CLASSIFIER_MODEL = "claude-haiku-5-5";
export const DEFAULT_MIN_CONFIDENCE = 0.8;

export type ClassifierSettings = { modelId: string; minConfidence: number };

function minConfidenceFrom(value: string | undefined): number {
  // Blank counts as unset: Number("") is 0, which would auto-assign every answer.
  if (!value?.trim()) return DEFAULT_MIN_CONFIDENCE;

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    throw new Error("CLASSIFIER_MIN_CONFIDENCE must be a number between 0 and 1");
  }
  return parsed;
}

export function getClassifierSettings(): ClassifierSettings {
  return {
    modelId: process.env.CLASSIFIER_MODEL || DEFAULT_CLASSIFIER_MODEL,
    minConfidence: minConfidenceFrom(process.env.CLASSIFIER_MIN_CONFIDENCE),
  };
}

export function createClassifierModel(modelId: string): LanguageModel {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }
  return createAnthropic({ apiKey })(modelId);
}
