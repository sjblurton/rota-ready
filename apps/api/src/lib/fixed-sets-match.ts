import type {
  BankHolidayArea,
  DepartmentAccessLevel,
  ErrorKind,
  ErrorSource,
  MemberRole,
  Plan,
  RotaStatus,
  ShiftResponse,
  UsageKind,
} from '@rota-ready/shared';
import type * as database from '#src/generated/prisma/enums.js';

type OnOneSideOnly<Database, Shared> = Exclude<Database, Shared> | Exclude<Shared, Database>;
type Nothing<Difference extends never> = Difference;

type SetsOnlyTheDatabaseUses = 'DraftOutcome' | 'RotaHistoryKind';
type ShiftResponseOnlyTheDatabaseHas = 'declined';

type Differences = {
  BankHolidayArea: Nothing<OnOneSideOnly<database.BankHolidayArea, BankHolidayArea>>;
  DepartmentAccessLevel: Nothing<OnOneSideOnly<database.DepartmentAccessLevel, DepartmentAccessLevel>>;
  ErrorKind: Nothing<OnOneSideOnly<database.ErrorKind, ErrorKind>>;
  ErrorSource: Nothing<OnOneSideOnly<database.ErrorSource, ErrorSource>>;
  MemberRole: Nothing<OnOneSideOnly<database.MemberRole, MemberRole>>;
  Plan: Nothing<OnOneSideOnly<database.Plan, Plan>>;
  RotaStatus: Nothing<OnOneSideOnly<database.RotaStatus, RotaStatus>>;
  ShiftResponse: Nothing<
    OnOneSideOnly<Exclude<database.ShiftResponse, ShiftResponseOnlyTheDatabaseHas>, ShiftResponse>
  >;
  UsageKind: Nothing<OnOneSideOnly<database.UsageKind, UsageKind>>;
};

type SetsNotCompared = Exclude<keyof typeof database, keyof Differences | SetsOnlyTheDatabaseUses>;

export type EveryDatabaseSetIsAccountedFor = Nothing<SetsNotCompared>;
