import { staffLinkRotaPathSchema, staffLinkRotaSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getStaffLinkRotaContract = contract({
  method: 'get',
  path: '/api/staff-links/{token}/departments/{departmentId}/rotas/{weekStart}',
  access: 'staffLink',
  summary: "Show a Staff Member a Department's whole Rota for a Week, through their Staff Link",
  description:
    "Needs no sign-in: the token is the Staff Link. Colleagues' names, Roles and Shifts as staff were last told them, with closed days and Bank Holidays. It holds no phone number, email, hours, note, Shift Response or Cover Request. A Week that isn't Published answers with status \"draft\" and nothing else. A Department the Staff Member doesn't work in, and a Week before this one, are not found.",
  params: staffLinkRotaPathSchema,
  response: { status: 200, schema: staffLinkRotaSchema },
  errors: { not_found: 404 },
});
