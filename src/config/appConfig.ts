export const APP_CONFIG = {
  appName: 'Osela',
  appVersion: '1.0.0',
  defaultDomain: (import.meta.env?.VITE_APP_DOMAIN as string) || 'osela.id',
  get baseUrl(): string {
    return `https://${this.defaultDomain}`;
  },
  formatShortUrl(slug: string): string {
    return `https://${this.defaultDomain}/${slug}`;
  }
};
