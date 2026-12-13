export interface DraftSettings {
  draftsPerMonth: number;
  draftsPerTenMinutes: number;
  proposalsPerDraft: number;
}

export const defaultDraftSettings: DraftSettings = {
  draftsPerMonth: 20,
  draftsPerTenMinutes: 5,
  proposalsPerDraft: 300,
};
