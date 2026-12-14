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
import { useLayoutEffect } from 'react'

import {
  applyPageTitleToDom,
  applySystemTitleToDom,
  clearHomepageMetadata,
} from '@/lib/dom-utils'
import { getSystemName } from '@/stores/system-config-store'

import homepage from '../../../../index.html?raw'

/** The production server omits homepage tags on direct visits to other routes. */
export function useHomepageTitle(isDefaultHome: boolean | null = true) {
  useLayoutEffect(() => {
    // While checking for custom content, preserve the server's decision.
    if (isDefaultHome === false) {
      clearHomepageMetadata()
    }
    if (isDefaultHome && !document.head.querySelector('[data-home]')) {
      const template = new DOMParser().parseFromString(homepage, 'text/html')
      document.head.append(...template.head.querySelectorAll('[data-home]'))
    }
    applySystemTitleToDom(getSystemName())
    return () => {
      clearHomepageMetadata()
      applyPageTitleToDom(getSystemName())
    }
  }, [isDefaultHome])
}
