import { afterEach, describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';
import { assertCorsConfiguration, corsMiddleware } from './cors.js';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('生产环境 CORS 配置', () => {
    it('ALLOWED_ORIGINS 包含 * 时拒绝启动配置', () => {
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('ALLOWED_ORIGINS', 'https://bbkk.example, *');

        expect(() => assertCorsConfiguration()).toThrow('不允许包含通配符');
    });

    it('保留具体来源白名单并拒绝未列出的来源', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('ALLOWED_ORIGINS', 'https://bbkk.example, https://partner.example');
        assertCorsConfiguration();

        const app = new Hono();
        app.use('*', corsMiddleware);
        app.get('/resource', c => c.text('ok'));

        const allowed = await app.request('/resource', {
            headers: { Origin: 'https://partner.example' },
        });
        const rejected = await app.request('/resource', {
            headers: { Origin: 'https://untrusted.example' },
        });

        expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe('https://partner.example');
        expect(rejected.headers.get('Access-Control-Allow-Origin')).toBeNull();
    });
});
