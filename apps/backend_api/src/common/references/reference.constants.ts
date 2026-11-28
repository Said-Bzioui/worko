export const REFERENCE_PREFIXES = {
  organization: 'org_',
  workspace: 'ws_',
  project: 'prj_',
  team: 'team_',
  component: 'cmp_',
  version: 'ver_',
  board: 'brd_',
  sprint: 'spr_',
} as const;

export type ReferenceKind = keyof typeof REFERENCE_PREFIXES;
export const REFERENCE_PATTERN = /^[a-z]+_[0-9a-f]{32}$/;
