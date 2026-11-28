import { z } from 'zod';

export const displayNameSchema = z.object({
  displayName: z.string().trim().min(2, 'Display name must contain at least 2 characters.').max(100, 'Display name must be 100 characters or less.'),
});

const organizationSlug = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

export const organizationSchema = z.object({
  organizationName: z.string().trim().min(2, 'Organization name must contain at least 2 characters.').max(120, 'Organization name must be 120 characters or less.'),
}).refine(({ organizationName }) => organizationSlug(organizationName).length > 0, {
  path: ['organizationName'],
  message: 'Use at least one letter or number in the organization name.',
});

export const workspaceSchema = z.object({
  workspaceName: z.string().trim().min(2, 'Workspace name must contain at least 2 characters.').max(120, 'Workspace name must be 120 characters or less.'),
}).refine(({ workspaceName }) => organizationSlug(workspaceName).length > 0, {
  path: ['workspaceName'],
  message: 'Use at least one letter or number in the workspace name.',
});

export type DisplayNameValues = z.infer<typeof displayNameSchema>;
export type OrganizationValues = z.infer<typeof organizationSchema>;
export type WorkspaceValues = z.infer<typeof workspaceSchema>;
