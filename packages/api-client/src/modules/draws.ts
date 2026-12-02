import type {
  GetDrawResponse,
  GetResultDetailResponse,
  ListActiveDrawsResponse,
  ListPastResultsRequest,
  ListPastResultsResponse,
  PublicProduct,
} from '@surewina/types';
import type { ApiClient } from '../client.js';

export class DrawsModule {
  constructor(private readonly client: ApiClient) {}

  // With a state: only that state's draws (and any national draws).
  async listActive(stateCode?: string): Promise<ListActiveDrawsResponse> {
    return this.client.get<ListActiveDrawsResponse>('/draws/active', {
      skipAuth: true,
      query: stateCode ? { state: stateCode } : undefined,
    });
  }

  // The live games, their prize categories and draw times.
  async products(): Promise<{ products: PublicProduct[] }> {
    return this.client.get('/products', { skipAuth: true });
  }

  // The states buyers choose from. perState false: draws are national.
  async states(): Promise<{ perState: boolean; states: Array<{ stateCode: string; name: string }> }> {
    return this.client.get('/draws/states', { skipAuth: true });
  }

  async getById(drawCode: string): Promise<GetDrawResponse> {
    return this.client.get<GetDrawResponse>(
      `/draws/${encodeURIComponent(drawCode)}`,
      { skipAuth: true },
    );
  }

  async listResults(
    req?: ListPastResultsRequest,
  ): Promise<ListPastResultsResponse> {
    return this.client.get<ListPastResultsResponse>('/results', {
      skipAuth: true,
      query: {
        page: req?.page,
        pageSize: req?.pageSize,
        drawType: req?.drawType,
        fromDate: req?.fromDate,
        toDate: req?.toDate,
        state: req?.state,
      },
    });
  }

  async getResultDetail(drawCode: string): Promise<GetResultDetailResponse> {
    return this.client.get<GetResultDetailResponse>(
      `/results/${encodeURIComponent(drawCode)}`,
      { skipAuth: true },
    );
  }
}