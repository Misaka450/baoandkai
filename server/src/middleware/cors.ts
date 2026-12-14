import { Context, Next } from 'hono';

function getAllowedOrigins(): string[] {
    const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

    if (process.env.NODE_ENV === 'production' && allowedOrigins.includes('*')) {
        throw new Error('生产环境 ALLOWED_ORIGINS 不允许包含通配符 *');
    }

    return allowedOrigins;
}

/** 在服务启动时校验 CORS 配置，避免生产环境以通配来源运行。 */
export function assertCorsConfiguration(): void {
    getAllowedOrigins();
}

export async function corsMiddleware(c: Context, next: Next) {
    const origin = c.req.header('Origin');
    const allowedOrigins = getAllowedOrigins();
    
    let corsOrigin = '';
    if (origin && allowedOrigins.length > 0) {
        if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
            corsOrigin = origin;
        }
    }
    if (!corsOrigin && process.env.NODE_ENV !== 'production') {
        corsOrigin = origin || '*';
    }

    if (c.req.method === 'OPTIONS') {
        const headers: Record<string, string> = {
            'Access-Control-Allow-Origin': corsOrigin,
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CSRF-Token',
            'Access-Control-Max-Age': '7200', // 预检请求缓存 2 小时（比默认 24 小时更安全）
            'Access-Control-Allow-Credentials': 'true',
            'Vary': 'Origin',
        };
        return new Response(null, {
            status: 204,
            headers,
        });
    }

    await next();

    if (corsOrigin) {
        c.res.headers.set('Access-Control-Allow-Origin', corsOrigin);
        c.res.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        c.res.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CSRF-Token');
        c.res.headers.set('Access-Control-Allow-Credentials', 'true');
        c.res.headers.set('Vary', 'Origin');
    }

    return undefined;
}
