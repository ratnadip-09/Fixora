import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { boundingBox, haversineKm } from '../utils/geo';
import type { SearchInput } from '../validators/marketplace.validators';

const MAX_GEO_CANDIDATES = 500;

const include = {
  category: { select: { id: true, name: true, slug: true } },
  provider: {
    select: {
      id: true, businessName: true, city: true, latitude: true, longitude: true, serviceRadiusKm: true,
      ratingAvg: true, ratingCount: true, verificationStatus: true,
      user: { select: { avatarUrl: true } },
    },
  },
} satisfies Prisma.ServiceInclude;

/** Public discovery only ever exposes active services of verified, active providers. */
export const searchService = {
  async search(input: SearchInput) {
    const { q, category, city, minPrice, maxPrice, minRating, lat, lng, radiusKm, sort, page, pageSize } = input;
    const geo = lat !== undefined && lng !== undefined;
    const radius = radiusKm ?? 25;

    const where: Prisma.ServiceWhereInput = {
      isActive: true,
      category: { isActive: true, ...(category ? { slug: category } : {}) },
      provider: {
        verificationStatus: 'VERIFIED',
        user: { status: 'ACTIVE' },
        ...(minRating ? { ratingAvg: { gte: minRating } } : {}),
        ...(city ? { city: { contains: city, mode: 'insensitive' } } : {}),
        ...(geo
          ? (() => {
              const b = boundingBox(lat!, lng!, radius);
              return { latitude: { gte: b.minLat, lte: b.maxLat }, longitude: { gte: b.minLng, lte: b.maxLng } };
            })()
          : {}),
      },
      ...(minPrice !== undefined || maxPrice !== undefined
        ? { basePrice: { ...(minPrice !== undefined ? { gte: minPrice } : {}), ...(maxPrice !== undefined ? { lte: maxPrice } : {}) } }
        : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { category: { name: { contains: q, mode: 'insensitive' } } },
              { provider: { businessName: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.ServiceOrderByWithRelationInput[] =
      sort === 'price_asc' ? [{ basePrice: 'asc' }]
      : sort === 'price_desc' ? [{ basePrice: 'desc' }]
      : sort === 'rating' ? [{ provider: { ratingAvg: 'desc' } }, { provider: { ratingCount: 'desc' } }]
      : [{ createdAt: 'desc' }];

    const shape = (s: Prisma.ServiceGetPayload<{ include: typeof include }>, distanceKm: number | null) => {
      const { latitude: _la, longitude: _lo, ...provider } = s.provider; // never leak exact coordinates
      return { ...s, basePrice: Number(s.basePrice), provider, distanceKm: distanceKm === null ? null : Math.round(distanceKm * 10) / 10 };
    };

    if (!geo) {
      const [total, rows] = await prisma.$transaction([
        prisma.service.count({ where }),
        prisma.service.findMany({ where, include, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
      ]);
      return { items: rows.map((r) => shape(r, null)), total, page, pageSize };
    }

    // Location search: DB narrows with a bounding box, exact distance is computed here.
    const rows = await prisma.service.findMany({ where, include, orderBy, take: MAX_GEO_CANDIDATES });
    const withDistance = rows
      .map((r) => ({ r, d: haversineKm(lat!, lng!, r.provider.latitude!, r.provider.longitude!) }))
      .filter((x) => x.d <= radius);

    if (sort === 'distance' || sort === 'relevance') withDistance.sort((a, b) => a.d - b.d);
    else if (sort === 'price_asc') withDistance.sort((a, b) => Number(a.r.basePrice) - Number(b.r.basePrice));
    else if (sort === 'price_desc') withDistance.sort((a, b) => Number(b.r.basePrice) - Number(a.r.basePrice));
    else if (sort === 'rating') withDistance.sort((a, b) => b.r.provider.ratingAvg - a.r.provider.ratingAvg);

    const slice = withDistance.slice((page - 1) * pageSize, page * pageSize);
    return { items: slice.map((x) => shape(x.r, x.d)), total: withDistance.length, page, pageSize };
  },

  async getService(id: string) {
    const s = await prisma.service.findFirst({
      where: { id, isActive: true, provider: { verificationStatus: 'VERIFIED', user: { status: 'ACTIVE' } } },
      include,
    });
    if (!s) return null;
    const { latitude: _la, longitude: _lo, ...provider } = s.provider;
    return { ...s, basePrice: Number(s.basePrice), provider };
  },

  async getProvider(id: string) {
    const p = await prisma.providerProfile.findFirst({
      where: { id, verificationStatus: 'VERIFIED', user: { status: 'ACTIVE' } },
      select: {
        id: true, businessName: true, bio: true, experienceYears: true, city: true, serviceRadiusKm: true,
        portfolioImages: true, ratingAvg: true, ratingCount: true, createdAt: true,
        user: { select: { avatarUrl: true } },
        reviews: {
          where: { isHidden: false }, orderBy: { createdAt: 'desc' }, take: 20,
          select: { id: true, rating: true, comment: true, providerReply: true, repliedAt: true, createdAt: true, customer: { select: { name: true } } },
        },
        services: {
          where: { isActive: true, category: { isActive: true } },
          orderBy: { createdAt: 'desc' },
          select: { id: true, title: true, description: true, basePrice: true, priceUnit: true, durationMinutes: true, category: { select: { name: true, slug: true } } },
        },
      },
    });
    if (!p) return null;
    return {
      ...p,
      // Reviewer privacy: first name and last initial only.
      reviews: p.reviews.map(({ customer, ...r }) => {
        const [first, ...rest] = customer.name.split(' ');
        return { ...r, reviewer: rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first };
      }),
      services: p.services.map((s) => ({ ...s, basePrice: Number(s.basePrice) })),
    };
  },
};
