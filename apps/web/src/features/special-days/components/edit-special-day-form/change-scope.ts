export const changeScope = { everyYear: 'everyYear', oneYear: 'oneYear' } as const;
export type ChangeScope = (typeof changeScope)[keyof typeof changeScope];
export const changeScopes = Object.values(changeScope);
