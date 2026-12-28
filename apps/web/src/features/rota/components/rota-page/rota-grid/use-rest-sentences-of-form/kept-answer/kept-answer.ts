type ForStaffMember = { staffMemberId: string };

export type KeptAnswer<Answer> = { request: ForStaffMember; answer: Answer };

type KeptAnswerArguments<Answer> = {
  kept: KeptAnswer<Answer> | null;
  request: ForStaffMember | null;
  answer: Answer | undefined;
};

export function keptAnswer<Answer>({ kept, request, answer }: KeptAnswerArguments<Answer>): KeptAnswer<Answer> | null {
  if (!request) {
    return null;
  }
  if (answer !== undefined) {
    return kept?.answer === answer ? kept : { request, answer };
  }
  return kept?.request.staffMemberId === request.staffMemberId ? kept : null;
}
