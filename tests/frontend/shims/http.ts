import { vi } from 'vitest';

const http = {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
};

export default http;
