import { departmentFormHours } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { choiceHoursShown, type ChoiceHoursShown, type ChoiceStyle } from './choice-hours-shown';
import type { DepartmentHoursChoice } from './use-hours-of-each-choice';

describe('choiceHoursShown', () => {
  let hoursOfEachChoice: Record<DepartmentHoursChoice, string>;
  let choice: DepartmentHoursChoice;
  let style: ChoiceStyle;
  let shown: ChoiceHoursShown;

  beforeEach(() => {
    hoursOfEachChoice = {
      [departmentFormHours.sameAsEveryDepartment]: '09:00 to 17:00',
      [departmentFormHours.usual]: 'Closed',
      [departmentFormHours.closed]: '',
      [departmentFormHours.open]: '10:00 to 14:00',
    };
    choice = departmentFormHours.open;
    style = 'summary';
  });

  function compute() {
    shown = choiceHoursShown(choice, style, hoursOfEachChoice);
  }

  describe('when the summary is of the choice to open with its own hours', () => {
    beforeEach(compute);

    it('shows only those hours', () => {
      expect(shown).toEqual({ onlyHours: true, hours: '10:00 to 14:00' });
    });
  });

  describe('when the summary is of the choice to open and no own hours are chosen yet', () => {
    beforeEach(() => {
      hoursOfEachChoice[departmentFormHours.open] = '';
      compute();
    });

    it('shows the label with no hours', () => {
      expect(shown).toEqual({ onlyHours: false, hours: '' });
    });
  });

  describe('when the option is the choice to open with its own hours', () => {
    beforeEach(() => {
      style = 'option';
      compute();
    });

    it('shows the label with those hours', () => {
      expect(shown).toEqual({ onlyHours: false, hours: '10:00 to 14:00' });
    });
  });

  describe('when the summary is of the usual hours', () => {
    beforeEach(() => {
      choice = departmentFormHours.usual;
      compute();
    });

    it('shows the label with the usual hours', () => {
      expect(shown).toEqual({ onlyHours: false, hours: 'Closed' });
    });
  });

  describe('when the choice is closed', () => {
    beforeEach(() => {
      choice = departmentFormHours.closed;
      compute();
    });

    it('has no hours to show', () => {
      expect(shown).toEqual({ onlyHours: false, hours: '' });
    });
  });
});
