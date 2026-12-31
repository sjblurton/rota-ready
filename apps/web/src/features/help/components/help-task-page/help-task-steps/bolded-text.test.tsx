import { isValidElement } from 'react';
import { describe, expect, it } from 'vitest';
import { BoldedText } from './bolded-text';

describe('when a step bolds the same words twice', () => {
  const parts = BoldedText({ text: 'Click **Save**, then click **Save**.' });

  it('gives each bold part its own key', () => {
    const keys = parts.filter(isValidElement).map(({ key }) => key);

    expect(new Set(keys).size).toBe(2);
  });
});
