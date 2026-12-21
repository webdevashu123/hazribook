/**
 * PRD Section 2 Permission Matrix — enforced on the server for EVERY request.
 */
export type UserRole = 'owner' | 'munshi' | 'accountant';

export interface RolePermissions {
  canMarkAttendance: boolean;
  canViewRatesAndBalances: boolean;
  canAddWorker: boolean;
  canRecordMoney: boolean;
  canEditLockedEntries: boolean;
  canManageSettlements: boolean;
  canGenerateReports: boolean;
  canSoftDelete: boolean;
  canManageUsersAndSites: boolean;
  canViewAudit: boolean;
  canLockAttendanceDay: boolean;
}

export function getPermissions(role: UserRole, munshiCanViewRates = false): RolePermissions {
  switch (role) {
    case 'owner':
      return {
        canMarkAttendance: true,
        canViewRatesAndBalances: true,
        canAddWorker: true,
        canRecordMoney: true,
        canEditLockedEntries: true,
        canManageSettlements: true,
        canGenerateReports: true,
        canSoftDelete: true,
        canManageUsersAndSites: true,
        canViewAudit: true,
        canLockAttendanceDay: true,
      };
    case 'munshi':
      return {
        canMarkAttendance: true,
        canViewRatesAndBalances: munshiCanViewRates,
        canAddWorker: false, // Owner approves (or V2 request)
        canRecordMoney: false, // Owner/Accountant only
        canEditLockedEntries: false,
        canManageSettlements: false,
        canGenerateReports: true, // Own sites only
        canSoftDelete: false,
        canManageUsersAndSites: false,
        canViewAudit: false,
        canLockAttendanceDay: false,
      };
    case 'accountant':
      return {
        canMarkAttendance: false, // View only
        canViewRatesAndBalances: true,
        canAddWorker: true,
        canRecordMoney: true,
        canEditLockedEntries: false,
        canManageSettlements: true,
        canGenerateReports: true,
        canSoftDelete: false,
        canManageUsersAndSites: false,
        canViewAudit: true,
        canLockAttendanceDay: false,
      };
  }
}
