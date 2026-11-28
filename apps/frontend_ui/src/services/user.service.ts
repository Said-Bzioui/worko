import { apiClient } from '@/lib/api-client';

interface ApiEnvelope<T> {
  data: T;
  statusCode: number;
  message: string;
}

export class UserService {
  async updateName(name: string): Promise<void> {
    await apiClient.patch<ApiEnvelope<unknown>>('/users/me', { name });
  }
}

export const userService = new UserService();
