import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./tests/frontend/setup.ts'],
    },
    resolve: {
        alias: {
            '@fortawesome/react-fontawesome': path.resolve(__dirname, 'tests/frontend/shims/fontawesome.tsx'),
            '@fortawesome/free-solid-svg-icons': path.resolve(__dirname, 'tests/frontend/shims/fontawesome.tsx'),
            '@/api/http': path.resolve(__dirname, 'tests/frontend/shims/http.ts'),
            '@/state/server': path.resolve(__dirname, 'tests/frontend/shims/serverState.ts'),
            '@': path.resolve(__dirname, 'overlay/resources/scripts'),
        },
    },
});
