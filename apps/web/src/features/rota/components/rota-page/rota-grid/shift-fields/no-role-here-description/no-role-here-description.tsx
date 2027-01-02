import { FieldDescription } from '@/shadcn/components/ui/field';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useNoRoleHereText } from './use-no-role-here-text';

interface NoRoleHereDescriptionProps {
  id: string;
  rotaRef: RotaRef;
  staffMemberName: string;
  canChooseOne: boolean;
}

export function NoRoleHereDescription({ id, rotaRef, staffMemberName, canChooseOne }: NoRoleHereDescriptionProps) {
  const { noRole, roleToChoose, roleToAdd } = useNoRoleHereText({ rotaRef, staffMemberName });

  return (
    <FieldDescription id={id}>
      {noRole} {canChooseOne ? roleToChoose : roleToAdd}
    </FieldDescription>
  );
}
