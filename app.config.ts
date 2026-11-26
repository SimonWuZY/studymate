import type { ConfigContext, ExpoConfig } from 'expo/config';

type AppVariant = 'development' | 'preview' | 'production';

function assertPublicBackend(variant: AppVariant): void {
  if (variant === 'development') return;
  const value = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!value) {
    throw new Error(
      `${variant} 构建缺少 EXPO_PUBLIC_API_URL。请先在 Expo Services 的 ${variant} 环境中配置公开 HTTPS 后端地址。`,
    );
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('EXPO_PUBLIC_API_URL 必须是完整 URL，例如 https://api.example.com。');
  }
  const localHosts = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0']);
  if (url.protocol !== 'https:' || localHosts.has(url.hostname)) {
    throw new Error('第三方安装包必须使用公开的 HTTPS 后端地址，不能使用 localhost 或 HTTP。');
  }
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const requestedVariant = process.env.APP_VARIANT ?? 'development';
  const variant: AppVariant = ['preview', 'production'].includes(requestedVariant)
    ? (requestedVariant as AppVariant)
    : 'development';
  assertPublicBackend(variant);

  return {
    ...config,
    name: '小芽学习',
    slug: 'sprout-study-app',
    ios: {
      ...config.ios,
      buildNumber: config.ios?.buildNumber ?? '1',
    },
    android: {
      ...config.android,
      versionCode: config.android?.versionCode ?? 1,
    },
    extra: {
      ...config.extra,
      appVariant: variant,
    },
  };
};
