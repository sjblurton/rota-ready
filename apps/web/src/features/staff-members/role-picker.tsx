import { roleNameKey, ROLE_NAME_MAX_LENGTH } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAddRole } from '@/features/staff-members/role-mutations';
import { rolesQuery } from '@/features/staff-members/role-queries';
import { cn } from '@/lib/utils';

interface RolePickerProps {
  venueId: string;
  id: string;
  roleId: string;
  onChange: (roleId: string) => void;
  invalid: boolean;
  describedBy: string;
}

export function RolePicker({ venueId, id, roleId, onChange, invalid, describedBy }: RolePickerProps) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const chosen = roles.find((role) => role.id === roleId);
  const typed = search.trim();
  const typedKey = roleNameKey(typed);
  const matching = roles.filter((role) => roleNameKey(role.name).includes(typedKey));
  const canAdd =
    typed.length > 0 &&
    typed.length <= ROLE_NAME_MAX_LENGTH &&
    !roles.some((role) => roleNameKey(role.name) === typedKey);

  function choose(chosenId: string) {
    onChange(chosenId);
    setSearch('');
    setOpen(false);
  }

  const addRole = useAddRole(venueId, { onSuccess: (role) => choose(role.id) });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className="w-full justify-between font-normal"
        >
          <span className={cn(!chosen && 'text-muted-foreground')}>
            {chosen ? chosen.name : t('staff.rolePicker.placeholder')}
          </span>
          <ChevronsUpDown aria-hidden="true" className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={t('staff.rolePicker.search')}
            aria-label={t('staff.rolePicker.search')}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>{t('staff.rolePicker.empty')}</CommandEmpty>
            <CommandGroup>
              {matching.map((role) => (
                <CommandItem key={role.id} value={role.id} onSelect={() => choose(role.id)}>
                  <Check aria-hidden="true" className={cn(role.id === roleId ? 'opacity-100' : 'opacity-0')} />
                  {role.name}
                </CommandItem>
              ))}
              {canAdd && (
                <CommandItem
                  value={`add ${typed}`}
                  disabled={addRole.isPending}
                  onSelect={() => addRole.mutate({ name: typed })}
                >
                  <Plus aria-hidden="true" />
                  {t('staff.rolePicker.add', { name: typed })}
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
