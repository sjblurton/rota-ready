import { beforeEach, describe, expect, it } from 'vitest';
import { aiFeaturesFrom } from '#src/lib/ai-features.js';

const SECRET_KEY = 'sk-ant-api03-very-secret-value';

describe('aiFeaturesFrom', () => {
  let features: ReturnType<typeof aiFeaturesFrom>;

  describe('when Draft with AI is enabled and the key is set', () => {
    beforeEach(() => {
      features = aiFeaturesFrom({ DRAFT_ENABLED: 'true', ANTHROPIC_API_KEY: SECRET_KEY });
    });

    it('says Draft with AI is on with the default model', () => {
      expect(features.startupLines).toEqual(['Draft with AI: on for Preview Venues (model claude-sonnet-5-5)']);
    });

    it('gives the app a model and turns the feature on', () => {
      expect({ model: features.answerModel?.draftModel, enabled: features.draftEnabled }).toEqual({
        model: 'claude-sonnet-5-5',
        enabled: true,
      });
    });

    it('logs no part of the key', () => {
      expect(features.startupLines.join('\n')).not.toContain('sk-ant');
    });
  });

  describe('when DRAFT_MODEL names another model', () => {
    beforeEach(() => {
      features = aiFeaturesFrom({ DRAFT_ENABLED: 'true', ANTHROPIC_API_KEY: SECRET_KEY, DRAFT_MODEL: 'claude-test-9' });
    });

    it('names that model', () => {
      expect(features.startupLines).toEqual(['Draft with AI: on for Preview Venues (model claude-test-9)']);
    });
  });

  describe('when ANTHROPIC_BASE_URL points at a proxy with a path and credentials', () => {
    beforeEach(() => {
      features = aiFeaturesFrom({
        DRAFT_ENABLED: 'true',
        ANTHROPIC_API_KEY: SECRET_KEY,
        ANTHROPIC_BASE_URL: 'http://user:hunter2@127.0.0.1:8787/v1',
      });
    });

    it('names only the host', () => {
      expect(features.startupLines).toEqual([
        'Draft with AI: on for Preview Venues (model claude-sonnet-5-5, via 127.0.0.1:8787)',
      ]);
    });
  });

  describe('when DRAFT_ENABLED is not "true"', () => {
    beforeEach(() => {
      features = aiFeaturesFrom({ DRAFT_ENABLED: 'yes', ANTHROPIC_API_KEY: SECRET_KEY });
    });

    it('says why it is off', () => {
      expect(features.startupLines).toEqual([`Draft with AI: off (DRAFT_ENABLED isn't "true")`]);
    });

    it('turns the feature off in the app', () => {
      expect(features.draftEnabled).toBe(false);
    });

    it('logs no part of the key', () => {
      expect(features.startupLines.join('\n')).not.toContain('sk-ant');
    });
  });

  describe('when the key is not set', () => {
    beforeEach(() => {
      features = aiFeaturesFrom({ DRAFT_ENABLED: 'true' });
    });

    it('says why it is off', () => {
      expect(features.startupLines).toEqual(["Draft with AI: off (ANTHROPIC_API_KEY isn't set)"]);
    });

    it('gives the app no model', () => {
      expect(features.answerModel).toBeNull();
    });
  });

  describe('when the key is empty and Draft with AI is not enabled', () => {
    beforeEach(() => {
      features = aiFeaturesFrom({ ANTHROPIC_API_KEY: '' });
    });

    it('gives the first reason only', () => {
      expect(features.startupLines).toEqual([`Draft with AI: off (DRAFT_ENABLED isn't "true")`]);
    });
  });
});
