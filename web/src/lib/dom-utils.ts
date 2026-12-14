/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
export function applyFaviconToDom(url: string) {
  if (typeof document === 'undefined' || !url) return
  try {
    const next = new URL(url, window.location.href).href
    const existing =
      document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')
    if (existing.length === 1 && existing[0].href === next) return
    const link = document.createElement('link')
    link.rel = 'icon'
    link.href = url
    existing.forEach((l) => l.remove())
    document.head.appendChild(link)
  } catch {
    // Ignore malformed URLs
  }
}

export function applyPageTitleToDom(title: string) {
  document.title = title
  const metaTitle =
    document.querySelector<HTMLMetaElement>('meta[name="title"]')
  if (metaTitle) metaTitle.content = title
}

export function clearHomepageMetadata() {
  document.head.querySelectorAll('[data-home]').forEach((tag) => tag.remove())
}

export function applySystemTitleToDom(name: string) {
  const title =
    window.location.pathname === '/'
      ? document.querySelector<HTMLMetaElement>(
          'meta[data-home][property="og:title"]'
        )?.content || name
      : name
  applyPageTitleToDom(title)
}
