export const rotaNews = { published: 'published', updated: 'updated' } as const;

export interface NotifiedWeek {
  news: keyof typeof rotaNews;
  venueName: string;
  weekStart: string;
}
