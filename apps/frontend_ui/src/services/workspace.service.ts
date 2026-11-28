import { apiClient } from '@/lib/api-client';

export interface Workspace {
  id: string;
  ref: string;
  name: string;
  slug: string;
  timezone: string;
  _count: { members: number; teams: number; projects: number };
}

interface ApiEnvelope<T> {
  data: T;
  statusCode: number;
  message: string;
}

interface WorkspacePage {
  items: Workspace[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export class WorkspaceService {
  async listForOrganization(orgRef: string): Promise<Workspace[]> {
    const result = await apiClient.get<ApiEnvelope<WorkspacePage>>(
      `/orgs/${encodeURIComponent(orgRef)}/workspaces?page=1&limit=100`,
    );
    return result.data.items;
  }

  async create(orgRef: string, name: string, slug: string): Promise<Workspace> {
    const result = await apiClient.post<ApiEnvelope<Workspace>>(
      `/orgs/${encodeURIComponent(orgRef)}/workspaces`,
      { name, slug, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' },
    );
    return result.data;
  }
}

export const workspaceService = new WorkspaceService();
