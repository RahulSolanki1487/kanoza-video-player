import type { PublicUrlSource, SignedUrlIssuer, UrlResolver } from './types.js';

export class PublicUrlResolver implements UrlResolver {
  constructor(private readonly source: PublicUrlSource) {}
  async resolve(key: string) {
    return { url: this.source.publicUrl(key), expiresAt: null };
  }
}

export class SignedUrlResolver implements UrlResolver {
  constructor(
    private readonly issuer: SignedUrlIssuer,
    private readonly ttlSeconds: number,
  ) {}
  async resolve(key: string) {
    const { url, expiresAt } = await this.issuer.sign(key, this.ttlSeconds);
    return { url, expiresAt };
  }
}
