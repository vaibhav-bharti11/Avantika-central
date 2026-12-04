import type { CompanyId, CompanyMeta } from './types'

export const COMPANIES: Record<CompanyId, CompanyMeta> = {
  basque: {
    id: 'basque',
    name: 'Basque',
    type: 'Restaurant · Venue · Bar',
    city: 'Dehradun · est. 1924',
    instagramUsername: '@experiencebasque',
    instagramUrl: 'https://instagram.com/experiencebasque',
  },
  kampai: {
    id: 'kampai',
    name: 'Kampai',
    type: 'Experiential Dining',
    city: 'Instagram-led · Japanese Izakaya',
    instagramUsername: '@experiencekampai',
    instagramUrl: 'https://instagram.com/experiencekampai',
  },
  embassyR: {
    id: 'embassyR',
    name: 'Embassy Restaurant',
    type: 'Heritage Dining',
    city: 'Delhi NCR · Vasant Kunj & Gurugram',
    instagramUsername: '@theembassyindia',
    instagramUrl: 'https://instagram.com/theembassyindia',
  },
  embassyC: {
    id: 'embassyC',
    name: 'Embassy Catering',
    type: 'Luxury Catering · est. 1948',
    city: 'Delhi NCR + Dehradun',
    instagramUsername: '@the_embassycatering',
    instagramUrl: 'https://instagram.com/the_embassycatering',
  },
}

