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
import { readFileSync } from 'node:fs'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { applySystemTitleToDom } from '@/lib/dom-utils'

const template = readFileSync('index.html', 'utf8')
const originalHead = document.head.innerHTML
const originalUrl = window.location.href

beforeEach(() => {
  document.head.innerHTML = new DOMParser().parseFromString(
    template,
    'text/html'
  ).head.innerHTML
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  document.head.innerHTML = originalHead
  window.history.replaceState(null, '', originalUrl)
})

describe('system branding titles', () => {
  it('keeps the template homepage title when cached branding is applied', () => {
    const homepageTitle = document.title

    applySystemTitleToDom('Cached site name')

    expect(document.title).toBe(homepageTitle)
    expect(
      document.querySelector<HTMLMetaElement>('meta[name="title"]')?.content
    ).toBe(homepageTitle)
  })

  it('keeps the homepage title when branding resolves after navigation back home', async () => {
    const homepageTitle = document.title
    window.history.replaceState(null, '', '/pricing')
    applySystemTitleToDom('Current site name')
    const refresh = Promise.resolve('Refreshed site name').then(
      applySystemTitleToDom
    )
    window.history.replaceState(null, '', '/?aff=example#features')

    await refresh

    expect(document.title).toBe(homepageTitle)
    expect(
      document.querySelector<HTMLMetaElement>('meta[name="title"]')?.content
    ).toBe(homepageTitle)
  })

  it('uses the configured site title outside the homepage', () => {
    window.history.replaceState(null, '', '/pricing')

    applySystemTitleToDom('Configured site name')

    expect(document.title).toBe('Configured site name')
    expect(
      document.querySelector<HTMLMetaElement>('meta[name="title"]')?.content
    ).toBe('Configured site name')
  })
})

describe('document language', () => {
  it('uses browser language tags when switching between supported languages', async () => {
    const originalLanguage = document.documentElement.lang
    const { default: i18n } = await import('@/i18n/config')
    const previous = i18n.language
    try {
      await i18n.changeLanguage('zhCN')
      expect(document.documentElement.lang).toBe('zh-CN')
      await i18n.changeLanguage('en')
      expect(document.documentElement.lang).toBe('en')
    } finally {
      await i18n.changeLanguage(previous)
      document.documentElement.lang = originalLanguage
      localStorage.removeItem('i18nextLng')
    }
  })
})

describe('static SEO assets', () => {
  it('provides the requested SEO and verification tags exactly once in the initial HTML', () => {
    const title = '奇流API（QiLiu）- AI 大模型 API 聚合与中转平台'
    const description =
      '奇流API（QiLiu）是面向开发者的 AI 大模型 API 聚合与中转平台，通过统一接口接入多家大模型服务，支持应用开发、编程工具接入与用量管理，让 AI 应用开发更简单。'
    const meta = {
      title,
      description,
      keywords: '奇流,奇流API,QiLiu,QiLiu API,AI大模型API,API聚合,API中转',
      'baidu-site-verification': 'codeva-KmlPpZN5Om',
    }
    const openGraph = {
      'og:title': title,
      'og:description': description,
      'og:url': 'https://qiliu.top/',
      'og:type': 'website',
      'og:site_name': '奇流',
    }

    expect(document.querySelectorAll('title')).toHaveLength(1)
    expect(document.title).toBe(title)
    for (const [name, content] of Object.entries(meta)) {
      const tags = document.querySelectorAll<HTMLMetaElement>(
        `meta[name="${name}"]`
      )
      expect(tags, name).toHaveLength(1)
      expect(tags[0].content, name).toBe(content)
    }
    for (const [property, content] of Object.entries(openGraph)) {
      const tags = document.querySelectorAll<HTMLMetaElement>(
        `meta[property="${property}"]`
      )
      expect(tags, property).toHaveLength(1)
      expect(tags[0].content, property).toBe(content)
    }
  })

  it('exposes valid WebSite structured data without executing JavaScript', () => {
    const scripts = document.querySelectorAll(
      'script[type="application/ld+json"]'
    )

    expect(scripts).toHaveLength(1)
    expect(JSON.parse(scripts[0].textContent || '')).toEqual({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': 'https://qiliu.top/#organization',
          name: '奇流',
          alternateName: ['QiLiu', '奇流API', 'QiLiu API'],
          url: 'https://qiliu.top/',
        },
        {
          '@type': 'WebSite',
          '@id': 'https://qiliu.top/#website',
          name: '奇流',
          alternateName: ['QiLiu', '奇流API', 'QiLiu API'],
          url: 'https://qiliu.top/',
          inLanguage: 'zh-CN',
          publisher: { '@id': 'https://qiliu.top/#organization' },
        },
      ],
    })
  })

  it('provides a Chinese landing page and a single clean canonical without JS', () => {
    const page = new DOMParser().parseFromString(template, 'text/html')
    expect(page.documentElement.lang).toBe('zh-CN')
    expect(page.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(
      page.querySelector('link[rel="canonical"]')?.getAttribute('href')
    ).toBe('https://qiliu.top/')
    expect(page.querySelector('main h1')?.textContent?.trim()).toBe(page.title)
    expect(
      Array.from(page.querySelectorAll('main h2'), (el) => el.textContent)
    ).toEqual([
      '多家模型，一处接入',
      '常用工具，轻松配置',
      '应用开发，接入有章',
      '每次使用，清楚可查',
      '三步，把模型接入你的工作流',
    ])
    expect(page.querySelector('main a')?.getAttribute('href')).toBe('/pricing')
  })

  it('allows crawling and advertises the public sitemap with a plain URL', () => {
    expect(readFileSync('public/robots.txt', 'utf8')).toBe(
      'User-agent: *\nAllow: /\nSitemap: https://qiliu.top/sitemap.xml\n'
    )
  })

  it('lists the homepage with the requested frequency and priority in a valid sitemap', () => {
    const xml = new DOMParser().parseFromString(
      readFileSync('public/sitemap.xml', 'utf8'),
      'application/xml'
    )

    expect(xml.querySelector('parsererror')).toBeNull()
    expect(xml.documentElement.localName).toBe('urlset')
    expect(xml.documentElement.namespaceURI).toBe(
      'http://www.sitemaps.org/schemas/sitemap/0.9'
    )
    const urls = xml.querySelectorAll('url')
    expect(urls).toHaveLength(1)
    expect(urls[0].querySelector('loc')?.textContent).toBe('https://qiliu.top/')
    expect(urls[0].querySelector('changefreq')?.textContent).toBe('daily')
    expect(urls[0].querySelector('priority')?.textContent).toBe('1.0')
    expect(urls[0].querySelector('lastmod')).toBeNull()
  })
})
