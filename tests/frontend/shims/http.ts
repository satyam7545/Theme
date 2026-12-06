import { vi } from 'vitest';

const http = {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
};

export function httpErrorToHuman(error: any): string {
    return error?.message || 'An unexpected error occurred.';
}

export default http;
