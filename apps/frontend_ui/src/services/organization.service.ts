import { apiClient } from '@/lib/api-client';

export interface Organization {
  id: string;
  ref: string;
  name: string;
  slug: string;
  roleKeys: string[];
  _count: { members: number; workspaces: number };
}

interface ApiEnvelope<T> {
  data: T;
  statusCode: number;
  message: string;
}

interface OrganizationPage {
  items: Organization[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export class OrganizationService {
  async listMine(): Promise<Organization[]> {
    const result = await apiClient.get<ApiEnvelope<OrganizationPage>>('/orgs?page=1&limit=100');
    return result.data.items;
  }

  async create(name: string, slug: string): Promise<Organization> {
    const result = await apiClient.post<ApiEnvelope<Organization>>('/orgs', { name, slug });
    return result.data;
  }
}

export const organizationService = new OrganizationService();
