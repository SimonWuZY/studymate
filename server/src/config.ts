const DEFAULT_ORIGINS = ['http://localhost:7100', 'http://localhost:8081'];

export function getAllowedOrigins(): string[] {
  const configured = process.env.ALLOWED_ORIGINS;
  if (!configured) return DEFAULT_ORIGINS;

  return configured
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function getPort(): number {
  const rawPort = process.env.PORT ?? '3001';
  const port = Number(rawPort);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`无效的 PORT：${rawPort}`);
  }

  return port;
}
