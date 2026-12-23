import { useEffect } from 'react';

export interface UseSeoOptions {
  title: string;
  description: string;
  path: string;
  jsonLd?: unknown;
  noindex?: boolean;
}

const CANONICAL_ORIGIN = 'https://michielo.com';

function upsertMeta(selector: string, attributes: Record<string, string>): void {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    for (const [name, value] of Object.entries(attributes)) {
      element.setAttribute(name, value);
    }
    document.head.appendChild(element);
  }
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
}

function upsertCanonical(href: string): void {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', 'canonical');
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

export function useSeo({ title, description, path, jsonLd, noindex }: UseSeoOptions): void {
  useEffect(() => {
    const canonicalUrl = path === '/' ? CANONICAL_ORIGIN : `${CANONICAL_ORIGIN}${path}`;

    document.title = title;
    upsertMeta('meta[name="description"]', { name: 'description', content: description });
    upsertCanonical(canonicalUrl);
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title });
    upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description });
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title });
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: description });

    const robots = document.head.querySelector('meta[name="robots"]');
    if (noindex) {
      upsertMeta('meta[name="robots"]', { name: 'robots', content: 'noindex' });
    } else if (robots) {
      robots.remove();
    }

    const existingJsonLd = document.head.querySelector('script#page-jsonld');
    if (jsonLd !== undefined) {
      let script = existingJsonLd as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.setAttribute('type', 'application/ld+json');
        script.setAttribute('id', 'page-jsonld');
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(jsonLd);
    } else if (existingJsonLd) {
      existingJsonLd.remove();
    }
  }, [title, description, path, jsonLd, noindex]);
}
