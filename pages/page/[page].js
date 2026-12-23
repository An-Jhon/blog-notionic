export default function ArchiveRedirect() {
  return null
}

export async function getServerSideProps({ params, locale, defaultLocale }) {
  const parsed = Number(params.page)
  if (!Number.isInteger(parsed) || parsed < 1) return { notFound: true }
  const prefix = locale === defaultLocale ? '' : `/${locale}`
  return {
    redirect: {
      destination: `${prefix}/search${parsed > 1 ? `?page=${parsed}` : ''}`,
      permanent: false
    }
  }
}
