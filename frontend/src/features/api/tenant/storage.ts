import type { TenantBuilder } from './base';
import type {
  CreateDownloadUrlInput,
  CreateUploadUrlInput,
  SignedDownloadUrl,
  SignedUploadUrl,
} from './types/storage';

export const storageEndpoints = (builder: TenantBuilder) => ({
  createUploadUrl: builder.mutation<SignedUploadUrl, CreateUploadUrlInput>({
    query: (body) => ({
      url: '/v1/tenant/storage/upload-url',
      method: 'POST',
      body,
    }),
  }),
  createDownloadUrl: builder.mutation<
    SignedDownloadUrl,
    CreateDownloadUrlInput
  >({
    query: (body) => ({
      url: '/v1/tenant/storage/download-url',
      method: 'POST',
      body,
    }),
  }),
});
