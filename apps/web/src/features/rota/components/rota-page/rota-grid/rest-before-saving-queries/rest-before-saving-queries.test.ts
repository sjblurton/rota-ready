import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { replaceRoleEverywhere } from '@/features/staff-members/queries/role-queries/role-queries';
import { restBeforeSavingQuery } from './rest-before-saving-queries';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

const venueId = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';
const departmentId = '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11';
const asked = restBeforeSavingQuery({ venueId, departmentId, weekStart: '2026-11-16' }, null);

describe('when the Venue forgets its Rotas after a Shift form has asked about rest', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient();
    queryClient.setQueryData(asked.queryKey, { restWarnings: [] });
    forgetRotas(queryClient, venueId);
  });

  it('marks the answer as out of date', () => {
    expect(queryClient.getQueryState(asked.queryKey)?.isInvalidated).toBe(true);
  });
});

describe('when the Owner renames a Role after a Shift form has asked about rest', () => {
  const chef = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', name: 'Chef', departmentId };
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient();
    queryClient.setQueryData(asked.queryKey, { restWarnings: [] });
  });

  it('renames it without failing', () => {
    expect(() =>
      replaceRoleEverywhere(queryClient, { venueId, replacedId: chef.id, replacement: { ...chef, name: 'Cook' } }),
    ).not.toThrow();
  });
});
