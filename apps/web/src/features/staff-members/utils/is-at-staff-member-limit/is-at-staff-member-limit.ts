import { planAllows, type Plan } from '@rota-ready/shared';

export function isAtStaffMemberLimit(staffMembers: unknown[], plan: Plan) {
  return staffMembers.length >= planAllows[plan].staffMemberLimit;
}
