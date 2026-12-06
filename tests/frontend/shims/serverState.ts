import { vi } from 'vitest';

interface MockServerState {
    server: { data: { id: string; uuid: string; name: string } };
    status: { value: string };
    socket: { instance: { send: ReturnType<typeof vi.fn> } | null };
}

export const ServerContext = {
    useStoreState: <T,>(selector: (state: MockServerState) => T): T =>
        selector({
            server: { data: { id: '3da9891e', uuid: 'srv-1234-uuid', name: 'McNerds SMP' } },
            status: { value: 'running' },
            socket: { instance: { send: vi.fn() } },
        }),
};
