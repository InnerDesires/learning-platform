import type { Metadata } from 'next'
import { getServerSideURL } from './getURL'
import { defaultOgImage } from './defaultOgImage'

const defaultOpenGraph: Metadata['openGraph'] = {
  type: 'website',
  description: 'Залізна Зміна — платформа навчання та розвитку.',
  images: [
    {
      url: getServerSideURL() + defaultOgImage,
      width: 1200,
      height: 630,
      type: 'image/jpeg',
    },
  ],
  siteName: 'Залізна Зміна',
  title: 'Залізна Зміна',
}

export const mergeOpenGraph = (og?: Metadata['openGraph']): Metadata['openGraph'] => {
  return {
    ...defaultOpenGraph,
    ...og,
    images: og?.images ? og.images : defaultOpenGraph.images,
  }
}
