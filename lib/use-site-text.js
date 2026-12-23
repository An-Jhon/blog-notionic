import { useRouter } from 'next/router'
import { getSiteText } from './site-text.mjs'

export default function useSiteText() {
  return getSiteText(useRouter().locale)
}
