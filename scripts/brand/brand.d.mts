import type { Plugin } from 'vite';

export interface BrandOptions {
  /** One file sent to somebody: the logo is there and leads nowhere. */
  readonly offline?: boolean;
  /** Rules for a page whose own source is not in this repository. */
  readonly css?: string;
}

export function brandBar(options?: Pick<BrandOptions, 'offline'>): string;
export function brandPage(html: string, options?: BrandOptions): string;
export function brand(options?: BrandOptions): Plugin;
