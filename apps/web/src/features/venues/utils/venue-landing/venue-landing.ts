export function landingAfterLogin(venueId: string) {
  return { to: '/venues/$venueId/rota', params: { venueId } } as const;
}

export function landingAfterCreatingVenue(venueId: string) {
  return { to: '/venues/$venueId', params: { venueId } } as const;
}
