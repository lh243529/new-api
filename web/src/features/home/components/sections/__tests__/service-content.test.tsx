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

import { act, render, screen, within } from '@testing-library/react'
import { createInstance, type i18n } from 'i18next'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import en from '@/i18n/locales/en.json'
import zhCN from '@/i18n/locales/zh.json'

import { CTA } from '../cta'
import { Features } from '../features'
import { HowItWorks } from '../how-it-works'
import { Stats } from '../stats'

vi.mock('@tanstack/react-router', () => ({
  Link: (props: { to: string; children?: ReactNode }) => (
    <a href={props.to}>{props.children}</a>
  ),
}))

let translations: i18n

beforeEach(async () => {
  translations = createInstance()
  await translations.init({
    lng: 'en',
    fallbackLng: 'en',
    resources: { en, zhCN },
    interpolation: { escapeValue: false },
  })
})

const expectedProviders = [
  { name: 'OpenAI', icon: '/model/openai.svg', monochrome: true },
  { name: 'Anthropic', icon: '/model/claude.svg', monochrome: false },
  { name: 'DeepSeek', icon: '/model/deepseek.svg', monochrome: false },
  { name: 'Zhipu', icon: '/model/zhipu.svg', monochrome: false },
  { name: 'xAI', icon: '/model/xai.svg', monochrome: true },
  { name: 'Google', icon: '/model/gemini.svg', monochrome: false },
]

describe('QiLiu home service content', () => {
  it('lists the six featured providers with local theme-aware icons', () => {
    render(
      <I18nextProvider i18n={translations}>
        <Stats />
      </I18nextProvider>
    )

    const band = screen.getByRole('region', {
      name: 'Multiple model providers. One gateway.',
    })
    const providers = within(band).getAllByRole('listitem')
    expect(providers.map((provider) => provider.textContent)).toEqual(
      expectedProviders.map(({ name }) => name)
    )
    expectedProviders.forEach(({ icon, monochrome }, index) => {
      const image = providers[index].querySelector('img')
      expect(image).toHaveAttribute('src', icon)
      expect(image).toHaveAttribute('alt', '')
      expect(image?.classList.contains('dark:invert')).toBe(monochrome)
    })
    expect(band).toHaveTextContent('current availability and pricing')
    expect(band).not.toHaveTextContent(/50\+|100\+|10\+/)
  })

  it('explains client and developer use cases without gateway administration claims', () => {
    render(
      <I18nextProvider i18n={translations}>
        <Features />
        <HowItWorks />
        <CTA />
      </I18nextProvider>
    )

    for (const name of [
      'Many models, one connection',
      'Familiar tools, simple setup',
      'A clear path from app to API',
      'Know what you use',
      'Everyday conversations',
      'Coding assistance',
      'Content creation',
      'Application development',
    ]) {
      expect(screen.getByRole('heading', { name })).toBeVisible()
    }
    const providerDiagram = screen.getByRole('img', {
      name: 'Multiple providers, through QiLiu, to your tools and apps',
    })
    expect(providerDiagram).toBeVisible()
    expect(
      Array.from(providerDiagram.querySelectorAll('img'), (image) =>
        image.getAttribute('src')
      )
    ).toEqual(expectedProviders.map(({ icon }) => icon))
    expect(screen.getByText('Cherry Studio')).toBeVisible()
    expect(screen.getByText('CC Switch')).toBeVisible()
    expect(
      screen.queryByText('QiLiu for your workflow')
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('Variety upstream. Flow in your hands.')
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: 'QiLiu services' })
    ).toHaveTextContent(
      'QiLiu API connects your tools and apps to multiple AI models through one API and lets you track usage.'
    )
    expect(document.body).not.toHaveTextContent('QiFlow')
    expect(document.body).not.toHaveTextContent(
      /Qwen|Llama|self-host|millisecond|Multi-region deployment|set up channels/i
    )
  })

  it('guides users through wallet preparation, API key creation, and app setup in order', () => {
    render(
      <I18nextProvider i18n={translations}>
        <HowItWorks />
      </I18nextProvider>
    )
    const steps = screen.getByRole('region', {
      name: 'Three steps to bring models into your workflow',
    })
    expect(
      within(steps)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent)
    ).toEqual([
      'Sign up and add funds',
      'Create an API key',
      'Connect your tool or app',
    ])
    expect(steps).toHaveTextContent('add funds in your wallet')
  })

  it('switches all lower sections from English to the approved Simplified Chinese copy', async () => {
    render(
      <I18nextProvider i18n={translations}>
        <Stats />
        <Features />
        <HowItWorks />
        <CTA />
      </I18nextProvider>
    )

    await act(() => translations.changeLanguage('zhCN'))

    for (const name of [
      '多家模型，一个入口',
      '多家模型，一处接入',
      '常用工具，轻松配置',
      '应用开发，接入有章',
      '每次使用，清楚可查',
      '三步，把模型接入你的工作流',
    ]) {
      expect(screen.getByRole('heading', { name })).toBeVisible()
    }
    expect(
      screen.getByRole('heading', { name: /千奇汇流，\s*从这里开始/ })
    ).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: 'Know what you use' })
    ).not.toBeInTheDocument()
    expect(
      screen.getByText('通过奇流接入多家模型服务，按任务选择合适的模型。')
    ).toBeVisible()
    expect(
      screen.getByRole('img', {
        name: '多家厂商，经由奇流，连接你的工具与应用',
      })
    ).toBeVisible()
    expect(screen.getByText('奇流')).toBeVisible()
    expect(screen.queryByText('为你的工作流而来')).not.toBeInTheDocument()
    expect(screen.queryByText('奇在上游，流在你手')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: '奇流服务' })).toHaveTextContent(
      '奇流（QiLiu）通过统一接口连接多家 AI 大模型，支持工具配置、应用接入和用量管理。'
    )
    expect(screen.getByRole('link', { name: /开始使用/ })).toHaveAttribute(
      'href',
      '/sign-up'
    )
    expect(screen.getByRole('link', { name: /查看定价/ })).toHaveAttribute(
      'href',
      '/pricing'
    )
  })

  it('keeps the static Chinese service descriptions and steps available after React takes over', async () => {
    await translations.changeLanguage('zhCN')
    render(
      <I18nextProvider i18n={translations}>
        <Features />
        <HowItWorks />
      </I18nextProvider>
    )
    const page = new DOMParser().parseFromString(
      readFileSync('index.html', 'utf8'),
      'text/html'
    )
    const copy = page.querySelectorAll('main p, main li')
    expect(copy).toHaveLength(8)
    for (const element of copy) {
      expect(
        screen.getByText(
          (element.textContent ?? '').trim().replaceAll(/\s+/g, ' ')
        )
      ).toBeVisible()
    }
  })

  it('retains the signup and pricing destinations for visitors', () => {
    render(
      <I18nextProvider i18n={translations}>
        <CTA isAuthenticated={false} />
      </I18nextProvider>
    )
    expect(screen.getByRole('link', { name: /Get Started/ })).toHaveAttribute(
      'href',
      '/sign-up'
    )
    expect(screen.getByRole('link', { name: /View Pricing/ })).toHaveAttribute(
      'href',
      '/pricing'
    )
  })

  it('omits the price link from the final invitation when pricing is restricted', () => {
    render(
      <I18nextProvider i18n={translations}>
        <CTA showPricing={false} />
      </I18nextProvider>
    )
    expect(screen.queryByRole('link', { name: /View Pricing/ })).toBeNull()
  })

  it('hides the signup invitation when the user is already signed in', () => {
    const { container } = render(
      <I18nextProvider i18n={translations}>
        <CTA isAuthenticated />
      </I18nextProvider>
    )
    expect(container).toBeEmptyDOMElement()
  })
})
